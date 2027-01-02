import { userAdmission } from "../../../platform/admission";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getOidcConfig } from "../../../auth/lib/config";
import { resolveSessionUser } from "../../../auth/lib/session";
import { devLoginEnabled, decodeDevSession, DEV_LOGIN_COOKIE } from "../../../auth/lib/dev-login";
import type { AuthUser } from "../../../auth/lib/claims";
import { getEntitlementResolver } from "../../../entitlement/resolver";
import { ctaFor, hasDataAccess, hasProductAccess } from "../../../entitlement/types";
import { isDeployedStage } from "../../../lib/deploy-stage";
import type { AccessState } from "../../../access/types";

// GET /api/product/access - the one call a product front door makes.
//
// It exists because the two facts a gate needs live in different places by
// design: identity comes from the RP session and entitlement is never in the
// token (D12 - always fetched via C2). A client fetching /auth/session and
// /api/entitlement in parallel would be reading the same session twice, and
// those two reads race: both call getAuthUser, which silently refreshes an
// access token inside 60s of expiry using a ROTATING refresh token. One
// rotation wins, the other gets invalid_grant - so a perfectly signed-in user
// can see "authenticated" from one call and 401 from the other.
//
// Resolving once server-side removes the race, halves the Redis and JWKS work,
// and lets the gate render a single decision instead of reconciling two.
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  let response: Response;
  try { response = await accessResponse(); }
  catch { response = NextResponse.json({ error: "platform_unavailable" }, { status: 503 }); }
  response.headers.set("Cache-Control", "no-store");
  return response;
}

async function accessResponse(): Promise<Response> {
  const cfg = getOidcConfig();

  const jar = await cookies();

  // Preserve the explicitly gated local development mode.
  // Preserve the explicitly gated local development mode.
  // Preserve the explicitly gated local development mode.
  // Preserve the explicitly gated local development mode.
  // Preserve the explicitly gated local development mode.
  let user: AuthUser | null = null;
  if (devLoginEnabled(cfg.enabled)) {
    user = decodeDevSession(jar.get(DEV_LOGIN_COOKIE)?.value);
  } else if (!cfg.enabled) {
    // Preserve the explicitly gated local development mode.
    // Preserve the explicitly gated local development mode.
    const state: AccessState = isDeployedStage()
      ? { status: "unconfigured" }
      : { status: "open", reason: "dev-no-oidc" };
    return NextResponse.json(state);
  } else {
    const rpsid = jar.get(cfg.cookieName)?.value;
    const result = await resolveSessionUser(cfg, rpsid);
    if (!result.available) return NextResponse.json({ error: "session_unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } });
    user = result.user;
  }

  if (!user) return NextResponse.json({ status: "anonymous" } satisfies AccessState);

  // A suspended or closed account is not a session (080-rp 2.6). Kept distinct
  // from anonymous: sending this user to sign in again would loop them.
  if (user.accountStatus && user.accountStatus !== "active") {
    return NextResponse.json({ status: "inactive-account" } satisfies AccessState);
  }

  // Signed in, but the session carries no workspace to scope entitlement to.
  // Nothing to resolve, and re-authenticating will not add one.
  if (!user.activeWorkspace) {
    return NextResponse.json({ status: "no-workspace", user } satisfies AccessState);
  }

  const admission = devLoginEnabled(cfg.enabled) ? null : await userAdmission(user);
  if (admission && !admission.entitlement) {
    return NextResponse.json({ status: "product-unassigned" } satisfies AccessState);
  }
  if (admission?.error === "role_required" && !admission.allowed) {
    return NextResponse.json({ status: "role-required" } satisfies AccessState);
  }
  if (admission?.productAccess) {
    user.productAccess = admission.productAccess;
    user.canManage = admission.productAccess.permissions.includes("product.manage");
    user.isWorkspaceOwner = admission.productAccess.roles.includes("owner");
  }
  const entitlement = admission?.entitlement ?? await getEntitlementResolver().resolve(user.activeWorkspace);
  return NextResponse.json({
    status: "authenticated",
    user,
    entitlement,
    gates: {
      productAccess: hasProductAccess(entitlement),
      dataAccess: hasDataAccess(entitlement),
      cta: ctaFor(entitlement),
    },
  } satisfies AccessState);
}
