import { cookies } from "next/headers";
import { getOidcConfig } from "../auth/lib/config";
import { frameworkIdentityContext } from '../composition/framework-identity';
import type { AuthUser } from "../auth/lib/claims";
import type { PlatformContext } from "./ticket";

/** Bridge an already-resolved RP user into a verified, server-only OBO context. */
export async function userPlatformContext(user: AuthUser): Promise<PlatformContext> {
  const cfg = getOidcConfig();
  const id = (await cookies()).get(cfg.cookieName)?.value;
  if (!id || !user.activeOrg || !user.activeWorkspace) throw new Error("user_context_required");
  const context = await frameworkIdentityContext('customer', id);
  if (!context) throw new Error("user_session_ended");
  const { session, claims } = context;
  if (claims.sub !== user.sub || claims.active_org !== user.activeOrg
    || claims.active_workspace !== user.activeWorkspace
    || typeof claims.exp !== "number" || claims.exp <= Date.now() / 1000) throw new Error("user_context_changed");
  return { orgId: user.activeOrg, workspaceId: user.activeWorkspace,
    subject: user.sub, subjectToken: session.accessToken,
    assertCurrent: async () => {
      const current = await frameworkIdentityContext('customer', id);
      if (!current || current.session.accessToken !== session.accessToken || current.claims.sub !== user.sub ||
        current.claims.active_org !== user.activeOrg || current.claims.active_workspace !== user.activeWorkspace) throw Error('user_context_changed');
    } };
}
