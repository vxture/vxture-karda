import { consumerCommand } from './management';
import { consumerTx } from './repository';
import { authenticateS2S } from '../tools/gateway';
import { customerSnapshot } from '../core/actors';
import { fingerprint, stableId } from '../core/contract';
import type { AuthUser } from '../../auth/lib/claims';
import { catalog } from './resolve';
import { executeSupply, supplyOriginal } from './execute';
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
        await actor.resolve();
        if (value.action === 'feedback')
            return { status: 200, body: await consumerCommand(actor, value) };
        if (value.action === 'trace')
            return { status: 200, body: await consumerTx(actor, async (db) => ({ calls: (await db.query('SELECT id,request_id,action,manifest_hash,manifest,status,result_count,output_bytes,reason_code,created_at FROM karda_kb.supply_execution ORDER BY created_at DESC LIMIT 100')).rows })) };
        if (value.action === 'catalog')
            return { status: 200, body: await catalog(actor) };
        if (value.action === 'original' || value.action === 'preview') {
            const out = await supplyOriginal(actor, value.invocation, undefined, undefined, value.action === 'preview' ? String(value.key ?? '') : undefined);
            return { status: 200, body: { mime: out.mime, filename: out.filename, base64: out.bytes.toString('base64') } };
        }
        return await executeSupply(actor, value.action === 'invoke' ? value.invocation : value);
    }
    catch (e) {
        const f = failure(e);
        return { status: f.status, body: { error: f.code } };
    }
}
