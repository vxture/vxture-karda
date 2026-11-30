import {coreConfig,enabled} from '../configuration/runtime';
import {recordProvenance} from './provenance';
import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { actorKey, content, fingerprint, type AuthoritySnapshot, type InputContent } from './contract';
export interface ProductionTask {
    id: string;
    space_id: string;
    kb_id: string;
    kind: 'parse' | 'scan' | 'process' | 'project' | 'visual' | 'ocr' | 'capability';
    source_id: string | null;
    source_revision_id: string | null;
    asset_id: string | null;
    connection_id: string | null;
    release_id: string | null;
    state: string;
    revision: number;
    attempt: number;
    lease_id: string | null;
    lease_until: Date | null;
    input: Record<string, unknown>;
    checkpoint: Record<string, unknown>;
    actor_realm: string;
    actor_subject: string;
    delegation_cipher: string | null;
}
export async function currentSource(db: PoolClient, kb: string, cid: string) { const row = (await db.query("SELECT r.*,c.version,c.archived FROM karda_kb.knowledge_content c JOIN karda_kb.knowledge_revision r ON r.id=c.head_id AND r.kb_id=c.kb_id WHERE c.kb_id=$1 AND c.id=$2 AND c.kind='source' AND NOT c.archived", [kb, cid])).rows[0]; if (!row)
    throw Error('core_source_unavailable'); return row; }
export async function putRevision(db: PoolClient, s: AuthoritySnapshot, kb: string, cid: string, value: Record<string, unknown>, expected: number, pending = false,provenance?:{author:string;team:string;proposal:string}) {
    const x = content(value), old = (await db.query('SELECT kind,version FROM karda_kb.knowledge_content WHERE kb_id=$1 AND id=$2 FOR UPDATE', [kb, cid])).rows[0];
    if (old && (old.kind !== x.kind || old.version !== expected) || !old && expected !== 0)
        throw Error('core_conflict');
    if (x.sourceRevisionId) {
        const r = (await db.query("SELECT r.* FROM karda_kb.knowledge_revision r JOIN karda_kb.knowledge_content c ON c.head_id=r.id AND c.kb_id=r.kb_id WHERE r.id=$1 AND r.kb_id=$2 AND r.kind='source' AND NOT c.archived", [x.sourceRevisionId, kb])).rows[0];
        if (!r || !['current', 'historical'].includes(r.validity) || x.endOffset !== null && x.endOffset > r.body.length)
            throw Error('core_stale_source');
    }
    if (!old)
        await db.query('INSERT INTO karda_kb.knowledge_content(id,space_id,kb_id,kind,created_by,candidate_state) VALUES($1,$2,$3,$4,$5,$6)', [cid, s.space, kb, x.kind, actorKey(s), pending ? 'pending' : 'accepted']);
    const rid = randomUUID();
    await db.query('INSERT INTO karda_kb.knowledge_revision(id,space_id,kb_id,content_id,kind,title,body,uri,rights,validity,source_revision_id,start_offset,end_offset,subject_id,object_id,predicate,content_hash,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)', [rid, s.space, kb, cid, x.kind, x.title, x.body, x.uri, x.rights, x.validity, x.sourceRevisionId, x.startOffset, x.endOffset, x.subjectId, x.objectId, x.predicate, fingerprint(x), actorKey(s)]);
    await db.query('UPDATE karda_kb.knowledge_content SET head_id=$2,version=version+1,archived=false,candidate_state=$3 WHERE id=$1', [cid, rid, pending ? 'pending' : 'accepted']);
    await db.query('UPDATE karda_kb.knowledge_base SET core_revision=core_revision+1,updated_at=now() WHERE id=$1', [kb]);
    if (x.kind === 'source' && ['unknown', 'withdrawn'].includes(x.validity ?? ''))
        await db.query("UPDATE karda_kb.knowledge_release_head SET state='withdrawn',version=version+1 WHERE kb_id=$1", [kb]);
    await recordProvenance(db,s,kb,rid,cid,provenance);return { contentId: cid, revisionId: rid };
}
export async function enqueue(db: PoolClient, s: AuthoritySnapshot, kb: string, kind: ProductionTask['kind'], key: string, refs: {
    sourceId?: string;
    revisionId?: string;
    assetId?: string;
    connectionId?: string;
    releaseId?: string;
}, input: Record<string, unknown>, delegate?: (id: string) => string) { const config=await coreConfig(db,s,kb);enabled(config);input={...input,effectiveConfig:config};const id = randomUUID(); const r = await db.query('INSERT INTO karda_kb.knowledge_production_task(id,space_id,kb_id,kind,source_id,source_revision_id,asset_id,connection_id,release_id,state,dedup_key,actor_realm,actor_subject,input,delegation_cipher) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) ON CONFLICT(kb_id,dedup_key) DO NOTHING RETURNING id', [id, s.space, kb, kind, refs.sourceId ?? null, refs.revisionId ?? null, refs.assetId ?? null, refs.connectionId ?? null, refs.releaseId ?? null, 'queued', key, s.realm, s.subject, JSON.stringify(input), delegate?.(id) ?? null]); return r.rows[0]?.id ?? (await db.query('SELECT id FROM karda_kb.knowledge_production_task WHERE kb_id=$1 AND dedup_key=$2', [kb, key])).rows[0].id as string; }
export async function event(db: PoolClient, s: AuthoritySnapshot, kb: string, task: string, step: string, state: string, note: string, payload: unknown = {}) { await db.query('INSERT INTO karda_kb.knowledge_task_event(id,space_id,kb_id,task_id,step,state,note,payload) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [randomUUID(), s.space, kb, task, step, state, note, JSON.stringify(payload)]); }
