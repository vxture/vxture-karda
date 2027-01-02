import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getAuthUser,resolveSessionUser} from './session';
import {getOidcConfig} from './config';
test('customer projection uses the FW customer plane and keeps product scope without exposing credentials',async()=>{
 const user=await getAuthUser(getOidcConfig(),'opaque',async(plane,id)=>{assert.equal(plane,'customer');assert.equal(id,'opaque');return{claims:{sub:'usr_fixture',active_org:'org',active_workspace:'workspace',roles:['workspace:owner']}};});
 assert.equal(user?.activeWorkspace,'workspace');assert.equal(user?.isWorkspaceOwner,true);assert.equal('accessToken' in user!,false);
});
test('FW revocation is anonymous while identity outages remain unavailable',async()=>{
 const cfg=getOidcConfig();assert.equal(await getAuthUser(cfg,'opaque',async()=>null),null);
 assert.deepEqual(await resolveSessionUser(cfg,'opaque',async()=>{throw Error('identity unavailable');}),{available:false,user:null});
 assert.deepEqual(await resolveSessionUser(cfg,undefined,async()=>assert.fail('unexpected identity read')),{available:true,user:null});
});
