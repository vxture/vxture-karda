/** Transaction-local scope. No repository is usable without current authority. */
import {Pool,type PoolClient} from 'pg';
let activePool:Pool|undefined;
export function corePool(){return activePool??=new Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:5000,statement_timeout:15000});}
export async function closeCorePool(){const p=activePool;activePool=undefined;if(p)await p.end();}
import {actorKey,assertSame,permitted,type Actor,type AuthoritySnapshot,type Action} from './contract';
export async function setScope(db:PoolClient,s:AuthoritySnapshot,read:string[],write:string[],create=false){await db.query("SELECT set_config('karda.core_scope',$1,true)",[JSON.stringify({space:s.space,realm:s.realm,subject:s.subject,workspace:s.workspace,read,write,create})]);}
export async function scoped<T>(actor:Actor,action:Action,kb:string|undefined,work:(db:PoolClient,s:AuthoritySnapshot)=>Promise<T>,pool:Pool=corePool()):Promise<T>{const s=await actor.resolve();if(!s.subject||!s.space||!['workforce','customer'].includes(s.realm)||!(permitted(s,action,kb)||action==='read'&&!kb&&s.actions.read.length>0))throw Error('core_forbidden');const db=await pool.connect();try{await db.query('BEGIN');await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,54))',[s.space]);
 await setScope(db,s,s.actions.read,[],action==='create');
 const rows=(await db.query<{id:string}>('SELECT id FROM karda_kb.knowledge_base WHERE space_id=$1 AND deleted_at IS NULL',[s.space])).rows;
 const ids=rows.map(r=>r.id),writes=ids.filter(id=>permitted(s,action,id));await setScope(db,s,ids,writes,action==='create');
 if(kb&&!ids.includes(kb))throw Error('core_not_found');if(kb&&!writes.includes(kb)&&action!=='read')throw Error('core_forbidden');
 const value=await work(db,s);assertSame(s,await actor.resolve());await db.query('COMMIT');return value;
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}}
export async function audit(db:PoolClient,s:AuthoritySnapshot,kb:string|null,action:string,note:string,payload:unknown){await db.query('INSERT INTO karda_kb.knowledge_audit(id,space_id,kb_id,actor,action,note,payload) VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6)',[s.space,kb,actorKey(s),action,note,JSON.stringify(payload)]);}
