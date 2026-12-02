import {assertVisualDependencies} from './visual';
import {coreChange} from './change-event';
import {reviewDecision} from './review-policy';
import {readEffective} from '../configuration/runtime';
import { recordProvenance, independent } from './provenance';
import { publicationPreview, checkDisclosure, checkReleaseQualification } from './publication';
import { qualityReport } from './quality';
import { enqueue } from './production-store';
import type { Delegator } from './production';
import { platformLimit, validateCapacityLimit } from '../lib/capacity';
/** One domain service for platform and tenant knowledge. */
import { randomUUID } from 'node:crypto';
import type { PoolClient, Pool } from 'pg';
import { actorKey, content, fingerprint, integer, permitted, stableId, text, uuid, type Actor, type AuthoritySnapshot, type Action } from './contract';
import { audit, scoped, setScope } from './repository';
interface Revision {
    id: string;
    content_id: string;
    kind: string;
    title: string;
    body: string;
    uri: string | null;
    rights: string | null;
    validity: string | null;
    source_revision_id: string | null;
    start_offset: number | null;
    end_offset: number | null;
    subject_id: string | null;
    object_id: string | null;
    predicate: string | null;
    content_hash: string;
    created_by: string;
    version: number;
    archived: boolean;
}
async function library(db: PoolClient, id: string) {
    const k = (await db.query('SELECT * FROM karda_kb.knowledge_base WHERE id=$1 AND deleted_at IS NULL', [id])).rows[0];
    if (!k)
        throw Error('core_not_found');
    return k;
}
async function revisions(db: PoolClient, id: string) { return (await db.query<Revision>('SELECT r.*,c.version,c.archived,c.candidate_state FROM karda_kb.knowledge_content c JOIN karda_kb.knowledge_revision r ON r.id=c.head_id AND r.kb_id=c.kb_id AND r.space_id=c.space_id WHERE c.kb_id=$1 AND NOT c.archived ORDER BY c.id', [id])).rows; }
export async function manifest(db: PoolClient, id: string) {
    const k = await library(db, id), allRows = await revisions(db, id), rows = allRows.filter(r => (r as Revision & {
        candidate_state: string;
    }).candidate_state !== 'rejected');
    if (rows.some(r => (r as Revision & {
        candidate_state: string;
    }).candidate_state === 'pending'))
        throw Error('core_pending_candidates');
    if (!rows.length)
        throw Error('core_empty');
    await assertVisualDependencies(db,id,rows);
    const quality = qualityReport(rows as import('./quality').QualityRow[], k.processing_params?.coreSchema);
    const cfg=await readEffective(db,{library:id});if(cfg.values['publication.blockWarnings']&&quality.counts.warnings)throw Error('config_quality_warnings');if (!quality.canSubmit)
        throw Error('core_quality_failed');
    const byRevision = new Map(rows.map(r => [r.id, r])), byContent = new Map(rows.map(r => [r.content_id, r]));
    for (const r of rows) {
        if (r.kind === 'source' && !['current', 'historical'].includes(r.validity ?? ''))
            throw Error('core_source_unavailable');
        if (r.source_revision_id) {
            const source = byRevision.get(r.source_revision_id);
            if (!source || source.kind !== 'source' || !['current', 'historical'].includes(source.validity ?? ''))
                throw Error('core_stale_source');
            if (r.end_offset !== null && r.end_offset > source.body.length)
                throw Error('core_invalid_locator');
        }
        if (r.kind === 'relation' && (!['fact', 'entity'].includes(byContent.get(r.subject_id ?? '')?.kind ?? '') || !['fact', 'entity'].includes(byContent.get(r.object_id ?? '')?.kind ?? '')))
            throw Error('core_invalid_relation');
    }
    const authorRows = (await db.query('SELECT revision_id,authors FROM karda_kb.knowledge_revision_provenance WHERE kb_id=$1 AND revision_id=ANY($2::uuid[])', [id, rows.map(r => r.id)])).rows;
    const authorMap = new Map(authorRows.map(r => [r.revision_id, r.authors]));
    return { schema: 'karda-core-manifest/v2', kb: { id: k.id, name: k.name, description: k.description, schema: k.processing_params?.coreSchema ?? null, projection: { fulltext: k.fulltext_enabled, jena: k.graph_enabled, embeddingModel: k.embedding_model }, rules: [] }, members: rows.map(r => ({ authors: (authorMap.get(r.id) as string[] | undefined) ?? [r.created_by], contentId: r.content_id, revisionId: r.id, kind: r.kind, hash: r.content_hash, author: r.created_by })), rights: rows.filter(r => r.kind === 'source').map(r => ({ contentId: r.content_id, revisionId: r.id, rights: r.rights, validity: r.validity })) };
}
export async function overview(actor: Actor, pool?: Pool) { return scoped(actor, 'read', undefined, async (db, s) => {
 const libraries=(await db.query('SELECT id,name,description,owner_type,owner_sub,workspace_id,core_revision,updated_at FROM karda_kb.knowledge_base WHERE space_id=$1 AND deleted_at IS NULL ORDER BY updated_at DESC LIMIT 200',[s.space])).rows;
 const ids=(await db.query('SELECT id FROM karda_kb.knowledge_base WHERE space_id=$1 AND deleted_at IS NULL',[s.space])).rows.map(k=>k.id),counts=(await db.query("SELECT count(*) FILTER(WHERE state IN ('queued','running'))::int AS processing,count(*) FILTER(WHERE state='paused')::int AS paused,count(*) FILTER(WHERE state='failed')::int AS failed FROM karda_kb.knowledge_production_task WHERE kb_id=ANY($1::uuid[])",[ids])).rows[0];
 const published=Number((await db.query("SELECT count(*)::int AS n FROM karda_kb.knowledge_release_head WHERE kb_id=ANY($1::uuid[]) AND state='active'",[ids])).rows[0].n);
 const attention=(await db.query("SELECT t.id,t.kb_id,k.name,t.state FROM karda_kb.knowledge_production_task t JOIN karda_kb.knowledge_base k ON k.id=t.kb_id WHERE t.kb_id=ANY($1::uuid[]) AND t.state IN ('paused','failed') ORDER BY t.updated_at DESC LIMIT 8",[ids])).rows;
 return {scope:{kind:s.kind,tenant:s.tenant,workspace:s.workspace},libraries,counts:{libraries:ids.length,...counts,published},librariesTruncated:ids.length>libraries.length,attention,canCreate:permitted(s,'create'),collaborations:(await db.query('SELECT * FROM karda_kb.core_collaboration_access()')).rows.filter((g,i,all)=>all.findIndex(x=>x.kb_id===g.kb_id)===i).map(g=>({id:g.kb_id,mode:g.mode,restricted:g.content_ids.length>0}))};},pool);}
export async function detail(actor: Actor, id: string, pool?: Pool) { return scoped(actor, 'read', uuid(id), async (db, s) => { const k = await library(db, id); const contents = await revisions(db, id); const history = (await db.query('SELECT id,content_id,kind,title,content_hash,created_by,created_at FROM karda_kb.knowledge_revision WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 500', [id])).rows; return { library: k, quality: qualityReport(contents as import('./quality').QualityRow[], k.processing_params?.coreSchema), publication: !s.collaboration ? { licenses: (await db.query('SELECT * FROM karda_kb.knowledge_source_license WHERE kb_id=$1', [id])).rows, disclosures: (await db.query('SELECT * FROM karda_kb.knowledge_disclosure WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 100', [id])).rows } : null, limited: !!s.collaboration?.contentIds.length || s.collaboration?.mode === 'contribution', team: (await db.query('SELECT id,name,state FROM karda_kb.knowledge_team WHERE id=$1', [k.responsible_team_id])).rows[0] ?? null, contents, history, reviews: (await db.query('SELECT * FROM karda_kb.knowledge_review WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 100', [id])).rows, releases: (await db.query('SELECT id,manifest_hash,audience,created_by,created_at FROM karda_kb.knowledge_release WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 100', [id])).rows, head: (await db.query('SELECT * FROM karda_kb.knowledge_release_head WHERE kb_id=$1', [id])).rows[0] ?? null, ownerConfirmationAllowed: s.productOwner===true&&!s.collaboration&&s.kind==='platform', actions: Object.keys(s.actions).filter(a => permitted(s, a as Action, id)), audit: (await db.query('SELECT actor,action,note,created_at FROM karda_kb.knowledge_audit WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 100', [id])).rows }; }, pool); }
const ACTIONS: Record<string, Action> = { create: 'create', rename: 'archive', archive: 'archive', save: 'edit', archiveContent: 'edit', submit: 'edit', approve: 'review', reject: 'review', publish: 'publish', withdraw: 'publish' };
export async function execute(actor: Actor, c: Record<string, unknown>, pool?: Pool, delegate?: Delegator) {
    const action = text(c.action, 32), id = uuid(c.id), requestId = uuid(c.requestId), note = text(c.note, 2000), required = (action === 'save' || action === 'archiveContent') && c.kind === 'source' ? 'source' : ACTIONS[action];
    if (!required)
        throw Error('core_invalid_action');
    const fp = fingerprint(c);
    return scoped(actor, required, action === 'create' ? undefined : id, async (db, s) => {
        const receipt = (await db.query('SELECT fingerprint,result FROM karda_kb.knowledge_command_receipt WHERE space_id=$1 AND realm=$2 AND subject=$3 AND request_id=$4', [s.space, s.realm, s.subject, requestId])).rows[0];
        if (receipt) {
            if (receipt.fingerprint !== fp)
                throw Error('core_idempotency_conflict');
            return receipt.result;
        }
        let result: Record<string, unknown> = { id };
        if (action === 'create') {
            if (s.kind === 'tenant') {
                if (!s.workspace)
                    throw Error('core_scope_required');
                const limit = validateCapacityLimit(await platformLimit(s.workspace, 'kb.max'));
                await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', ['karda:capacity:kb.max:' + s.workspace]);
                const n = Number((await db.query('SELECT karda_kb.core_workspace_library_count() AS n')).rows[0].n);
                if (limit !== -1 && n >= limit)
                    throw Error('capacity_exceeded');
            }
            const name = text(c.name, 255), team = stableId(s.space + ':team:' + (s.workspace ?? 'operations'));
            await db.query('INSERT INTO karda_kb.knowledge_space(id,kind,tenant_ref) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [s.space, s.kind, s.tenant]);
            await db.query('INSERT INTO karda_kb.knowledge_team(id,space_id,name,workspace_ref) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING', [team, s.space, s.kind === 'platform' ? '产品运营团队' : '租户团队 ' + s.workspace, s.workspace]);
            await db.query("INSERT INTO karda_kb.knowledge_membership(space_id,team_id,realm,subject,duty) VALUES($1,$2,$3,$4,'manager') ON CONFLICT DO NOTHING", [s.space, team, s.realm, s.subject]);
            await db.query('INSERT INTO karda_kb.knowledge_base(id,workspace_id,space_id,responsible_team_id,owner_type,owner_sub,name,description) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [id, s.workspace, s.space, team, s.kind === 'platform' ? 'platform' : c.private === true ? 'user' : 'tenant', c.private === true && s.kind === 'tenant' ? s.subject : null, name, typeof c.description === 'string' ? c.description.slice(0, 4000) : '']);
            const ids = (await db.query<{
                id: string;
            }>('SELECT id FROM karda_kb.knowledge_base WHERE space_id=$1 AND deleted_at IS NULL', [s.space])).rows.map(r => r.id);
            await setScope(db, s, [...ids, id], [id], true);
        }
        else {
            const k = await library(db, id);
            if (k.core_revision !== integer(c.expectedRevision))
                throw Error('core_conflict');
            if (action === 'rename')
                await db.query('UPDATE karda_kb.knowledge_base SET name=$2,description=$3 WHERE id=$1', [id, text(c.name, 255), typeof c.description === 'string' ? c.description.slice(0, 4000) : k.description]);
            else if (action === 'archive') {
                await db.query('UPDATE karda_kb.knowledge_base SET deleted_at=now() WHERE id=$1', [id]);
                await db.query("UPDATE karda_kb.knowledge_release_head SET state='withdrawn',version=version+1 WHERE kb_id=$1", [id]);
            }
            else if (action === 'save') {
                const x = content(c), cid = uuid(c.contentId), old = (await db.query('SELECT * FROM karda_kb.knowledge_content WHERE id=$1 AND kb_id=$2 FOR UPDATE', [cid, id])).rows[0];
                if (old && (old.kind !== x.kind || old.version !== integer(c.expectedContentVersion)))
                    throw Error('core_conflict');
                if (!old && integer(c.expectedContentVersion) !== 0)
                    throw Error('core_conflict');
                if (x.sourceRevisionId) {
                    const source = (await db.query("SELECT r.* FROM karda_kb.knowledge_revision r JOIN karda_kb.knowledge_content c ON c.head_id=r.id AND c.kb_id=r.kb_id WHERE r.id=$1 AND r.kb_id=$2 AND r.kind='source' AND NOT c.archived", [x.sourceRevisionId, id])).rows[0];
                    if (!source || !['current', 'historical'].includes(source.validity))
                        throw Error('core_stale_source');
                    if (x.endOffset !== null && x.endOffset > source.body.length)
                        throw Error('core_invalid_locator');
                }
                if (x.kind === 'relation') {
                    const targets = (await db.query("SELECT id FROM karda_kb.knowledge_content WHERE kb_id=$1 AND id=ANY($2::uuid[]) AND kind IN ('fact','entity') AND NOT archived", [id, [x.subjectId, x.objectId]])).rows;
                    if (new Set(targets.map(r => r.id)).size !== new Set([x.subjectId, x.objectId]).size)
                        throw Error('core_invalid_relation');
                }
                if (!old)
                    await db.query('INSERT INTO karda_kb.knowledge_content(id,space_id,kb_id,kind,created_by) VALUES($1,$2,$3,$4,$5)', [cid, s.space, id, x.kind, actorKey(s)]);
                const rid = randomUUID();
                await db.query('INSERT INTO karda_kb.knowledge_revision(id,space_id,kb_id,content_id,kind,title,body,uri,rights,validity,source_revision_id,start_offset,end_offset,subject_id,object_id,predicate,content_hash,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)', [rid, s.space, id, cid, x.kind, x.title, x.body, x.uri, x.rights, x.validity, x.sourceRevisionId, x.startOffset, x.endOffset, x.subjectId, x.objectId, x.predicate, fingerprint(x), actorKey(s)]);
                await db.query('UPDATE karda_kb.knowledge_content SET head_id=$2,version=version+1,archived=false WHERE id=$1', [cid, rid]);
                await recordProvenance(db, s, id, rid, cid);
                result = { id, contentId: cid, revisionId: rid };
                if (x.kind === 'source' && ['withdrawn', 'unknown'].includes(x.validity ?? ''))
                    await db.query("UPDATE karda_kb.knowledge_release_head SET state='withdrawn',version=version+1 WHERE kb_id=$1", [id]);
            }
            else if (action === 'archiveContent') {
                const cid = uuid(c.contentId), old = (await db.query('SELECT kind,version FROM karda_kb.knowledge_content WHERE id=$1 AND kb_id=$2 FOR UPDATE', [cid, id])).rows[0];
                if (!old || old.version !== integer(c.expectedContentVersion))
                    throw Error('core_conflict');
                if (!permitted(s, old.kind === 'source' ? 'source' : 'edit', id))
                    throw Error('core_forbidden');
                await db.query('UPDATE karda_kb.knowledge_content SET archived=true,version=version+1 WHERE id=$1', [cid]);
                if (old.kind === 'source')
                    await db.query("UPDATE karda_kb.knowledge_release_head SET state='withdrawn',version=version+1 WHERE kb_id=$1", [id]);
            }
            else if (action === 'submit') {
                if (s.collaboration?.contentIds.length)
                    throw Error('core_full_scope_required');
                const m = await manifest(db, id), rid = randomUUID();
                await db.query("INSERT INTO karda_kb.knowledge_review(id,space_id,kb_id,manifest_hash,manifest,state,submitted_by,note) VALUES($1,$2,$3,$4,$5,'submitted',$6,$7)", [rid, s.space, id, fingerprint(m), JSON.stringify(m), actorKey(s), note]);
                result = { id, reviewId: rid };
            }
            else if (action === 'approve' || action === 'reject') {
                const r = (await db.query('SELECT * FROM karda_kb.knowledge_review WHERE id=$1 AND kb_id=$2 FOR UPDATE', [uuid(c.reviewId), id])).rows[0];
                if (!r || r.state !== 'submitted')
                    throw Error('core_review_required');
                const m = await manifest(db, id);
                if (r.manifest_hash !== fingerprint(m))
                    throw Error('core_stale_review');
                if (action === 'approve')
                    Object.assign(result,reviewDecision(s,[r.submitted_by,...m.members.flatMap(v=>v.authors)],c.ownerConfirm));
                await db.query('UPDATE karda_kb.knowledge_review SET state=$2,reviewed_by=$3 WHERE id=$1', [r.id, action === 'approve' ? 'approved' : 'rejected', actorKey(s)]);
            }
            else if (action === 'publish') {
                const r = (await db.query('SELECT * FROM karda_kb.knowledge_review WHERE id=$1 AND kb_id=$2 FOR SHARE', [uuid(c.reviewId), id])).rows[0], m = await manifest(db, id);
                if (!r || r.state !== 'approved' || r.manifest_hash !== fingerprint(m))
                    throw Error('core_review_required');
                const release = randomUUID(), audience = c.audience === 'platform_all' ? 'platform_all' : 'private';
                const disclosure = audience === 'platform_all' ? await checkDisclosure(db, id, String(c.disclosureId), m) : null;
                await db.query('INSERT INTO karda_kb.knowledge_release(id,space_id,kb_id,review_id,manifest_hash,manifest,audience,created_by,disclosure_id,public_payload) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [release, s.space, id, r.id, fingerprint(m), JSON.stringify(m), audience, actorKey(s), disclosure?.id ?? null, disclosure ? JSON.stringify(disclosure.payload) : null]);
                for (const member of m.members)
                    await db.query('INSERT INTO karda_kb.knowledge_release_member(space_id,kb_id,release_id,revision_id) VALUES($1,$2,$3,$4)', [s.space, id, release, member.revisionId]);
                const head = (await db.query('SELECT version FROM karda_kb.knowledge_release_head WHERE kb_id=$1 FOR UPDATE', [id])).rows[0];
                const required = { schema: k.processing_params?.coreSchema ?? null, fulltext: k.fulltext_enabled, jena: k.graph_enabled, vector: !!k.embedding_model, model: k.embedding_model };
                await db.query("INSERT INTO karda_kb.knowledge_release_projection(space_id,kb_id,release_id,state,required,expected_head_version) VALUES($1,$2,$3,'staged',$4,$5)", [s.space, id, release, JSON.stringify(required), head?.version ?? 0]);
                const task = await enqueue(db, s, id, 'project', 'project:' + release, { releaseId: release }, {}, delegate ? tid => delegate(tid, id) : undefined);
                result = { id, releaseId: release, taskId: task, state: 'staged' };
            }
            else if (action === 'withdraw') {
                await db.query("UPDATE karda_kb.knowledge_release_head SET state='withdrawn',version=version+1 WHERE kb_id=$1", [id]);
            }
            await db.query('UPDATE karda_kb.knowledge_base SET core_revision=core_revision+1,updated_at=now() WHERE id=$1', [id]);
        }
        if(['withdraw','archive'].includes(action))await coreChange(db,s,id,'library.visibility_changed',requestId,{state:action==='archive'?'archived':'withdrawn'});
        if(['save','archiveContent'].includes(action)&&c.kind==='source')await coreChange(db,s,id,'source.invalidated',requestId,{contentId:c.contentId});
        await audit(db, s, id, action, note, { requestId, ...result });
        await db.query('INSERT INTO karda_kb.knowledge_command_receipt(space_id,realm,subject,request_id,fingerprint,result) VALUES($1,$2,$3,$4,$5,$6)', [s.space, s.realm, s.subject, requestId, fp, JSON.stringify(result)]);
        return result;
    }, pool);
}
export async function readRelease(actor: Actor, id: string, release: string, pool?: Pool) {
    return scoped(actor, 'read', uuid(id), async (db) => {
        const k = await library(db, id);
        const h = (await db.query("SELECT * FROM karda_kb.knowledge_release_head WHERE kb_id=$1 AND state='active'", [id])).rows[0];
        if (!h)
            throw Error('core_release_unavailable');
        const r = (await db.query('SELECT * FROM karda_kb.knowledge_release WHERE kb_id=$1 AND id=$2', [id, uuid(release)])).rows[0];
        if (!r)
            throw Error('core_not_found');
        const p = (await db.query("SELECT state FROM karda_kb.knowledge_release_projection WHERE release_id=$1", [r.id])).rows[0];
        if (!p || p.state !== 'ready')
            throw Error('core_release_unavailable');
        await checkReleaseQualification(db, id, r);
        const sources = (await revisions(db, id)).filter(x => x.kind === 'source');
        for (const right of r.manifest.rights) {
            const current = sources.find(x => x.content_id === right.contentId);
            if (!current || !['current', 'historical'].includes(current.validity ?? '') || current.rights !== right.rights)
                throw Error('core_source_unavailable');
        }
        return { library: { id: k.id, name: k.name }, release: r, contents: (await db.query('SELECT r.* FROM karda_kb.knowledge_release_member m JOIN karda_kb.knowledge_revision r ON r.id=m.revision_id AND r.kb_id=m.kb_id AND r.space_id=m.space_id WHERE m.release_id=$1 ORDER BY r.content_id', [r.id])).rows };
    }, pool);
}
export async function readRevision(actor: Actor, id: string, revision: string, pool?: Pool) {
    return scoped(actor, 'read', uuid(id), async (db) => {
        await library(db, id);
        const row = (await db.query('SELECT * FROM karda_kb.knowledge_revision WHERE kb_id=$1 AND id=$2', [id, uuid(revision)])).rows[0];
        if (!row)
            throw Error('core_not_found');
        return { revision: row };
    }, pool);
}
