import test from 'node:test';
import assert from 'node:assert/strict';
import {callerFromClaims,type S2sClaims} from '../tools/s2s';
const current=():S2sClaims=>({iss:'https://accounts.vxture.com',aud:'karda',act:{sub:'vxtpl'},mode:'service',scope:'tool:karda',org_id:null,tenant_id:'00000000-0000-4000-a000-000000000200',workspace_id:'00000000-0000-4000-a000-000000000210',iat:100,exp:400});
test('signed personal-tenant service ticket binds tenant_id when org_id is null',()=>{const r=callerFromClaims(current(),200);assert.equal(r.ok,true);if(r.ok){assert.equal(r.caller.org,current().tenant_id);assert.equal(r.caller.callerProduct,'vxtpl');assert.equal(r.caller.user,null);}});
test('signed tenant aliases must agree; no client request can supply a missing identity',()=>{assert.equal(callerFromClaims({...current(),org_id:'other'},200).ok,false);assert.equal(callerFromClaims({...current(),tenant_id:null},200).ok,false);assert.equal(callerFromClaims({...current(),workspace_id:undefined},200).ok,false);assert.equal(callerFromClaims({...current(),aud:'atlas'},200).ok,false);});
