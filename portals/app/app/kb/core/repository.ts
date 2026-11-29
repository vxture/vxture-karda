/** Transaction-local asset scope; actor identity and accounting stay in the home realm. */
import { Pool, type PoolClient } from 'pg';
import { actorKey, assertSame, permitted, fingerprint, type Actor, type AuthoritySnapshot, type Action } from './contract';
let activePool: Pool | undefined;
export function corePool() { return activePool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 5000, statement_timeout: 15000 }); }
export async function closeCorePool() { const p = activePool; activePool = undefined; if (p)
    await p.end(); }
export async function setScope(db: PoolClient, s: AuthoritySnapshot, read: string[], write: string[], create = false) { await db.query("SELECT set_config('karda.core_scope',$1,true)", [JSON.stringify({ space: s.space, home: s.homeSpace ?? s.space, realm: s.realm, subject: s.subject, actor: actorKey(s), workspace: s.workspace, read, write, create, collaborative: s.collaboration ? [s.collaboration.kb] : [], ...(s.collaboration?.contentIds.length ? { content_ids: s.collaboration.contentIds, limited: true } : {}), ...(s.collaboration?.mode === 'contribution' ? { limited: true } : {}) })]); }
export async function scoped<T>(actor: Actor, action: Action, kb: string | undefined, work: (db: PoolClient, s: AuthoritySnapshot) => Promise<T>, pool: Pool = corePool()): Promise<T> {
    const home = await actor.resolve();
    if (!home.subject || !home.space || !['workforce', 'customer'].includes(home.realm) || !(permitted(home, action, kb) || action === 'read' && !kb && home.actions.read.length > 0))
        throw Error('core_forbidden');
    const db = await pool.connect();
    try {
        await db.query('BEGIN');
        await setScope(db, home, home.actions.read, [], action === 'create');
        const grants = (await db.query('SELECT * FROM karda_kb.core_collaboration_access()')).rows;
        const grant = kb ? grants.filter(g=>g.kb_id===kb&&(action==='read'||g.mode==='direct'&&g.actions.includes(action))).sort((a,b)=>Number(b.content_ids.length===0)-Number(a.content_ids.length===0)||Number(b.mode==='direct')-Number(a.mode==='direct')||String(a.team_id).localeCompare(String(b.team_id)))[0] : null;
        let s = home;
        // Home-space authority is tried first. Collaboration never exposes all target-space rows.
        let own = kb ? (await db.query('SELECT id FROM karda_kb.knowledge_base WHERE id=$1 AND space_id=$2 AND deleted_at IS NULL', [kb, home.space])).rows[0] : true;
        if (kb && !own && grant) {
            if (action !== 'read' && (grant.mode === 'contribution' || !grant.actions.includes(action) || grant.content_ids.length && ['review', 'publish', 'production', 'archive'].includes(action)))
                throw Error('core_forbidden');
            s = { ...home, space: grant.space_id, homeSpace: home.space, homeAuthority: fingerprint(home), collaboration: { kb, mode: grant.mode, teamId: grant.team_id, contentIds: grant.content_ids, stamp: grant.stamp }, actions: Object.fromEntries(Object.entries(home.actions).map(([a, ids]) => [a, a === 'read' || grant.mode === 'direct' && grant.actions.includes(a) ? [kb] : []])) as Record<Action, string[]> };
            await setScope(db, s, [kb], action === 'read' ? [] : [kb]);
            own = (await db.query('SELECT id FROM karda_kb.knowledge_base WHERE id=$1 AND deleted_at IS NULL', [kb])).rows[0];
        }
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,54))', [s.space]);
        const rows = (await db.query<{
            id: string;
        }>('SELECT id FROM karda_kb.knowledge_base WHERE space_id=$1 AND deleted_at IS NULL', [s.space])).rows;
        const ids = rows.map(r => r.id), writes = action === 'read' ? [] : ids.filter(id => permitted(s, action, id));
        await setScope(db, s, ids, writes, action === 'create');
        if (kb && !ids.includes(kb))
            throw Error('core_not_found');
        if (kb && !writes.includes(kb) && action !== 'read')
            throw Error('core_forbidden');
        if(kb)await db.query('SELECT karda_kb.core_lock_library_access($1)',[kb]);const value = await work(db, s);
        assertSame(home, await actor.resolve());if(kb)await db.query('SELECT karda_kb.core_lock_library_access($1)',[kb]);
        await setScope(db, home, home.actions.read, [], action === 'create');
        const after = (await db.query('SELECT * FROM karda_kb.core_collaboration_access()')).rows;
        if (s.collaboration && fingerprint(after.find(g => g.kb_id === kb&&g.stamp===grant?.stamp)) !== fingerprint(grant))
            throw Error('core_authority_changed');
        await db.query('COMMIT');
        return value;
    }
    catch (e) {
        await db.query('ROLLBACK');
        throw e;
    }
    finally {
        db.release();
    }
}
export async function audit(db: PoolClient, s: AuthoritySnapshot, kb: string | null, action: string, note: string, payload: unknown) { await db.query('INSERT INTO karda_kb.knowledge_audit(id,space_id,kb_id,actor,action,note,payload) VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6)', [s.space, kb, actorKey(s), action, note, JSON.stringify(payload)]); }
