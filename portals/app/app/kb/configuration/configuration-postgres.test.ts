import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { configurationCommand, configurationView, type ConfigActor, type ConfigAuthority } from './service';
import { readEffective, coreConfig, tenantScope } from './runtime';
import { PLATFORM_SPACE, stableId, type Actor, type AuthoritySnapshot, type Action } from '../core/contract';
import { execute, detail, manifest } from '../core/service';
import { uploadSource, productionCommand } from '../core/production';
import { runTask } from '../core/production-worker';
import { scoped } from '../core/repository';
import { InMemoryObjectStore } from '../storage/objectstore';
import { permits } from '../../operations/lib/access';
const endpoint = process.env.KARDA_PROVISION_TEST_DATABASE_URL;
test('T5 real PG: inherited/overridden/forced configuration, isolated scopes, current production fences, immutable versions and rollback', { skip: !endpoint, timeout: 120000 }, async () => {
    const url = new URL(endpoint!);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    assert.equal(url.pathname, '/karda_p3_test');
    const control = new Pool({ connectionString: url.toString() });
    const database = 'config_acceptance_' + randomUUID().replaceAll('-', '');
    assert.match(database, /^config_acceptance_[a-f0-9]{32}$/);
    await control.query('CREATE DATABASE "' + database + '"');
    url.pathname = '/' + database;
    const admin = new Pool({ connectionString: url.toString() });
    const ddl = fileURLToPath(new URL('../../../../../deploy/database/ddl/', import.meta.url));
    await admin.query(await readFile(ddl + '/00_baseline.sql', 'utf8'));
    await admin.query(await readFile(ddl + '/97_service_role.sql', 'utf8'));
    for (const name of (await readdir(ddl + '/incr')).filter(n => n.endsWith('.sql')).sort())
        await admin.query(await readFile(ddl + '/incr/' + name, 'utf8'));
    await admin.query(await readFile(ddl + '/98_column_locks.sql', 'utf8'));
    url.username = 'karda_svc';
    const pool = new Pool({ connectionString: url.toString(), max: 5 });
    const suffix = randomUUID(), aScope = 'tenant:' + suffix, bScope = 'other:' + suffix, personal = 'personal:' + suffix, product = 'product:' + suffix;
    const state: ConfigAuthority = { subject: product, stamp: 'one', productRead: true, productWrite: true, scopes: { tenant: [aScope] }, writes: { tenant: [aScope] } };
    const manager: ConfigActor = { resolve: async () => structuredClone(state) }, tenant: ConfigActor = { resolve: async () => ({ subject: 'tenant:' + suffix, stamp: 'one', productRead: false, productWrite: false, scopes: { tenant: [aScope], personal: [personal] }, writes: { tenant: [aScope], personal: [personal] } }) }, other: ConfigActor = { resolve: async () => ({ subject: 'other:' + suffix, stamp: 'one', productRead: false, productWrite: false, scopes: { tenant: [bScope] }, writes: { tenant: [bScope] } }) };
    const saved = (await admin.query(`SELECT * FROM karda_kb.config_profile WHERE level IN ('product_default','product_force')`)).rows;
    const ids: string[] = [];
    const snapshot: AuthoritySnapshot = { subject: 'usr_' + suffix, stamp: 'one', kind: 'tenant', realm: 'customer', space: stableId(suffix), tenant: randomUUID(), workspace: randomUUID(), actions: Object.fromEntries(['read', 'create', 'edit', 'source', 'production', 'review', 'publish', 'archive'].map(a => [a, ['*']])) as Record<Action, string[]> };
    const actor: Actor = { resolve: async () => structuredClone(snapshot) };
    const library = randomUUID();
    ids.push(library);
    async function apply(who: ConfigActor, level: string, scope: string, values: Record<string, any>, restoreRevision?: number) { const current = await configurationView(who, level, scope, pool); const cmd = { level, scope, expectedRevision: current.revision, requestId: randomUUID(), note: 'T5 isolated acceptance fixture', ...(restoreRevision ? { restoreRevision } : { values }) }; const preview: any = await configurationCommand(who, { action: 'preview', ...cmd }, pool); const result: any = await configurationCommand(who, { action: 'apply', ...cmd, previewHash: preview.previewHash }, pool); return { cmd, preview, result }; }
    async function eff(scope: string) { const db = await pool.connect(); try {
        await db.query('BEGIN');
        const e = await readEffective(db, { tenant: scope });
        await db.query('COMMIT');
        return e;
    }
    finally {
        db.release();
    } }
    try {
        await admin.query("DELETE FROM karda_kb.config_profile WHERE level IN ('product_default','product_force')");
        const first = await apply(manager, 'product_default', 'karda', { 'supply.topK': 20 });
        await apply(tenant, 'tenant', aScope, { 'supply.topK': 60 });
        assert.equal((await eff(aScope)).values['supply.topK'], 60);
        assert.equal((await eff(bScope)).values['supply.topK'], 20);
        await apply(manager, 'product_default', 'karda', { 'supply.topK': 30 });
        assert.equal((await eff(aScope)).values['supply.topK'], 60);
        assert.equal((await eff(bScope)).values['supply.topK'], 30);
        await apply(manager, 'product_force', 'karda', { 'supply.topK': 5 });
        assert.equal((await eff(aScope)).values['supply.topK'], 5);
        assert.equal((await eff(bScope)).values['supply.topK'], 5);
        assert.equal((await configurationView(tenant, 'tenant', aScope, pool)).values['supply.topK'], 60);
        await apply(manager, 'product_force', 'karda', {});
        assert.equal((await eff(aScope)).values['supply.topK'], 60);
        await assert.rejects(configurationView(other, 'tenant', aScope, pool), /forbidden/);
        await assert.rejects(configurationCommand(tenant, { action: 'preview', level: 'product_force', scope: 'karda', values: {}, expectedRevision: 0, requestId: randomUUID(), note: 'Must refuse' }, pool), /forbidden/);
        assert.equal(permits({ association: { role: 'owner' } as any, grants: [], permissions: ['roles.manage'] }, 'config.manage'), false);
        const current = await configurationView(tenant, 'tenant', aScope, pool);
        const stale = { level: 'tenant', scope: aScope, values: { 'supply.topK': 40 }, expectedRevision: current.revision, requestId: randomUUID(), note: 'CAS fixture' };
        const preview: any = await configurationCommand(tenant, { action: 'preview', ...stale }, pool);
        await apply(manager, 'product_default', 'karda', { 'supply.topK': 31 });
        await assert.rejects(configurationCommand(tenant, { action: 'apply', ...stale, previewHash: preview.previewHash }, pool), /conflict/);
        const change = await apply(tenant, 'tenant', aScope, { 'supply.topK': 40 });
        assert.equal((await configurationCommand(tenant, { action: 'apply', ...change.cmd, previewHash: change.preview.previewHash }, pool)).duplicate, true);
        await assert.rejects(configurationCommand(tenant, { action: 'apply', ...change.cmd, note: 'Different replay', previewHash: change.preview.previewHash }, pool), /conflict/);
        await apply(tenant, 'tenant', aScope, {}, 1);
        assert.equal((await eff(aScope)).values['supply.topK'], 60);
        await apply(tenant, 'tenant', aScope, {});
        assert.equal((await eff(aScope)).values['supply.topK'], 31);
        await apply(manager, 'product_default', 'karda', {}, first.result.revision);
        assert.equal((await eff(bScope)).values['supply.topK'], 20);
        await assert.rejects(pool.query("UPDATE karda_kb.config_version SET note='tampered'"), /permission denied/);
        assert.equal((await pool.query('SELECT * FROM karda_kb.config_profile')).rows.length, 0, 'no context denies raw access');
        await execute(actor, { action: 'create', id: library, name: 'T5 fixture', requestId: randomUUID(), note: 'T5 fixture' }, pool);
        const ownScope = tenantScope(snapshot.space, snapshot.workspace);
        state.scopes = { tenant: [ownScope], library: [library] };
        state.writes = { tenant: [ownScope], library: [library] };
        await apply(manager, 'tenant', ownScope, { 'source.maxBytes': 1024, 'source.formats': ['text/plain'] });
        const ownerConfig=await scoped(actor,'read',library,db=>coreConfig(db,{...snapshot,workspace:randomUUID()},library),pool);assert.equal(ownerConfig.values['source.maxBytes'],1024,'maintenance configuration follows target library owner, not collaborator billing workspace');const objects = new InMemoryObjectStore();
        await assert.rejects(uploadSource(actor, library, { title: 'Too large', filename: 'x.txt', mime: 'text/plain', rights: 'Fixture', validity: 'unknown', uri: 'https://example.org/source', bytes: Buffer.alloc(2048, 65), requestId: randomUUID() }, undefined, pool, objects), /config_source_restricted/);
        const upload = await uploadSource(actor, library, { title: 'Allowed', filename: 'x.txt', mime: 'text/plain', rights: 'Fixture', validity: 'unknown', uri: 'https://example.org/source', bytes: Buffer.from('Contract performance is required.'), requestId: randomUUID() }, undefined, pool, objects);
        await apply(manager, 'tenant', ownScope, { 'production.enabled': false });
        await assert.rejects(runTask(actor, library, upload.taskId, { objects }, pool), /config_production_paused/);
        await apply(manager, 'tenant', ownScope, { 'production.enabled': true });
        assert.equal((await runTask(actor, library, upload.taskId, { objects }, pool)).done, true);
        // Config default changes never rewrite the persisted starting snapshot; current tighter constraints stop completion.
        const stored = (await admin.query('SELECT input FROM karda_kb.knowledge_production_task WHERE id=$1', [upload.taskId])).rows[0].input;
        assert.ok(stored.effectiveConfig.hash);
        assert.equal(stored.effectiveConfig.values['source.maxBytes'], 1024);
        await apply(manager, 'library', library, { 'production.maxAttempts': 1 });
        const source = (await detail(actor, library, pool)).contents.find(x => x.kind === 'source')!;
        await execute(actor, { action: 'save', id: library, expectedRevision: (await detail(actor, library, pool)).library.core_revision, contentId: source.content_id, kind: 'source', title: source.title, body: source.body, uri: source.uri, rights: source.rights, validity: 'current', expectedContentVersion: source.version, requestId: randomUUID(), note: 'Confirm source' }, pool);
        for (let i = 0; i < 2; i++)
            await execute(actor, { action: 'save', id: library, expectedRevision: (await detail(actor, library, pool)).library.core_revision, contentId: randomUUID(), kind: 'entity', title: 'Same title', body: '', expectedContentVersion: 0, requestId: randomUUID(), note: 'Keep distinct entities' }, pool);
        await apply(manager, 'library', library, { 'publication.blockWarnings': true });
        await assert.rejects(scoped(actor, 'read', library, db => manifest(db, library), pool), /config_quality_warnings/);
        await apply(manager, 'library', library, { 'publication.blockWarnings': false });
        assert.ok(await scoped(actor, 'read', library, db => manifest(db, library), pool));
        const inFlight = await uploadSource(actor, library, { title: 'In flight', filename: 'y.txt', mime: 'text/plain', rights: 'Fixture', validity: 'unknown', uri: 'https://example.org/inflight', bytes: Buffer.from('Current pause must block completion.'), requestId: randomUUID() }, undefined, pool, objects);
        const tightening = { ...objects, get: async (key: string) => { const bytes = await objects.get(key); await apply(manager, 'tenant', ownScope, { 'production.enabled': false }); return bytes; } };
        const interrupted = await runTask(actor, library, inFlight.taskId, { objects: tightening as any }, pool);
        assert.equal(interrupted.done, false);
        assert.ok('error' in interrupted);assert.equal(interrupted.error, 'config_production_paused');
        await apply(manager,'tenant',ownScope,{'sync.minIntervalMinutes':60,'production.automaticEnabled':false});
        const connectionId=randomUUID(),connectionConfig={kind:'api',name:'T5 frequency fixture',url:'https://example.gov/api',discovery:'links',includePaths:[],excludePaths:[],maxPages:20,intervalMinutes:1,reconcile:false,auth:'none',headerName:'',api:{itemsPath:'items',idPath:'id',titlePath:'title',contentPath:'text',deletedPath:'',nextPath:'next',pagination:'next',parameter:'page',start:1,pageSize:100,cursorPath:'cursor',cursorParameter:'cursor'}};
        await assert.rejects(productionCommand(actor,{action:'connectionSave',id:library,connectionId,expectedRevision:0,note:'Reject interval',rights:'Fixture',config:connectionConfig},undefined,pool),/config_sync_interval/);
        await productionCommand(actor,{action:'connectionSave',id:library,connectionId,expectedRevision:0,note:'Valid interval',rights:'Fixture',config:{...connectionConfig,intervalMinutes:60}},undefined,pool);
        const scheduled=await productionCommand(actor,{action:'sync',id:library,connectionId,requestId:randomUUID(),note:'Valid sync'},undefined,pool);
        await assert.rejects(runTask(actor,library,String(scheduled.taskId),{automatic:true},pool),/config_automatic_paused/);
        // Version audit is readable only in the authorized scope and records reasons without knowledge bodies.
        assert.ok((await configurationView(manager, 'library', library, pool)).versions.every(v => v.note === 'T5 isolated acceptance fixture'));
        state.stamp = 'changed';
        const count = (await admin.query('SELECT count(*)::int AS n FROM karda_kb.config_version WHERE created_by=$1', [product])).rows[0].n;
        assert.ok(count > 5);
    }
    finally {
        await pool.end();
        await admin.end();
        // The isolated database is removed with the disposable CI PostgreSQL container; never terminate unrelated sockets.

        await control.end();
    }
});
