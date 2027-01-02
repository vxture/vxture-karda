/** Trusted product registration and policy ports. RP and platform protocols belong to FW. */
import Redis from 'ioredis';
import { PRODUCT_ROUTE_POLICY } from './route-policy';
import {
  basicClientAuthorization, createBoundOidcClient, createBoundWorkforceAuthority,
  createRedisRpStore, createRegisteredPlaneApp, customerResourceReport, workforceResourceReport, projectHistoryPage,
  type RegisteredPlaneOptions, type WorkforceAssociation,
} from '@vxturestudio/app-framework-server';
import {
  createRegisteredHttpBinding, createPlatformTransport,
  type RegisteredPlatformHost, type PlatformOperation,
} from '@vxturestudio/app-framework-server/platform';
import { createHash } from 'node:crypto';
import { getOidcConfig } from '../auth/lib/config';
import { operationsConfig, operationsProductId } from '../operations/lib/config';
import type { KnowledgeRealm } from '../kb/workbench/context';

const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
let redis: Redis | undefined;
const redisPort = { async eval(script: string, keys: readonly string[], args: readonly string[]) {
  redis ??= new Redis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379', {
    lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 5000, commandTimeout: 10000,
  });
  return redis.eval(script, keys.length, ...keys, ...args);
} };
function configuration(plane: KnowledgeRealm) {
  const config = plane === 'customer' ? getOidcConfig() : operationsConfig();
  if (!config.enabled || !config.clientSecret || !config.appOrigin || !config.redirectUri) {
    throw Error(plane === 'workforce' ? 'operations_not_configured' : 'identity_not_configured');
  }
  return config;
}
function generation(plane: KnowledgeRealm) {
  const c = configuration(plane);
  return digest([plane, c.issuer, c.clientId, c.clientSecret, c.appOrigin, c.redirectUri,
    c.cookieName, process.env.DEPLOY_STAGE ?? 'production', process.env.KARDA_OPS_PRODUCT_ID ?? null]);
}
export function frameworkRequest(plane: KnowledgeRealm, sid: string, route = plane === 'workforce' ? '/api/operations/access' : '/api/access'): Request {
  const c = configuration(plane);
  return new Request(new URL(route, c.appOrigin), {
    headers: { cookie: `${c.cookieName}=${encodeURIComponent(sid)}` },
  });
}
export function frameworkAssociation(value: WorkforceAssociation) {
  return {
    product: 'karda' as const, subject: value.subject, authorized: value.authorized,
    role: value.role, authorizationVersion: value.revision,
    environment: process.env.DEPLOY_STAGE ?? 'production',
  };
}
function assemble(plane: KnowledgeRealm) {
  const namespace = generation(plane);
  const current = async (expected: string) => {
    try { return expected === namespace && generation(plane) === namespace; } catch { return false; }
  };
  const oidcHost: RegisteredPlaneOptions['oidc'] = {
    current,
    async binding() {
      if (!await current(namespace)) throw Error('identity_registration_changed');
      const c = configuration(plane);
      return {
        namespace,
        registration: { plane, issuer: c.issuer, clientId: c.clientId, productCode: 'karda', redirectUri: c.redirectUri },
        postLogoutRedirectUri: c.postLogoutRedirectUri,
        authorization: async () => {
          if (!await current(namespace)) throw Error('identity_registration_changed');
          const active = configuration(plane);
          return basicClientAuthorization(active.clientId, active.clientSecret);
        },
      };
    },
  };
  const workforceHost: NonNullable<RegisteredPlaneOptions['workforce']> = {
    current,
    async binding() {
      if (!await current(namespace)) throw Error('identity_registration_changed');
      const c = configuration('workforce');
      return { namespace, issuer: c.issuer, clientId: c.clientId, productId: operationsProductId(),
        authorization: async () => {
          if (!await current(namespace)) throw Error('identity_registration_changed');
          const active = configuration('workforce');
          return basicClientAuthorization(active.clientId, active.clientSecret);
        } };
    },
  };
  const oidc = createBoundOidcClient(namespace, plane, oidcHost);
  const authority = plane === 'workforce' ? createBoundWorkforceAuthority(namespace, workforceHost) : null;
  const c = configuration(plane);
  const app = createRegisteredPlaneApp({
    namespace, oidc: oidcHost, redis: redisPort,
    app: { plane, environment: process.env.DEPLOY_STAGE === 'beta' ? 'beta' : 'stable',
      appOrigin: c.appOrigin, cookieName: c.cookieName, sessionTtlSeconds: c.sessionTtlSeconds, routePolicy: PRODUCT_ROUTE_POLICY },
    matchesProduct: product => product === 'karda',
    ...(plane === 'workforce' ? { workforce: workforceHost } : {
      customerAccess: {
        async binding(session, scope) {
          const context = { plane: 'customer' as const, partition: namespace,
            scopeKey: digest([namespace, session.subject, scope.organizationId, scope.workspaceId]),
            generation: 1, bindingRevision: namespace };
          const host: RegisteredPlatformHost = {
            current: async () => {
              if (!await current(namespace)) throw Error('identity_registration_changed');
              return context;
            },
            origin: async () => {
              const base = process.env.PLATFORM_API_URL;
              if (!base) throw Error('platform_api_unconfigured');
              return new URL(base).origin;
            },
            async authorize(operation, _context, request) {
              const ticket = await oidc.exchangeObo({ subject: session.subject,
                subjectToken: session.accessToken, organizationId: scope.organizationId, workspaceId: scope.workspaceId });
              const url = new URL(request.url);
              if (operation === 'commercial.entitlements') {
                url.searchParams.set('workspace_id', scope.workspaceId);
                url.searchParams.set('product', 'karda');
              }
              const headers = new Headers(request.headers);
              headers.set('Authorization', `Bearer ${ticket.token}`);
              return new Request(url, { method: request.method, headers, signal: request.signal,
                ...(request.method === 'GET' ? {} : { body: await request.text() }) });
            },
          };
          return { host,
            matches: async selected => await current(namespace) && selected.subject === session.subject &&
              selected.organizationId === scope.organizationId && selected.workspaceId === scope.workspaceId,
            entitlements: {
              matches: async (workspace, product) => await current(namespace) && workspace === scope.workspaceId && product === 'karda',
              cachePartition: async () => digest([namespace, scope.organizationId, scope.workspaceId, 'commercial']),
            } };
        },
      },
    }),
    presentation: plane === 'customer' ? {
      customer: { resources: (commercial, workspace, scope) => customerResourceReport(commercial, workspace, 'karda', scope, []) },
    } : {
      workforceResources: (raw, scope) => workforceResourceReport(raw, operationsProductId(), process.env.DEPLOY_STAGE === 'beta' ? 'beta' : 'stable', scope, []),
      workforceHistory: (raw, scope, kind, query) => projectHistoryPage(raw, operationsProductId(), process.env.DEPLOY_STAGE === 'beta' ? 'beta' : 'stable', scope, kind, query),
      policy: {
        async permits(association, action, resource) {
          if (!association.authorized) return false;
          const { operationsPool, readAccess, permits } = await import('../operations/lib/access');
          const { OPS_PERMISSIONS } = await import('../operations/lib/identity');
          if (!OPS_PERMISSIONS.includes(action as typeof OPS_PERMISSIONS[number])) return false;
          const db = await operationsPool().connect();
          try { return permits(await readAccess(db, association.subject, frameworkAssociation(association)),
            action as typeof OPS_PERMISSIONS[number], resource ?? undefined); } finally { db.release(); }
        },
        async audit(event) {
          const { operationsPool } = await import('../operations/lib/access');
          const { audit } = await import('../operations/lib/store');
          const db = await operationsPool().connect();
          try { await audit(db, event.subject, event.action, event.resource ?? 'product',
            'Framework current product authorization', { result: event.result, revision: event.revision }); }
          finally { db.release(); }
        },
      },
    },
  });
  return { namespace, app, oidc, authority, store: createRedisRpStore(redisPort, c.sessionTtlSeconds),
    dispose() { app.dispose(); oidc.dispose(); authority?.dispose(); } };
}
type Identity = ReturnType<typeof assemble>;
const identities = new Map<KnowledgeRealm, Identity>();
export function frameworkIdentity(plane: KnowledgeRealm): Identity {
  const namespace = generation(plane), existing = identities.get(plane);
  if (existing?.namespace === namespace) return existing;
  existing?.dispose();
  const value = assemble(plane); identities.set(plane, value); return value;
}
export async function frameworkIdentityContext(plane: KnowledgeRealm, sid: string) {
  return frameworkIdentity(plane).app.serverContext(frameworkRequest(plane, sid));
}
/** Background delegation must not refresh an employee/customer's login session. */
export async function frameworkBackgroundContext(plane: KnowledgeRealm, id: string) {
  const identity = frameworkIdentity(plane);
  const session = await identity.store.read(identity.namespace, id);
  if (!session) return null;
  const claims = await identity.oidc.verify(session.accessToken);
  if (claims.sub !== session.subject || !await identity.oidc.claims(claims, 'session') || !await identity.oidc.central(session)) return null;
  const after = await identity.store.read(identity.namespace, id);
  if (frameworkIdentity(plane) !== identity || !after || after.subject !== session.subject || after.sid !== session.sid || after.accessToken !== session.accessToken) throw Error('identity_context_changed');
  return { id, session, claims };
}
export async function disposeFrameworkIdentity() {
  for (const identity of identities.values()) identity.dispose();
  identities.clear();
  const active = redis; redis = undefined;
  if (active) await active.quit();
}

/** Platform protocol ownership is explicit; products cannot introduce arbitrary endpoints. */
export { createRegisteredHttpBinding, createPlatformTransport };
export type { PlatformOperation };
