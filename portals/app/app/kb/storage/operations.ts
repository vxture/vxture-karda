import {InventoryAcknowledgementFence} from './inventory-recovery';
/** Operations scope reuses storage_watermark as the durable snapshot outbox. */
import type {Pool,PoolClient} from 'pg';
import {corePool} from '../core/repository';
import {stableId} from '../core/contract';
import {operationsInventory,InventoryError,type InventoryScope,type OperationsInventoryClient} from '../../operations/lib/inventory-client';
import {operationsProductId} from '../../operations/lib/config';
import {deploymentEnvironment} from '../../operations/lib/execution-client';
export type OperationsStorage={kind:'operations';scope:InventoryScope;id:string;client:OperationsInventoryClient};
export async function operationsLock(db:PoolClient,id:string){await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['karda:capacity:storage.bytes:operations:'+id]);}
export async function queueOperations(db:PoolClient,a:OperationsStorage){
 await operationsLock(db,a.id);
 const before=(await db.query('SELECT * FROM karda_kb.storage_watermark WHERE scope_id=$1',[a.id])).rows[0];
 if(before&&(before.product_id!==a.scope.product_id||before.environment!==a.scope.environment||before.cost_subject_id!==a.scope.cost_subject_id||before.scope_type!=='operations'))throw Error('inventory_scope_invalid');
 if(before?.pending&&before.error_code)await db.query("INSERT INTO karda_kb.ops_audit(id,actor_sub,action,target,note,payload) VALUES(gen_random_uuid(),'system:karda-inventory','inventory_reconcile',$1,'Retain prior pending snapshot before full inventory',$2)",[a.id,JSON.stringify({scope:a.scope,value:String(before.value),observedAt:before.observed_at,error:before.error_code,attempts:before.attempts})]);
 await db.query(`INSERT INTO karda_kb.storage_watermark(scope_id,scope_type,product_id,environment,cost_subject_id,value,observed_at,pending,attempts,retry_at) VALUES($1,'operations',$2,$3,$4,karda_kb.core_operations_storage_inventory(),date_trunc('milliseconds',clock_timestamp()),true,0,now()) ON CONFLICT(scope_id) DO UPDATE SET value=EXCLUDED.value,observed_at=GREATEST(EXCLUDED.observed_at,storage_watermark.observed_at+interval '1 millisecond'),pending=true,attempts=0,retry_at=now(),error_code=NULL`,[a.id,a.scope.product_id,a.scope.environment,a.scope.cost_subject_id]);
}
export async function flushOperations(a:OperationsStorage,pool:Pool=corePool()){
 const row=(await pool.query('SELECT * FROM karda_kb.storage_watermark WHERE scope_id=$1',[a.id])).rows[0];
 if(!row)throw Error('inventory_baseline_required');if(!row.pending)return;
 try{
  const receipt=await a.client.report(a.scope,BigInt(row.value),row.observed_at);
  // Exact CAS: an old response never clears a newer committed snapshot.
  await pool.query(`UPDATE karda_kb.storage_watermark SET pending=false,attempts=0,error_code=NULL,confirmed_value=$4,confirmed_at=$5 WHERE scope_id=$1 AND value=$2 AND observed_at=$3 AND pending`,[a.id,row.value,row.observed_at,receipt.current.value,receipt.current.observed_at]);
 }catch(error){
  const e=error instanceof InventoryError?error:new InventoryError('inventory_unavailable');
  await pool.query(`UPDATE karda_kb.storage_watermark SET attempts=attempts+1,error_code=$4,retry_at=now()+($5::int*interval '1 second') WHERE scope_id=$1 AND value=$2 AND observed_at=$3 AND pending`,[a.id,row.value,row.observed_at,e.code,e.status===403?86400:e.status===409?300:Math.min(3600,e.retryAfter*2**Math.min(5,row.attempts))]);throw e;
 }
}
export async function prepareOperations(pool:Pool=corePool(),client:OperationsInventoryClient=operationsInventory()):Promise<OperationsStorage>{
 const scope=await client.prepare(),id=stableId('inventory:operations:'+scope.product_id+':'+scope.environment),a:OperationsStorage={kind:'operations',scope,id,client};
 const db=await pool.connect();try{
  await db.query('BEGIN');await operationsLock(db,id);
  const row=(await db.query('SELECT * FROM karda_kb.storage_watermark WHERE scope_id=$1',[id])).rows[0];
  if(row?.pending&&row.cost_subject_id===scope.cost_subject_id&&(row.attempts>=10||new Date(row.retry_at)>new Date()))throw Error(row.error_code??'inventory_retry_pending');
  if(!row||!row.pending||row.error_code==='GAUGE_SNAPSHOT_CONFLICT')await queueOperations(db,a);else if(row.cost_subject_id!==scope.cost_subject_id)throw Error('inventory_scope_invalid');
  await db.query('COMMIT');
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
 await flushOperations(a,pool);return a;
}
export async function admitOperations(db:PoolClient,a:OperationsStorage,bytes:bigint){
 if(bytes<0n)throw Error('inventory_invalid_size');await operationsLock(db,a.id);
 const row=(await db.query('SELECT * FROM karda_kb.storage_watermark WHERE scope_id=$1',[a.id])).rows[0];
 if(!row||row.pending||row.cost_subject_id!==a.scope.cost_subject_id)throw Error('inventory_baseline_required');
 const c=await a.client.capacity(a.scope);
 if(c.admission!=='allowed'||!c.fresh||c.value===null||c.observedAt===null||c.remaining===null)throw Error('inventory_'+c.admission);
 if(new Date(c.observedAt).getTime()<row.observed_at.getTime())throw Error('inventory_baseline_required');
 const current=BigInt((await db.query('SELECT karda_kb.core_operations_storage_inventory() AS value')).rows[0].value),unreported=current>BigInt(c.value)?current-BigInt(c.value):0n;
 if(bytes+unreported>BigInt(c.remaining))throw Error('capacity_exceeded');
}
const acknowledgementFence=new InventoryAcknowledgementFence();
let busy=false;
export async function operationsInventoryPass(pool:Pool=corePool(),client?:OperationsInventoryClient){
 if(busy)return;busy=true;try{
 const transport=client??operationsInventory();
 const id=stableId('inventory:operations:'+operationsProductId()+':'+deploymentEnvironment());
 const row=(await pool.query('SELECT confirmed_at FROM karda_kb.storage_watermark WHERE scope_id=$1',[id])).rows[0];
 acknowledgementFence.observe(id,row?.confirmed_at??null,()=>transport.reset());
 const a=await prepareOperations(pool,transport);return{scope:a.scope,pending:false};
 }finally{busy=false;}
}
export async function inventoryDiagnostics(pool:Pool=corePool()){
 const id=stableId('inventory:operations:'+operationsProductId()+':'+deploymentEnvironment());
 const row=(await pool.query('SELECT value::text,observed_at,pending,attempts,retry_at,error_code,confirmed_value::text,confirmed_at FROM karda_kb.storage_watermark WHERE scope_id=$1',[id])).rows[0];
 return row?{...row,state:row.error_code?'attention':row.pending?'pending':'acknowledged',oldestPendingAt:row.pending?row.observed_at:null}:{state:'baseline_required',value:null,pending:null,attempts:0};
}
/** Explicit operator recovery: preserve the old evidence, then inventory again before growth. */
export async function recoverInventory(pool:Pool=corePool()){
 const client=operationsInventory();client.reset();const scope=await client.prepare();
 const a:OperationsStorage={kind:'operations',scope,id:stableId('inventory:operations:'+scope.product_id+':'+scope.environment),client};
 const db=await pool.connect();try{await db.query('BEGIN');await queueOperations(db,a);await db.query('COMMIT');}catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
 await flushOperations(a,pool);return inventoryDiagnostics(pool);
}
