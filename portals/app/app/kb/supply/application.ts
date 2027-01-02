import type {Pool} from 'pg';
import type {ObjectStore} from '../storage/objectstore';
import {consumerCommand} from './management';
import {consumerTx} from './repository';
import {catalog} from './resolve';
import {executeSupply,supplyOriginal} from './execute';
import type {ConsumerActor} from './contract';

export type ConsumerResult={kind:'json';status:number;body:unknown}|{kind:'original';status:200;bytes:Buffer;mime:string;filename:string};
/** One knowledge application boundary for the browser, HTTP tools and MCP. */
export async function executeConsumerAction(actor:ConsumerActor,input:unknown,dependencies:{pool?:Pool;objects?:ObjectStore}={}):Promise<ConsumerResult>{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('supply_invalid_input');
 const value=input as Record<string,any>;
 await actor.resolve();
 if(value.action==='feedback'||value.action==='preferenceSave')return{kind:'json',status:200,body:await consumerCommand(actor,value,dependencies.pool)};
 if(value.action==='trace')return{kind:'json',status:200,body:await consumerTx(actor,async db=>({calls:(await db.query('SELECT id,request_id,action,manifest_hash,manifest,status,result_count,output_bytes,reason_code,created_at FROM karda_kb.supply_execution ORDER BY created_at DESC LIMIT 100')).rows}),dependencies.pool)};
 if(value.action==='catalog')return{kind:'json',status:200,body:await catalog(actor,dependencies.pool)};
 if(value.action==='original'||value.action==='preview'){
  const result=await supplyOriginal(actor,value.invocation,dependencies.pool,dependencies.objects,value.action==='preview'?String(value.key??''):undefined);
  return{kind:'original',status:200,...result};
 }
 return{kind:'json',...await executeSupply(actor,value.action==='invoke'?value.invocation:value,dependencies.pool)};
}
