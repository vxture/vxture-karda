import type { Pool } from 'pg';
import type { Actor } from './contract';
import { scoped } from './repository';
import { checkReleaseQualification } from './publication';
export async function releaseCatalog(actor: Actor, pool?: Pool) { return scoped(actor, 'read', undefined, async (db) => { const rows = (await db.query('SELECT k.id,k.name,k.core_revision,t.name AS team,h.state,h.version,h.release_id,r.audience,r.manifest_hash,r.disclosure_id,r.manifest_hash,p.state AS projection_state,p.error_code FROM karda_kb.knowledge_base k LEFT JOIN karda_kb.knowledge_team t ON t.id=k.responsible_team_id LEFT JOIN karda_kb.knowledge_release_head h ON h.kb_id=k.id LEFT JOIN karda_kb.knowledge_release r ON r.id=h.release_id LEFT JOIN karda_kb.knowledge_release_projection p ON p.release_id=r.id WHERE k.deleted_at IS NULL ORDER BY k.updated_at DESC LIMIT 200')).rows; for (const r of rows) {
    r.qualification = 'not_active';
    if (r.state === 'active') {
        try {
            await checkReleaseQualification(db, r.id, r);
            const invalid = (await db.query("SELECT 1 FROM karda_kb.knowledge_release x,jsonb_array_elements(x.manifest->'rights') AS right_item WHERE x.id=$1 AND NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_content c JOIN karda_kb.knowledge_revision s ON s.id=c.head_id WHERE c.id::text=right_item->>'contentId' AND NOT c.archived AND s.validity IN ('current','historical') AND s.rights=right_item->>'rights') LIMIT 1", [r.release_id])).rowCount;
            r.qualification = invalid ? 'source_unavailable' : 'valid';
        }
        catch (e) {
            r.qualification = e instanceof Error ? e.message : 'unavailable';
        }
    }
} return { items: rows }; }, pool); }
