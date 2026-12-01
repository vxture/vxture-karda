import {enqueue} from './production-store';
import type {Delegator} from './production';
import type {Pool} from 'pg';
import {CoreGraphStore,CoreIdentityStore,semanticIdentity} from './semantic-adapters';
import {CoreTopics,CoreSubscriptions,effectivePackage} from './semantic-services';
import {scoped,corePool,audit} from './repository';
import {uuid,text,permitted,fingerprint,type Actor,type Action} from './contract';
import {restoreView,viewConfig} from '../graph/contract';
import {inferCurrent} from '../graph/rules';
import {coreSnapshot} from './semantic-snapshot';
import {exportCurrentTopic,topicExportMarkdown} from '../semantic/topic-export';
import type {TopicRequest} from '../semantic/topic-dossier-store';
import type {SubscriptionCommand} from '../semantic/subscription';
export async function semanticView(actor:Actor,kb:string,query:Record<string,string>={},pool:Pool=corePool()){
 return scoped(actor,'read',uuid(kb),async(db,s)=>{
 const store=new CoreGraphStore(pool,db,s,kb),who=semanticIdentity(s);await store.access(who,db,[kb],false,query.export==='true');
 let identityWarning:string|null=null;const value=await effectivePackage(db,kb,query.release).catch(async e=>{if(!(e instanceof Error)||e.message!=='identity_stale')throw e;identityWarning=e.message;return coreSnapshot(db,kb,query.release);}),graph=await store.browse(who,kb,query.asset?uuid(query.asset):undefined,true);
 if(query.kind==='topics')return new CoreTopics(pool,store).handle(who,kb,{action:'list',...(query.dossier?{dossierId:uuid(query.dossier)}:{}),...(query.before?{before:uuid(query.before)}:{}),...(query.summaryBefore?{summaryBefore:uuid(query.summaryBefore)}:{}),...(query.summary?{summaryId:uuid(query.summary)}:{})},query.export==='true');
 if(query.kind==='subscriptions')return new CoreSubscriptions(pool,store).handle(who,{action:'list',...(query.before?{before:uuid(query.before)}:{})});
 let difference:unknown=null;if(query.compare){if(query.release===undefined)throw Error('core_invalid_input');const other=await coreSnapshot(db,kb,uuid(query.compare)),left=new Map(value.pack.nodes.map(n=>[n.id,n])),right=new Map(other.pack.nodes.map(n=>[n.id,n])),a=new Map(value.pack.edges.map(e=>[e.id,e])),b=new Map(other.pack.edges.map(e=>[e.id,e]));const delta=(x:Map<string,unknown>,y:Map<string,unknown>)=>({added:[...y.keys()].filter(k=>!x.has(k)),removed:[...x.keys()].filter(k=>!y.has(k)),changed:[...x.keys()].filter(k=>y.has(k)&&fingerprint(x.get(k))!==fingerprint(y.get(k)))});difference={from:value.releaseId,to:other.releaseId,nodes:delta(left,right),edges:delta(a,b)};}
 const restored=graph.assets.filter(a=>a.kind!=='rules').map(a=>{const version=graph.versions.find(v=>v.id===a.active_version);return{id:a.id,...restoreView(viewConfig(version?.config??a.draft),value.pack)};});
 const result={identityWarning,graph:value.pack,schema:value.schema,revision:value.lib.core_revision,snapshot:value.hash,releaseId:value.releaseId,assets:graph,restored,difference,identity:await new CoreIdentityStore(pool,db,s,kb,store).browse(who,kb),ownerConfirmationAllowed:s.productOwner===true&&!s.collaboration&&s.kind==='platform',canExport:s.exportAllowed===true,actions:Object.keys(s.actions).filter(a=>permitted(s,a as Action,kb)),indexPolicy:'immutable_core_release_projection'};
 if(Buffer.byteLength(JSON.stringify(result))>4*1024*1024)throw Error('core_projection_budget');return result;
 },pool);
}
export async function semanticCommand(actor:Actor,c:Record<string,unknown>,pool:Pool=corePool(),delegate?:Delegator){
 const kb=uuid(c.id),domain=text(c.domain,24),note=text(c.note,2000),input=c.command;
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('core_invalid_input');const command=input as Record<string,unknown>;
 const required:Action=domain==='topic'&&command.action==='generate'?'production':domain==='subscription'?'read':domain==='topic'&&command.action==='summary_review'?'review':'edit';
 return scoped(actor,required,kb,async(db,s)=>{const graph=new CoreGraphStore(pool,db,s,kb),who=semanticIdentity(s);await graph.access(who,db,[kb],required==='edit');let result:unknown;
 if(domain==='graph')result=await graph.command(who,{...command,kbId:kb,note});
 else if(domain==='identity')result=await new CoreIdentityStore(pool,db,s,kb,graph).command(who,{...command,kbId:kb,note});
 else if(domain==='infer'){const pack=(await effectivePackage(db,kb)).pack;result=await inferCurrent(pool,graph,who,kb,uuid(command.assetId),pack);}
 else if(domain==='topic'){
 // Model calls must go through the metered production execution path; client-supplied model output is never accepted.
 if(command.action==='generate'){if(!permitted(s,'edit',kb)||!permitted(s,'source',kb))throw Error('core_forbidden');const dossiers=await new CoreTopics(pool,graph).handle(who,kb,{action:'list',dossierId:uuid(command.dossierId)});const dossier=dossiers.items[0];if(!dossier?.payload)throw Error('semantic_topic_conflict');const summary=uuid(command.id),taskId=await enqueue(db,s,kb,'process','topic:'+summary,{}, {mode:'topic',dossierId:dossier.id,summaryId:summary,inputHash:dossier.inputHash},delegate?task=>delegate(task,kb):undefined);await audit(db,s,kb,'topic.summaryRequested',note,{taskId,summary,dossierId:dossier.id});return{taskId,summaryId:summary,state:'queued'};}
 if(!['compose','summary_review'].includes(String(command.action)))throw Error('core_production_task_required');
 result=await new CoreTopics(pool,graph).handle(who,kb,command as TopicRequest);
 }else if(domain==='subscription')result=await new CoreSubscriptions(pool,graph).handle(who,command as SubscriptionCommand);
 else throw Error('core_invalid_action');
 if(domain!=='subscription')await audit(db,s,kb,'semantic.'+domain,note,{action:command.action??domain,requestId:command.requestId??null});return result;
 },pool);
}
export async function semanticTopicExport(actor:Actor,kb:string,dossier:string,summary:string|undefined,markdown:boolean,pool:Pool=corePool()){
 const result=await semanticView(actor,kb,{kind:'topics',dossier:uuid(dossier),...(summary?{summary:uuid(summary)}:{}),export:'true'},pool) as Awaited<ReturnType<CoreTopics['handle']>>;
 const row=result.items[0];if(!row)throw Error('core_not_found');const value=exportCurrentTopic(kb,result.checkedAt,row,summary);return markdown?topicExportMarkdown(value):value;
}
