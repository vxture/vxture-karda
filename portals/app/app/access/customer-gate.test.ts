import test from 'node:test';
import assert from 'node:assert/strict';
import {customerGateEndpoint, projectCustomerGate, customerGateCopy} from './customer-gate';

const commercial = (status: unknown, canManage: boolean, cta = 'renew') => ({status:'authenticated',
  user:{canManage}, entitlement:{status, tier:null}, gates:{productAccess:false, cta}});

test('standalone knowledge gate uses the same identity-only check as the destination', () => {
  for (const path of ['/knowledge?as=customer','/knowledge/libraries/abc?as=customer','/knowledge'])
    assert.equal(customerGateEndpoint(path),'/api/knowledge/access');
  for (const path of ['/assets','/knowledge-other?as=customer','/knowledge/../assets?as=customer','//elsewhere/knowledge','https://elsewhere/knowledge','/knowledge?as=workforce'])
    assert.equal(customerGateEndpoint(path),'/api/access');
  assert.equal(projectCustomerGate({status:'ready'},true).state,null);
  assert.equal(projectCustomerGate({status:'ready'},false).state,'unavailable');
  assert.equal(projectCustomerGate(commercial('expired',true),true).state,'unavailable');
});
test('an anonymous response always shows sign-in rather than expiry or an authority failure', () => {
  for (const publicKnowledge of [true,false])
    assert.deepEqual(projectCustomerGate({status:'anonymous'},publicKnowledge),{state:'signin'});
});
test('confirmed commercial reasons preserve manager/member actions and precise bilingual titles', () => {
  for (const canManage of [false,true]) for (const status of ['expired','cancelled','suspended','overdue']) {
    const projection=projectCustomerGate(commercial(status,canManage,status==='overdue'?'pay':'renew'),false);
    assert.equal(projection.state,canManage?'renew':'renew-member');
    assert.equal(projection.reason,status);
    for (const locale of ['zh-CN','en-US']) assert.ok(customerGateCopy(projection,locale)?.hint);
    if(status==='expired') {
      assert.equal(customerGateCopy(projection,'zh-CN')?.title,'\u8ba2\u9605\u5df2\u5230\u671f');
      assert.equal(customerGateCopy(projection,'en-US')?.title,'Subscription expired');
      assert.equal(customerGateCopy(projection,'zh-CN')?.hint.includes('\u8bf7\u8054\u7cfb\u5de5\u4f5c\u7a7a\u95f4\u7ba1\u7406\u5458'),!canManage);
    }
  }
  for (const canManage of [false,true])
    assert.equal(projectCustomerGate(commercial(null,canManage,'subscribe'),false).state,canManage?'subscription':'subscription-member');
});
test('seat, role, inactive account and workspace failures retain separate recovery states', () => {
  for (const [status,state] of [['product-unassigned','seat-required'],['role-required','permission-required'],['inactive-account','inactive'],['no-workspace','workspace'],['unconfigured','unconfigured']])
    assert.equal(projectCustomerGate({status},false).state,state);
});
test('malformed and unknown decisions never become a purchase, sign-in or allowed decision', () => {
  for (const raw of [undefined,null,[],{}, {error:'session_unavailable'}, {error:'platform_unavailable'}, {status:'unknown'}, {status:'authenticated'}, commercial('future_status',true,'subscribe'), commercial('active',true,'none'), commercial('expired',true,'subscribe'), {status:'authenticated',user:{canManage:true},entitlement:{status:'expired'},gates:{productAccess:'false',cta:'renew'}}]) {
    const result=projectCustomerGate(raw,false);
    assert.equal(result.state,'unavailable');
    assert.equal(customerGateCopy(result,'zh-CN')?.title,'\u6682\u65f6\u65e0\u6cd5\u5b8c\u6210\u8bbf\u95ee\u68c0\u67e5');
  }
  assert.equal(projectCustomerGate({status:'open',reason:'dev-no-oidc'},false).state,null);
  assert.equal(projectCustomerGate({status:'open'},false).state,'unavailable');
  assert.equal(projectCustomerGate({...commercial('active',false,'none'),gates:{productAccess:true,cta:'none'}},false).state,null);
});
