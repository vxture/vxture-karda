import test from 'node:test';
import assert from 'node:assert/strict';
import {getAuthUser,operationsSubjectToken,resolveSessionUser} from './session';
import {getOidcConfig} from '../../auth/lib/config';
const subject='opr_00000000-0000-4000-8000-000000000001';
const claims={sub:subject,userType:'operator'};
test('workforce projection selects only its FW plane and rejects customer identity',async()=>{
 const cfg=getOidcConfig();assert.equal(await getAuthUser(cfg,'opaque',async(plane,id)=>{assert.equal(plane,'workforce');assert.equal(id,'opaque');return{claims};}),subject);
 await assert.rejects(getAuthUser(cfg,'opaque',async()=>({claims:{sub:'usr_fixture',userType:'tenant_user'}})),/wrong_realm/);
 assert.deepEqual(await resolveSessionUser(cfg,'opaque',async()=>{throw Error('unavailable');}),{available:false,user:null});
});
test('employee delegation follows non-refreshing FW context and rejects changed subject or revocation',async()=>{
 const cfg=getOidcConfig(),actor={sub:subject,rpsid:'opaque'};
 assert.equal(await operationsSubjectToken(cfg,actor,async(plane,id)=>{assert.equal(plane,'workforce');assert.equal(id,'opaque');return{claims,session:{subject,accessToken:'server-held'}};}),'server-held');
 await assert.rejects(operationsSubjectToken(cfg,actor,async()=>null),/unauthenticated/);
 await assert.rejects(operationsSubjectToken(cfg,actor,async()=>({claims,session:{subject:'other',accessToken:'server-held'}})),/unauthenticated/);
});
