import type { AuthUser } from '../auth/lib/claims';
import { permits, type ProductAccess } from '../authz/policy';
import { ctaFor, hasDataAccess, hasProductAccess, type Entitlement } from '../entitlement/types';
import type { PlatformContext } from '../platform/ticket';
import type { AccessState } from './types';

interface EntryPorts {
  context(user: AuthUser): Promise<PlatformContext>;
  entitlement(context: PlatformContext): Promise<Entitlement>;
  assigned(context: PlatformContext): Promise<boolean>;
  access(input: {workspaceId: string; sub: string; roles: string[]}): Promise<ProductAccess>;
}

/** Presentation only. Business requests retain userAdmission and their permission fences. */
export async function productEntryState(user: AuthUser | null, ports: EntryPorts): Promise<AccessState> {
  if (!user) return {status: 'anonymous'};
  if (user.accountStatus && user.accountStatus !== 'active') return {status: 'inactive-account'};
  if (!user.activeOrg || !user.activeWorkspace) return {status: 'no-workspace', user};

  const context = await ports.context(user);
  if (context.subject !== user.sub || context.orgId !== user.activeOrg || context.workspaceId !== user.activeWorkspace)
    throw new Error("product_entry_context_mismatch");
  // Platform product-access includes subscription coverage. A false result alone
  // cannot distinguish an expired subscription from a missing/revoked seat.
  const entitlement = await ports.entitlement(context);
  if (entitlement.workspace_id !== context.workspaceId || entitlement.product !== "karda")
    throw new Error("product_entry_entitlement_mismatch");
  if (hasProductAccess(entitlement)) {
    if (!await ports.assigned(context)) return {status: 'product-unassigned'};
    const productAccess = await ports.access({workspaceId: context.workspaceId, sub: user.sub, roles: user.roles});
    if (!permits(productAccess, 'product.enter')) return {status: 'role-required'};
    user = {...user, productAccess};
  }
  // Subscription management eligibility is a workspace/platform fact. A local
  // content role must not turn a member into a billing administrator.
  return {status: 'authenticated', user, entitlement, gates: {
    productAccess: hasProductAccess(entitlement),
    dataAccess: hasDataAccess(entitlement),
    cta: ctaFor(entitlement),
  }};
}
