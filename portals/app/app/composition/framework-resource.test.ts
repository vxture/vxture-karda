import test from 'node:test';
import assert from 'node:assert/strict';
import {frameworkResourceRequest} from './framework-resource';
import {frameworkPlatformRequest} from './framework-platform';
import {disposeFrameworkIdentity} from './framework-identity';

const keys=['OIDC_RP_ENABLED','OIDC_CLIENT_ID','OIDC_CLIENT_SECRET','OIDC_ISSUER','OIDC_REDIRECT_URI','OIDC_POST_LOGOUT_REDIRECT_URI','NEXT_PUBLIC_APP_URL','KARDA_OPS_ENABLED','KARDA_OPS_CLIENT_ID','KARDA_OPS_CLIENT_SECRET','KARDA_OPS_PRODUCT_ID','PLATFORM_API_URL','NODE_ENV'] as const;
function registration(t:test.TestContext){
 const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 Object.assign(process.env,{NODE_ENV:'test',OIDC_RP_ENABLED:'on',OIDC_CLIENT_ID:'customer-fixture',OIDC_CLIENT_SECRET:'fixture-only',OIDC_ISSUER:'https://accounts.example',OIDC_REDIRECT_URI:'http://127.0.0.1:3240/auth/callback',OIDC_POST_LOGOUT_REDIRECT_URI:'http://127.0.0.1:3240/',NEXT_PUBLIC_APP_URL:'http://127.0.0.1:3240',KARDA_OPS_ENABLED:'on',KARDA_OPS_CLIENT_ID:'staff-fixture',KARDA_OPS_CLIENT_SECRET:'fixture-only',KARDA_OPS_PRODUCT_ID:'00000000-0000-4000-8000-000000000001',PLATFORM_API_URL:'https://platform.example'});
 t.after(async()=>{await disposeFrameworkIdentity();for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}});
}
test('default FW resource assembly preserves task intent, receipt and isolated bearer',async t=>{
 registration(t);const body={jsonrpc:'2.0',id:'call-exact',method:'tools/call',params:{name:'runos_invoke',arguments:{capability_id:'fixture',version:'1.0.0'},_meta:{vxture:{task_id:'task-exact',call_id:'call-exact'}}}};
 let calls=0;
 t.mock.method(globalThis,'fetch',async(input:string|URL|Request)=>{calls++;const request=input as Request;assert.equal(request.url,'https://runos.example/v1/mcp');assert.equal(request.method,'POST');assert.equal(request.credentials,'omit');assert.equal(request.redirect,'error');assert.equal(request.headers.get('authorization'),'Bearer fixture.execution');assert.equal(request.headers.get('cookie'),null);assert.equal(request.headers.get('MCP-Protocol-Version'),'2025-03-26');assert.deepEqual(await request.json(),body);return Response.json({jsonrpc:'2.0',id:'call-exact',result:{structuredContent:{receipt:'exact'}}});});
 const response=await frameworkResourceRequest({plane:'workforce',audience:'runos',base:'https://runos.example',path:'/v1/mcp',token:'fixture.execution',body,headers:{'MCP-Protocol-Version':'2025-03-26'}});
 assert.equal((await response.json()).result.structuredContent.receipt,'exact');assert.equal(calls,1);
});
test('a late resource scope change fences a command without replay',async t=>{
 registration(t);let current=true,calls=0;
 t.mock.method(globalThis,'fetch',async()=>{calls++;current=false;return Response.json({receipt:'committed'});});
 await assert.rejects(frameworkResourceRequest({plane:'customer',audience:'atlas',base:'https://atlas.example',path:'/v1/embed',token:'fixture.resource',body:{endpointCode:'embedding/default',input:['exact']},assertCurrent:async()=>{if(!current)throw Error('revoked');}}),{code:'unknown_outcome'});
 assert.equal(calls,1);
});
test('expired product context and unregistered resource paths are denied before dispatch',async t=>{
 registration(t);t.mock.method(globalThis,'fetch',async()=>assert.fail('unexpected dispatch'));
 await assert.rejects(frameworkPlatformRequest('/usage/consume',{orgId:'org',workspaceId:'workspace',assertCurrent:async()=>{throw Error('revoked');}},{method:'POST',body:JSON.stringify({request_id:'exact'})}),{code:'unavailable'});
 await assert.rejects(frameworkResourceRequest({plane:'customer',audience:'atlas',base:'https://atlas.example',path:'/other',token:'fixture.resource',body:{}}),/framework_operation_unregistered/);
});
