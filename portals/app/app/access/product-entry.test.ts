import test from 'node:test';
import assert from 'node:assert/strict';
import {productEntryState} from './product-entry';
import {toAuthUser} from '../auth/lib/claims';
import {EMPTY_ENTITLEMENT, type Entitlement} from '../entitlement/types';

const user = toAuthUser({sub:'usr_fixture', active_org:'org', active_workspace:'ws', account_status:'active', roles:[]});
const entitlement: Entitlement = {...EMPTY_ENTITLEMENT, workspace_id:'ws', product:'karda', status:'active', tier:'pro'};
function fixture() {
  const calls: string[] = [];
  return {calls, ports: {
    context: async () => ({orgId:'org', workspaceId:'ws', subject:user.sub, subjectToken:'fixture-only'}),
    entitlement: async () => {calls.push('entitlement'); return entitlement;},
    assigned: async () => {calls.push('assigned'); return true;},
    access: async () => {calls.push('roles'); return {roles:['readonly' as const], permissions:['product.enter' as const]};},
  }};
}
test('anonymous is sign-in and does not inspect commercial or role facts', async () => {
  const f=fixture(); assert.deepEqual(await productEntryState(null,f.ports),{status:'anonymous'}); assert.deepEqual(f.calls,[]);
});
test('expired subscription remains a renew decision when live product-access would be false', async () => {
  for (const roles of [[],['workspace:owner']]) {
    const f=fixture(); const result=await productEntryState(toAuthUser({sub:user.sub, active_org:'org', active_workspace:'ws', account_status:'active', roles}), {...f.ports,
      entitlement: async () => ({...entitlement,tier:null,status:'expired'}),
      assigned: async () => {assert.fail('expired coverage must be explained before combined seat eligibility');},
      access: async () => {assert.fail('expired entry must not grant or initialize local roles');},
    });
    assert.equal(result.status,'authenticated');
    if(result.status!=='authenticated')assert.fail('commercial presentation required');
    assert.equal(result.gates.productAccess,false); assert.equal(result.gates.cta,'renew');
    assert.equal(result.entitlement.status,'expired'); assert.equal(result.user.canManage,roles.length>0);
    assert.equal(result.user.productAccess,undefined);
  }
});
test('active coverage still requires live assignment and an explicit product role', async () => {
  const f=fixture(); assert.equal((await productEntryState(user,{...f.ports,assigned:async()=>false})).status,'product-unassigned');
  assert.ok(!f.calls.includes('roles'));
  assert.equal((await productEntryState(user,{...f.ports,access:async()=>({roles:[],permissions:[]})})).status,'role-required');
  const result=await productEntryState(user,f.ports); assert.equal(result.status,'authenticated');
  if(result.status==='authenticated'){assert.equal(result.gates.productAccess,true);assert.equal(result.user.canManage,false);}
});
test('commercial outages stay errors and are never invented expiry or anonymous decisions', async () => {
  const f=fixture(); await assert.rejects(productEntryState(user,{...f.ports,entitlement:async()=>{throw Error('fixture-outage');}}),/fixture-outage/);
});
test('inactive identity and missing workspace stop before commercial reads', async () => {
  const f=fixture(); assert.equal((await productEntryState({...user,accountStatus:'disabled'},f.ports)).status,'inactive-account');
  assert.equal((await productEntryState({...user,activeWorkspace:null},f.ports)).status,'no-workspace'); assert.deepEqual(f.calls,[]);
});

test('scope mismatches never return another workspace commercial facts', async () => {
  const f=fixture();
  await assert.rejects(productEntryState(user,{...f.ports,context:async()=>({orgId:'org',workspaceId:'another',subject:user.sub})}),/context_mismatch/);
  assert.deepEqual(f.calls,[]);
  await assert.rejects(productEntryState(user,{...f.ports,entitlement:async()=>({...entitlement,workspace_id:'another'})}),/entitlement_mismatch/);
});
