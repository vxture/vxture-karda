import { requireAuth } from '../api/http';
import { customerSnapshot } from './actors';
import type { Actor } from './contract';

export function customerActor(): Actor {
    return { resolve: async () => {
            const auth = await requireAuth('data.read');
            if (!auth.ok)
                throw Error(auth.response.status === 401 ? 'core_unauthenticated' : auth.response.status === 503 ? 'core_authority_unavailable' : 'core_forbidden');
            return customerSnapshot(auth.user);
        } };
}
