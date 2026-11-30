import { NextResponse } from 'next/server';
import { operatorContext, withOperatorAuthority, transaction, permits } from '../../operations/lib/access';
import { operationsConfig } from '../../operations/lib/config';
import { customerActor } from '../core/http';
import {corePool,setScope} from '../core/repository';
import type {AuthoritySnapshot} from '../core/contract';
async function librariesFor(s:AuthoritySnapshot):Promise<string[]>{const db=await corePool().connect();try{await db.query('BEGIN');await setScope(db,s,s.actions.read,[]);const rows=(await db.query('SELECT id FROM karda_kb.knowledge_base WHERE space_id=$1 AND deleted_at IS NULL',[s.space])).rows;await db.query('COMMIT');return rows.map(r=>r.id);}catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}}
import { fingerprint, permitted } from '../core/contract';
import { publicCustomer } from '../supply/identity';
import { consumerKey } from '../supply/contract';
import { getOidcConfig } from '../../auth/lib/config';
import { tenantScope } from './runtime';
import { failure } from './contract';
import { configurationView, configurationCommand, configurationTargets, type ConfigActor, type ConfigAuthority } from './service';
export function configActor(realm: 'customer' | 'workforce', sub?: string): ConfigActor { return { resolve: async () => { if (realm === 'workforce') {
        const a = await transaction(sub!, 'operations.enter', async (_db, a) => a);
        const read = permits(a, 'config.read') || permits(a, 'config.manage'), write = permits(a, 'config.manage');
        const manager = (await import('../core/actors')).workforceActor(sub!);
        const snapshot = await manager.resolve();
        const libs = await librariesFor(snapshot);
        return { subject: 'workforce:' + sub, stamp: fingerprint(a), productRead: read, productWrite: write, scopes: { personal: [consumerKey({ principal: 'workforce:' + sub, product: 'karda', tenant: null, workspace: null, mode: 'workforce', home: snapshot.space, stamp: snapshot.stamp })], library: libs }, writes: { personal: [consumerKey({ principal: 'workforce:' + sub, product: 'karda', tenant: null, workspace: null, mode: 'workforce', home: snapshot.space, stamp: snapshot.stamp })], library: libs.filter(id => permitted(snapshot, 'archive', id)) } };
    } const consumer = await publicCustomer().resolve(); let s: Awaited<ReturnType<ReturnType<typeof customerActor>['resolve']>> | null = null; try {
        s = await customerActor().resolve();
    }
    catch { } const tenant = tenantScope(consumer.home, consumer.workspace); const libraries = s ? await librariesFor(s) : []; return { subject: consumer.principal, stamp: fingerprint({ consumer: consumer.stamp, authority: s?.stamp }), productRead: false, productWrite: false, scopes: { tenant: [tenant], personal: [consumerKey(consumer)], library: libraries }, writes: { tenant: s?.configManage ? [tenant] : [], personal: [consumerKey(consumer)], library: s ? libraries.filter(id => permitted(s!, 'archive', id)) : [] } }; } }; }
export async function configHttp(req: Request, realm: 'customer' | 'workforce') { const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }; try {
    const handle = async (actor: ConfigActor) => { const p = new URL(req.url).searchParams; if (req.method === 'GET') {
        if (p.size === 0)
            return NextResponse.json(await configurationTargets(actor), { headers });
        if ([...p.keys()].some(k => !['level', 'scope'].includes(k)) || p.getAll('level').length !== 1 || p.getAll('scope').length !== 1)
            throw Error('config_invalid_input');
        return NextResponse.json(await configurationView(actor, p.get('level'), p.get('scope')), { headers });
    } const origin = realm === 'workforce' ? operationsConfig().appOrigin : getOidcConfig().appOrigin; if (req.headers.get('origin') !== origin || !req.headers.get('content-type')?.startsWith('application/json') || p.size)
        throw Error('config_forbidden'); const reader = req.body?.getReader(); if (!reader)
        throw Error('config_invalid_input'); let size = 0; const chunks: Uint8Array[] = []; try {
        for (;;) {
            const x = await reader.read();
            if (x.done)
                break;
            size += x.value.length;
            if (size > 65536) {
                await reader.cancel();
                throw Error('config_invalid_input');
            }
            chunks.push(x.value);
        }
    }
    finally {
        reader.releaseLock();
    } let body; try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }
    catch {
        throw Error('config_invalid_input');
    } return NextResponse.json(await configurationCommand(actor, body), { headers }); };
    if (realm === 'workforce') {
        const op = await operatorContext();
        return await withOperatorAuthority(op, () => handle(configActor(realm, op.sub)));
    }
    return await handle(configActor(realm));
}
catch (e) {
    const f = failure(e);
    return NextResponse.json({ error: f.code }, { status: f.status, headers });
} }
