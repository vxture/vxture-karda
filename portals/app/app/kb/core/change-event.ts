import type {PoolClient} from 'pg';
import type {AuthoritySnapshot} from './contract';
/** Webhook events carry metadata only. Recipients must reauthenticate for knowledge. */
export async function coreChange(db:PoolClient,s:AuthoritySnapshot,kb:string,type:string,origin:string,metadata:Record<string,unknown>){await db.query('INSERT INTO karda_kb.knowledge_change_event(workspace_id,event_type,kb_id,service_id,origin_key,metadata) VALUES($1,$2,$3,$3,$4,$5) ON CONFLICT DO NOTHING',[s.workspace??s.space,type,kb,'core:'+origin,JSON.stringify(metadata)]);}
