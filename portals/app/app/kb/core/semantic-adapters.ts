import type {Pool,PoolClient} from 'pg';
import {randomUUID} from 'node:crypto';
import {GraphStore} from '../graph/store';
import {IdentityStore} from '../identity/store';
import type {SemanticReadIdentity} from '../semantic/read-postgres';
import type {ProductAccess} from '../../authz/policy';
import type {IdentityConfig} from '../identity/contract';
import {actorKey,permitted,fingerprint,type AuthoritySnapshot} from './contract';
import {audit} from './repository';
import {recordProvenance} from './provenance';
import {coreSnapshot} from './semantic-snapshot';
/** These adapters are created inside scoped(); they cannot start independent legacy transactions. */
export function semanticIdentity(s:AuthoritySnapshot):SemanticReadIdentity{return{workspaceId:s.workspace??s.space,sub:actorKey(s),productCode:'karda',roles:[]};}
export class CoreGraphStore extends GraphStore{
 constructor(pool:Pool,readonly db:PoolClient,readonly authority:AuthoritySnapshot,readonly kb:string){super(pool,async()=>false);}
 override async access(who:SemanticReadIdentity,db:PoolClient,kbIds:string[],write=false,exporting=false):Promise<ProductAccess>{
 const s=this.authority;if(db!==this.db||who.workspaceId!==(s.workspace??s.space)||who.sub!==actorKey(s)||who.productCode!=='karda'||kbIds.length!==1||kbIds[0]!==this.kb||!permitted(s,'read',this.kb)||write&&!permitted(s,'edit',this.kb)||exporting&&!s.exportAllowed||s.collaboration&&(s.collaboration.contentIds.length>0||s.collaboration.mode!=='direct'))throw Error('core_forbidden');
 // Compatibility capability object, derived exclusively from the live core authority; never persisted as a role.
 return{roles:['member'],permissions:['product.enter','data.read',...(permitted(s,'edit',this.kb)?['data.write' as const]:[]),...(permitted(s,'publish',this.kb)?['service.publish' as const]:[]),...(s.exportAllowed?['data.export' as const]:[])]};
 }
 override async transaction<T>(who:SemanticReadIdentity,ids:string[],write:boolean,work:(db:PoolClient)=>Promise<T>){await this.access(who,this.db,ids,write);return work(this.db);}
 override async schema(db:PoolClient,kb:string){return(await coreSnapshot(db,kb)).schema;}
 override async releases(db:PoolClient,kb:string){return(await db.query('SELECT id,created_at,manifest_hash FROM karda_kb.knowledge_release WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 100',[kb])).rows;}
 override async command(who:SemanticReadIdentity,value:unknown){if(['build','retry','cancel'].includes(String((value as {action?:unknown})?.action)))throw Error('core_projection_task_required');return super.command(who,value);}
}
export class CoreIdentityStore extends IdentityStore{
 constructor(pool:Pool,readonly db:PoolClient,readonly authority:AuthoritySnapshot,readonly kb:string,graph:CoreGraphStore){super(pool,async()=>false,graph);}
 override async tx<T>(who:SemanticReadIdentity,kb:string,write:boolean,work:(db:PoolClient)=>Promise<T>){await this.graph.access(who,this.db,[kb],write);return work(this.db);}
 override async load(db:PoolClient,kb:string){return(await coreSnapshot(db,kb)).inventory;}
 override async dependents(db:PoolClient,_who:SemanticReadIdentity,kb:string){return(await db.query("SELECT (SELECT count(*) FROM karda_kb.graph_asset WHERE kb_id=$1 AND state<>'deleted') AS views,NULL::integer AS services",[kb])).rows[0];}
 override async createEntity(db:PoolClient,kb:string,entity:IdentityConfig['profiles'][number]){
 if(entity.kind!=='entity')throw Error('identity_type_mismatch');const s=this.authority,rid=randomUUID();
 await db.query("INSERT INTO karda_kb.knowledge_content(id,space_id,kb_id,kind,created_by) VALUES($1,$2,$3,'entity',$4)",[entity.id,s.space,kb,actorKey(s)]);
 await db.query("INSERT INTO karda_kb.knowledge_revision(id,space_id,kb_id,content_id,kind,title,body,content_hash,created_by) VALUES($1,$2,$3,$4,'entity',$5,'',$6,$7)",[rid,s.space,kb,entity.id,entity.name,fingerprint(entity),actorKey(s)]);
 await db.query('UPDATE karda_kb.knowledge_content SET head_id=$2,version=version+1 WHERE id=$1',[entity.id,rid]);await recordProvenance(db,s,kb,rid,entity.id);
 await db.query('UPDATE karda_kb.knowledge_base SET core_revision=core_revision+1,updated_at=now() WHERE id=$1',[kb]);
 }
 override async changed(db:PoolClient,_who:SemanticReadIdentity,kb:string,requestId:string,version:string|null,revision:number){await audit(db,this.authority,kb,'identityEffective','Identity governance changed; immutable releases retained',{requestId,version,revision});}
}
