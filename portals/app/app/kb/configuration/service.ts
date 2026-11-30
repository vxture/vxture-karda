import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { corePool } from '../core/repository';
import { fingerprint, uuid, text } from '../core/contract';
import { REGISTRY, REGISTRY_VERSION, LEVELS, validate, effective, type Level, type Layer } from './contract';
import { context } from './runtime';
export interface ConfigAuthority {
    subject: string;
    stamp: string;
    productRead: boolean;
    productWrite: boolean;
    scopes: Partial<Record<Level, string[]>>;
    writes: Partial<Record<Level, string[]>>;
}
export interface ConfigActor {
    resolve(): Promise<ConfigAuthority>;
}
async function tx<T>(actor: ConfigActor, work: (db: PoolClient, a: ConfigAuthority) => Promise<T>, pool: Pool = corePool()) { const a = await actor.resolve(); if (!a.subject)
    throw Error('config_unauthenticated'); const db = await pool.connect(); try {
    await db.query('BEGIN');
    await context(db, { verified: true, product_read: a.productRead, product_write: a.productWrite, scopes: a.scopes, writes: a.writes });
    const value = await work(db, a);
    if (fingerprint(a) !== fingerprint(await actor.resolve()))
        throw Error('config_conflict');
    await db.query('COMMIT');
    return value;
}
catch (e) {
    await db.query('ROLLBACK');
    throw e;
}
finally {
    db.release();
} }
function target(a: ConfigAuthority, level: unknown, scope: unknown, write = false) { if (!LEVELS.includes(level as Level) || typeof scope !== 'string' || scope.length > 160)
    throw Error('config_invalid_scope'); const l = level as Level; if (['operations', 'product_default', 'product_force'].includes(l)) {
    if (scope !== 'karda' || !(write ? a.productWrite : a.productRead))
        throw Error('config_forbidden');
}
else if (!(write ? a.writes : a.scopes)[l]?.includes(scope))
    throw Error('config_forbidden'); return { level: l, scope }; }
export async function configurationView(actor: ConfigActor, level: unknown, scope: unknown, pool?: Pool) { return tx(actor, async (db, a) => { const t = target(a, level, scope); const rows = (await db.query<Layer>(`SELECT level,scope_key,revision,"values" FROM karda_kb.config_profile WHERE (level=$1 AND scope_key=$2) OR level IN ('product_default','product_force') OR (level='tenant' AND scope_key=ANY($3::varchar[]))`, [t.level, t.scope, ['personal', 'library'].includes(t.level) ? a.scopes.tenant ?? [] : []])).rows; const own = rows.find(r => r.level === t.level && r.scope_key === t.scope); const selected = rows.filter(r => r === own || r.level === 'product_default' || r.level === 'product_force' || r.level === 'tenant' && ['personal', 'library'].includes(t.level)); const versions = (await db.query('SELECT revision,"values",registry_version,config_hash,created_by,note,restored_from,created_at FROM karda_kb.config_version WHERE level=$1 AND scope_key=$2 ORDER BY revision DESC LIMIT 100', [t.level, t.scope])).rows; return { target: t, revision: own?.revision ?? 0, values: own?.values ?? {}, effective: effective(selected), registry: Object.fromEntries(Object.entries(REGISTRY).filter(([, d]) => d.levels.includes(t.level))), versions, canWrite: ['operations', 'product_default', 'product_force'].includes(t.level) ? a.productWrite : !!a.writes[t.level]?.includes(t.scope), targets: { product: a.productRead, scopes: a.scopes }, notice: 'Only declared consumers are configurable. Source permissions and current authorization always apply.' }; }, pool); }
export async function configurationTargets(actor: ConfigActor) { const a = await actor.resolve(); return { product: a.productRead, scopes: a.scopes }; }
export async function configurationCommand(actor: ConfigActor, input: any, pool?: Pool) { if (!input || Object.keys(input).some(k => !['action', 'level', 'scope', 'values', 'expectedRevision', 'requestId', 'note', 'previewHash', 'restoreRevision'].includes(k)) || !['preview', 'apply'].includes(input.action) || !Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0)
    throw Error('config_invalid_input'); const requestId = uuid(input.requestId), note = text(input.note, 2000); return tx(actor, async (db, a) => { const t = target(a, input.level, input.scope, true); await db.query('SELECT pg_advisory_xact_lock(1903240,58)'); await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,58))', [t.level + ':' + t.scope]); const oldReceipt = (await db.query('SELECT request_hash,revision FROM karda_kb.config_version WHERE created_by=$1 AND request_id=$2', [a.subject, requestId])).rows[0]; const requestHash = fingerprint({ ...input, action: undefined, previewHash: undefined }); if (oldReceipt) {
    if (oldReceipt.request_hash !== requestHash)
        throw Error('config_conflict');
    return { revision: oldReceipt.revision, duplicate: true };
} const old = (await db.query('SELECT revision,"values" FROM karda_kb.config_profile WHERE level=$1 AND scope_key=$2 FOR UPDATE', [t.level, t.scope])).rows[0]; if ((old?.revision ?? 0) !== input.expectedRevision)
    throw Error('config_conflict'); let values: Record<string, any>; if (input.restoreRevision !== undefined) {
    if (input.values !== undefined || !Number.isSafeInteger(input.restoreRevision))
        throw Error('config_invalid_input');
    const v = (await db.query('SELECT "values" FROM karda_kb.config_version WHERE level=$1 AND scope_key=$2 AND revision=$3', [t.level, t.scope, input.restoreRevision])).rows[0];
    if (!v)
        throw Error('config_not_found');
    values = validate(v.values, t.level);
}
else
    values = validate(input.values, t.level); if (fingerprint(old?.values ?? {}) === fingerprint(values))
    throw Error('config_unchanged'); const layers = (await db.query<Layer>('SELECT level,scope_key,revision,"values" FROM karda_kb.config_profile ORDER BY level,scope_key')).rows; const relevant = layers.filter(l => l.level === 'product_default' || l.level === 'product_force' || l.level === t.level && l.scope_key === t.scope || (t.level === 'library' || t.level === 'personal') && l.level === 'tenant' && a.scopes.tenant?.includes(l.scope_key)); const before = effective(relevant), after = effective([...relevant.filter(l => !(l.level === t.level && l.scope_key === t.scope)), { level: t.level, scope_key: t.scope, revision: input.expectedRevision + 1, values }]); const impact = a.productWrite && ['product_default', 'product_force'].includes(t.level) ? (await db.query('SELECT karda_kb.config_impact() AS impact')).rows[0].impact : { scope: t.scope, otherScopesUnchanged: true }; const previewHash = fingerprint({ requestHash, authority: a, registry: REGISTRY_VERSION, layers, impact }); if (input.action === 'preview')
    return { previewHash, impact, before, after, changes: [...new Set([...Object.keys(old?.values ?? {}), ...Object.keys(values)])].filter(k => fingerprint(old?.values?.[k] ?? null) !== fingerprint(values[k] ?? null)).map(key => ({ key, before: old?.values?.[key] ?? null, after: values[key] ?? null })), explanation: 'Overrides remain stored; current constraints are re-evaluated. Aggregate impact does not expose tenant content.' }; if (input.previewHash !== previewHash)
    throw Error('config_conflict'); const revision = input.expectedRevision + 1; await db.query('INSERT INTO karda_kb.config_profile(level,scope_key,revision,"values",updated_by) VALUES($1,$2,$3,$4,$5) ON CONFLICT(level,scope_key) DO UPDATE SET revision=EXCLUDED.revision,"values"=EXCLUDED."values",updated_by=EXCLUDED.updated_by,updated_at=now()', [t.level, t.scope, revision, JSON.stringify(values), a.subject]); await db.query('INSERT INTO karda_kb.config_version(id,level,scope_key,revision,"values",registry_version,config_hash,request_id,request_hash,created_by,note,restored_from) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', [randomUUID(), t.level, t.scope, revision, JSON.stringify(values), REGISTRY_VERSION, fingerprint(values), requestId, requestHash, a.subject, note, input.restoreRevision ?? null]); return { revision }; }, pool); }
