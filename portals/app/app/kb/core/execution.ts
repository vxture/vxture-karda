import {operationsRunos} from './operations-runos';
/** Explicit task authority is encrypted and bound to one product-owned knowledge task. */
import type {Pool} from 'pg';
import {scoped,audit,corePool} from './repository';
import {uuid,integer,text,fingerprint,PLATFORM_SPACE,type Actor,type AuthoritySnapshot} from './contract';
import {seal,open} from './delegation';
import {emptyActions} from './actors';
import {operationsSubjectToken} from '../../operations/lib/session';
import {operationsConfig} from '../../operations/lib/config';
import {currentAuthority} from '../../operations/lib/authority';
import {executionClient,grantResponse,type Credential,type OperationsExecutionClient,type TaskGrant} from '../../operations/lib/execution-client';
import {operationsModel} from './operations-model';
export interface ExecutionBinding {task:string;kb:string;subject:string;grant:TaskGrant}
export function binding(task:string,kb:string,cipher:string,allowInactive=false){const b=open('workforce','execution:'+uuid(task),cipher) as ExecutionBinding;if(b.task!==task||b.kb!==uuid(kb)||!/^opr_[a-f0-9-]{36}$/i.test(b.subject))throw Error('core_execution_binding_invalid');b.grant=grantResponse(b.grant,task);if(!allowInactive&&(b.grant.revoked||Date.parse(b.grant.expires_at)<=Date.now()))throw Error('core_execution_revoked');return b;}
export async function taskCredential(actor:Actor,kb:string,task:string,op:{sub:string;rpsid:string},pool?:Pool):Promise<Credential>{const row=await scoped(actor,'read',kb,async db=>(await db.query('SELECT checkpoint FROM karda_kb.knowledge_production_task WHERE id=$1 AND kb_id=$2',[task,kb])).rows[0],pool);if(!row)throw Error('core_not_found');if(row.checkpoint.operationsRevoked)throw Error('core_execution_revoked');if(row.checkpoint.operationsBinding){const b=binding(task,kb,row.checkpoint.operationsBinding);return{task_grant_id:b.grant.id};}return{subject_token:await operationsSubjectToken(operationsConfig(),op)};}
export function employeeModel(actor:Actor,kb:string,task:string,op:{sub:string;rpsid:string},pool?:Pool){return operationsModel(executionClient(),()=>taskCredential(actor,kb,task,op,pool));}
export function employeeRunos(actor:Actor,kb:string,task:string,op:{sub:string;rpsid:string},pool?:Pool){return operationsRunos(executionClient(),()=>taskCredential(actor,kb,task,op,pool));}
export async function executionStorage(actor:Actor,pool?:Pool){return scoped(actor,'read',undefined,async(db,s)=>{if(s.kind!=='platform')throw Error('core_forbidden');const row=(await db.query(`SELECT count(*)::int AS objects,COALESCE(sum(bytes),0)::text AS bytes FROM (SELECT object_key,max(bytes) bytes FROM (SELECT object_key,byte_size bytes FROM karda_kb.knowledge_source_asset UNION ALL SELECT a->>'objectKey',(a->>'bytes')::bigint FROM karda_kb.knowledge_change_proposal p CROSS JOIN LATERAL jsonb_array_elements(p.attachments) a) refs GROUP BY object_key) objects`)).rows[0];return{objects:row.objects,bytes:row.bytes,scope:'visible_product_libraries',includesUncertainWrites:true};},pool);}
export async function executionTasks(actor:Actor,pool?:Pool,focusTask?:string){return scoped(actor,'read',undefined,async(db,s)=>{if(s.kind!=='platform')throw Error('core_forbidden');const rows=(await db.query(`SELECT t.id,t.kb_id,k.name,t.kind,t.state,t.revision,t.error_code,t.updated_at,t.checkpoint FROM karda_kb.knowledge_production_task t JOIN karda_kb.knowledge_base k ON k.id=t.kb_id ORDER BY (t.id=$1::uuid) DESC NULLS LAST,t.updated_at DESC LIMIT 200`,[focusTask?uuid(focusTask):null])).rows;return rows.map(r=>{let grant=null;try{if(r.checkpoint.operationsBinding){const b=binding(r.id,r.kb_id,r.checkpoint.operationsBinding);grant={kind:b.grant.kind,expiresAt:b.grant.expires_at,revision:b.grant.revision};}}catch{grant={kind:'expired_or_revoked',expiresAt:null,revision:null};}return{id:r.id,kb:r.kb_id,library:r.name,kind:r.kind,state:r.state,revision:r.revision,error:r.error_code,updatedAt:r.updated_at,grant,pendingGrant:r.checkpoint.operationsGrantIntent?{kind:r.checkpoint.operationsGrantIntent.kind,hours:r.checkpoint.operationsGrantIntent.hours}:null,calls:Object.entries(r.checkpoint).filter(([,v])=>v&&typeof v==='object'&&'callId' in v).map(([step,v])=>{const x=v as any;return{step,state:x.state,callId:x.callId,executionId:x.executionId,environment:x.environment,startedAt:x.startedAt};})};});},pool);}
export function reconciledCalls(rows:any[],callId:string){const matching=rows.filter(r=>r.call_id===callId);if(!matching.length||matching.some(r=>!['settled','released','overage'].includes(r.quota_status)||r.quota_status!=='released'&&r.cost_status!=='confirmed'))throw Error('core_call_reconciliation_required');return matching;}
export async function executionCommand(actor:Actor,op:{sub:string;rpsid:string},c:Record<string,unknown>,pool?:Pool,client:OperationsExecutionClient=executionClient(),credentials:()=>Promise<Credential>=async()=>({subject_token:await operationsSubjectToken(operationsConfig(),op)})){
 const kb=uuid(c.kb),task=uuid(c.task),expected=integer(c.expectedRevision),note=text(c.note,500),request=uuid(c.requestId),command=String(c.action);
 const target=await scoped(actor,'read',kb,async(db,s)=>{
  if(s.kind!=='platform'||s.collaboration)throw Error('core_platform_task_required');
  const t=(await db.query('SELECT * FROM karda_kb.knowledge_production_task WHERE id=$1 AND kb_id=$2',[task,kb])).rows[0];
  if(!t||t.actor_realm!=='workforce')throw Error('core_not_found');
  if(!s.actions[t.kind==='project'?'publish':'production'].some(x=>x==='*'||x===kb))throw Error('core_forbidden');
  return{t,s};
 },pool);
 if(target.t.revision!==expected)throw Error('core_conflict');
 const required=target.t.kind==='project'?'publish':'production',credential=await credentials();
 if(command==='authorize'){
  if(!['process','ocr','project','capability'].includes(target.t.kind)||['done','cancelled','running'].includes(target.t.state))throw Error('core_invalid_state');
  if(!['employee_delegated','product_service'].includes(String(c.kind)))throw Error('core_invalid_input');
  if(target.t.checkpoint.operationsBinding)throw Error('core_execution_already_bound');
  const hours=integer(c.hours);if(hours<1||hours>(c.kind==='product_service'?720:24))throw Error('core_invalid_input');
  const previous=target.t.checkpoint.operationsGrantIntent;
  if(previous&&(previous.kind!==c.kind||previous.hours!==hours||previous.subject!==op.sub))throw Error('core_execution_intent_conflict');
  const intent=previous??{request,kind:c.kind,hours,subject:op.sub,note,expiresAt:new Date(Date.now()+hours*3600000-5000).toISOString(),authorityRevision:(await currentAuthority().access()).authorizationVersion};
  if(!previous)await scoped(actor,required,kb,async(db,s)=>{
   const r=await db.query(`UPDATE karda_kb.knowledge_production_task SET checkpoint=jsonb_set(checkpoint,'{operationsGrantIntent}',$4),state='paused',error_code='core_execution_authorization_pending',revision=revision+1,updated_at=now() WHERE id=$1 AND kb_id=$2 AND revision=$3 RETURNING id`,[task,kb,expected,JSON.stringify(intent)]);
   if(!r.rowCount)throw Error('core_conflict');await audit(db,s,kb,'execution_grant_intent',note,{task,request:intent.request,kind:intent.kind});
  },pool);
  // Persisted intent fixes the remote replay key, authority revision and expiry across response loss/restart.
  const grant=grantResponse(await client.grant(credential,'create',{kind:intent.kind,task_id:task,task_type:'knowledge.'+target.t.kind,audiences:[target.t.kind==='capability'?'runos':'atlas'],expires_at:intent.expiresAt,reason:intent.note},intent.authorityRevision,intent.request),task);
  if(grant.audiences[0]!== (target.t.kind==='capability'?'runos':'atlas')||grant.kind!==intent.kind||grant.task_type!=='knowledge.'+target.t.kind||grant.expires_at!==intent.expiresAt||grant.revoked)throw Error('core_execution_binding_invalid');
  const cipher=seal('workforce','execution:'+task,{task,kb,subject:op.sub,grant});
  return scoped(actor,required,kb,async(db,s)=>{const row=(await db.query('SELECT checkpoint FROM karda_kb.knowledge_production_task WHERE id=$1 AND kb_id=$2 FOR UPDATE',[task,kb])).rows[0];if(!row||row.checkpoint.operationsGrantIntent?.request!==intent.request)throw Error('core_execution_intent_conflict');const checkpoint={...row.checkpoint,operationsBinding:cipher};delete checkpoint.operationsGrantIntent;delete checkpoint.operationsRevoked;await db.query('UPDATE karda_kb.knowledge_production_task SET checkpoint=$2,revision=revision+1,error_code=NULL,updated_at=now() WHERE id=$1',[task,JSON.stringify(checkpoint)]);await audit(db,s,kb,'execution_authorize',note,{task,request:intent.request,kind:grant.kind});return{task,action:command};},pool);
 }
 if(command==='revoke'){
  const cipher=String(target.t.checkpoint.operationsBinding??''),b=binding(task,kb,cipher,true);
  // Stop new dispatches before contacting the authority. A lost revoke response leaves the local task paused.
  await scoped(actor,required,kb,async db=>{const r=await db.query(`UPDATE karda_kb.knowledge_production_task SET checkpoint=jsonb_set(checkpoint,'{operationsRevoked}','true'),state=CASE WHEN state IN ('done','cancelled') THEN state ELSE 'paused' END,error_code=CASE WHEN state IN ('done','cancelled') THEN error_code ELSE 'core_execution_revoked' END,lease_id=NULL,lease_until=NULL,revision=revision+1,updated_at=now() WHERE id=$1 AND revision=$2 RETURNING id`,[task,expected]);if(!r.rowCount)throw Error('core_conflict');},pool);
  const live=grantResponse(await client.grant(credential,'read',{grant_id:b.grant.id}),task);
  if(!live.revoked)await client.grant(credential,'revoke',{grant_id:b.grant.id,reason:note},live.revision,request);
  return scoped(actor,required,kb,async(db,s)=>{const row=(await db.query('SELECT checkpoint FROM karda_kb.knowledge_production_task WHERE id=$1 FOR UPDATE',[task])).rows[0];if(row?.checkpoint.operationsBinding!==cipher)throw Error('core_conflict');const checkpoint={...row.checkpoint};delete checkpoint.operationsBinding;await db.query('UPDATE karda_kb.knowledge_production_task SET checkpoint=$2,revision=revision+1,updated_at=now() WHERE id=$1',[task,JSON.stringify(checkpoint)]);await audit(db,s,kb,'execution_revoke',note,{task,request});return{task,action:command};},pool);
 }
 if(command!=='recoverCall')throw Error('core_invalid_action');
 const key=text(c.step,64),call=target.t.checkpoint[key];
 if(!call?.callId||call.state!=='calling'||c.confirmNewCall!==true||['done','cancelled','running'].includes(target.t.state))throw Error('core_invalid_state');
 const start=Date.parse(call.startedAt);if(!Number.isFinite(start))throw Error('core_call_reconciliation_required');
 const query={task_id:task,from:new Date(start-60000).toISOString(),to:new Date(Math.min(Date.now(),start+86400000)).toISOString(),limit:'100'};
 let cursor:string|null=null,rows:any[]=[];
 for(let page=0;page<100;page++){const result=await client.records(credential,'usage',{...query,...(cursor?{cursor}:{})});rows.push(...result.items);cursor=result.nextCursor;if(!cursor)break;}
 if(cursor)throw Error('core_call_reconciliation_required');const matching=reconciledCalls(rows,call.callId);
 return scoped(actor,required,kb,async(db,s)=>{const t=(await db.query('SELECT * FROM karda_kb.knowledge_production_task WHERE id=$1 AND kb_id=$2 FOR UPDATE',[task,kb])).rows[0];if(!t||t.revision!==expected||['running','done','cancelled'].includes(t.state))throw Error('core_conflict');const checkpoint={...t.checkpoint};checkpoint.operationsRecovery={...checkpoint.operationsRecovery,[key]:Number(checkpoint.operationsRecovery?.[key]??0)+1};checkpoint.operationsRecovered=[...(checkpoint.operationsRecovered??[]),{step:key,callId:call.callId,receipts:matching.map(r=>r.reservation_id),by:s.subject,at:new Date().toISOString(),note}];delete checkpoint[key];await db.query('UPDATE karda_kb.knowledge_production_task SET checkpoint=$2,revision=revision+1,updated_at=now() WHERE id=$1',[task,JSON.stringify(checkpoint)]);await audit(db,s,kb,'execution_recoverCall',note,{task,callId:call.callId,request});return{task,action:command};},pool);
}
/** Task grants are checked live by Accounts, including the employee session for delegated grants. Local business roles remain mandatory. */
export async function serviceTaskActor(b:ExecutionBinding,client:OperationsExecutionClient=executionClient(),pool:Pool=corePool()):Promise<Actor>{return{resolve:async()=>{if(!['product_service','employee_delegated'].includes(b.grant.kind)||b.grant.revoked||Date.parse(b.grant.expires_at)<=Date.now())throw Error('core_execution_revoked');const ctx=await client.context({task_grant_id:b.grant.id});if(!ctx.execution_available)throw Error('core_operations_execution_required');const rows=(await pool.query(`SELECT r.permissions,a.scope,a.revision FROM karda_kb.ops_role_assignment a JOIN karda_kb.ops_role r ON r.id=a.role_id JOIN karda_kb.ops_platform_member m ON m.sub=a.sub WHERE a.sub=$1 AND a.state='active' AND r.state='active' AND m.active=true ORDER BY a.id`,[b.subject])).rows;const actions=emptyActions(),map:Record<string,string[]>={'production.manage':['production'],'content.read':['read'],'content.edit':['edit'],'source.manage':['source'],'content.publish':['publish']};for(const r of rows)if(r.scope.type==='product'||r.scope.ids?.includes(b.kb))for(const p of r.permissions)for(const a of map[p]??[])(actions as any)[a]=[b.kb];return{realm:'workforce',subject:b.subject,space:PLATFORM_SPACE,kind:'platform',tenant:null,workspace:null,stamp:fingerprint({rows,grant:b.grant.id,environment:ctx.environment}),actions} satisfies AuthoritySnapshot;}};}
