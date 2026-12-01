import type {Pool,PoolClient} from 'pg';
import type {ProductAccess} from '../../authz/policy';
import type {SemanticReadIdentity} from '../semantic/read-postgres';
import {PushStore} from '../push/store';
import {PushWorker} from '../push/worker';
import {scoped,corePool,audit} from './repository';
import {CoreGraphStore,semanticIdentity} from './semantic-adapters';
import {permitted,uuid,text,type Actor} from './contract';
import {delegation} from './delegation';
import {backgroundActor} from './actors';
export class CorePushStore extends PushStore{
 constructor(pool:Pool,readonly actor:Actor,readonly kb:string){super(pool,async()=>false);}
 override async tx<T>(who:SemanticReadIdentity,work:(db:PoolClient,access:ProductAccess)=>Promise<T>){return scoped(this.actor,'publish',this.kb,async(db,s)=>{if(s.collaboration)throw Error('core_responsible_team_required');const graph=new CoreGraphStore(this.pool,db,s,this.kb),access=await graph.access(who,db,[this.kb],true);return work(db,access);},this.pool);}
 override async scope(db:PoolClient,who:SemanticReadIdentity,serviceId:string,expected?:string[]){if(serviceId!==this.kb||expected&&(expected.length!==1||expected[0]!==this.kb))throw Error('push_scope_changed');const row=(await db.query('SELECT k.id,k.name,h.state,h.release_id AS active_version FROM karda_kb.knowledge_base k LEFT JOIN karda_kb.knowledge_release_head h ON h.kb_id=k.id WHERE k.id=$1 AND k.deleted_at IS NULL',[this.kb])).rows[0];if(!row)throw Error('push_scope_denied');return{kbIds:[this.kb],service:row};}
 override async consumer(db:PoolClient,who:SemanticReadIdentity,id:string){const c=await super.consumer(db,who,id);if(c.service_id!==this.kb||!c.core_binding)throw Error('push_scope_denied');return c;}
 override async services(db:PoolClient,who:SemanticReadIdentity){const scope=await this.scope(db,who,this.kb);return[scope.service];}
}
export async function corePushView(actor:Actor,kb:string,query:Record<string,string>={},pool:Pool=corePool()){
 const s=await actor.resolve(),store=new CorePushStore(pool,actor,uuid(kb));return store.browse(semanticIdentity(s),{...(query.consumer?{id:uuid(query.consumer)}:{}),...(query.before?{before:uuid(query.before)}:{}),...(query.delivery?{deliveryId:uuid(query.delivery)}:{}),...(query.deliveryBefore?{deliveryBefore:uuid(query.deliveryBefore)}:{}),...(query.eventBefore?{eventBefore:uuid(query.eventBefore)}:{}),...(query.historyBefore?{historyBefore:Number(query.historyBefore)}:{})});
}
export async function corePushCommand(actor:Actor,kb:string,c:Record<string,unknown>,delegate:((task:string,kb:string)=>string)|undefined,pool:Pool=corePool()){
 const s=await actor.resolve(),who=semanticIdentity(s),store=new CorePushStore(pool,actor,uuid(kb));
 if(c.action==='dispatch'){const id=uuid(c.id);await store.fanout(who,id);const worker=new PushWorker(store),claimed=await worker.claim(who,id);return claimed?worker.run(who,claimed):{state:'idle'};}
 if(c.action==='create'){
 if(!delegate)throw Error('core_session_renewal_required');const id=uuid(c.id),cipher=delegate(id,kb);
 // Bind atomically with consumer creation; the generic engine still owns signing keys, CAS and control history.
 return scoped(actor,'publish',kb,async(db,current)=>{if(current.collaboration||!permitted(current,'edit',kb))throw Error('core_forbidden');const bound=new CorePushStore(pool,actor,kb);bound.tx=async(_who,work)=>{const graph=new CoreGraphStore(pool,db,current,kb);return work(db,await graph.access(_who,db,[kb],true));};
 const prior=(await db.query('SELECT core_binding FROM karda_kb.knowledge_push_consumer WHERE id=$1',[id])).rows[0];
 if(prior&&!prior.core_binding)throw Error('push_scope_denied');bound.consumer=async(client,identity,target)=>{const row=await PushStore.prototype.consumer.call(bound,client,identity,target);if(row.service_id!==kb)throw Error('push_scope_denied');return row;};
 const result=await PushStore.prototype.command.call(bound,who,c);
 if(!prior)await db.query('UPDATE karda_kb.knowledge_push_consumer SET core_binding=$2 WHERE id=$1',[id,JSON.stringify({realm:current.realm,cipher})]);await audit(db,current,kb,'push.create',text(c.note,2000),{consumer:id});return result;
 },pool);
 }
 if(c.action==='renew'){
 if(!delegate)throw Error('core_session_renewal_required');const id=uuid(c.id),cipher=delegate(id,kb);return store.tx(who,async(db)=>{await store.consumer(db,who,id);await db.query('UPDATE karda_kb.knowledge_push_consumer SET core_binding=$2 WHERE id=$1',[id,JSON.stringify({realm:s.realm,cipher})]);return{id,renewed:true};});
 }
 return store.command(who,c);
}
export async function boundPushActor(row:{id:string;service_id:string;created_by:string;workspace_id:string;core_binding:{realm:'workforce'|'customer';cipher:string}}){const b=row.core_binding,d=delegation(b.realm,row.id,row.service_id,b.cipher);if(b.realm+':'+d.subject!==row.created_by||!(d.space===row.workspace_id||(await actorWorkspace(b.realm,d.subject,d.rpsid))===row.workspace_id))throw Error('push_scope_denied');return backgroundActor(b.realm,d.subject,d.rpsid);}

async function actorWorkspace(realm:'workforce'|'customer',subject:string,rpsid:string){return(await(await backgroundActor(realm,subject,rpsid)).resolve()).workspace;}
