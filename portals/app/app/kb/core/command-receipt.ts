import type { PoolClient } from 'pg';
import { fingerprint, uuid, type AuthoritySnapshot } from './contract';
export async function previousCommand(db: PoolClient, s: AuthoritySnapshot, c: Record<string, unknown>) { const r = (await db.query('SELECT fingerprint,result FROM karda_kb.knowledge_command_receipt WHERE space_id=$1 AND realm=$2 AND subject=$3 AND request_id=$4', [s.space, s.realm, s.subject, uuid(c.requestId)])).rows[0]; if (r && r.fingerprint !== fingerprint(c))
    throw Error('core_idempotency_conflict'); return r?.result; }
export async function saveCommand(db: PoolClient, s: AuthoritySnapshot, c: Record<string, unknown>, result: unknown) { await db.query('INSERT INTO karda_kb.knowledge_command_receipt(space_id,realm,subject,request_id,fingerprint,result) VALUES($1,$2,$3,$4,$5,$6)', [s.space, s.realm, s.subject, uuid(c.requestId), fingerprint(c), JSON.stringify(result)]); }
