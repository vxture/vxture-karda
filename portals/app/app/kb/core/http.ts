import { cookies } from 'next/headers';
import { getOidcConfig } from '../../auth/lib/config';
import { operationsConfig } from '../../operations/lib/config';
import { operatorContext, withOperatorAuthority } from '../../operations/lib/access';
import { workforceActor } from './actors';
import { customerActor } from './customer-actor';
import { dispatchCoreRequest, coreFailure } from './http-dispatch';
export { workforceActor } from './actors';
export { customerActor } from './customer-actor';

export async function coreHttp(req: Request, realm: 'workforce' | 'customer') {
    try {
        if (req.method !== 'GET') {
            const origin = req.headers.get('origin'), expected = realm === 'workforce' ? operationsConfig().appOrigin : getOidcConfig().appOrigin;
            if (!origin || origin !== (expected || new URL(req.url).origin))
                throw Error('core_forbidden');
            if (Number(req.headers.get('content-length') ?? 0) > 9 * 1024 * 1024)
                throw Error('core_invalid_input');
        }
        if (realm === 'workforce') {
            const op = await operatorContext();
            return await withOperatorAuthority(op, () => dispatchCoreRequest(req, workforceActor(op.sub), 'workforce', op.rpsid));
        }
        return await dispatchCoreRequest(req, customerActor(), 'customer', (await cookies()).get(getOidcConfig().cookieName)?.value ?? '');
    }
    catch (e) {
        return coreFailure(e);
    }
}
