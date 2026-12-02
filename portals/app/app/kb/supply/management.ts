import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { scoped, audit } from '../core/repository';
import { actorKey, fingerprint, integer, permitted, text, uuid, type Actor } from '../core/contract';
import { previousCommand, saveCommand } from '../core/command-receipt';
import { independent } from '../core/provenance';
import { bundleConfig, ACTIONS, consumerKey, type ConsumerActor, type Invocation } from './contract';
import { consumerTx } from './repository';
import { resolveExecution } from './resolve';
async function rawBrowse(actor: ConsumerActor, pool?: Pool) { return consumerTx(actor, async (db) => ({ bundles: (await db.query("SELECT b.*,v.config,v.config_hash FROM karda_kb.supply_bundle b LEFT JOIN karda_kb.supply_bundle_version v ON v.id=b.active_version ORDER BY b.created_at DESC LIMIT 200")).rows, versions: (await db.query('SELECT id,bundle_id,version,config,config_hash FROM karda_kb.supply_bundle_version ORDER BY created_at DESC LIMIT 300')).rows, preferences:{revision:0,config:{},next:'/configuration'}, calls: (await db.query('SELECT id,request_id,action,manifest_hash,manifest,status,result_count,output_bytes,reason_code,created_at FROM karda_kb.supply_execution ORDER BY created_at DESC LIMIT 100')).rows, mappings: (await db.query('SELECT * FROM karda_kb.supply_entity_mapping ORDER BY created_at DESC LIMIT 100')).rows }), pool); }
export async function consumerCommand(actor: ConsumerActor, c: any, pool?: Pool) {
    return consumerTx(actor, async (db, s) => {
        if (c.action === 'preferenceSave')throw Error('supply_configuration_changed');
        if (c.action === 'feedback') {
            const call = (await db.query('SELECT id FROM karda_kb.supply_execution WHERE id=$1', [uuid(c.executionId)])).rows[0];
            if (!call || !['useful', 'incorrect', 'missing'].includes(c.rating))
                throw Error('supply_not_found');
            const feedbackId=randomUUID();
            await db.query('INSERT INTO karda_kb.supply_feedback(id,consumer_key,execution_id,rating,note) VALUES($1,$2,$3,$4,$5)', [feedbackId, consumerKey(s), call.id, c.rating, text(c.note, 2000)]);
            await db.query('SELECT karda_kb.supply_deliver_feedback($1)',[feedbackId]);
            return { saved: true, feedbackId }; 
        }
        throw Error('supply_invalid_action');
    }, pool);
}
export async function manageCommand(actor: Actor, consumer: ConsumerActor, c: any, pool?: Pool) {
    const action = text(c.action, 40), id = uuid(c.id), note = text(c.note, 2000);
    let config: any = null;
    if (['bundleSave', 'bundleActivate'].includes(action)) {
        if (action === 'bundleActivate') {
            config = await consumerTx(consumer, async (db) => {
                const v = (await db.query('SELECT config FROM karda_kb.supply_bundle_version WHERE id=$1 AND bundle_id=$2', [uuid(c.versionId), id])).rows[0];
                if (!v)
                    throw Error('supply_not_found');
                return bundleConfig(v.config);
            }, pool);
            await resolveExecution(consumer, { requestId: uuid(c.requestId), action: config.actions[0], refs: config.refs, query: '', topK: config.topK, fields: [] }, pool);
        }
        if (action === 'bundleSave') {
            config = bundleConfig(c.config);
            if (config.refs.some((r: any) => r.kind === 'bundle' && r.id === id))
                throw Error('supply_cycle');
            await resolveExecution(consumer, { requestId: uuid(c.requestId), action: config.actions[0], refs: config.refs, query: '', topK: config.topK, fields: [] }, pool);
        }
    }
    if (['mappingSubmit', 'mappingApprove'].includes(action)) {
        const mapping = action === 'mappingSubmit' ? { bundle_id: c.bundleId, left_ref: c.left, right_ref: c.right } : await consumerTx(consumer, async (db) => (await db.query('SELECT bundle_id,left_ref,right_ref FROM karda_kb.supply_entity_mapping WHERE id=$1', [id])).rows[0], pool);
        if (!mapping)
            throw Error('supply_not_found');
        const resolved = await resolveExecution(consumer, { requestId: uuid(c.requestId), action: 'graph', bundleId: uuid(mapping.bundle_id), refs: [], query: '', topK: 100, fields: [] }, pool);
        for (const r of [mapping.left_ref, mapping.right_ref])
            if (!resolved.leaves.some(v => v.kbId === r.kbId && v.releaseId === r.releaseId && v.payload.items.some((x: any) => x.id === r.contentId && x.kind === 'entity')))
                throw Error('supply_invalid_mapping');
    }
    if (config) {
        const check = async (ref: any, path: string[], depth: number): Promise<void> => {
            if (depth > 4)
                throw Error('supply_depth');
            if (ref.kind !== 'bundle')
                return;
            if (ref.id === id || path.includes(ref.id))
                throw Error('supply_cycle');
            const cfg = await consumerTx(consumer, async (db) => {
                const v = (await db.query('SELECT v.config FROM karda_kb.supply_bundle b JOIN karda_kb.supply_bundle_version v ON v.id=COALESCE($2,b.active_version) WHERE b.id=$1', [ref.id, ref.mode === 'fixed' ? ref.version : null])).rows[0];
                if (!v)
                    throw Error('supply_not_found');
                return bundleConfig(v.config);
            }, pool);
            for (const child of cfg.refs)
                await check(child, [...path, ref.id], depth + 1);
        };
        for (const ref of config.refs)
            await check(ref, [], 1);
    }
    if (['policySave', 'policyStop'].includes(action))
        return scoped(actor, 'publish', uuid(c.kbId), async (db, s) => {
            if (s.collaboration || !permitted(s, 'archive', c.kbId))
                throw Error('supply_scope_denied');
            const old = await previousCommand(db, s, c);
            if (old)
                return old;
            if (action === 'policySave') {
                if (!['all', 'tenant', 'subject', 'product'].includes(c.selectorKind) || !Array.isArray(c.actions) || !Array.isArray(c.fields) || !c.actions.length && !c.fields.length || c.actions.some((a: any) => !ACTIONS.includes(a)) || c.fields.some((f: any) => !['body', 'title', 'sourceLink', 'original', 'export', 'excerpt', 'fullText'].includes(f)))
                    throw Error('supply_invalid_policy');
                const starts = new Date(c.startsAt ?? Date.now()), expires = c.expiresAt ? new Date(c.expiresAt) : null;
                if (!Number.isFinite(starts.getTime()) || expires && (!Number.isFinite(expires.getTime()) || expires <= starts))
                    throw Error('supply_invalid_expiry');
                await db.query('INSERT INTO karda_kb.supply_policy(id,space_id,kb_id,selector_kind,selector_value,actions,fields,service_id,starts_at,expires_at,reason,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', [id, s.space, uuid(c.kbId), c.selectorKind, c.selectorKind === 'all' ? '*' : text(c.selectorValue, 160), JSON.stringify(c.actions), JSON.stringify(c.fields), c.serviceId ? uuid(c.serviceId) : null, starts, expires, note, actorKey(s)]);
            }
            else {
                const r = await db.query("UPDATE karda_kb.supply_policy SET state='stopped',revision=revision+1 WHERE id=$1 AND kb_id=$2 AND revision=$3 RETURNING id", [id, c.kbId, integer(c.expectedRevision)]);
                if (!r.rowCount)
                    throw Error('supply_conflict');
            }
            await audit(db, s, c.kbId, action, note, { id });
            const result = { id };
            await saveCommand(db, s, c, result);
            return result;
        }, pool);
    return scoped(actor, 'create', undefined, async (db, s) => {
        const receipt = await previousCommand(db, s, c);
        if (receipt)
            return receipt;
        await db.query('INSERT INTO karda_kb.knowledge_space(id,kind,tenant_ref) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [s.space, s.kind, s.tenant]);
        let result: any = { id };
        if(['bundleSave','bundleActivate','bundleStop'].includes(action)){const existing=(await db.query('SELECT space_id,workspace_id FROM karda_kb.supply_bundle WHERE id=$1',[id])).rows[0];if(!existing&&action!=='bundleSave'||existing&&(existing.space_id!==s.space||existing.workspace_id!==s.workspace))throw Error('supply_scope_denied');}
        if (action === 'bundleSave') {
            const old = (await db.query('SELECT * FROM karda_kb.supply_bundle WHERE id=$1 FOR UPDATE', [id])).rows[0];
            if ((old?.revision ?? 0) !== integer(c.expectedRevision))
                throw Error('supply_conflict');
            if (!old) {
                if (!['service', 'collection'].includes(c.kind))
                    throw Error('supply_invalid_config');
                await db.query('INSERT INTO karda_kb.supply_bundle(id,space_id,workspace_id,kind,created_by) VALUES($1,$2,$3,$4,$5)', [id, s.space, s.workspace, c.kind, actorKey(s)]);
            }
            else
                await db.query('UPDATE karda_kb.supply_bundle SET revision=revision+1 WHERE id=$1', [id]);
            const next = (await db.query('SELECT COALESCE(max(version),0)+1 AS n FROM karda_kb.supply_bundle_version WHERE bundle_id=$1', [id])).rows[0].n, version = randomUUID();
            await db.query('INSERT INTO karda_kb.supply_bundle_version(id,bundle_id,space_id,version,config,config_hash,created_by,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8)', [version, id, s.space, next, JSON.stringify(config), fingerprint(config), actorKey(s), note]);
            result.versionId = version;
        }
        else if (action === 'bundleActivate' || action === 'bundleStop') {
            const b = (await db.query('SELECT * FROM karda_kb.supply_bundle WHERE id=$1 FOR UPDATE', [id])).rows[0];
            if (!b || b.revision !== integer(c.expectedRevision) || !permitted(s, 'publish'))
                throw Error('supply_conflict');
            if (action === 'bundleActivate') {
                const v = (await db.query('SELECT * FROM karda_kb.supply_bundle_version WHERE id=$1 AND bundle_id=$2', [uuid(c.versionId), id])).rows[0];
                if (!v)
                    throw Error('supply_not_found');
                if(!(s.productOwner===true&&c.ownerConfirm===true))independent(actorKey(s), [v.created_by]);result.reviewMode=s.productOwner===true&&c.ownerConfirm===true?'owner_confirmation':'independent_review';
                await db.query('UPDATE karda_kb.supply_bundle_version SET approved_by=COALESCE(approved_by,$2),approved_at=COALESCE(approved_at,now()) WHERE id=$1', [v.id, actorKey(s)]);
                result.versionId = v.id;
                await db.query("UPDATE karda_kb.supply_bundle SET active_version=$2,state='active',revision=revision+1 WHERE id=$1", [id, v.id]);
            }
            else
                await db.query("UPDATE karda_kb.supply_bundle SET state='stopped',revision=revision+1 WHERE id=$1", [id]);
        }
        else if (action === 'mappingSubmit') {
            const bundle = uuid(c.bundleId), b = (await db.query('SELECT id FROM karda_kb.supply_bundle WHERE id=$1', [bundle])).rows[0];
            if (!b)
                throw Error('supply_not_found');
            for (const ref of [c.left, c.right]) {
                uuid(ref.kbId);
                uuid(ref.releaseId);
                uuid(ref.contentId);
            }
            await db.query("INSERT INTO karda_kb.supply_entity_mapping(id,space_id,bundle_id,left_ref,right_ref,state,submitted_by,expires_at,note) VALUES($1,$2,$3,$4,$5,'submitted',$6,$7,$8)", [id, s.space, bundle, JSON.stringify(c.left), JSON.stringify(c.right), actorKey(s), c.expiresAt ? new Date(c.expiresAt) : null, note]);
        }
        else if (['mappingApprove', 'mappingReject', 'mappingRevoke'].includes(action)) {
            if (!permitted(s, action === 'mappingRevoke' ? 'publish' : 'review'))
                throw Error('supply_scope_denied');
            const m = (await db.query('SELECT * FROM karda_kb.supply_entity_mapping WHERE id=$1 FOR UPDATE', [id])).rows[0];
            if (!m || action !== 'mappingRevoke' && m.state !== 'submitted')
                throw Error('supply_conflict');
            if (action === 'mappingApprove')
                if(!(s.productOwner===true&&c.ownerConfirm===true))independent(actorKey(s), [m.submitted_by]);
            await db.query('UPDATE karda_kb.supply_entity_mapping SET state=$2,reviewed_by=$3 WHERE id=$1', [id, action === 'mappingApprove' ? 'approved' : action === 'mappingReject' ? 'rejected' : 'revoked', actorKey(s)]);
        }
        else
            throw Error('supply_invalid_action');
        await audit(db, s, null, action, note, result);
        await saveCommand(db, s, c, result);
        return result;
    }, pool);
}
export async function browse(actor: ConsumerActor, pool?: Pool) {
    const c = await actor.resolve(), raw = await rawBrowse(actor, pool), safe: any[] = [];
    for (const b of raw.bundles) {
        const own = b.space_id === c.home && (b.workspace_id === c.workspace);
        if (!own) {
            if (!b.config || b.config.audience !== 'platform_all')
                continue;
            try {
                await resolveExecution(actor, { requestId: randomUUID(), action: b.config.actions[0], bundleId: b.id, query: '', refs: [], topK: 1, fields: [] }, pool);
            }
            catch {
                continue;
            }
        }
        const maintenance={edit:own&&c.manage===true,activate:own&&c.manage===true,stop:own&&c.manage===true};
        safe.push(own ? {...b,maintenance} : { id: b.id, kind: b.kind, state: b.state, revision: b.revision, active_version: b.active_version, config: b.config, config_hash: b.config_hash,maintenance });
    }
    const ids = new Set(safe.map(b => b.id));
    return { ...raw, bundles: safe, versions: raw.versions.filter(v => ids.has(v.bundle_id) && safe.some(b => b.id === v.bundle_id && (b.space_id === c.home || b.active_version === v.id))), mappings: raw.mappings.filter(m => ids.has(m.bundle_id)) };
}

/** Policy creation applies only to libraries owned by this exact team scope. */
export async function policyLibraries(actor: Actor, pool?: Pool) {
    return scoped(actor, 'read', undefined, async (db, s) => (await db.query(
        'SELECT id,name FROM karda_kb.knowledge_base WHERE space_id=$1 AND workspace_id IS NOT DISTINCT FROM $2 AND deleted_at IS NULL',
        [s.space, s.workspace]
    )).rows.filter(k => permitted(s, 'archive', k.id) && permitted(s, 'publish', k.id)), pool);
}
