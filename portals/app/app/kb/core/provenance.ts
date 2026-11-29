import type { PoolClient } from 'pg';
import { actorKey, type AuthoritySnapshot } from './contract';
export async function recordProvenance(db: PoolClient, s: AuthoritySnapshot, kb: string, revision: string, cid: string, extra?: {
    author: string;
    team: string;
    proposal: string;
}) { const row = (await db.query('SELECT responsible_team_id FROM karda_kb.knowledge_base WHERE id=$1', [kb])).rows[0]; const previous = (await db.query('SELECT p.authors FROM karda_kb.knowledge_revision_provenance p JOIN karda_kb.knowledge_revision r ON r.id=p.revision_id WHERE r.kb_id=$1 AND r.content_id=$2', [kb, cid])).rows.flatMap(x => x.authors as string[]); await db.query('INSERT INTO karda_kb.knowledge_revision_provenance(revision_id,space_id,kb_id,team_id,authors,contribution_id,merged_by) VALUES($1,$2,$3,$4,$5,$6,$7)', [revision, s.space, kb, extra?.team ?? s.collaboration?.teamId ?? row.responsible_team_id, JSON.stringify([...new Set([...previous, actorKey(s), ...(extra ? [extra.author] : [])])]), extra?.proposal ?? null, extra ? actorKey(s) : null]); }
export function independent(reviewer: string, authors: string[]) { if (authors.includes(reviewer))
    throw Error('core_independent_review_required'); if (authors.some(a => a.split(':')[0] !== reviewer.split(':')[0]))
    throw Error('core_identity_link_required'); }
