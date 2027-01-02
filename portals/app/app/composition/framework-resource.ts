import {createPlatformTransport,createRegisteredHttpBinding,PLATFORM_OPERATIONS,platformJson,type PlatformOperation,type RegisteredPlatformHost} from '@vxturestudio/app-framework-server/platform';
import {frameworkIdentity} from './framework-identity';
import {createHash} from 'node:crypto';
import type {KnowledgeRealm} from '../kb/workbench/context';

/** Fixed FW resource transport; domain callers retain model/tool and evidence semantics. */
export async function frameworkResourceRequest(input:{plane:KnowledgeRealm;audience:'atlas'|'runos';base:string;path:string;token:string;body:Record<string,unknown>;headers?:Record<string,string>;assertCurrent?:()=>Promise<void>}){
 const base=new URL(input.base);if(base.pathname!=='/'||base.search||base.hash||base.username||base.password)throw Error('resource_origin_unconfigured');
 const captured=Object.freeze({...input,headers:Object.freeze({...input.headers})});
 const operation=(Object.keys(PLATFORM_OPERATIONS) as PlatformOperation[]).find(key=>key.startsWith(captured.audience+'.')&&PLATFORM_OPERATIONS[key].path===captured.path&&PLATFORM_OPERATIONS[key].method==='POST');
 if(!operation)throw Error('framework_operation_unregistered');
 const identity=frameworkIdentity(captured.plane),scope={plane:captured.plane,partition:identity.namespace,scopeKey:createHash('sha256').update(JSON.stringify([identity.namespace,captured.audience,captured.token])).digest('hex'),generation:1,bindingRevision:identity.namespace};
 const current=async()=>{if(frameworkIdentity(captured.plane)!==identity)throw Error('resource_registration_changed');await captured.assertCurrent?.();return scope;};
 const host:RegisteredPlatformHost={current,origin:async()=>new URL(captured.base).origin,authorize:async(_operation,_context,request)=>{await current();const headers=new Headers(request.headers);headers.set('authorization','Bearer '+captured.token);return new Request(request,{headers});}};
 const transport=createPlatformTransport(createRegisteredHttpBinding(host),[operation]);
 try{const lease=await transport.request(operation,{body:captured.body,headers:captured.headers,timeoutMs:120000});const status=lease.response.status,value=await platformJson(lease,operation,20*1024*1024);return Response.json(value,{status,headers:{'Cache-Control':'no-store'}});}finally{transport.dispose();}
}
