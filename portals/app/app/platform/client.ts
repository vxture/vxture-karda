import { type PlatformContext } from "./ticket";
import { frameworkPlatformRequest } from '../composition/framework-platform';

/** Background jobs use signed-event/reconciliation anchors, never request-body org IDs. */
export async function workspacePlatformContext(workspaceId: string): Promise<PlatformContext> {
  const { getPrismaClient } = await import("../lib/db");
  const instance = await (await getPrismaClient()).provisionAnchor.findUnique({
    where: { workspaceId_productCode: { workspaceId, productCode: "karda" } },
    select: { tenantId: true },
  });
  if (!instance?.tenantId) throw new Error("workspace_platform_anchor_required");
  return { orgId: instance.tenantId, workspaceId, assertCurrent: async () => {
    const current = await (await getPrismaClient()).provisionAnchor.findUnique({
      where: { workspaceId_productCode: { workspaceId, productCode: 'karda' } }, select: { tenantId: true },
    });
    if (current?.tenantId !== instance.tenantId) throw Error('workspace_platform_anchor_changed');
  } };
}

export async function platformRequest(path: string, context: PlatformContext, init: RequestInit = {},
  baseUrl = process.env.PLATFORM_API_URL): Promise<Response> {
  return frameworkPlatformRequest(path, context, init, baseUrl);
}
