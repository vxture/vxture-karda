import type {PoolClient} from 'pg';
import type {KnowledgePackage} from '../semantic/read-postgres';
import type {Inventory} from '../identity/contract';
import {buildProjection,CORE_SCHEMA,type ProjectedRevision} from './projection';
import {fingerprint} from './contract';
import {checkReleaseQualification} from './publication';
/** Called only inside the unified scoped transaction; never an authorization entry point. */
export async function coreSnapshot(db:PoolClient,kb:string,releaseId?:string){
 const lib=(await db.query('SELECT id,space_id,workspace_id,core_revision,processing_params FROM karda_kb.knowledge_base WHERE id=$1 AND deleted_at IS NULL',[kb])).rows[0];if(!lib)throw Error('core_not_found');
 const current=(await db.query("SELECT r.*,c.version,c.candidate_state FROM karda_kb.knowledge_content c JOIN karda_kb.knowledge_revision r ON r.id=c.head_id AND r.kb_id=c.kb_id AND r.space_id=c.space_id WHERE c.kb_id=$1 AND NOT c.archived AND c.candidate_state<>'rejected' ORDER BY c.id LIMIT 3001",[kb])).rows;
 if(current.length>3000)throw Error('core_projection_budget');
 let rows=current,release:string|null=null;
 if(releaseId!==undefined){const head=(await db.query('SELECT release_id,state FROM karda_kb.knowledge_release_head WHERE kb_id=$1',[kb])).rows[0];if(head?.state!=='active')throw Error('core_release_unavailable');release=releaseId||head.release_id;
 const r=(await db.query('SELECT * FROM karda_kb.knowledge_release WHERE kb_id=$1 AND id=$2',[kb,release])).rows[0];if(!r)throw Error('core_release_unavailable');await checkReleaseQualification(db,kb,r);
 const projection=(await db.query('SELECT state FROM karda_kb.knowledge_release_projection WHERE kb_id=$1 AND release_id=$2',[kb,release])).rows[0];if(projection?.state!=='ready')throw Error('core_release_unavailable');
 for(const right of r.manifest.rights){const source=current.find(x=>x.content_id===right.contentId&&x.kind==='source');if(!source||!['current','historical'].includes(source.validity)||source.rights!==right.rights)throw Error('core_source_unavailable');}
 rows=(await db.query('SELECT r.*,(SELECT count(*)::int FROM karda_kb.knowledge_revision prior WHERE prior.content_id=r.content_id AND (prior.created_at,prior.id)<=(r.created_at,r.id)) AS version FROM karda_kb.knowledge_release_member m JOIN karda_kb.knowledge_revision r ON r.id=m.revision_id AND r.kb_id=m.kb_id AND r.space_id=m.space_id WHERE m.kb_id=$1 AND m.release_id=$2 ORDER BY r.content_id LIMIT 3001',[kb,release])).rows;
 }
 if(rows.length>3000)throw Error('core_projection_budget');const schema=lib.processing_params?.coreSchema??CORE_SCHEMA;
 const projected=buildProjection(kb,rows as ProjectedRevision[],schema),byRev=new Map(rows.map(r=>[r.id,r]));
 const supported=rows.filter(r=>{const source=byRev.get(r.source_revision_id);return source?.kind==='source'&&['current','historical'].includes(source.validity)&&r.candidate_state!=='pending';});
 const proof=new Set(supported.map(r=>r.id));
 const graph={schema,nodes:projected.graph.nodes.map(n=>({id:n.id,kbId:kb,type:n.kind,label:n.label})),edges:projected.graph.edges.flatMap(e=>{const row=rows.find(r=>r.content_id===e.id)??rows.find(r=>r.content_id===e.source&&r.source_revision_id);return row&&proof.has(row.id)?[{id:e.id,kbId:kb,schema,type:e.label,sourceId:e.source,targetId:e.target,assertionIds:[row.id],origin:'asserted' as const}]:[];}),assertions:supported.map(r=>({id:r.id,kbId:kb,contentState:'indexed',verificationState:'verified',verificationExpiresAt:null,supersededById:null,validFrom:null,validUntil:null,evidenceIds:[r.id]})),evidence:supported.map(r=>({id:r.id,kbId:kb,documentId:byRev.get(r.source_revision_id).content_id,documentVersion:byRev.get(r.source_revision_id).version??1,sourceRevisionId:r.source_revision_id,sourceFingerprint:r.source_revision_id+':'+byRev.get(r.source_revision_id).content_hash,stance:'supports' as const,start:r.start_offset??0,end:r.end_offset??byRev.get(r.source_revision_id).body.length,pages:[]})),truncated:false};
 const pack:KnowledgePackage={...graph,format:'karda.knowledge-package.v1',sourceStatus:'complete',gaps:[],statements:supported.map(r=>({id:r.id,statement:r.body||r.title})),passages:graph.evidence.map(e=>({evidenceId:e.id,excerpt:byRev.get(rows.find(r=>r.id===e.id).source_revision_id).body.slice(e.start,e.end)}))};
 const inventory:Inventory={generation:lib.core_revision,entities:rows.filter(r=>r.kind!=='relation').map(r=>({id:r.content_id,kbId:kb,name:r.title,kind:r.kind,aliases:[]})),facts:rows.filter(r=>r.kind==='relation').map(r=>({id:r.content_id,kbId:kb,type:r.predicate,sourceId:r.subject_id,targetId:r.object_id,assertionIds:[r.id],statements:[{id:r.id,statement:r.body,from:null,until:null,fingerprint:r.content_hash}],evidence:pack.evidence.filter(e=>e.id===r.id).map(e=>({...e,version:e.documentVersion,excerpt:pack.passages.find(p=>p.evidenceId===e.id)!.excerpt,fingerprint:fingerprint(e)}))})),entityKinds:schema.entityTypes,relationTypes:schema.relationTypes.map((r:{id:string})=>r.id)};
 return {lib,rows,pack,inventory,schema,releaseId:release,hash:fingerprint({release,revision:lib.core_revision,rows:rows.map(r=>[r.id,r.content_hash])})};
}
