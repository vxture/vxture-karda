import {coreVisualCommand} from './visual';
import {box} from '../visual/contract';
import {buildCoreIndex,queryCoreIndex} from './semantic-index';
import {parsePackageRequest} from '../semantic/knowledge-package';
import {corePushCommand,corePushView} from './push';
import {semanticView,semanticCommand,semanticTopicExport} from './semantic';
import {feedbackView,resolveFeedback} from './feedback';
import {InventoryError} from '../../operations/lib/inventory-client';
import {employeeRunos,employeeModel} from './execution';
import { proposalFile, proposalOriginal } from './proposal-input';
import { releaseCatalog } from './catalog';
import { teamsView, teamCommand, collaborationView, collaborationCommand } from './collaboration';
import { contributionCommand } from './contributions';
import { publicationCommand, publicationPreview } from './publication';
import { scoped } from './repository';
import { visualSource } from '../visual/source';
import { legacyInventory, adoptLegacy } from './legacy';
import { cookies } from 'next/headers';
import { productionView, productionCommand, uploadSource, originalSource } from './production';
import { runTask } from './production-worker';
import { publishedView } from './published';
import { delegator, seal, open } from './delegation';
import { getOidcConfig } from '../../auth/lib/config';
/** Employee and customer adapters feed the same current-authority service. */
import { NextResponse } from 'next/server';
import { requireAuth } from '../api/http';
import { operatorContext, withOperatorAuthority, transaction } from '../../operations/lib/access';
import { operationsConfig } from '../../operations/lib/config';
import { PLATFORM_SPACE, fingerprint, stableId, type Actor, type Action, type AuthoritySnapshot } from './contract';
import { detail, execute, overview, readRelease, readRevision, manifest } from './service';
import { workforceActor, customerSnapshot } from './actors';
export { workforceActor } from './actors';
export function customerActor(): Actor {
    return { resolve: async () => {
            const auth = await requireAuth('data.read');
            if (!auth.ok)
                throw Error(auth.response.status === 401 ? 'core_unauthenticated' : auth.response.status === 503 ? 'core_authority_unavailable' : 'core_forbidden');
            return customerSnapshot(auth.user);
        } };
}
function failure(e: unknown) { const code = e instanceof Error ? e.message : 'core_unavailable'; const inventory=/^(inventory_[a-z0-9_]+|METERING_PROFILE_DISABLED|REPORTER_REVOKED|REPORTER_SCOPE_MISMATCH|GAUGE_SNAPSHOT_CONFLICT)$/.test(code); const status = /^(push|graph|identity|subscription|semantic_topic|semantic_summary)_/.test(code)?/denied/.test(code)?403:/conflict|changed|stale/.test(code)?409:/invalid|cycle|type_mismatch|empty|incomplete/.test(code)?400:/budget|limit/.test(code)?413:503:e instanceof InventoryError?e.status>=500?503:e.status:code === 'core_unauthenticated' || code === 'operations_unauthenticated' ? 401 : code === 'core_not_found' ? 404 : code.includes('forbidden') || code.includes('not_associated') || code === 'capacity_exceeded' ? 403 : ['core_release_unavailable','core_source_unavailable'].includes(code)||code.includes('conflict') || code.includes('changed') || code.includes('stale') ? 409 : code.startsWith('config_') ? (/paused|restricted/.test(code)?403:/changed|conflict/.test(code)?409:400) : code.startsWith('core_') && !['core_unavailable', 'core_authority_unavailable'].includes(code) ? 400 : 503; return NextResponse.json({ error: status === 503&&!inventory ? 'core_unavailable' : code }, { status, headers: { 'Cache-Control': 'no-store' } }); }
async function boundedBody(req: Request, max: number) {
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = req.body?.getReader();
    if (!reader)
        return new Uint8Array();
    try {
        for (;;) {
            const r = await reader.read();
            if (r.done)
                break;
            size += r.value.byteLength;
            if (size > max) {
                await reader.cancel();
                throw Error('core_source_budget');
            }
            chunks.push(r.value);
        }
    }
    finally {
        reader.releaseLock();
    }
    return new Uint8Array(Buffer.concat(chunks.map(c => Buffer.from(c))));
}
async function handle(req: Request, actor: Actor, realm: 'workforce' | 'customer', rpsid: string) {
    const s = await actor.resolve(), delegate = rpsid ? delegator(s, rpsid) : undefined;
    const workerDeps = { delegate, secret: (id: string, cipher: string) => String(open(realm, 'connection:' + id, cipher)) };
    if (req.method === 'GET') {
        const u = new URL(req.url), id = u.searchParams.get('id'), release = u.searchParams.get('release'), revision = u.searchParams.get('revision'), view = u.searchParams.get('view');
        if(id&&view==='push')return NextResponse.json(await corePushView(actor,id,Object.fromEntries(u.searchParams)),{headers:{'Cache-Control':'no-store'}});
        if(id&&view==='semantic')return NextResponse.json(await semanticView(actor,id,Object.fromEntries(u.searchParams)),{headers:{'Cache-Control':'no-store'}});
        if(id&&view==='topicExport'){const markdown=u.searchParams.get('format')==='markdown',value=await semanticTopicExport(actor,id,u.searchParams.get('dossier')??'',u.searchParams.get('summary')??undefined,markdown);return new Response(markdown?String(value):JSON.stringify(value),{headers:{'Cache-Control':'no-store','Content-Type':markdown?'text/markdown; charset=utf-8':'application/json','Content-Disposition':'attachment; filename=knowledge-topic.'+(markdown?'md':'json')}});}
        if (view === 'catalog')
            return NextResponse.json(await releaseCatalog(actor), { headers: { 'Cache-Control': 'no-store' } });
        if(id&&view==='feedback')return NextResponse.json(await feedbackView(actor,id),{headers:{'Cache-Control':'no-store'}});
        if (id && view === 'auditExport')
            return NextResponse.json(await scoped(actor, 'read', id, async (db, s) => {
                if (s.collaboration)
                    throw Error('core_responsible_team_required');
                return { events: (await db.query('SELECT actor,action,note,created_at FROM karda_kb.knowledge_audit WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 1000', [id])).rows };
            }), { headers: { 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename=knowledge-audit.json' } });
        if (id && view === 'withdrawImpact')
            return NextResponse.json(await scoped(actor, 'publish', id, async (db) => ({ head: (await db.query('SELECT release_id,state,version FROM karda_kb.knowledge_release_head WHERE kb_id=$1', [id])).rows[0] ?? null, affected: (await db.query('SELECT id,audience,created_at FROM karda_kb.knowledge_release WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 100', [id])).rows, explanation: '撤回立即阻断本库所有固定版本与有效发布读取；历史保留，恢复需当前审核与新激活。跨库服务在T4对接。' })), { headers: { 'Cache-Control': 'no-store' } });
        if (view === 'teams')
            return NextResponse.json(await teamsView(actor), { headers: { 'Cache-Control': 'no-store' } });
        if (id && view === 'collaboration')
            return NextResponse.json(await collaborationView(actor, id), { headers: { 'Cache-Control': 'no-store' } });
        if (id && view === 'disclosurePreview')
            return NextResponse.json(await scoped(actor, 'publish', id, async (db, s) => {
                if (s.collaboration)
                    throw Error('core_responsible_team_required');
                return publicationPreview(db, id, await manifest(db, id));
            }), { headers: { 'Cache-Control': 'no-store' } });
        if (view === 'legacy')
            return NextResponse.json(await legacyInventory(actor), { headers: { 'Cache-Control': 'no-store' } });
        if (id && view === 'preview') {
            const asset = u.searchParams.get('asset') ?? '', original = await originalSource(actor, id, asset), key = u.searchParams.get('key') ?? '';
            if (key.length > 256)
                throw Error('core_invalid_input');
            let rendered = await visualSource('render', original.mime, original.bytes, key);
            const region=u.searchParams.get('region');if(region&&rendered.image){const crop=box(region.split(',').map(Number));rendered=await visualSource('crop','image/png',rendered.image,crop.join(','));}
            await originalSource(actor, id, asset);
            if (!rendered.image)
                throw Error('core_preview_unavailable');
            return new Response(new Uint8Array(rendered.image), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
        }
        if (id && view === 'proposalOriginal') {
            const original = await proposalOriginal(actor, id, u.searchParams.get('proposal') ?? '', u.searchParams.get('asset') ?? '');
            return new Response(new Uint8Array(original.bytes), { headers: { 'Content-Type': original.mime, 'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(original.filename), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
        }
        if (id && view === 'original') {
            const original = await originalSource(actor, id, u.searchParams.get('asset') ?? '');
            return new Response(new Uint8Array(original.bytes), { headers: { 'Content-Type': original.mime, 'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(original.filename), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
        }
        return NextResponse.json(id ? view === 'production' ? await productionView(actor, id,undefined,u.searchParams.get('task')??undefined) : view === 'published' ? await publishedView(actor, id, u.searchParams.get('q') ?? '') : revision ? await readRevision(actor, id, revision) : release ? await readRelease(actor, id, release) : await detail(actor, id) : await overview(actor), { headers: { 'Cache-Control': 'no-store' } });
    }
    if (req.headers.get('content-type')?.includes('multipart/form-data')) {
        const bytes = await boundedBody(req, 9 * 1024 * 1024), form = await new Response(bytes, { headers: { 'Content-Type': req.headers.get('content-type')! } }).formData(), file = form.get('file');
        if (!(file instanceof File) || file.size > 8 * 1024 * 1024)
            throw Error('core_source_budget');
        if (form.get('action') === 'proposalFile')
            return NextResponse.json(await proposalFile(actor, String(form.get('id')), { proposalId: String(form.get('proposalId')), teamId: String(form.get('teamId')), filename: file.name, mime: file.type || 'application/octet-stream', bytes: Buffer.from(await file.arrayBuffer()), note: String(form.get('note') ?? '') }));
        return NextResponse.json(await uploadSource(actor, String(form.get('id')), { title: String(form.get('title') ?? file.name), filename: file.name, mime: file.type || 'application/octet-stream', rights: String(form.get('rights') ?? ''), validity: String(form.get('validity') ?? 'unknown'), uri: String(form.get('uri') ?? 'https://karda.ruyin.work/source'), requestId: String(form.get('requestId')), bytes: Buffer.from(await file.arrayBuffer()) }, delegate));
    }
    const raw = Buffer.from(await boundedBody(req, 1024 * 1024)).toString('utf8');
    if (Buffer.byteLength(raw) > 1024 * 1024)
        throw Error('core_invalid_input');
    const c = JSON.parse(raw);
    if (!c || typeof c !== 'object' || Array.isArray(c))
        throw Error('core_invalid_input');
    const result = c.action==='coreVisual'?await coreVisualCommand(actor,c):c.action==='coreIndexBuild'?await buildCoreIndex(actor,String(c.id),String(c.note)):c.action==='coreIndexQuery'?await queryCoreIndex(actor,String(c.id),parsePackageRequest({...c.query,kb_id:c.id}).query):c.action==='corePush'?await corePushCommand(actor,String(c.id),{...c.command,note:c.note},delegate):c.action==='semantic'?await semanticCommand(actor,c,undefined,delegate):c.action==='feedbackResolve'?await resolveFeedback(actor,c):['teamClaim', 'teamCreate', 'teamInvite', 'teamMember', 'teamState', 'teamInviteRevoke', 'invitationAnswer', 'collaborationLeave'].includes(c.action) ? await teamCommand(actor, c) : ['collaborationInvite', 'collaborationEnd', 'responsibilityTransfer'].includes(c.action) ? await collaborationCommand(actor, c) : String(c.action).startsWith('proposal') ? await contributionCommand(actor, c) : ['licenseSave', 'disclosureSubmit', 'disclosureApprove', 'disclosureReject', 'disclosureRevoke'].includes(c.action) ? await publicationCommand(actor, c, manifest) : c.action === 'adoptLegacy' ? await adoptLegacy(actor, String(c.id), delegate) : c.action === 'runTask' ? await runTask(actor, String(c.id), String(c.taskId), {...workerDeps,...(realm==='workforce'?{operations:employeeModel(actor,String(c.id),String(c.taskId),{sub:s.subject,rpsid}),runos:employeeRunos(actor,String(c.id),String(c.taskId),{sub:s.subject,rpsid})}:{})}) : ['capability', 'connectionSave', 'connectionState', 'sync', 'candidate', 'candidateBatch', 'resolveConflict', 'process', 'visual', 'ocr', 'taskControl', 'projectionPolicy'].includes(c.action) ? await productionCommand(actor, c, delegate, undefined, (id, secret) => seal(realm, 'connection:' + id, secret)) : await execute(actor, c, undefined, delegate);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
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
            return await withOperatorAuthority(op, () => handle(req, workforceActor(op.sub), 'workforce', op.rpsid));
        }
        return await handle(req, customerActor(), 'customer', (await cookies()).get(getOidcConfig().cookieName)?.value ?? '');
    }
    catch (e) {
        return failure(e);
    }
}
