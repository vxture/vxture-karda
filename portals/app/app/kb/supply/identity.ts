/** Public consumption authenticates Accounts identity, not a private management subscription. */
import { cookies } from 'next/headers';
import { resolveSessionUser } from '../../auth/lib/session';
import { getOidcConfig } from '../../auth/lib/config';
import { fingerprint, stableId } from '../core/contract';
import { customerActor } from '../core/customer-actor';
import type { ConsumerActor } from './contract';
export function publicCustomer(): ConsumerActor {
    return { resolve: async () => {
            const cfg = getOidcConfig(), sid = (await cookies()).get(cfg.cookieName)?.value, resolved = await resolveSessionUser(cfg, sid);
            if (!resolved.available)
                throw Error('supply_identity_unavailable');
            const u = resolved.user;
            if (!u || !u.activeOrg || !u.activeWorkspace || u.accountStatus && u.accountStatus !== 'active')
                throw Error('supply_unauthenticated');
            return { principal: 'customer:' + u.sub, product: 'karda', tenant: u.activeOrg, workspace: u.activeWorkspace, mode: 'customer', stamp: fingerprint({ sub: u.sub, org: u.activeOrg, workspace: u.activeWorkspace, roles: u.roles, status: u.accountStatus }), home: stableId('karda:tenant:' + u.activeOrg), privateActor: customerActor() };
        } };
}
