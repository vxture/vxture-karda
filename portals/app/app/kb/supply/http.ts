import { scoped } from '../core/repository';
import { NextResponse } from 'next/server';
import { publicCustomer } from './identity';
import { catalog } from './resolve';
import { browse, consumerCommand, manageCommand } from './management';
import { executeSupply, supplyOriginal } from './execute';
import { failure, type ConsumerActor } from './contract';
import { customerActor } from '../core/http';
import { workforceActor } from '../core/actors';
import { fingerprint, permitted } from '../core/contract';
import { operatorContext, withOperatorAuthority } from '../../operations/lib/access';
import { operationsConfig } from '../../operations/lib/config';
import { getOidcConfig } from '../../auth/lib/config';
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
async function body(req: Request) {
    const reader = req.body?.getReader();
    if (!reader)
        throw Error('supply_invalid_input');
    const parts: Uint8Array[] = [];
    let n = 0;
    try {
        for (;;) {
            const r = await reader.read();
            if (r.done)
                break;
            n += r.value.length;
            if (n > 131072)
                throw Error('supply_budget');
            parts.push(r.value);
        }
    }
    finally {
        reader.releaseLock();
    }
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
export async function supplyHttp(req: Request, realm: 'customer' | 'workforce' = 'customer') {
    try {
        const origin = realm === 'workforce' ? operationsConfig().appOrigin : getOidcConfig().appOrigin;
        if (req.method !== 'GET' && req.headers.get('origin') !== (origin || new URL(req.url).origin))
            throw Error('supply_scope_denied');
        const handle = async (actor: ConsumerActor, manager: ReturnType<typeof customerActor>) => {
            await actor.resolve();
            const u = new URL(req.url);
            if (req.method === 'GET') {
                if (u.searchParams.get('view') === 'policies')
                    return NextResponse.json(await scoped(manager, 'publish', u.searchParams.get('kb') ?? '', async (db, s) => {
                        if (s.collaboration)
                            throw Error('supply_scope_denied');
                        return { items: (await db.query('SELECT * FROM karda_kb.supply_policy WHERE kb_id=$1 ORDER BY created_at DESC', [u.searchParams.get('kb')])).rows };
                    }), { headers });
                if (u.searchParams.get('view') === 'catalog')
                    return NextResponse.json(await catalog(actor), { headers });
                let canManage = false, ownerConfirmationAllowed=false;
                try {
                    const authority=await manager.resolve();canManage=permitted(authority,'create');ownerConfirmationAllowed=authority.productOwner===true;
                }
                catch { }
                const managed: ConsumerActor = { resolve: async () => ({ ...await actor.resolve(), manage: canManage }) };
                const view=await browse(managed);let authority:Awaited<ReturnType<typeof manager.resolve>>|null=null;try{authority=await manager.resolve()}catch{}
                const bundles=view.bundles.map((b:any)=>({...b,maintenance:{edit:!!b.maintenance?.edit&&!!authority&&permitted(authority,'create'),activate:!!b.maintenance?.activate&&!!authority&&permitted(authority,'publish'),stop:!!b.maintenance?.stop&&!!authority&&permitted(authority,'publish')}}));
                let policyLibraries:any[]=[];if(authority)try{const a=authority;policyLibraries=await scoped(manager,'read',undefined,async db=>(await db.query('SELECT id,name FROM karda_kb.knowledge_base WHERE deleted_at IS NULL')).rows.filter(k=>permitted(a,'archive',k.id)&&permitted(a,'publish',k.id)))}catch{}
                return NextResponse.json({...view,bundles,policyLibraries,canCreate:canManage,ownerConfirmationAllowed}, { headers });
            }
            const c = await body(req);
            if (c.action === 'invoke') {
                const result = await executeSupply(actor, c.invocation);
                return NextResponse.json(result.body, { status: result.status, headers });
            }
            if (c.action === 'original' || c.action === 'preview') {
                const result = await supplyOriginal(actor, c.invocation, undefined, undefined, c.action === 'preview' ? String(c.key ?? '') : undefined);
                return new Response(new Uint8Array(result.bytes), { headers: { ...headers, 'Content-Type': result.mime, 'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(result.filename) } });
            }
            return NextResponse.json(await (['preferenceSave', 'feedback'].includes(c.action) ? consumerCommand(actor, c) : manageCommand(manager, { resolve: async () => ({ ...await actor.resolve(), manage: permitted(await manager.resolve(), 'create') }) }, c)), { headers });
        };
        if (realm === 'workforce') {
            const op = await operatorContext();
            return await withOperatorAuthority(op, async () => { const manager = workforceActor(op.sub), actor: ConsumerActor = { resolve: async () => { const s = await manager.resolve(); return { principal: 'workforce:' + s.subject, product: 'karda', tenant: null, workspace: null, mode: 'workforce', home: s.space, stamp: s.stamp, manage: permitted(s, 'create'), privateActor: manager }; } }; return handle(actor, manager); });
        }
        return await handle(publicCustomer(), customerActor());
    }
    catch (e) {
        const f = failure(e);
        return NextResponse.json({ error: f.code }, { status: f.status, headers });
    }
}
