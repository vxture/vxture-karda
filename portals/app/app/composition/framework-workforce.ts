import {basicClientAuthorization} from '@vxturestudio/app-framework-server';
import {createPlatformTransport,createRegisteredHttpBinding,PLATFORM_OPERATIONS,platformJson,type PlatformOperation,type RegisteredPlatformHost} from '@vxturestudio/app-framework-server/platform';
import {frameworkIdentity} from './framework-identity';
import {operationsConfig} from '../operations/lib/config';
import {createHash} from 'node:crypto';

/** Current registered FW transport. Products retain only their domain projections. */
export async function frameworkWorkforceRequest(path:string,body:Record<string,unknown>,headers:Record<string,string>={}){
 const operation=(Object.keys(PLATFORM_OPERATIONS) as PlatformOperation[]).find(key=>key.startsWith('workforce.')&&PLATFORM_OPERATIONS[key].path===path);
 if(!operation)throw Error('framework_operation_unregistered');
 const identity=frameworkIdentity('workforce'),fields={...body};
 const credential={subject_token:fields.subject_token,task_grant_id:fields.task_grant_id};
 delete fields.subject_token;delete fields.task_grant_id;
 const inventory=operation==='workforce.inventory-token';
 if(inventory?(credential.subject_token!==undefined||credential.task_grant_id!==undefined):Boolean(credential.subject_token)===Boolean(credential.task_grant_id))throw Error('operations_scope_invalid');
 const scope={plane:'workforce' as const,partition:identity.namespace,scopeKey:createHash('sha256').update(JSON.stringify([identity.namespace,credential,fields.task_id??null])).digest('hex'),generation:1,bindingRevision:identity.namespace};
 const current=async()=>{
  if(frameworkIdentity('workforce')!==identity)throw Error('operations_context_changed');
  if(credential.subject_token){
   const token=String(credential.subject_token),claims=await identity.oidc.verify(token);
   if(!await identity.oidc.claims(claims,'session')||!await identity.oidc.central({subject:String(claims.sub),sid:String(claims.sid),accessToken:token,idToken:'',refreshToken:null,accessExpiresAt:Number(claims.exp)}))throw Error('operations_unauthenticated');
  }
  return scope;
 };
 const host:RegisteredPlatformHost={current,origin:async()=>new URL(operationsConfig().issuer).origin,
  async authorize(_operation,_context,request){
   await current();const config=operationsConfig(),auth=new Headers(request.headers);auth.set('authorization',basicClientAuthorization(config.clientId,config.clientSecret));
   const value=Object.fromEntries(Object.entries(credential).filter(([,v])=>v!==undefined));
   const form=operation==='workforce.execution-ticket';
   const content=form?new URLSearchParams({...Object.fromEntries(new URLSearchParams(await request.text())),...value} as Record<string,string>):JSON.stringify({...await request.json(),...value});
   return new Request(request.url,{method:request.method,headers:auth,body:content,signal:request.signal});
  }};
 const transport=createPlatformTransport(createRegisteredHttpBinding(host),[operation]);
 try{const lease=await transport.request(operation,{body:fields,headers}),status=lease.response.status;const retry=lease.response.headers.get('retry-after');const value=await platformJson(lease,operation);return Response.json(value,{status,headers:{'Cache-Control':'no-store',...(retry?{'Retry-After':retry}:{})}});}finally{transport.dispose();}
}
export async function frameworkInventoryRequest(path:string,method:'GET'|'PUT',token:{token:string;scope:{product_id:string;environment:string;cost_subject_id:string}},body?:unknown){
 token=Object.freeze({token:token.token,scope:Object.freeze({...token.scope})});
 const operation:PlatformOperation=method==='PUT'?'inventory.report':'inventory.capacity';
 if(PLATFORM_OPERATIONS[operation].path!==path)throw Error('framework_operation_unregistered');
 const identity=frameworkIdentity('workforce'),stamp=createHash('sha256').update(JSON.stringify(token.scope)).digest('hex');
 const scope={plane:'workforce' as const,partition:identity.namespace,scopeKey:stamp,generation:1,bindingRevision:identity.namespace};
 const host:RegisteredPlatformHost={current:async()=>{if(frameworkIdentity('workforce')!==identity)throw Error('inventory_context_changed');return scope;},origin:async()=>{const base=process.env.PLATFORM_API_URL;if(!base)throw Error('inventory_unconfigured');return new URL(base).origin;},authorize:async(_op,_context,request)=>{const headers=new Headers(request.headers);headers.set('authorization','Bearer '+token.token);return new Request(request,{headers});}};
 const transport=createPlatformTransport(createRegisteredHttpBinding(host),[operation]);
 try{const lease=await transport.request(operation,{...(body===undefined?{}:{body})}),status=lease.response.status;const retry=lease.response.headers.get('retry-after');const value=await platformJson(lease,operation);return Response.json(value,{status,headers:{'Cache-Control':'no-store',...(retry?{'Retry-After':retry}:{})}});}finally{transport.dispose();}
}
