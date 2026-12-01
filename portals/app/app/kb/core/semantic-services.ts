import {reviewDecision} from './review-policy';
import type {Pool,PoolClient} from 'pg';
import type {KnowledgePackage,SemanticReadIdentity} from '../semantic/read-postgres';
import {PostgresTopicDossiers,type TopicRequest} from '../semantic/topic-dossier-store';
import {PostgresSubscriptions} from '../semantic/subscription-store';
import {subscriptionWindow,type SubscriptionCommand} from '../semantic/subscription';
import {applyIdentity} from '../identity/engine';
import {activeConfigs} from '../identity/store';
import {validateConfig} from '../identity/engine';
import {coreSnapshot} from './semantic-snapshot';
import {CoreGraphStore} from './semantic-adapters';
export async function effectivePackage(db:PoolClient,kb:string,release?:string){
 const value=await coreSnapshot(db,kb,release),active=(await activeConfigs(db,[kb]))[0];
 if(active){validateConfig(active.config,value.inventory);const snapshot={entities:value.pack.nodes,relations:value.pack.edges,assertions:value.pack.assertions,evidence:value.pack.evidence,sources:[]};const result=applyIdentity(snapshot,active.config,value.inventory,new Date().toISOString(),new Set(value.pack.edges.map(e=>e.id)));value.pack.nodes=snapshot.entities;value.pack.edges=snapshot.relations;value.pack.identity=[{kbId:kb,versionId:active.versionId,profiles:active.config.profiles,mappings:result.mappings,decisions:result.decisions,unresolved:0,staleDecisions:result.staleDecisions.length}];}
 return value;
}
const unusedObjects={get:async()=>{throw Error('core_legacy_storage_forbidden');}};
export class CoreTopics extends PostgresTopicDossiers{
 constructor(pool:Pool,readonly graph:CoreGraphStore){super(pool,unusedObjects,async()=>false);}
 override async session<T>(who:SemanticReadIdentity,kb:string,_request:TopicRequest,exporting:boolean,work:(db:PoolClient,pack:KnowledgePackage)=>Promise<T>){await this.graph.access(who,this.graph.db,[kb],false,exporting);if(_request.action==='summary_review'){const row=(await this.graph.db.query('SELECT created_by FROM karda_kb.topic_summary WHERE kb_id=$1 AND id=$2 AND dossier_id=$3',[kb,_request.id,_request.dossierId])).rows[0];if(!row)throw Error('semantic_topic_conflict');reviewDecision(this.graph.authority,[row.created_by],_request.ownerConfirm);}return work(this.graph.db,(await effectivePackage(this.graph.db,kb,'')).pack);}
}
export class CoreSubscriptions extends PostgresSubscriptions{
 constructor(pool:Pool,readonly graph:CoreGraphStore){super(pool,unusedObjects,async()=>false);}
 override async transaction<T>(who:SemanticReadIdentity,_command:SubscriptionCommand,work:(db:PoolClient)=>Promise<T>){await this.graph.access(who,this.graph.db,[this.graph.kb]);await this.graph.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['karda:subscription:'+who.workspaceId+':'+who.sub+':'+who.productCode]);return work(this.graph.db);}
 override async current(db:PoolClient,_who:SemanticReadIdentity,window:Record<string,unknown>){const {input}=subscriptionWindow(window),ids=input.kbIds??[input.kbId];if(ids.length!==1||ids[0]!==this.graph.kb)throw Error('subscription_scope_changed');if(input.ruleAssetId)throw Error('subscription_invalid_request');const {pack}=await effectivePackage(db,this.graph.kb,'');
 const wanted=new Set(input.query.relationTypes??pack.edges.map(e=>e.type)),edges=pack.edges.filter(e=>wanted.has(e.type));let selected=edges;
 if(!input.directory){const reached=new Set(input.query.seedIds),all=new Set<string>();for(let hop=0;hop<input.query.maxHops;hop++){const next=new Set(reached);for(const e of edges){if((input.query.direction!=='in'&&reached.has(e.sourceId))||(input.query.direction!=='out'&&reached.has(e.targetId))){all.add(e.id);next.add(e.sourceId);next.add(e.targetId);}}for(const id of next)reached.add(id);}selected=edges.filter(e=>all.has(e.id));}
 const nodeIds=new Set<string>(),kept:typeof selected=[];let truncated=false;for(const e of selected){if(kept.length>=input.query.maxEdges||new Set([...nodeIds,e.sourceId,e.targetId]).size>input.query.maxNodes){truncated=true;continue;}kept.push(e);nodeIds.add(e.sourceId);nodeIds.add(e.targetId);}const assertions=new Set(kept.flatMap(e=>e.assertionIds)),evidence=new Set(pack.assertions.filter(a=>assertions.has(a.id)).flatMap(a=>a.evidenceIds));return{...pack,nodes:pack.nodes.filter(n=>nodeIds.has(n.id)),edges:kept,assertions:pack.assertions.filter(a=>assertions.has(a.id)),evidence:pack.evidence.filter(e=>evidence.has(e.id)),statements:pack.statements.filter(s=>assertions.has(s.id)),passages:pack.passages.filter(p=>evidence.has(p.evidenceId)),truncated};
 }
}
