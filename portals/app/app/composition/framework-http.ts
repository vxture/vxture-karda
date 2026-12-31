import { productBrowserCallback } from '@vxturestudio/app-framework-server';
import { productNavigation } from './route-policy';
import { frameworkIdentity } from './framework-identity';
import type { KnowledgeRealm } from '../kb/workbench/context';

/** Next routes are only mounts. FW owns session, CSRF, protocol and redirect behavior. */
export async function frameworkHttp(request: Request, plane: KnowledgeRealm): Promise<Response> {
  try { const response = await frameworkIdentity(plane).app.handleMounted(request);
    return new URL(request.url).pathname.endsWith('/auth/callback')
      ? await productBrowserCallback(response, productNavigation(plane)) : response; }
  catch { return Response.json({ error: 'identity_unavailable' }, {
    status: 503, headers: { 'Cache-Control': 'no-store' },
  }); }
}
