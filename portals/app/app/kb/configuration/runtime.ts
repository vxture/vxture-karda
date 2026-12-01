import type { PoolClient } from 'pg';
import { effective, type Layer, type Effective } from './contract';
import type { AuthoritySnapshot } from '../core/contract';
import type { Consumer } from '../supply/contract';

export const tenantScope = (space: string, workspace: string | null) => space + ':' + (workspace ?? '');
export async function context(db: PoolClient, c: Record<string, unknown>) { await db.query("SELECT set_config('karda.config_scope',$1,true)", [JSON.stringify(c)]); }
export async function readEffective(db: PoolClient, keys: {
    tenant?: string;
    library?: string;
    personal?: string;
}, operations = false) { if(!operations)await db.query('SELECT pg_advisory_xact_lock_shared(1903240,58)'); const old = (await db.query("SELECT current_setting('karda.config_scope',true) AS value")).rows[0]?.value; try {
    await context(db, { verified: true, product_read: operations, scopes: { tenant: keys.tenant ? [keys.tenant] : [], library: keys.library ? [keys.library] : [] } });
    // A library inherits its resource owner's settings, never the caller's organization.
    if(keys.library){const parent=(await db.query('SELECT karda_kb.config_library_parent($1) AS scope',[keys.library])).rows[0]?.scope;if(!parent)throw Error('config_not_found');await context(db,{verified:true,product_read:operations,scopes:{tenant:[parent],library:[keys.library]}});}
    const layers = (await db.query<Layer>('SELECT level,scope_key,revision,"values" FROM karda_kb.config_profile ORDER BY level,scope_key')).rows;
    return effective(layers.filter(l=>l.level!=='personal'));
}
finally {
    await db.query("SELECT set_config('karda.config_scope',$1,true)", [old || '{}']);
} }
export async function coreConfig(db: PoolClient, s: AuthoritySnapshot, kb?: string) { const owner=kb?(await db.query('SELECT space_id,workspace_id FROM karda_kb.knowledge_base WHERE id=$1 AND deleted_at IS NULL',[kb])).rows[0]:null;if(kb&&!owner)throw Error('config_forbidden');return readEffective(db,{tenant:owner?tenantScope(owner.space_id,owner.workspace_id):tenantScope(s.space,s.workspace),library:kb}); }
export async function consumerConfig(db: PoolClient, c: Consumer) { return readEffective(db, { tenant: c.mode==='workforce'||c.tenant ? tenantScope(c.home, c.workspace) : undefined }); }
export function enabled(c: Effective) { if (!c.values['production.enabled'])
    throw Error('config_production_paused'); }
export function sourceAllowed(c: Effective, mime: string, bytes: number) { if (bytes > c.values['source.maxBytes'] || !c.values['source.formats'].includes(mime))
    throw Error('config_source_restricted'); }
export function supplyAllowed(c: Effective, action: string) { if (!c.values['supply.actions'].includes(action))
    throw Error('supply_scope_denied'); }
export function fence(start: Effective, current: Effective) { for (const [key, d] of Object.entries(current.explain)) {
    if (d.timing !== 'current_fence' || key === 'production.automaticEnabled')
        continue;
    const explicit=current.explain[key].chain.some((c:any)=>['product_force','tenant','library'].includes(c.level));if(!explicit)continue;const before = start.values[key], now = current.values[key];
    if (typeof now === 'number' && (key === 'sync.minIntervalMinutes' ? now > before : now < before) || typeof now === 'boolean' && (key === 'publication.blockWarnings' ? !before && now : before && !now) || Array.isArray(now) && Array.isArray(before) && before.some((v: unknown) => !now.includes(v)))
        throw Error('config_changed');
} }
