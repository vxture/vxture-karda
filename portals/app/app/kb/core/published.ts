import type { Pool } from 'pg';
import { scoped } from './repository';
import { readRelease } from './service';
import { uuid, fingerprint, type Actor } from './contract';
import { getAtlasCore } from '../atlas/wiring';
import { AtlasEmbedClient } from '../atlas/embed';
function cosine(a: number[], b: number[]) { if (a.length !== b.length)
    return 0; let dot = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
} return aa && bb ? dot / Math.sqrt(aa * bb) : 0; }
export async function publishedView(actor: Actor, kb: string, query = '', pool?: Pool) {
    const s = await actor.resolve(), head = await scoped(actor, 'read', uuid(kb), async (db) => (await db.query("SELECT release_id FROM karda_kb.knowledge_release_head WHERE kb_id=$1 AND state='active'", [kb])).rows[0], pool);
    if (!head)
        throw Error('core_release_unavailable');
    await readRelease(actor, kb, head.release_id, pool);
    const value = await scoped(actor, 'read', kb, async (db) => { const p = (await db.query("SELECT p.* FROM karda_kb.knowledge_release_projection p JOIN karda_kb.knowledge_release_head h ON h.release_id=p.release_id AND h.state='active' WHERE p.release_id=$1 AND p.state='ready'", [head.release_id])).rows[0]; if (!p)
        throw Error('core_release_changed'); const q = query.trim().slice(0, 256); const hits = q && p.required.fulltext ? (await db.query("SELECT item AS value FROM karda_kb.knowledge_release_projection p, jsonb_array_elements(p.search_data->'items') AS item WHERE p.release_id=$1 AND (to_tsvector('simple',COALESCE(item->>'title','')||' '||COALESCE(item->>'body','')) @@ plainto_tsquery('simple',$2) OR strpos(lower(COALESCE(item->>'title','')||' '||COALESCE(item->>'body','')),lower($2))>0) LIMIT 100", [head.release_id, q])).rows.map(r => r.value) : p.search_data?.items ?? []; return { releaseId: p.release_id, fingerprint: p.fingerprint, graph: p.graph_data, items: hits, required: p.required, search: p.search_data }; }, pool);
    if (query.trim() && value.required.vector) {
        if (s.kind === 'platform')
            throw Error('core_operations_model_accounting_required');
        const core = getAtlasCore();
        if (!core || !s.tenant || !s.workspace)
            throw Error('core_model_unavailable');
        const answer = await new AtlasEmbedClient(core, { context: async () => ({ org: s.tenant!, ws: s.workspace! }), taskId: 'karda:query:' + fingerprint({ kb, release: head.release_id, query }) }).embed([query.slice(0, 256)], value.search.vector?.modelCode ?? null);
        if (answer.modelCode !== value.search.vector?.modelCode)
            throw Error('core_vector_model_changed');
        const base = value.search.items as {
            id: string;
        }[];
        value.items = base.map((x, i) => ({ ...x, score: cosine(answer.vectors[0], value.search.vector.vectors[i] ?? []) })).sort((a, b) => b.score - a.score).slice(0, 50);
    }
    await readRelease(actor, kb, head.release_id, pool);
    const { search, ...publicValue } = value;
    return publicValue;
}
