import test from 'node:test';
import assert from 'node:assert/strict';
import {frameworkWorkforceRequest,frameworkInventoryRequest} from './framework-workforce';
import {disposeFrameworkIdentity} from './framework-identity';

const keys=['OIDC_RP_ENABLED','OIDC_CLIENT_ID','OIDC_CLIENT_SECRET','OIDC_ISSUER','OIDC_REDIRECT_URI','OIDC_POST_LOGOUT_REDIRECT_URI','NEXT_PUBLIC_APP_URL','KARDA_OPS_ENABLED','KARDA_OPS_CLIENT_ID','KARDA_OPS_CLIENT_SECRET','KARDA_OPS_PRODUCT_ID','PLATFORM_API_URL','NODE_ENV'] as const;
function registration(){Object.assign(process.env,{NODE_ENV:'test',OIDC_RP_ENABLED:'on',OIDC_CLIENT_ID:'customer-fixture',OIDC_CLIENT_SECRET:'fixture-only',OIDC_ISSUER:'https://accounts.example',OIDC_REDIRECT_URI:'http://127.0.0.1:3240/auth/callback',OIDC_POST_LOGOUT_REDIRECT_URI:'http://127.0.0.1:3240/',NEXT_PUBLIC_APP_URL:'http://127.0.0.1:3240',KARDA_OPS_ENABLED:'on',KARDA_OPS_CLIENT_ID:'staff-fixture',KARDA_OPS_CLIENT_SECRET:'fixture-only',KARDA_OPS_PRODUCT_ID:'00000000-0000-4000-8000-000000000001',PLATFORM_API_URL:'https://platform.example'});}
test('product default assembly dispatches current workforce task-grant queries and inventory through FW',async t=>{
 const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));registration();
 t.after(async()=>{await disposeFrameworkIdentity();for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}});
 const seen:Request[]=[];
 t.mock.method(globalThis,'fetch',async(input:string|URL|Request)=>{const request=input as Request;seen.push(request);return Response.json({receipt:'exact'});});
 const context=await frameworkWorkforceRequest('/oidc/operations/context',{task_grant_id:'fixture-grant'});
 assert.equal((await context.json()).receipt,'exact');
 assert.equal(seen[0].url,'https://accounts.example/oidc/operations/context');assert.match(seen[0].headers.get('authorization')!,/^Basic /);assert.deepEqual(await seen[0].json(),{task_grant_id:'fixture-grant'});
 await assert.rejects(frameworkWorkforceRequest('/oidc/operations/context',{task_grant_id:'fixture-grant',subject_token:'forged'}),/operations_scope_invalid/);
 const token={token:'fixture.inventory',scope:{product_id:process.env.KARDA_OPS_PRODUCT_ID!,environment:'stable',cost_subject_id:'00000000-0000-4000-8000-000000000002'}};
 await frameworkInventoryRequest('/usage/operations/gauge','PUT',token,{metric:'storage.bytes',value:'0',observed_at:'2026-12-31T00:00:00.000Z'});
 assert.equal(seen[1].url,'https://platform.example/usage/operations/gauge');assert.equal(seen[1].headers.get('authorization'),'Bearer fixture.inventory');
 assert.equal(seen[1].headers.get('cookie'),null);assert.equal(seen.length,2);
});
test('a changed product registration after inventory dispatch fences the response as unknown without replay',async t=>{
 const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));registration();
 t.after(async()=>{await disposeFrameworkIdentity();for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}});
 let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;process.env.KARDA_OPS_CLIENT_SECRET='rotated-fixture';return Response.json({receipt:'committed'});});
 await assert.rejects(frameworkInventoryRequest('/usage/operations/gauge','PUT',{token:'fixture.inventory',scope:{product_id:process.env.KARDA_OPS_PRODUCT_ID!,environment:'stable',cost_subject_id:'00000000-0000-4000-8000-000000000002'}},{metric:'storage.bytes',value:'1'}),{code:'unknown_outcome'});
 assert.equal(calls,1);
});

test('default inventory binding preserves a bounded upstream retry hint',async t=>{
 const previous=Object.fromEntries(keys.map(key=>[key,process.env[key]]));registration();
 t.after(async()=>{await disposeFrameworkIdentity();for(const key of keys){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}});
 t.mock.method(globalThis,'fetch',async()=>Response.json({code:'INVENTORY_UNAVAILABLE'},{status:503,headers:{'Retry-After':'120'}}));
 const response=await frameworkInventoryRequest('/usage/operations/gauges','GET',{token:'fixture.inventory',scope:{product_id:process.env.KARDA_OPS_PRODUCT_ID!,environment:'stable',cost_subject_id:'00000000-0000-4000-8000-000000000002'}});
 assert.equal(response.status,503);assert.equal(response.headers.get('retry-after'),'120');
});
