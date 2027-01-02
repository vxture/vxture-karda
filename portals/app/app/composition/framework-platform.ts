import {
  createPlatformTransport, createRegisteredHttpBinding, PLATFORM_OPERATIONS, platformJson,
  type PlatformOperation, type RegisteredPlatformHost,
} from '@vxturestudio/app-framework-server/platform';
import { createHash } from 'node:crypto';
import { frameworkIdentity } from './framework-identity';
import type { PlatformContext } from '../platform/ticket';

const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** Legacy product call sites are thin mounts into the current FW operation directory. */
export async function frameworkPlatformRequest(
  path: string, context: PlatformContext, init: RequestInit = {}, base = process.env.PLATFORM_API_URL,
): Promise<Response> {
  context = Object.freeze({ orgId: context.orgId, workspaceId: context.workspaceId, subject: context.subject, subjectToken: context.subjectToken, assertCurrent: context.assertCurrent });
  if (!base || !context.orgId || !context.workspaceId || Boolean(context.subject)!==Boolean(context.subjectToken) || !path.startsWith('/') || path.startsWith('//')) {
    throw Error('platform_context_required');
  }
  const origin=new URL(base);if(origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password)throw Error('platform_origin_unconfigured');
  const identity = frameworkIdentity('customer'), target = new URL(path, origin.origin);
  const operation = (Object.keys(PLATFORM_OPERATIONS) as PlatformOperation[]).find(key => {
    const spec = PLATFORM_OPERATIONS[key];
    return spec.path === target.pathname && spec.method === (init.method ?? 'GET') && key !== 'commercial.entitlements-batch';
  });
  if (!operation || !operation.startsWith('commercial.')) throw Error('framework_operation_unregistered');
  const stamp = fingerprint([identity.namespace, context.orgId, context.workspaceId, context.subject ?? null]);
  const scope = { plane: 'customer' as const, partition: identity.namespace, scopeKey: stamp,
    generation: 1, bindingRevision: identity.namespace };
  const host: RegisteredPlatformHost = {
    async current() {
      await context.assertCurrent?.();
      if (frameworkIdentity('customer').namespace !== identity.namespace) throw Error('platform_context_changed');
      return scope;
    },
    origin: async () => new URL(base).origin,
    async authorize(_operation, _context, request) {
      await context.assertCurrent?.();
      const ticket = context.subjectToken
        ? await identity.oidc.exchangeObo({ subject: context.subject!, subjectToken: context.subjectToken,
          organizationId: context.orgId, workspaceId: context.workspaceId })
        : await identity.oidc.exchangeService(context.workspaceId, 'workspace');
      await context.assertCurrent?.();
      const headers = new Headers(request.headers); headers.set('Authorization', `Bearer ${ticket.token}`);
      return new Request(request, { headers });
    },
  };
  const transport = createPlatformTransport(createRegisteredHttpBinding(host), [operation]);
  try {
    const headers = Object.fromEntries(new Headers(init.headers));
    const lease = await transport.request(operation, {
      query: Object.fromEntries(target.searchParams), headers,
      ...(init.body ? { body: typeof init.body === 'string' ? JSON.parse(init.body) : (() => { throw Error('platform_json_required'); })() } : {}),
      ...(init.signal ? { signal: init.signal } : {}),
    });
    if (lease.response.status === 204) { await lease.assertCurrent(); lease.release(); return new Response(null, { status: 204 }); }
    const status = lease.response.status;
    const value = await platformJson(lease, operation);
    return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
  } finally { transport.dispose(); }
}

/** Dedicated product-wide read binding, separate from workspace service and user OBO. */
export async function frameworkProvisioningPage(cursor?:string){
 const identity=frameworkIdentity('customer'),operation='commercial.provisioning' as const;
 const scope={plane:'customer' as const,partition:identity.namespace,scopeKey:fingerprint([identity.namespace,'provisioning-read']),generation:1,bindingRevision:identity.namespace};
 const host:RegisteredPlatformHost={current:async()=>{if(frameworkIdentity('customer')!==identity)throw Error('provisioning_registration_changed');return scope;},origin:async()=>{const base=process.env.PLATFORM_API_URL;if(!base)throw Error('provisioning_read_unconfigured');return new URL(base).origin;},authorize:async(_operation,_context,request)=>{const ticket=await identity.oidc.exchangeService(null,'provisioning-read');const headers=new Headers(request.headers);headers.set('authorization','Bearer '+ticket.token);return new Request(request,{headers});}};
 const transport=createPlatformTransport(createRegisteredHttpBinding(host),[operation]);
 try{const lease=await transport.request(operation,{query:{limit:'200',...(cursor?{cursor}:{})}});if(!lease.response.ok){const status=lease.response.status;lease.cancel();throw Error('provisioning_read_'+status);}return await platformJson(lease,operation);}finally{transport.dispose();}
}
