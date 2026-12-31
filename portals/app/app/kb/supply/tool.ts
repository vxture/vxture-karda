import {executeConsumerAction} from './application';
import { authenticateS2S } from '../tools/gateway';
import { customerSnapshot } from '../core/actors';
import { fingerprint, stableId } from '../core/contract';
import type { AuthUser } from '../../auth/lib/claims';
import { failure, type ConsumerActor } from './contract';
export async function supplyTool(req: Request, value: any) {
    try {
        const actor: ConsumerActor = { resolve: async () => {
                const auth = await authenticateS2S(req, true);
                if (!auth.ok)
                    throw Error(auth.status === 401 ? 'supply_unauthenticated' : 'supply_identity_unavailable');
                const c = auth.caller;
                return { principal: c.mode === 'obo' ? 'customer:' + c.user : 'product:' + c.callerProduct, product: c.callerProduct, tenant: c.org, workspace: c.workspace, mode: c.mode, home: stableId('karda:tenant:' + c.org), stamp: fingerprint(c), ...(c.mode === 'obo' ? { privateActor: { resolve: async () => {
                                const current = await authenticateS2S(req);
                                if (!current.ok)
                                    throw Error('supply_scope_denied');
                                const live = current.caller;
                                if (live.user !== c.user || live.org !== c.org || live.workspace !== c.workspace)
                                    throw Error('supply_authorization_changed');
                                return customerSnapshot({ sub: live.user!, activeOrg: live.org!, activeWorkspace: live.workspace!, productAccess: live.productAccess } as AuthUser);
                            } } } : {}) };
            } };
        const result=await executeConsumerAction(actor,value);
        return result.kind==='original'?{status:result.status,body:{mime:result.mime,filename:result.filename,base64:result.bytes.toString('base64')}}:{status:result.status,body:result.body};
    }
    catch (e) {
        const f = failure(e);
        return { status: f.status, body: { error: f.code } };
    }
}
