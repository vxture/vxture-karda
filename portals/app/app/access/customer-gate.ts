import type {CustomerGateState} from '@vxturestudio/app-framework/gates';

type CommercialReason = 'expired' | 'cancelled' | 'suspended' | 'overdue';
export interface CustomerGateProjection {
  state: CustomerGateState | null;
  reason?: CommercialReason | 'role-required';
}
export type CustomerAccessEndpoint = '/api/access' | '/api/knowledge/access';

/** Match the destination's existing server admission policy. This never authorizes business requests. */
export function customerGateEndpoint(destination: string): CustomerAccessEndpoint {
  if (!destination.startsWith('/') || destination.startsWith('//')) return '/api/access';
  const url = new URL(destination, 'https://karda.invalid');
  if (url.origin !== 'https://karda.invalid' || url.searchParams.getAll('as').length > 1) return '/api/access';
  return (url.pathname === '/knowledge' || url.pathname.startsWith('/knowledge/')) &&
    (!url.searchParams.has('as') || url.searchParams.get('as') === 'customer')
    ? '/api/knowledge/access' : '/api/access';
}
const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;

/** Project only explicit server facts; missing or future decisions are an incomplete check. */
export function projectCustomerGate(raw: unknown, publicKnowledge: boolean): CustomerGateProjection {
  const state = record(raw);
  switch (state?.status) {
    case 'ready': return {state: publicKnowledge ? null : 'unavailable'};
    case 'open': return {state: !publicKnowledge && state.reason === 'dev-no-oidc' ? null : 'unavailable'};
    case 'anonymous': return {state: 'signin'};
    case 'inactive-account': return {state: 'inactive'};
    case 'no-workspace': return {state: 'workspace'};
    case 'product-unassigned': return {state: 'seat-required'};
    case 'role-required': return {state: 'permission-required', reason: 'role-required'};
    case 'unconfigured': return {state: 'unconfigured'};
    case 'authenticated': {
      if (publicKnowledge) return {state: 'unavailable'};
      const gates = record(state.gates), user = record(state.user), entitlement = record(state.entitlement);
      if (!gates || typeof gates.productAccess !== 'boolean' || !user || typeof user.canManage !== 'boolean' || !entitlement)
        return {state: 'unavailable'};
      if (gates.productAccess) return {state: null};
      const member = !user.canManage;
      if (entitlement.status === null && gates.cta === 'subscribe')
        return {state: member ? 'subscription-member' : 'subscription'};
      if ((entitlement.status === 'expired' || entitlement.status === 'cancelled' || entitlement.status === 'suspended') && gates.cta === 'renew')
        return {state: member ? 'renew-member' : 'renew', reason: entitlement.status};
      if (entitlement.status === 'overdue' && gates.cta === 'pay')
        return {state: member ? 'renew-member' : 'renew', reason: 'overdue'};
      return {state: 'unavailable'};
    }
    default: return {state: 'unavailable'};
  }
}

/** Product-specific detail uses FW's content slot; all layout, actions and checking stay in FW. */
export function customerGateCopy(result: CustomerGateProjection | undefined, locale: string): {title: string; hint: string} | undefined {
  if (!result) return undefined;
  const zh = locale === 'zh-CN', member = result.state === 'renew-member';
  if (result.state === 'unavailable') return {
    title: zh ? '\u6682\u65f6\u65e0\u6cd5\u5b8c\u6210\u8bbf\u95ee\u68c0\u67e5' : 'Unable to complete the access check',
    hint: zh ? '\u5c1a\u672a\u53d6\u5f97\u6709\u6548\u7684\u767b\u5f55\u6216\u5e73\u53f0\u68c0\u67e5\u7ed3\u679c\u3002\u8bf7\u91cd\u65b0\u68c0\u67e5\uff1b\u6301\u7eed\u51fa\u73b0\u65f6\u8bf7\u8054\u7cfb\u652f\u6301\u3002' : 'A valid session or platform check result is unavailable. Check again, or contact support if this continues.',
  };
  if (result.reason === 'role-required') return {
    title: zh ? '\u7f3a\u5c11\u4ea7\u54c1\u8bbf\u95ee\u6743\u9650' : 'Product permission required',
    hint: zh ? '\u5f53\u524d\u8d26\u53f7\u7684\u4ea7\u54c1\u89d2\u8272\u672a\u6388\u4e88\u8bbf\u95ee\u6743\u9650\u3002\u8bf7\u8054\u7cfb\u4ea7\u54c1\u7ba1\u7406\u5458\u6838\u5bf9\u89d2\u8272\uff0c\u5b8c\u6210\u540e\u91cd\u65b0\u68c0\u67e5\u3002' : 'Your product roles do not grant access. Ask a product administrator to review them, then check again.',
  };
  if (!result.reason) return undefined;
  const titles = {
    expired: ['\u8ba2\u9605\u5df2\u5230\u671f', 'Subscription expired'],
    cancelled: ['\u8ba2\u9605\u5df2\u53d6\u6d88', 'Subscription cancelled'],
    suspended: ['\u8ba2\u9605\u5df2\u6682\u505c', 'Subscription suspended'],
    overdue: ['\u8ba2\u9605\u4ed8\u6b3e\u5f85\u5904\u7406', 'Subscription payment required'],
  };
  return {title: titles[result.reason][zh ? 0 : 1], hint: zh
    ? member ? '\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u7684 KARDA \u8ba2\u9605\u65e0\u6cd5\u63d0\u4f9b\u8bbf\u95ee\u3002\u8bf7\u8054\u7cfb\u5de5\u4f5c\u7a7a\u95f4\u7ba1\u7406\u5458\u5904\u7406\u8ba2\u9605\uff0c\u5b8c\u6210\u540e\u91cd\u65b0\u68c0\u67e5\u3002'
      : '\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u7684 KARDA \u8ba2\u9605\u65e0\u6cd5\u63d0\u4f9b\u8bbf\u95ee\u3002\u8bf7\u524d\u5f80\u5904\u7406\u8ba2\u9605\uff0c\u5b8c\u6210\u540e\u91cd\u65b0\u68c0\u67e5\u3002'
    : member ? 'The KARDA subscription for this workspace does not provide access. Ask a workspace administrator to resolve it, then check again.'
      : 'The KARDA subscription for this workspace does not provide access. Review the subscription, then check again.'};
}


export function customerGateCheckingCopy(publicKnowledge:boolean,locale:string){
 const zh=locale==='zh-CN';
 return {title:zh?(publicKnowledge?'\u6b63\u5728\u786e\u8ba4\u77e5\u8bc6\u5de5\u4f5c\u7a7a\u95f4':'\u6b63\u5728\u68c0\u67e5\u4ea7\u54c1\u8bbf\u95ee\u72b6\u6001'):(publicKnowledge?'Checking your knowledge workspace':'Checking product access'),
  hint:zh?(publicKnowledge?'\u6b63\u5728\u786e\u8ba4\u5f53\u524d\u8d26\u53f7\u4e0e\u5de5\u4f5c\u7a7a\u95f4\uff0c\u5b8c\u6210\u540e\u5c06\u8fdb\u5165\u77e5\u8bc6\u5de5\u4f5c\u53f0\u3002':'\u6b63\u5728\u786e\u8ba4\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u7684\u8ba2\u9605\u548c\u4f7f\u7528\u6743\u9650\uff0c\u8bf7\u7a0d\u5019\u3002'):(publicKnowledge?'Confirming your account and workspace before opening the knowledge workspace.':'Confirming the subscription and access for your current workspace. Please wait.')};
}
