import {graphSelection} from './graph-selection';
import {consumerConfig,readEffective,tenantScope} from '../configuration/runtime';
import { originalSource } from '../core/production';
import { scoped } from '../core/repository';
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { fingerprint, uuid, text } from '../core/contract';
import { sourceHash } from '../processing/source-snapshot';
import { getRawObjectStore, type ObjectStore } from '../storage/objectstore';
import { visualSource } from '../visual/source';
import { consumerTx } from './repository';
import { resolveExecution, policyGuard, catalog } from './resolve';
import { consumerKey, invocation, failure, type ConsumerActor, type Invocation } from './contract';
export function resultFor(resolved: Awaited<ReturnType<typeof resolveExecution>>, q: Invocation) {
    const terms = q.query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    let items: any[] = [];const available:any[]=[];
    for (const leaf of resolved.leaves) {
        const fields = new Set(leaf.policies.flatMap((p: any) => p.fields));
        for (const row of leaf.payload.items) {
            if (q.contentId && row.id !== q.contentId)
                continue;
            if (q.sourceId && row.id !== q.sourceId && row.sourceId !== q.sourceId)
                continue;
            if (q.action === 'fact' && row.kind !== 'fact' || q.action === 'evidence' && !['evidence', 'document'].includes(row.kind))
                continue;
            const safeBody = fields.has('body') || fields.has('excerpt') && ['evidence', 'document'].includes(row.kind) || fields.has('fullText') && row.kind === 'source' ? '' : row.body;
            const safeTitle = fields.has('title') ? '' : row.title;
            const normalized = (safeTitle + ' ' + safeBody).toLocaleLowerCase();

            const source = leaf.rights.find((r: any) => r.sourceId === (row.sourceId ?? row.id));
            if (q.action === 'export' && fields.has('export'))
                throw Error('supply_scope_denied');
            if (q.action === 'export' && !leaf.private && (source && !source.capabilities.export || leaf.rights.some((r: any) => !r.capabilities.export)))
                throw Error('supply_scope_denied');
            const citation = leaf.citations.find((x: any) => x.contentId === row.id);
            const item = { ...row, body: safeBody, title: safeTitle, kbId: leaf.kbId, releaseId: leaf.releaseId, contentRevision: citation?.revisionId, locator: { start: citation?.start ?? null, end: citation?.end ?? null }, sourceRevision: source?.sourceRevision, capabilities: source?.capabilities ?? null, manifestHash: resolved.hash, verificationState: 'reviewed_release', contentDigest: fingerprint({ kbId: leaf.kbId, releaseId: leaf.releaseId, id: row.id, kind: row.kind, title: safeTitle, body: safeBody, sourceId: row.sourceId ?? null }), digestFormat: 'karda-disclosed-content/v1', releasedAt: leaf.releasedAt };
            if (fields.has('body'))
                item.body = '';
            if (fields.has('title'))
                item.title = '';
            if (fields.has('sourceLink'))
                delete item.uri;
            available.push(item);
            if(!terms.some(t=>!normalized.includes(t)))items.push(item);
        }
    }
    const candidates = items.length;
    const selection=q.action==='graph'?graphSelection(items,available,resolved.budget.topK,resolved.manifest.configuration.graph.maxNodes):null;
    items = selection?selection.items:items.slice(0, resolved.budget.topK);
    const groups = new Map<string, any[]>();
    for (const x of items.filter(x => ['fact', 'entity'].includes(x.kind))) {
        const key = x.kind + ':' + x.title.trim().toLocaleLowerCase();
        groups.set(key, [...(groups.get(key) ?? []), x]);
    }
    const conflicts = [...groups.values()].filter(g => g.length > 1).map(g => ({ kind: g[0].kind, reason: g[0].kind === 'entity' ? 'same_name_distinct_identity' : 'multiple_source_statements', members: g.map(x => ({ kbId: x.kbId, releaseId: x.releaseId, id: x.id, body: x.body })) }));
    const graphIds=new Set(items.filter(x=>x.kind!=='relation').slice(0,resolved.manifest.configuration.graph.maxNodes).map(x=>x.kbId+':'+x.id));const graph = q.action === 'graph' ? { layout:resolved.manifest.configuration.graph.layout,nodes: items.filter(x => x.kind !== 'relation'&&graphIds.has(x.kbId+':'+x.id)).map(x => ({ id: x.kbId + ':' + x.id, label: x.title, kind: x.kind, kbId: x.kbId, releaseId: x.releaseId })), edges: items.filter(x => x.kind === 'relation').map(x => ({ id: x.kbId + ':' + x.id, source: x.kbId + ':' + x.subjectId, target: x.kbId + ':' + x.objectId, label: x.predicate })).filter(e => graphIds.has(e.source)&&graphIds.has(e.target)) } : null;
    const mappings = resolved.mappings.filter((m: any) => [m.left_ref, m.right_ref].every(r => resolved.leaves.some(v => v.kbId === r.kbId && v.releaseId === r.releaseId && v.payload.items.some((x: any) => x.id === r.contentId && x.kind === 'entity'))));
    const body = { graphCoverage:selection?.coverage??null, format: 'karda-knowledge-supply/v1', manifestHash: resolved.hash, manifest: resolved.manifest, items, conflicts, mappings, graph, context: q.action === 'context' ? items.map(x => '[' + x.kbId + '/' + x.releaseId + '/' + x.id + '] ' + x.title + '\n' + x.body).join('\n\n') : null, truncated: selection?selection.coverage.truncated:candidates > items.length, untrustedContent: true };
    if (Buffer.byteLength(JSON.stringify(body)) > resolved.budget.contextBytes)
        throw Error('supply_budget');
    return body;
}
export async function executeSupply(actor: ConsumerActor, value: unknown, pool?: Pool, hooks?: {
    beforeFinal?: () => Promise<void>;
}) {
    const q = invocation(value), c = await actor.resolve(), key = consumerKey(c);
    if (['original', 'feedback', 'trace', 'discover'].includes(q.action))
        throw Error('supply_invalid_action');
    let resolved: Awaited<ReturnType<typeof resolveExecution>> | null = null;
    try {
        const prior = await consumerTx(actor, async (db) => (await db.query('SELECT input_hash,status,manifest_hash FROM karda_kb.supply_execution WHERE request_id=$1', [q.requestId])).rows[0], pool);
        if (prior && prior.status !== 200)
            throw Error('supply_replay_conflict');
        if (prior && prior.input_hash !== fingerprint(q))
            throw Error('supply_replay_conflict');
        resolved = await resolveExecution(actor, q, pool);
        if (prior && prior.manifest_hash !== resolved.hash)
            throw Error('supply_replay_conflict');
        if (q.expectedManifest && q.expectedManifest !== resolved.hash)
            throw Error('supply_manifest_changed');
        const body = resultFor(resolved, q);
        await hooks?.beforeFinal?.();
        const after = await resolveExecution(actor, q, pool);
        if (after.hash !== resolved.hash)
            throw Error('supply_manifest_changed');
        await consumerTx(actor, async (db, current) => {
            if((await consumerConfig(db,current)).hash!==resolved!.manifest.configuration.hash)throw Error('supply_manifest_changed');for(const lib of resolved!.manifest.configuration.libraries){const cfg=await readEffective(db,{tenant:current.tenant?tenantScope(current.home,current.workspace):undefined,personal:consumerKey(current),library:lib.kbId});if(cfg.hash!==lib.hash)throw Error('supply_manifest_changed');}if (current.stamp !== resolved!.manifest.authority || consumerKey(current) !== key)
                throw Error('supply_authorization_changed');
            await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,57))', [key + q.requestId]);
            const previous = (await db.query('SELECT input_hash,manifest_hash FROM karda_kb.supply_execution WHERE request_id=$1', [q.requestId])).rows[0];
            if (previous && (previous.input_hash !== fingerprint(q) || previous.manifest_hash !== resolved!.hash))
                throw Error('supply_replay_conflict');
            await db.query('INSERT INTO karda_kb.supply_execution(id,consumer_key,request_id,input_hash,manifest,manifest_hash,action,status,result_count,output_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,200,$8,$9) ON CONFLICT(consumer_key,request_id) DO NOTHING', [randomUUID(), key, q.requestId, fingerprint(q), JSON.stringify(resolved!.manifest), resolved!.hash, q.action, body.items.length, Buffer.byteLength(JSON.stringify(body))]);
        }, pool);
        return { status: 200, body: { requestId: q.requestId, ...body } };
    }
    catch (e) {
        const f = failure(e);
        await consumerTx(actor, async (db) => { await db.query('INSERT INTO karda_kb.supply_execution(id,consumer_key,request_id,input_hash,manifest,manifest_hash,action,status,result_count,output_bytes,reason_code) VALUES($1,$2,$3,$4,$5,$6,$7,$8,0,0,$9) ON CONFLICT(consumer_key,request_id) DO NOTHING', [randomUUID(), key, q.requestId, fingerprint(q), JSON.stringify(resolved?.manifest ?? {}), resolved?.hash ?? fingerprint({}), q.action, f.status, f.code]); }, pool);
        return { status: f.status, body: { error: f.code, requestId: q.requestId } };
    }
}
export async function supplyOriginal(actor: ConsumerActor, value: unknown, pool?: Pool, objects?: ObjectStore, previewKey?: string) {
    const q = invocation(value);
    if (q.action !== 'original' || !q.kbId || !q.sourceId || !q.releaseId)
        throw Error('supply_invalid_input');
    const initial = await resolveExecution(actor, q, pool);
    const selected = initial.leaves.find(v => v.kbId === q.kbId && v.releaseId === q.releaseId);
    if (!selected)
        throw Error('supply_scope_denied');
    if (selected.private) {
        const c = await actor.resolve();
        if (!c.privateActor)
            throw Error('supply_scope_denied');
        const source = selected.rights.find((r: any) => r.sourceId === q.sourceId);
        if (!source?.capabilities.original)
            throw Error('supply_scope_denied');
        const asset = await scoped(c.privateActor, 'source', q.kbId, async (db) => (await db.query('SELECT asset_id FROM karda_kb.knowledge_source_snapshot WHERE revision_id=$1 AND kb_id=$2', [source.sourceRevision, q.kbId])).rows[0]?.asset_id, pool);
        if (!asset)
            throw Error('supply_not_found');
        let out = await originalSource(c.privateActor, q.kbId, asset, pool, objects);
        if (previewKey !== undefined) {
            const rendered = await visualSource('render', out.mime, out.bytes, previewKey);
            if (!rendered.image)
                throw Error('supply_preview_unavailable');
            out = { bytes: rendered.image, mime: 'image/png', filename: 'preview.png' };
        }
        if ((await resolveExecution(actor, q, pool)).hash !== initial.hash)
            throw Error('supply_manifest_changed');
        await consumerTx(actor, async (db) => { await db.query('INSERT INTO karda_kb.supply_execution(id,consumer_key,request_id,input_hash,manifest,manifest_hash,action,status,result_count,output_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,200,1,$8) ON CONFLICT(consumer_key,request_id) DO NOTHING', [randomUUID(), consumerKey(c), q.requestId, fingerprint(q), JSON.stringify(initial.manifest), initial.hash, 'original', out.bytes.length]); }, pool);
        return out;
    }
    policyGuard(selected, 'original', q.bundleId ?? null, ['original']);
    const meta = await consumerTx(actor, async (db) => (await db.query('SELECT karda_kb.supply_original($1,$2,$3,$4) AS value', [q.kbId, q.releaseId, q.sourceId, q.bundleId ?? null])).rows[0].value, pool);
    if (!meta)
        throw Error('supply_not_found');
    const bytes = await (objects ?? getRawObjectStore()).get(meta.key);
    if (!bytes || sourceHash(bytes) !== meta.hash || bytes.length !== Number(meta.bytes))
        throw Error('supply_object_unavailable');
    let result = { bytes, mime: meta.mime, filename: meta.filename };
    if (previewKey !== undefined) {
        if (previewKey.length > 256)
            throw Error('supply_invalid_input');
        const visual = await visualSource('render', meta.mime, bytes, previewKey);
        if (!visual.image)
            throw Error('supply_preview_unavailable');
        result = { bytes: visual.image, mime: 'image/png', filename: 'preview.png' };
    }
    const after = await resolveExecution(actor, q, pool);
    if (after.hash !== initial.hash)
        throw Error('supply_manifest_changed');
    const allowed = await consumerTx(actor, async (db) => (await db.query('SELECT karda_kb.supply_original($1,$2,$3,$4) AS value', [q.kbId, q.releaseId, q.sourceId, q.bundleId ?? null])).rows[0].value, pool);
    if (fingerprint(meta) !== fingerprint(allowed))
        throw Error('supply_manifest_changed');
    await consumerTx(actor, async (db) => { await db.query('INSERT INTO karda_kb.supply_execution(id,consumer_key,request_id,input_hash,manifest,manifest_hash,action,status,result_count,output_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,200,1,$8) ON CONFLICT(consumer_key,request_id) DO NOTHING', [randomUUID(), consumerKey(await actor.resolve()), q.requestId, fingerprint(q), JSON.stringify(initial.manifest), initial.hash, 'original', result.bytes.length]); }, pool);
    return result;
}
