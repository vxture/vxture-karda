import { legacyInventory, adoptLegacy } from './legacy';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { execute, detail, readRelease } from './service';
import { uploadSource, productionCommand, productionView, originalSource } from './production';
import { runTask } from './production-worker';
import { publishedView } from './published';
import { scoped } from './repository';
import { PLATFORM_SPACE, stableId, type Actor, type Action, type AuthoritySnapshot } from './contract';
import { InMemoryObjectStore } from '../storage/objectstore';
import { syntheticPdf, syntheticNumberedDocx, syntheticXlsxRanges, syntheticPptxStories } from '../processing/source-fixtures';
import { PDF_MIME, DOCX_MIME, XLSX_MIME, PPTX_MIME } from '../processing/source-formats';
import { normalizeSource } from '../processing/source-normalizer';
import { executeJena } from '../semantic/jena-runtime';
import { resolve } from 'node:path';
const endpoint = process.env.KARDA_PROVISION_TEST_DATABASE_URL;
test('T2 real PG: source/native parser/model boundary, pending candidates, exact projections, failure recovery, revocation and cross-space isolation', { skip: !endpoint, timeout: 120000 }, async () => {
    const url = new URL(endpoint!);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    assert.equal(url.pathname, '/karda_p3_test');
    const admin = new Pool({ connectionString: url.toString() });
    url.username = 'karda_svc';
    const pool = new Pool({ connectionString: url.toString(), max: 4 });
    const objects = new InMemoryObjectStore();
    const ids: string[] = [], subjects: string[] = [];
    const snapshots: AuthoritySnapshot[] = [];
    const actor = (kind: 'platform' | 'tenant', tenant: string | null = null) => { const s: AuthoritySnapshot = { kind, realm: kind === 'platform' ? 'workforce' : 'customer', subject: (kind === 'platform' ? 'opr_' : 'usr_') + randomUUID(), space: kind === 'platform' ? PLATFORM_SPACE : stableId('karda:tenant:' + tenant), tenant, workspace: kind === 'tenant' ? randomUUID() : null, stamp: '1', actions: Object.fromEntries(['read', 'create', 'edit', 'source', 'review', 'publish', 'archive', 'production'].map(a => [a, ['*']])) as Record<Action, string[]> }; subjects.push(s.subject); snapshots.push(s); return { resolve: async () => structuredClone(s) }; };
    const operator = actor('platform'), reviewer = actor('platform'), tenant = actor('tenant', randomUUID());
    const command = async (a: Actor, id: string, action: string, extra: Record<string, unknown> = {}) => execute(a, { id, action, note: 'T2 synthetic fixture', requestId: randomUUID(), expectedRevision: (await detail(a, id, pool)).library.core_revision, ...extra }, pool);
    const production = (a: Actor, id: string, action: string, extra: Record<string, unknown> = {}) => productionCommand(a, { id, action, note: 'T2 fixture', requestId: randomUUID(), ...extra }, undefined, pool);
    const savedDB = process.env.DATABASE_URL, oldJar = process.env.KARDA_JENA_JAR;
    process.env.DATABASE_URL = url.toString();
    process.env.KARDA_JENA_JAR = resolve(process.cwd(), '../semantic/target/karda-semantic.jar');
    try {
        for (const a of [operator, tenant]) {
            const id = randomUUID();
            ids.push(id);
            await execute(a, { id, action: 'create', requestId: randomUUID(), name: 'T2 ' + id, note: 'Create T2 fixture' }, pool);
        }
        const tenantScope = await tenant.resolve(), legacyId = randomUUID();
        ids.push(legacyId);
        await admin.query("INSERT INTO karda_kb.knowledge_base(id,workspace_id,owner_type,name) VALUES($1,$2,'tenant','Legacy fixture')", [legacyId, tenantScope.workspace]);
        await admin.query("INSERT INTO vx_provision.app_instance(workspace_id,tenant_id,product_code,status) VALUES($1,$2,'karda','pending')", [tenantScope.workspace, tenantScope.tenant]);
        assert.equal((await legacyInventory(tenant, pool)).libraries.find(x => x.id === legacyId)?.ownership_verified, false);
        await assert.rejects(adoptLegacy(tenant, legacyId, undefined, pool), /unverified/);
        await admin.query("UPDATE vx_provision.app_instance SET status='provisioned' WHERE workspace_id=$1", [tenantScope.workspace]);
        const oldDoc = randomUUID(), oldAssertion = randomUUID();
        await admin.query("INSERT INTO karda_kb.document(id,kb_id,title,source) VALUES($1,$2,'Missing original','upload')", [oldDoc, legacyId]);
        await admin.query("INSERT INTO karda_kb.assertion(id,kb_id,kind,statement) VALUES($1,$2,'fact','Preserved assertion')", [oldAssertion, legacyId]);
        assert.equal((await legacyInventory(tenant, pool)).libraries.find(x => x.id === legacyId)?.ownership_verified, true);
        const adopted = await adoptLegacy(tenant, legacyId, undefined, pool);
        assert.deepEqual(adopted.unresolved, [oldDoc]);
        assert.equal((await productionView(tenant, legacyId, pool)).history.assertions[0].statement, 'Preserved assertion');
        assert.equal((await pool.query('SELECT count(*)::int AS n FROM karda_kb.assertion WHERE id=$1', [oldAssertion])).rows[0].n, 0);
        await assert.rejects(scoped(tenant, 'edit', legacyId, db => db.query("UPDATE karda_kb.assertion SET statement='Forbidden old write' WHERE id=$1 RETURNING id", [oldAssertion]).then(r => { if (!r.rowCount)
            throw Error('old_write_blocked'); }), pool), /old_write_blocked|row-level/);
        await assert.rejects(productionView(operator, legacyId, pool), /not_found/);
        const tenantId = ids[1], tenantReviewerSnapshot = { ...await tenant.resolve(), subject: 'usr_' + randomUUID() };
        subjects.push(tenantReviewerSnapshot.subject);
        await admin.query("INSERT INTO karda_kb.knowledge_membership(space_id,team_id,realm,subject) SELECT space_id,responsible_team_id,'workforce',$2 FROM karda_kb.knowledge_base WHERE id=$1",[ids[0],(await reviewer.resolve()).subject]);await admin.query("INSERT INTO karda_kb.knowledge_membership(space_id,team_id,realm,subject) SELECT space_id,responsible_team_id,'customer',$2 FROM karda_kb.knowledge_base WHERE id=$1",[tenantId,tenantReviewerSnapshot.subject]);const tenantReviewer: Actor = { resolve: async () => structuredClone(tenantReviewerSnapshot) };
        const tenantUpload = await uploadSource(tenant, tenantId, { title: 'Customer source', filename: 'customer.txt', mime: 'text/plain', rights: 'Synthetic tenant only', validity: 'current', uri: 'https://example.gov/customer', bytes: Buffer.from('Customer evidence must remain private.'), requestId: randomUUID() }, undefined, pool, objects);
        assert.equal((await runTask(tenant, tenantId, tenantUpload.taskId, { objects }, pool)).done, true);
        const tenantProcess = await production(tenant, tenantId, 'process', { sourceId: tenantUpload.sourceId });
        assert.equal((await runTask(tenant, tenantId, String(tenantProcess.taskId), { objects }, pool)).done, true);
        for (const c of (await detail(tenant, tenantId, pool)).contents.filter(x => x.kind !== 'source'))
            await production(tenant, tenantId, 'candidate', { contentId: c.content_id, expectedContentVersion: c.version, state: 'accepted' });
        const tenantReview = await command(tenant, tenantId, 'submit');
        await command(tenantReviewer, tenantId, 'approve', { reviewId: tenantReview.reviewId });
        const tenantRelease = await command(tenant, tenantId, 'publish', { reviewId: tenantReview.reviewId });
        assert.equal((await runTask(tenant, tenantId, String(tenantRelease.taskId), { objects }, pool)).done, true);
        assert.ok((await publishedView(tenant, tenantId, 'Customer', pool)).items.length);
        await assert.rejects(publishedView(operator, tenantId, 'Customer', pool), /not_found/);
        assert.equal((await admin.query("SELECT count(*)::int AS n FROM local_usage.raw WHERE idempotency_key=$1", ['karda.ingest:core:' + tenantUpload.sourceId])).rows[0].n, 1);
        const id = ids[0];
        const uploaded = await uploadSource(operator, id, { title: 'Native source', filename: 'fixture.txt', mime: 'text/plain', rights: 'Synthetic only', validity: 'current', uri: 'https://example.gov/fixture', bytes: Buffer.from("Delivery is required.\n\nEvidence must be retained."), requestId: randomUUID() }, undefined, pool, objects);
        const parsed = await runTask(operator, id, uploaded.taskId, { objects }, pool);
        assert.equal(parsed.done, true, JSON.stringify(parsed));
        assert.equal('duplicate' in (await runTask(operator, id, uploaded.taskId, { objects }, pool)), true);
        assert.equal((await originalSource(operator, id, uploaded.assetId, pool, objects)).bytes.toString(), "Delivery is required.\n\nEvidence must be retained.");
        await assert.rejects(originalSource(tenant, id, uploaded.assetId, pool, objects), /not_found/);
        const task = await production(operator, id, 'process', { sourceId: uploaded.sourceId });
        assert.equal((await runTask(operator, id, String(task.taskId), { objects }, pool)).done, true);
        let d = await detail(operator, id, pool);
        assert.equal(d.contents.filter(x => x.kind !== 'source').length, 4);
        await assert.rejects(command(operator, id, 'submit'), /pending_candidates/);
        for (const c of d.contents.filter(x => x.kind !== 'source'))
            await production(operator, id, 'candidate', { contentId: c.content_id, expectedContentVersion: c.version, state: 'accepted' });
        await production(operator, id, 'projectionPolicy', { graph: true });
        let review = await command(operator, id, 'submit');
        await command(reviewer, id, 'approve', { reviewId: review.reviewId });
        const release = await command(operator, id, 'publish', { reviewId: review.reviewId });
        assert.equal(release.state, 'staged');
        await assert.rejects(readRelease(operator, id, String(release.releaseId), pool), /release_unavailable/);
        const first = await runTask(operator, id, String(release.taskId), { objects, jena: async (rdf) => { const report = await executeJena(rdf); assert.equal(report.conforms, true); return { engine: report.engine, version: report.version }; } }, pool);
        assert.equal(first.done, true, JSON.stringify(first));
        assert.equal((await publishedView(operator, id, 'Delivery', pool)).items.length, 3);
        // A new source/body revision makes the prior approved candidate stale, then an independent new review is required.
        await command(operator, id, 'rename', { name: 'T2 revised fixture' });
        review = await command(operator, id, 'submit');
        await command(reviewer, id, 'approve', { reviewId: review.reviewId });
        const second = await command(operator, id, 'publish', { reviewId: review.reviewId });
        const failure = await runTask(operator, id, String(second.taskId), { objects, jena: async () => { throw Error('semantic_jena_unavailable'); } }, pool);
        assert.equal(failure.done, false);
        assert.equal((await detail(operator, id, pool)).head.release_id, release.releaseId);
        let state = (await productionView(operator, id, pool)).tasks.find(x => x.id === second.taskId)!;
        await production(operator, id, 'taskControl', { taskId: state.id, expectedRevision: state.revision, operation: 'retry' });
        assert.equal((await runTask(operator, id, String(second.taskId), { objects, jena: async (rdf) => { const report = await executeJena(rdf); return { engine: report.engine, version: report.version }; } }, pool)).done, true);
        await command(operator, id, 'withdraw');
        await assert.rejects(publishedView(operator, id, 'Delivery', pool), /release_unavailable/);
        assert.equal((await admin.query('SELECT count(*)::int AS n FROM karda_kb.knowledge_release_projection WHERE release_id=$1', [second.releaseId])).rows[0].n, 1, 'withdrawal does not rely on deleting stale projections');
        // Live model/OCR accounting is fail-closed for platform, never given a fabricated tenant/workspace.
        const ai = await production(operator, id, 'process', { sourceId: uploaded.sourceId, modelExtraction: true });
        const result = await runTask(operator, id, String(ai.taskId), { objects }, pool);
        assert.equal(result.done, false);
        assert.equal('error' in result ? result.error : '', 'core_operations_model_accounting_required');
        // Cancel while external parser is running; the late result must not commit.
        const pending = await uploadSource(operator, id, { title: 'Cancel fixture', filename: 'late.pdf', mime: PDF_MIME, rights: 'Synthetic', validity: 'current', uri: 'https://example.gov/late', bytes: syntheticPdf(['Late source text']), requestId: randomUUID() }, undefined, pool, objects);
        const late = await runTask(operator, id, pending.taskId, { objects, normalize: async (mime, bytes) => { const current = (await productionView(operator, id, pool)).tasks.find(t => t.id === pending.taskId)!; await production(operator, id, 'taskControl', { taskId: current.id, expectedRevision: current.revision, operation: 'cancel' }); return normalizeSource(mime, bytes); } }, pool);
        assert.equal(late.done, false);
        assert.equal((await productionView(operator, id, pool)).tasks.find(t => t.id === pending.taskId)!.state, 'cancelled');
        // Representative formats go through the actual pinned normalizer and the new task adapter.
        for (const [mime, bytes] of [[DOCX_MIME, syntheticNumberedDocx()], [XLSX_MIME, syntheticXlsxRanges()], [PPTX_MIME, syntheticPptxStories()]] as const) {
            const f = await uploadSource(operator, id, { title: mime, filename: 'fixture.bin', mime, rights: 'Synthetic', validity: 'current', uri: 'https://example.gov/formats', bytes, requestId: randomUUID() }, undefined, pool, objects);
            const r = await runTask(operator, id, f.taskId, { objects }, pool);
            assert.equal(r.done, true);
            const snapshot = (await productionView(operator, id, pool)).snapshots.find(x => x.revision_id === ('revisionId' in r ? r.revisionId : null));
            assert.ok(snapshot?.locators.length);
        }
        // API pagination and persisted scanner checkpoints use the same current core.
        const connectionId = randomUUID();
        await production(operator, id, 'connectionSave', { connectionId, expectedRevision: 0, rights: 'Synthetic API terms', config: { kind: 'api', name: 'Synthetic API', url: 'https://example.gov/api', discovery: 'links', includePaths: [], excludePaths: [], maxPages: 20, intervalMinutes: 0, reconcile: false, auth: 'none', headerName: '', api: { itemsPath: 'items', idPath: 'id', titlePath: 'title', contentPath: 'text', deletedPath: '', nextPath: 'next', pagination: 'next', parameter: 'page', start: 1, pageSize: 100, cursorPath: 'cursor', cursorParameter: 'cursor' } } });
        const sync = await production(operator, id, 'sync', { connectionId });
        const transport = async (address: string) => ({ status: 200, url: address, body: JSON.stringify({ items: [{ id: address.includes('page=2') ? 'two' : 'one', title: 'API evidence', text: 'A retained source paragraph.' }], next: address.includes('page=2') ? null : 'https://example.gov/api?page=2', cursor: 'last' }), etag: null, modified: null, contentType: 'application/json', location: null });
        assert.equal((await runTask(operator, id, String(sync.taskId), { objects, transport }, pool)).done, false);
        assert.equal((await runTask(operator, id, String(sync.taskId), { objects, transport }, pool)).done, true);
        assert.equal((await productionView(operator, id, pool)).connections[0].cursor, 'last');
        const count = (await detail(operator, id, pool)).contents.filter(x => x.kind === 'source').length;
        const sync2 = await production(operator, id, 'sync', { connectionId });
        await runTask(operator, id, String(sync2.taskId), { objects, transport }, pool);
        await runTask(operator, id, String(sync2.taskId), { objects, transport }, pool);
        assert.equal((await detail(operator, id, pool)).contents.filter(x => x.kind === 'source').length, count, 'repeated sync does not duplicate source identities');
        assert.equal((await pool.query('SELECT count(*)::int AS n FROM karda_kb.knowledge_production_task')).rows[0].n, 0);
        await assert.rejects(productionView(tenant, id, pool), /not_found/);
        assert.equal(JSON.stringify(await productionView(operator, id, pool)).includes('delegation_cipher'), false);
    }
    finally {
        if (savedDB === undefined)
            delete process.env.DATABASE_URL;
        else
            process.env.DATABASE_URL = savedDB;
        if (oldJar === undefined)
            delete process.env.KARDA_JENA_JAR;
        else
            process.env.KARDA_JENA_JAR = oldJar;
        await pool.end();
        for (const table of ['knowledge_revision_provenance','knowledge_disclosure','knowledge_source_license','knowledge_change_proposal','knowledge_collaboration_invitation','knowledge_task_event', 'knowledge_production_task', 'knowledge_release_projection', 'knowledge_source_snapshot', 'knowledge_source_asset', 'knowledge_source_connection', 'knowledge_release_member', 'knowledge_release_head', 'knowledge_release', 'knowledge_review', 'knowledge_audit'])
            await admin.query('DELETE FROM karda_kb.' + table + ' WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.knowledge_command_receipt WHERE subject=ANY($1::varchar[])', [subjects]);
        await admin.query('UPDATE karda_kb.knowledge_content SET head_id=NULL WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.knowledge_revision WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.knowledge_content WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.document WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.assertion WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.knowledge_base WHERE id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM vx_provision.app_instance WHERE workspace_id=ANY($1::uuid[])', [snapshots.map(s => s.workspace).filter(Boolean)]);
        await admin.query('DELETE FROM karda_kb.knowledge_membership WHERE subject=ANY($1::varchar[])', [subjects]);
        await admin.query('DELETE FROM local_usage.raw WHERE workspace_id=ANY($1::uuid[])', [snapshots.map(s => s.workspace).filter(Boolean)]);
        await admin.end();
    }
});
