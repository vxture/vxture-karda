import {capabilityInput} from './operations-runos';
import {coreConfig,sourceAllowed,enabled} from '../configuration/runtime';
import { validateOntology } from '../semantic/projection';
/** Unified sources and persistent production commands. No realm-specific backend. */
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { scoped, audit } from './repository';
import { actorKey, fingerprint, integer, permitted, stableId, text, uuid, type Actor, type AuthoritySnapshot } from './contract';
import { putRevision, enqueue, currentSource, type ProductionTask } from './production-store';
import { config as connectorConfig, initial } from '../connectors/automatic/contract';
import { getRawObjectStore, type ObjectStore } from '../storage/objectstore';
import {prepareStorage,admitStorage,queueAdmission,flushStorage} from './storage';
import type {GaugeTransport} from '../storage/gauge';
import { sourceHash } from '../processing/source-snapshot';
export type Delegator = (taskId: string, kbId: string) => string;
export async function productionView(actor: Actor, kb: string, pool?: Pool, focusTask?:string) {
    return scoped(actor, 'read', uuid(kb), async (db,s) => {if(s.collaboration?.contentIds.length||s.collaboration?.mode==='contribution')throw Error('core_full_scope_required');return ({
        history: { assertions: (await db.query('SELECT id,kind,subject,statement,verification_state FROM karda_kb.assertion WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 200', [kb])).rows, entities: (await db.query('SELECT id,name,kind,aliases FROM karda_kb.entity WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 200', [kb])).rows, evidence: (await db.query('SELECT e.id,e.assertion_id,e.supports_id,e.stance,s.document_id,s.document_version,s.start_offset,s.end_offset,s.excerpt FROM karda_kb.evidence e JOIN karda_kb.assertion a ON a.id=e.assertion_id LEFT JOIN karda_kb.span s ON s.id=e.span_id WHERE a.kb_id=$1 ORDER BY e.created_at DESC LIMIT 200', [kb])).rows },
        tasks: (await db.query('SELECT id,kind,source_id,source_revision_id,asset_id,connection_id,release_id,state,revision,attempt,lease_until,result,error_code,created_at,updated_at FROM karda_kb.knowledge_production_task WHERE kb_id=$1 ORDER BY (id=$2::uuid) DESC NULLS LAST,created_at DESC LIMIT 200', [kb,focusTask?uuid(focusTask):null])).rows,
        connections: (await db.query('SELECT id,config,rights,state,revision,cursor,last_result,next_due,credential_cipher IS NOT NULL AS has_credential FROM karda_kb.knowledge_source_connection WHERE kb_id=$1 ORDER BY created_at DESC', [kb])).rows,
        snapshots: (await db.query('SELECT revision_id,parser_version,locators,visual,asset_id FROM karda_kb.knowledge_source_snapshot WHERE kb_id=$1', [kb])).rows,
        assets: (await db.query('SELECT id,source_id,mime,filename,byte_size::int,binary_hash FROM karda_kb.knowledge_source_asset WHERE kb_id=$1', [kb])).rows,
        projections: (await db.query('SELECT release_id,state,required,error_code FROM karda_kb.knowledge_release_projection WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 100', [kb])).rows,
        events: (await db.query('SELECT task_id,step,state,note,payload,created_at FROM karda_kb.knowledge_task_event WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 300', [kb])).rows
    });}, pool);
}
export async function uploadSource(actor: Actor, kb: string, input: {
    title: string;
    filename: string;
    mime: string;
    rights: string;
    validity: string;
    uri: string;
    bytes: Buffer;
    requestId: string;
}, delegate?: Delegator, pool?: Pool, objects?: ObjectStore, gauge?:GaugeTransport) {
    uuid(kb);
    uuid(input.requestId);
    if (!input.bytes.length || input.bytes.length > 8 * 1024 * 1024)
        throw Error('core_source_budget');
    const s = await actor.resolve();
    if (!permitted(s, 'source', kb))
        throw Error('core_forbidden');
    const hash = sourceHash(input.bytes), source = stableId(kb + ':upload:' + input.requestId), asset = stableId(source + ':asset:' + hash);
    const store = objects ?? getRawObjectStore();
    const ownership=await scoped(actor,'source',kb,async db=>(await db.query('SELECT workspace_id,owner_type,space_id FROM karda_kb.knowledge_base WHERE id=$1',[kb])).rows[0],pool);
    const workspace=ownership.workspace_id,admission=await prepareStorage(workspace,pool,gauge,ownership.owner_type==='platform'&&ownership.space_id==='6b617264-6100-4000-8000-000000000001');
    // Reserve durable metadata before external PUT; uncertain writes remain counted.
    const reserved = await scoped(actor, 'source', kb, async (db, current) => {
        sourceAllowed(await coreConfig(db,current,kb),input.mime,input.bytes.length);const exists = (await db.query('SELECT id,binary_hash FROM karda_kb.knowledge_source_asset WHERE id=$1 AND kb_id=$2', [asset, kb])).rows[0];
        if (exists) {
            if (exists.binary_hash !== hash)
                throw Error('core_idempotency_conflict');
            return { already: true,space:current.space };
        }
        await admitStorage(db,admission,input.bytes.length);
        await putRevision(db, current, kb, source, { kind: 'source', title: text(input.title, 512), body: 'Source awaits parsing', uri: input.uri, rights: text(input.rights, 4000), validity: 'unknown' }, 0);
        const key = current.space + '/' + kb + '_' + asset + '/' + hash.slice(0, 2) + '/' + hash;
        await db.query('INSERT INTO karda_kb.knowledge_source_asset(id,space_id,kb_id,source_id,mime,filename,object_key,byte_size,binary_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)', [asset, current.space, kb, source, text(input.mime, 128), text(input.filename, 255), key, input.bytes.length, hash]);
        await queueAdmission(db,admission);
        return { already: false,space:current.space };
    }, pool);
    await flushStorage(admission,pool);
    const stored = await store.put(reserved.space, kb + '_' + asset, input.bytes);
    if (stored.key!==reserved.space+'/'+kb+'_'+asset+'/'+hash.slice(0,2)+'/'+hash || stored.contentHash !== hash || stored.sizeBytes !== input.bytes.length)
        throw Error('core_object_mismatch');
    return scoped(actor, 'source', kb, async (db, current) => { sourceAllowed(await coreConfig(db,current,kb),input.mime,input.bytes.length);const row = await currentSource(db, kb, source); const task = await enqueue(db, current, kb, 'parse', 'parse:' + asset, { sourceId: source, revisionId: row.id, assetId: asset }, { title: input.title, rights: input.rights, validity: input.validity, uri: input.uri }, delegate ? id => delegate(id, kb) : undefined); await audit(db, current, kb, 'source_upload', 'Retain source and enqueue parser', { asset, task, hash }); return { id: kb, sourceId: source, assetId: asset, taskId: task, reused: reserved.already }; }, pool);
}
export async function productionCommand(actor: Actor, c: Record<string, unknown>, delegate?: Delegator, pool?: Pool, sealSecret?: (id: string, secret: string) => string) {
    const kb = uuid(c.id), action = text(c.action, 32), taskKind = action === 'taskControl' ? await scoped(actor, 'read', kb, async (db) => (await db.query('SELECT kind FROM karda_kb.knowledge_production_task WHERE id=$1 AND kb_id=$2', [uuid(c.taskId), kb])).rows[0]?.kind, pool) : null, required = taskKind === 'project' ? 'publish' : ['connectionSave', 'connectionState', 'sync'].includes(action) ? 'source' : ['candidate', 'candidateBatch', 'resolveConflict'].includes(action) ? 'edit' : 'production';
    return scoped(actor, required, kb, async (db, s) => {
        const note = text(c.note, 2000);
        let result: Record<string, unknown> = { id: kb };
        if(action==='capability'){
 if(s.kind!=='platform'||s.collaboration||!permitted(s,'source',kb)||!permitted(s,'edit',kb))throw Error('core_forbidden');
 const input=capabilityInput(c),key='capability:'+uuid(c.requestId);enabled(await coreConfig(db,s,kb));const prior=(await db.query('SELECT input FROM karda_kb.knowledge_production_task WHERE kb_id=$1 AND dedup_key=$2',[kb,key])).rows[0];if(prior&&fingerprint(capabilityInput(prior.input))!==fingerprint(input))throw Error('core_idempotency_conflict');result.taskId=await enqueue(db,s,kb,'capability',key,{}, {...input},delegate?id=>delegate(id,kb):undefined);
 }
 else if (action === 'connectionSave') {
            const cfg = connectorConfig(c.config), policy=await coreConfig(db,s,kb);if(cfg.intervalMinutes<policy.values['sync.minIntervalMinutes'])throw Error('config_sync_interval');const id = uuid(c.connectionId), rights = text(c.rights, 4000);
            const previous = (await db.query('SELECT revision,rights,config,credential_cipher IS NOT NULL AS has_credential FROM karda_kb.knowledge_source_connection WHERE id=$1 AND kb_id=$2 FOR UPDATE', [id, kb])).rows[0];
            if ((previous?.revision ?? 0) !== integer(c.expectedRevision))
                throw Error('core_conflict');
            let cipher: string | null = null;
            if (cfg.auth !== 'none') {
                if (typeof c.secret === 'string' && c.secret) {
                    if (!sealSecret)
                        throw Error('core_credential_unavailable');
                    cipher = sealSecret(id, text(c.secret, 4000));
                }
                else if (!previous?.has_credential || previous.config.auth!==cfg.auth)
                    throw Error('core_credential_required');
            }
            await db.query("INSERT INTO karda_kb.knowledge_source_connection(id,space_id,kb_id,config,rights,credential_cipher,state,created_by) VALUES($1,$2,$3,$4,$5,$6,'active',$7) ON CONFLICT(id) DO UPDATE SET config=EXCLUDED.config,rights=EXCLUDED.rights,credential_cipher=CASE WHEN $8 THEN NULL ELSE COALESCE(EXCLUDED.credential_cipher,knowledge_source_connection.credential_cipher) END,revision=knowledge_source_connection.revision+1,cursor=CASE WHEN $9 THEN NULL ELSE knowledge_source_connection.cursor END,heads=CASE WHEN $9 THEN '[]'::jsonb ELSE knowledge_source_connection.heads END", [id, s.space, kb, JSON.stringify(cfg), rights, cipher, actorKey(s), cfg.auth === 'none', !!previous&&fingerprint({...previous.config,name:undefined,intervalMinutes:undefined})!==fingerprint({...cfg,name:undefined,intervalMinutes:undefined})]);
            if (previous && previous.rights !== rights)
                await db.query("UPDATE karda_kb.knowledge_release_head SET state='withdrawn',version=version+1 WHERE kb_id=$1", [kb]);
            result.connectionId = id;
        }
        else if (action === 'connectionState') {
            const r = await db.query('UPDATE karda_kb.knowledge_source_connection SET state=$3,revision=revision+1 WHERE id=$1 AND kb_id=$2 AND revision=$4 RETURNING id', [uuid(c.connectionId), kb, c.state === 'active' ? 'active' : 'paused', integer(c.expectedRevision)]);
            if (!r.rowCount)
                throw Error('core_conflict');
        }
        else if (action === 'sync') {
            const connection = (await db.query('SELECT * FROM karda_kb.knowledge_source_connection WHERE id=$1 AND kb_id=$2', [uuid(c.connectionId), kb])).rows[0];
            if (!connection || connection.state !== 'active')
                throw Error('core_connection_inactive');
            const policy=await coreConfig(db,s,kb);enabled(policy);if(connection.last_result&&connection.next_due&&connection.next_due>new Date())throw Error('config_sync_not_due');await db.query("UPDATE karda_kb.knowledge_source_connection SET next_due=now()+($2::int*interval '1 minute') WHERE id=$1", [connection.id,Math.max(connection.config.intervalMinutes,policy.values['sync.minIntervalMinutes'])]);
            if ((await db.query("SELECT id FROM karda_kb.knowledge_production_task WHERE connection_id=$1 AND state IN ('queued','running')", [connection.id])).rowCount)
                throw Error('core_task_busy');
            const key = 'scan:' + connection.id + ':' + uuid(c.requestId);
            result.taskId = await enqueue(db, s, kb, 'scan', key, { connectionId: connection.id }, { connectionRevision: connection.revision, initial: initial(connection.config, connection.cursor, c.full !== false) }, delegate ? id => delegate(id, kb) : undefined);
        }
        else if (action === 'resolveConflict') {
            if (!Array.isArray(c.contentIds) || c.contentIds.length < 2 || c.contentIds.length > 50)
                throw Error('core_invalid_input');
            const ids = c.contentIds.map(uuid);
            const rows = (await db.query('SELECT c.id,c.head_id FROM karda_kb.knowledge_content c WHERE kb_id=$1 AND id=ANY($2::uuid[])', [kb, ids])).rows;
            if (rows.length !== ids.length)
                throw Error('core_not_found');
            await audit(db, s, kb, 'conflict_resolution', note, { decision: 'keep_distinct', members: rows });
        }
        else if (action === 'candidateBatch') {
            if (!['accepted', 'rejected'].includes(String(c.state)) || !Array.isArray(c.items) || c.items.length < 1 || c.items.length > 500) throw Error('core_invalid_input');
            const items = c.items.map(item => {
                if (!item || typeof item !== 'object') throw Error('core_invalid_input');
                const v = item as Record<string, unknown>;
                return { id: uuid(v.contentId), version: integer(v.expectedContentVersion) };
            }).sort((a,b) => a.id.localeCompare(b.id));
            if (new Set(items.map(i => i.id)).size !== items.length) throw Error('core_invalid_input');
            const rows = (await db.query('SELECT id,kind,version,candidate_state FROM karda_kb.knowledge_content WHERE kb_id=$1 AND id=ANY($2::uuid[]) ORDER BY id FOR UPDATE', [kb, items.map(i => i.id)])).rows;
            if (rows.length !== items.length) throw Error('core_not_found');
            for (const item of items) {
                const row = rows.find(r => r.id === item.id)!;
                if (row.kind === 'source') throw Error('core_invalid_candidate');
                if (row.version !== item.version || row.candidate_state !== 'pending') throw Error('core_conflict');
            }
            for (const item of items) await db.query('UPDATE karda_kb.knowledge_content SET candidate_state=$3,version=version+1 WHERE kb_id=$1 AND id=$2', [kb, item.id, c.state]);
            await db.query('UPDATE karda_kb.knowledge_base SET core_revision=core_revision+1 WHERE id=$1', [kb]);
            result = { id: kb, state: c.state, candidates: items };
        }
        else if (action === 'candidate') {
            const kind = (await db.query('SELECT kind FROM karda_kb.knowledge_content WHERE id=$1 AND kb_id=$2', [uuid(c.contentId), kb])).rows[0]?.kind;
            if (!kind || kind === 'source')
                throw Error('core_invalid_candidate');
            const state = String(c.state);
            if (!['accepted', 'rejected'].includes(state))
                throw Error('core_invalid_input');
            const r = await db.query('UPDATE karda_kb.knowledge_content SET candidate_state=$4,version=version+1 WHERE kb_id=$1 AND id=$2 AND version=$3 RETURNING id', [kb, uuid(c.contentId), integer(c.expectedContentVersion), state]);
            if (!r.rowCount)
                throw Error('core_conflict');
            await db.query('UPDATE karda_kb.knowledge_base SET core_revision=core_revision+1 WHERE id=$1', [kb]);
        }
        else if (['process', 'visual', 'ocr'].includes(action)) {
            if (!permitted(s, 'edit', kb))
                throw Error('core_forbidden');
            const source = await currentSource(db, kb, uuid(c.sourceId));
            let validity=source.validity;
            const snapshot = (await db.query('SELECT asset_id FROM karda_kb.knowledge_source_snapshot WHERE revision_id=$1', [source.id])).rows[0];
            // A scan has no native snapshot. Recover only its exact retained upload,
            // including the validity explicitly confirmed at upload, never client text.
            const retained=action==='ocr'&&!snapshot?.asset_id?(await db.query("SELECT t.asset_id,t.input FROM karda_kb.knowledge_production_task t JOIN karda_kb.knowledge_source_asset a ON a.id=t.asset_id AND a.kb_id=t.kb_id AND a.source_id=t.source_id WHERE t.kb_id=$1 AND t.source_id=$2 AND t.source_revision_id=$3 AND t.kind='parse' ORDER BY t.created_at DESC LIMIT 1",[kb,source.content_id,source.id])).rows[0]:null;
            if(retained&&validity==='unknown')validity=String(retained.input.validity??'unknown');
            if (!['current', 'historical'].includes(validity))throw Error('core_source_unavailable');
            const assetId=snapshot?.asset_id??retained?.asset_id;
            if(action==='ocr'&&!assetId)throw Error('core_ocr_pdf_required');
            result.taskId = await enqueue(db, s, kb, action as ProductionTask['kind'], action + ':' + source.id + ':' + (c.modelExtraction === true ? 'model' : 'native-articles-v2'), { sourceId: source.content_id, revisionId: source.id, ...(assetId ? { assetId } : {}) }, { validity, model: typeof c.model === 'string' ? c.model : '', mode: c.modelExtraction === true ? 'model' : 'native' }, delegate ? id => delegate(id, kb) : undefined);
        }
        else if (action === 'projectionPolicy') {
            if (!permitted(s, 'archive', kb))
                throw Error('core_forbidden');
            if (c.schema !== undefined) {
                validateOntology(c.schema as import('../semantic/contracts').OntologySchema);
                await db.query("UPDATE karda_kb.knowledge_base SET processing_params=jsonb_set(processing_params,'{coreSchema}',$2::jsonb) WHERE id=$1", [kb, JSON.stringify(c.schema)]);
            }
            await db.query('UPDATE karda_kb.knowledge_base SET fulltext_enabled=$2,graph_enabled=$3,embedding_model=$4,core_revision=core_revision+1 WHERE id=$1', [kb, c.fulltext !== false, c.graph === true, typeof c.embeddingModel === 'string' && c.embeddingModel.trim() ? text(c.embeddingModel, 128) : null]);
        }
        else if (action === 'taskControl') {
            const task = (await db.query('SELECT * FROM karda_kb.knowledge_production_task WHERE id=$1 AND kb_id=$2 FOR UPDATE', [uuid(c.taskId), kb])).rows[0];
            if (!task || task.revision !== integer(c.expectedRevision))
                throw Error('core_conflict');
            const op = String(c.operation);
            if (!['pause', 'cancel', 'retry', 'resume'].includes(op) || task.state === 'done')
                throw Error('core_invalid_state');
            const state = op === 'pause' ? 'paused' : op === 'cancel' ? 'cancelled' : 'queued';
            await db.query("UPDATE karda_kb.knowledge_production_task SET state=$2::varchar,revision=revision+1,attempt=CASE WHEN $2::varchar='queued' THEN 0 ELSE attempt END,lease_id=NULL,lease_until=NULL,error_code=NULL,next_attempt=now(),checkpoint=CASE WHEN $2::varchar='queued' AND kind='scan' AND state IN ('failed','paused') THEN '{}'::jsonb ELSE checkpoint END,delegation_cipher=$3 WHERE id=$1", [task.id, state, state === 'queued' && delegate ? delegate(task.id, kb) : null]);
        }
        else
            throw Error('core_invalid_action');
        await audit(db, s, kb, action, note, { ...result, taskId: c.taskId ?? null });
        return result;
    }, pool);
}
export async function originalSource(actor: Actor, kb: string, asset: string, pool?: Pool, objects?: ObjectStore) { const meta = await scoped(actor, 'source', uuid(kb), async (db) => (await db.query('SELECT * FROM karda_kb.knowledge_source_asset WHERE id=$1 AND kb_id=$2', [uuid(asset), kb])).rows[0], pool); if (!meta)
    throw Error('core_not_found'); const bytes = await (objects ?? getRawObjectStore()).get(meta.object_key); if (!bytes || sourceHash(bytes) !== meta.binary_hash)
    throw Error('core_object_unavailable'); await scoped(actor, 'source', kb, async (db) => { if (!(await db.query('SELECT id FROM karda_kb.knowledge_source_asset WHERE id=$1', [asset])).rowCount)
    throw Error('core_not_found'); }, pool); return { bytes, mime: meta.mime, filename: meta.filename }; }
