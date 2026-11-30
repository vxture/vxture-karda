import {consumerConfig,supplyAllowed,readEffective,tenantScope} from '../configuration/runtime';
import type { Pool, PoolClient } from 'pg';
import { readRelease } from '../core/service';
import { fingerprint } from '../core/contract';
import { consumerTx } from './repository';
import { bundleConfig, consumerKey, type ConsumerActor, type Invocation, type Ref, type SupplyAction } from './contract';
export function policyGuard(snapshot: any, action: SupplyAction, service: string | null, fields: string[] = []) {
    const policies = snapshot.policies.filter((p: any) => snapshot.policyScoped || !p.serviceId || p.serviceId === service);
    if (policies.some((p: any) => p.actions.includes(action) || p.actions.includes('discover') || p.fields.some((f: string) => fields.includes(f))))
        throw Error('supply_scope_denied');
    return policies;
}
export async function catalog(actor:ConsumerActor,pool?:Pool){return consumerTx(actor,async(db,c)=>{const cfg=await consumerConfig(db,c);supplyAllowed(cfg,'discover');const rows=(await db.query('SELECT karda_kb.supply_catalog() AS value')).rows.map(x=>x.value);const items:any[]=[];for(const v of rows){if(cfg.scopeDenied||cfg.values['supply.kbIds'].length&&!cfg.values['supply.kbIds'].includes(v.kbId))continue;try{policyGuard(v,'discover',null);const library=await readEffective(db,{tenant:c.tenant?tenantScope(c.home,c.workspace):undefined,personal:consumerKey(c),library:v.kbId});supplyAllowed(library,'discover');items.push({id:v.kbId,releaseId:v.releaseId,hash:v.hash,...v.payload.library});}catch(e){if(!(e instanceof Error)||e.message!=='supply_scope_denied')throw e;}}return{items,defaultOpen:true,limit:1000,truncated:rows.length>=1000};},pool);}
export async function resolveExecution(actor: ConsumerActor, q: Invocation, pool?: Pool) {
    const c = await actor.resolve();
    const configuration=await consumerTx(actor,async(db)=>consumerConfig(db,c),pool);supplyAllowed(configuration,q.action);if(configuration.scopeDenied)throw Error('supply_preference_scope_denied');const preference={revision:0,config:{kbIds:configuration.values['supply.kbIds'],topK:configuration.values['supply.topK'],contextBytes:configuration.values['supply.contextBytes'],defaultService:configuration.values['supply.defaultService']}};
    const libraryConfigurations:any[]=[];const leaves: any[] = [], bundles: any[] = [], seen = new Set<string>();
    let budget = { topK: q.topK, contextBytes: 262144 };
    const visit = async (ref: Ref, stack: string[], publicParent = false): Promise<void> => {
        if (stack.length > configuration.values['supply.maxDepth'])
            throw Error('supply_depth');
        if (publicParent && ref.visibility !== 'public')
            throw Error('supply_private_composition');
        if (ref.kind === 'bundle') {
            if (stack.includes(ref.id))
                throw Error('supply_cycle');
            const value = await consumerTx(actor, async (db) => {
                const b = (await db.query('SELECT * FROM karda_kb.supply_bundle WHERE id=$1 AND state=$2', [ref.id, 'active'])).rows[0];
                if (!b)
                    throw Error('supply_not_found');
                const v = (await db.query('SELECT * FROM karda_kb.supply_bundle_version WHERE bundle_id=$1 AND id=$2', [b.id, ref.mode === 'fixed' ? ref.version : b.active_version])).rows[0];
                if (!v)
                    throw Error('supply_not_found');
                return { bundle: b, version: v };
            }, pool);
            const cfg = bundleConfig(value.version.config);
            if (cfg.audience === 'private' && (ref.visibility === 'public' || value.bundle.space_id !== c.home || value.bundle.workspace_id !== c.workspace || c.mode === 'service'))
                throw Error('supply_scope_denied');
            if (publicParent && cfg.audience !== 'platform_all')
                throw Error('supply_private_composition');
            if (!cfg.actions.includes(q.action))
                throw Error('supply_scope_denied');
            budget = { topK: Math.min(budget.topK, cfg.topK), contextBytes: Math.min(budget.contextBytes, cfg.contextBytes) };
            bundles.push({ id: ref.id, version: value.version.id, hash: value.version.config_hash, revision: value.bundle.revision, intent: ref.mode });
            for (const child of cfg.refs)
                await visit(child, [...stack, ref.id], publicParent || cfg.audience === 'platform_all');
            return;
        }
        if (seen.has(ref.id))
            throw Error('supply_duplicate_ref');
        seen.add(ref.id);
        if (seen.size > configuration.values['supply.maxLibraries'])
            throw Error('supply_budget');
        if (preference.config.kbIds?.length && !preference.config.kbIds.includes(ref.id))
            throw Error('supply_preference_scope_denied');
        let v: any;
        if (ref.visibility === 'public') {
            v = await consumerTx(actor, async (db) => (await db.query('SELECT karda_kb.supply_current($1,$2) AS value', [ref.id, ref.mode === 'fixed' ? ref.version : null])).rows[0].value, pool);
            if (!v)
                throw Error('supply_not_found');
            const scopes = [...new Set([...(q.bundleId ? [q.bundleId] : []), ...stack])];
            policyGuard(v, q.action, null, q.fields);
            for (const scope of scopes)
                policyGuard(v, q.action, scope, q.fields);
            v = { ...v, policies: v.policies.filter((p: any) => !p.serviceId || scopes.includes(p.serviceId)), policyScoped: true };
        }
        else {
            if (!c.privateActor || !c.workspace || c.mode === 'service')
                throw Error('supply_scope_denied');
            let release = ref.version;
            if (ref.mode === 'follow') {
                const { detail } = await import('../core/service');
                const d = await detail(c.privateActor, ref.id, pool);
                release = d.head?.release_id;
            }
            if (!release)
                throw Error('supply_not_found');
            const privateAuthority = await c.privateActor.resolve();
            if (q.action === 'export' && !privateAuthority.exportAllowed)
                throw Error('supply_scope_denied');
            const read = await readRelease(c.privateActor, ref.id, release, pool);
            v = { kbId: ref.id, releaseId: read.release.id, hash: read.release.manifest_hash, payload: { library: read.library, items: read.contents.map((r: any) => ({ id: r.content_id, kind: r.kind, title: r.title, body: r.body, sourceId: read.contents.find((s: any) => s.id === r.source_revision_id)?.content_id, ...(r.kind === 'relation' ? { subjectId: r.subject_id, objectId: r.object_id, predicate: r.predicate } : {}) })) }, citations: read.release.manifest.members, rights: read.release.manifest.rights.map((r: any) => ({ ...r, sourceId: r.contentId, sourceRevision: r.revisionId, capabilities: { original: (privateAuthority.actions.source ?? []).some((id: string) => id === '*' || id === ref.id), export: !!privateAuthority.exportAllowed } })), policies: [], schema: read.release.manifest.kb.schema, rules: read.release.manifest.kb.rules, private: true };
        }
        const libConfig=await consumerTx(actor,async(db)=>readEffective(db,{tenant:c.tenant?tenantScope(c.home,c.workspace):undefined,personal:consumerKey(c),library:ref.id}),pool);supplyAllowed(libConfig,q.action);if(stack.length>libConfig.values['supply.maxDepth'])throw Error('supply_depth');if(libConfig.scopeDenied)throw Error('supply_preference_scope_denied');budget.topK=Math.min(budget.topK,libConfig.values['supply.topK']);budget.contextBytes=Math.min(budget.contextBytes,libConfig.values['supply.contextBytes']);libraryConfigurations.push({kbId:ref.id,hash:libConfig.hash,revisions:libConfig.revisions,maxLibraries:libConfig.values['supply.maxLibraries'],maxNodes:libConfig.values['graph.maxNodes']});leaves.push({ ...v, intent: ref.mode });
    };
    if (!q.bundleId && !q.refs.length && preference.config.defaultService)
        q = { ...q, bundleId: preference.config.defaultService };
    const refs = q.bundleId ? [{ kind: 'bundle', id: q.bundleId, mode: 'follow', version: null, visibility: 'private' } as Ref] : q.refs;
    if (!refs.length)
        throw Error('supply_scope_required');
    for (const ref of refs)
        await visit(ref, []);
    if(libraryConfigurations.some(v=>seen.size>v.maxLibraries))throw Error('supply_budget');budget.topK = Math.min(budget.topK, preference.config.topK ?? 100);
    budget.contextBytes = Math.min(budget.contextBytes, preference.config.contextBytes ?? 262144);
    const mappingRows = await consumerTx(actor, async (db) => (await db.query("SELECT id,bundle_id,left_ref,right_ref,expires_at FROM karda_kb.supply_entity_mapping WHERE bundle_id=ANY($1::uuid[]) AND state='approved' AND (expires_at IS NULL OR expires_at>now()) ORDER BY id", [bundles.map(b => b.id)])).rows, pool);
    const mappings = mappingRows.map((m: any) => ({ ...m, expires_at: m.expires_at?.toISOString() ?? null })).filter((m: any) => [m.left_ref, m.right_ref].every(r => leaves.some(v => v.kbId === r.kbId && v.releaseId === r.releaseId && v.payload.items.some((x: any) => x.id === r.contentId && x.kind === 'entity'))));
    const manifest = { schema: 'karda-execution/v1', consumer: consumerKey(c), authority: c.stamp, action: q.action, refs: leaves.map(v => ({ kbId: v.kbId, releaseId: v.releaseId, hash: v.hash, headId: v.intent === 'follow' ? v.headId : null, headVersion: v.intent === 'follow' ? v.headVersion : null, intent: v.intent, rights: v.rights, policies: v.policies, schema: v.schema, rules: v.rules, private: !!v.private })), bundles, budget, configuration:{libraries:libraryConfigurations,schema:configuration.schema,hash:configuration.hash,revisions:configuration.revisions,graph:{maxNodes:Math.min(configuration.values['graph.maxNodes'],...libraryConfigurations.map(v=>v.maxNodes)),layout:configuration.values['graph.layout']}}, preferenceRevision: preference.revision, mappings };
    return { manifest, hash: fingerprint(manifest), leaves, budget, mappings };
}
