import {readSettings,requireAutomaticDispatch} from './management';
/**
 * Transactional public knowledge editing, review and immutable releases.
 * @package @karda/app
 * @layer Application
 * @category ProductOperations
 * @author AI-Generated
 * @date 2026-11-28
 */
import {catalog} from '../../kb/public/contract';
import {randomUUID} from 'node:crypto';
import type {PoolClient} from 'pg';
import {transaction,requirePermission,permits} from './access';
import {artifact,hash,projection,record,text,uuid,validateSnapshot,type Artifact} from './contract';
import type {OpsPermission} from './identity';
import {operationsConfig} from './config';
import {sealDelegation} from './delegation';
import {parseFastPath} from '../../kb/processing/ir';
export async function audit(db:PoolClient,sub:string,action:string,target:string,note:string,payload:unknown){await db.query('INSERT INTO karda_kb.ops_audit(id,actor_sub,action,target,note,payload) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),sub,action,target,note,JSON.stringify(payload)]);}
export async function snapshot(db:PoolClient,id:string){return (await db.query<Artifact>("SELECT id,kind,payload,revision,created_by FROM karda_kb.public_artifact WHERE library_id=$1 AND payload->>'archived' IS DISTINCT FROM 'true' ORDER BY id",[id])).rows;}
export async function overview(sub:string){return transaction(sub,'operations.enter',async db=>{
 const access=await (await import('./access')).authorize(db,sub,'operations.enter');const productSettings=await readSettings(db);
 const all=(await db.query('SELECT * FROM karda_kb.public_library ORDER BY updated_at DESC LIMIT 1000')).rows;
 const libraries=all.filter(k=>permits(access,'content.read',k.id)).slice(0,100);
 return{productSettings,subject:sub,platformRole:access.association.role,authorityVersion:access.association.authorizationVersion,permissions:access.permissions,libraries,members:[],grants:access.grants,contractState:'accounts_live_authority'};
 });}
export async function detail(sub:string,id:string){return transaction(sub,'operations.enter',async(db,access)=>{requirePermission(access,'content.read',uuid(id));
 const library=(await db.query('SELECT * FROM karda_kb.public_library WHERE id=$1',[uuid(id)])).rows[0];if(!library)throw Error('operations_not_found');const artifacts=await snapshot(db,id);
 const releases=(await db.query('SELECT id,content_hash,reviewed_by,created_by,restored_from,created_at FROM karda_kb.public_release WHERE library_id=$1 ORDER BY created_at DESC LIMIT 100',[id])).rows;
 const jobs=(await db.query('SELECT id,library_id,source_id,source_revision,state,result,error_code,attempt,created_by,updated_at,mode,next_attempt_at,revision,dispatch_attempt FROM karda_kb.public_job WHERE library_id=$1 ORDER BY updated_at DESC LIMIT 100',[id])).rows;
 const archived=(await db.query("SELECT id,kind,payload,revision FROM karda_kb.public_artifact WHERE library_id=$1 AND payload->>'archived'='true' ORDER BY updated_at DESC LIMIT 100",[id])).rows;
 const history=permits(access,'audit.read',id)?(await db.query('SELECT * FROM karda_kb.ops_audit WHERE target=$1 ORDER BY created_at DESC LIMIT 200',[id])).rows:[];
 let published:Artifact[]=[];if(library.active_release){const r=(await db.query('SELECT snapshot FROM karda_kb.public_release WHERE id=$1 AND library_id=$2',[library.active_release,id])).rows[0];published=r?.snapshot??[];}
 const old=new Map(published.map(a=>[a.id,a]));const changes=artifacts.filter(a=>hash(a)!==hash(old.get(a.id))).map(a=>({id:a.id,title:a.payload.title,change:old.has(a.id)?'changed':'added'}));
 return{permissions:access.permissions.filter(p=>permits(access,p,id)),library,artifacts,archived,releases,jobs,history,graph:projection(artifacts),publishedGraph:projection(published),changes,impact:{changed:changes.length,releasedVersion:library.active_release,customerDistribution:'not_enabled'}};
 });}
/** Retired independent write backend. New writes use /api/operations/knowledge-core. */
export async function execute(sub:string,input:unknown,_retained?:{key:string;hash:string;bytes:number;mime:string},_actorSession?:{sub:string;rpsid:string}){const c=record(input);return transaction(sub,'operations.enter',async(_db,access)=>{requirePermission(access,c.action==='create'?'library.manage':'content.edit',c.action==='create'?undefined:uuid(c.id));throw Error('operations_core_migration_required');});}
/** Native legacy jobs are paused until the unified T2 pipeline is connected. */
export async function processJob(sub:string,jobId:string,_fence?:{delegationCipher:string}):Promise<{done:boolean;duplicate?:boolean;error?:string}>{uuid(jobId);return transaction(sub,'operations.enter',async()=>{throw Error('operations_core_migration_required');});}

export async function exportPublicLibrary(sub:string,id:string){await transaction(sub,'content.export',async()=>true,id);const result=await detail(sub,id);await transaction(sub,'content.export',async()=>true,id);return result;}
