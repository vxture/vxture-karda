import {coreVisualCommand,assertVisualDependencies} from './visual';
import {payload as visualPayload,transcript} from '../visual/contract';
import {prepareOperations,queueOperations,flushOperations,admitOperations,type OperationsStorage} from '../storage/operations';
import type {OperationsInventoryClient} from '../../operations/lib/inventory-client';
import {executionCommand,binding,serviceTaskActor,reconciledCalls} from './execution';
import {withPlatformAuthority} from '../../operations/lib/authority';
import type {OperationsExecutionClient} from '../../operations/lib/execution-client';
import { legacyInventory, adoptLegacy } from './legacy';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { execute, detail, readRelease,overview } from './service';
import { uploadSource, productionCommand, productionView, originalSource } from './production';
import { runTask } from './production-worker';
import { publishedView } from './published';
import { scoped } from './repository';
import { PLATFORM_SPACE, stableId, type Actor, type Action, type AuthoritySnapshot } from './contract';
import { InMemoryObjectStore } from '../storage/objectstore';
import { syntheticPdf, syntheticNumberedDocx, syntheticXlsxRanges, syntheticPptxStories } from '../processing/source-fixtures';
import { PDF_MIME, DOCX_MIME, XLSX_MIME, PPTX_MIME } from '../processing/source-formats';
import { normalizeSource } from '../processing/source-normalizer';
import { executeJena } from '../semantic/jena-runtime';
import { resolve } from 'node:path';
const endpoint = process.env.KARDA_PROVISION_TEST_DATABASE_URL;
test('T2 real PG: source/native parser/model boundary, pending candidates, exact projections, failure recovery, revocation and cross-space isolation', { skip: !endpoint, timeout: 120000 }, async () => {
    const url = new URL(endpoint!);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    assert.equal(url.pathname, '/karda_p3_test');
    const admin = new Pool({ connectionString: url.toString() });
    url.username = 'karda_svc';
    const pool = new Pool({ connectionString: url.toString(), max: 4 });
    const objects = new InMemoryObjectStore();
    const ids: string[] = [], subjects: string[] = [];
    const snapshots: AuthoritySnapshot[] = [];
    const actor = (kind: 'platform' | 'tenant', tenant: string | null = null) => { const s: AuthoritySnapshot = { kind, realm: kind === 'platform' ? 'workforce' : 'customer', subject: (kind === 'platform' ? 'opr_' : 'usr_') + randomUUID(), space: kind === 'platform' ? PLATFORM_SPACE : stableId('karda:tenant:' + tenant), tenant, workspace: kind === 'tenant' ? randomUUID() : null, stamp: '1', actions: Object.fromEntries(['read', 'create', 'edit', 'source', 'review', 'publish', 'archive', 'production'].map(a => [a, ['*']])) as Record<Action, string[]> }; subjects.push(s.subject); snapshots.push(s); return { resolve: async () => structuredClone(s) }; };
    const operator = actor('platform'), reviewer = actor('platform'), tenant = actor('tenant', randomUUID());
    const command = async (a: Actor, id: string, action: string, extra: Record<string, unknown> = {}) => execute(a, { id, action, note: 'T2 synthetic fixture', requestId: randomUUID(), expectedRevision: (await detail(a, id, pool)).library.core_revision, ...extra }, pool);
    const production = (a: Actor, id: string, action: string, extra: Record<string, unknown> = {}) => productionCommand(a, { id, action, note: 'T2 fixture', requestId: randomUUID(), ...extra }, undefined, pool);
    const savedDB = process.env.DATABASE_URL, oldJar = process.env.KARDA_JENA_JAR,oldOpsSecret=process.env.KARDA_OPS_CLIENT_SECRET;
    process.env.KARDA_OPS_CLIENT_SECRET='synthetic-N1-test-secret-only';
    process.env.DATABASE_URL = url.toString();
    process.env.KARDA_JENA_JAR = resolve(process.cwd(), '../semantic/target/karda-semantic.jar');
    try {
        for (const a of [operator, tenant]) {
            const id = randomUUID();
            ids.push(id);
            await execute(a, { id, action: 'create', requestId: randomUUID(), name: 'T2 ' + id, note: 'Create T2 fixture' }, pool);
        }
        const tenantScope = await tenant.resolve(), legacyId = randomUUID();
        ids.push(legacyId);
        await admin.query("INSERT INTO karda_kb.knowledge_base(id,workspace_id,owner_type,name) VALUES($1,$2,'tenant','Legacy fixture')", [legacyId, tenantScope.workspace]);
        await admin.query("INSERT INTO vx_provision.app_instance(workspace_id,tenant_id,product_code,status) VALUES($1,$2,'karda','pending')", [tenantScope.workspace, tenantScope.tenant]);
        assert.equal((await legacyInventory(tenant, pool)).libraries.find(x => x.id === legacyId)?.ownership_verified, false);
        await assert.rejects(adoptLegacy(tenant, legacyId, undefined, pool), /unverified/);
        await admin.query("UPDATE vx_provision.app_instance SET status='provisioned' WHERE workspace_id=$1", [tenantScope.workspace]);
        const oldDoc = randomUUID(), oldAssertion = randomUUID();
        await admin.query("INSERT INTO karda_kb.document(id,kb_id,title,source) VALUES($1,$2,'Missing original','upload')", [oldDoc, legacyId]);
        await admin.query("INSERT INTO karda_kb.assertion(id,kb_id,kind,statement) VALUES($1,$2,'fact','Preserved assertion')", [oldAssertion, legacyId]);
        assert.equal((await legacyInventory(tenant, pool)).libraries.find(x => x.id === legacyId)?.ownership_verified, true);
        const adopted = await adoptLegacy(tenant, legacyId, undefined, pool);
        assert.deepEqual(adopted.unresolved, [oldDoc]);
        assert.equal((await productionView(tenant, legacyId, pool)).history.assertions[0].statement, 'Preserved assertion');
        assert.equal((await pool.query('SELECT count(*)::int AS n FROM karda_kb.assertion WHERE id=$1', [oldAssertion])).rows[0].n, 0);
        await assert.rejects(scoped(tenant, 'edit', legacyId, db => db.query("UPDATE karda_kb.assertion SET statement='Forbidden old write' WHERE id=$1 RETURNING id", [oldAssertion]).then(r => { if (!r.rowCount)
            throw Error('old_write_blocked'); }), pool), /old_write_blocked|row-level/);
        await assert.rejects(productionView(operator, legacyId, pool), /not_found/);
        const tenantId = ids[1], tenantReviewerSnapshot = { ...await tenant.resolve(), subject: 'usr_' + randomUUID() };
        subjects.push(tenantReviewerSnapshot.subject);
        await admin.query("INSERT INTO karda_kb.knowledge_membership(space_id,team_id,realm,subject) SELECT space_id,responsible_team_id,'workforce',$2 FROM karda_kb.knowledge_base WHERE id=$1",[ids[0],(await reviewer.resolve()).subject]);await admin.query("INSERT INTO karda_kb.knowledge_membership(space_id,team_id,realm,subject) SELECT space_id,responsible_team_id,'customer',$2 FROM karda_kb.knowledge_base WHERE id=$1",[tenantId,tenantReviewerSnapshot.subject]);const tenantReviewer: Actor = { resolve: async () => structuredClone(tenantReviewerSnapshot) };
        const tenantUpload = await uploadSource(tenant, tenantId, { title: 'Customer source', filename: 'customer.txt', mime: 'text/plain', rights: 'Synthetic tenant only', validity: 'current', uri: 'https://example.gov/customer', bytes: Buffer.from('Customer evidence must remain private.'), requestId: randomUUID() }, undefined, pool, objects);
        assert.equal((await runTask(tenant, tenantId, tenantUpload.taskId, { objects }, pool)).done, true);
        const tenantProcess = await production(tenant, tenantId, 'process', { sourceId: tenantUpload.sourceId });
        assert.equal((await runTask(tenant, tenantId, String(tenantProcess.taskId), { objects }, pool)).done, true);
        for (const c of (await detail(tenant, tenantId, pool)).contents.filter(x => x.kind !== 'source'))
            await production(tenant, tenantId, 'candidate', { contentId: c.content_id, expectedContentVersion: c.version, state: 'accepted' });
        const tenantReview = await command(tenant, tenantId, 'submit');
        await command(tenantReviewer, tenantId, 'approve', { reviewId: tenantReview.reviewId });
        const tenantRelease = await command(tenant, tenantId, 'publish', { reviewId: tenantReview.reviewId });
        assert.equal((await runTask(tenant, tenantId, String(tenantRelease.taskId), { objects }, pool)).done, true);
        assert.ok((await publishedView(tenant, tenantId, 'Customer', pool)).items.length);
        await assert.rejects(publishedView(operator, tenantId, 'Customer', pool), /not_found/);
        assert.equal((await admin.query("SELECT count(*)::int AS n FROM local_usage.raw WHERE idempotency_key=$1", ['karda.ingest:core:' + tenantUpload.sourceId])).rows[0].n, 1);
        const id = ids[0];
        const uploaded = await uploadSource(operator, id, { title: 'Native source', filename: 'fixture.txt', mime: 'text/plain', rights: 'Synthetic only', validity: 'current', uri: 'https://example.gov/fixture', bytes: Buffer.from("Delivery is required.\n\nEvidence must be retained."), requestId: randomUUID() }, undefined, pool, objects);
        const parsed = await runTask(operator, id, uploaded.taskId, { objects }, pool);
        assert.equal(parsed.done, true, JSON.stringify(parsed));
        assert.equal('duplicate' in (await runTask(operator, id, uploaded.taskId, { objects }, pool)), true);
        assert.equal((await originalSource(operator, id, uploaded.assetId, pool, objects)).bytes.toString(), "Delivery is required.\n\nEvidence must be retained.");
        await assert.rejects(originalSource(tenant, id, uploaded.assetId, pool, objects), /not_found/);
        const task = await production(operator, id, 'process', { sourceId: uploaded.sourceId });
        assert.equal((await runTask(operator, id, String(task.taskId), { objects }, pool)).done, true);
        let d = await detail(operator, id, pool);
        assert.equal(d.contents.filter(x => x.kind !== 'source').length, 4);
        await assert.rejects(command(operator, id, 'submit'), /pending_candidates/);
        const pendingBatch=d.contents.filter(x=>x.kind!=='source').map(x=>({contentId:x.content_id,expectedContentVersion:x.version}));
        await assert.rejects(production(operator,id,'candidateBatch',{state:'accepted',items:[pendingBatch[0],{...pendingBatch[1],expectedContentVersion:pendingBatch[1].expectedContentVersion+1}]}),/core_conflict/);
        assert.equal((await admin.query("SELECT count(*)::int AS n FROM karda_kb.knowledge_content WHERE kb_id=$1 AND candidate_state='pending'",[id])).rows[0].n,4,'a stale member rolls the entire batch back');
        await assert.rejects(production(operator,id,'candidateBatch',{state:'accepted',items:[pendingBatch[0],pendingBatch[0]]}),/core_invalid_input/);
        await assert.rejects(production(operator,id,'candidateBatch',{state:'accepted',items:[pendingBatch[0],{contentId:tenantUpload.sourceId,expectedContentVersion:1}]}),/core_not_found/);
        await assert.rejects(production(tenant,id,'candidateBatch',{state:'accepted',items:pendingBatch}),/not_found|forbidden/);
        const batchReadOnly=await operator.resolve();batchReadOnly.actions.edit=[];
        await assert.rejects(production({resolve:async()=>batchReadOnly},id,'candidateBatch',{state:'accepted',items:pendingBatch}),/forbidden/);
        const rejected=await production(operator,id,'candidateBatch',{state:'rejected',items:pendingBatch.slice(0,2)});
        assert.equal((rejected.candidates as unknown[]).length,2);
        const accepted=await production(operator,id,'candidateBatch',{state:'accepted',items:pendingBatch.slice(2)});
        assert.equal((accepted.candidates as unknown[]).length,2);
        assert.equal((await admin.query("SELECT count(*)::int AS n FROM karda_kb.knowledge_content WHERE kb_id=$1 AND candidate_state='pending'",[id])).rows[0].n,0);
        // Restore this fixture through the existing explicit single-item operation.
        for(const candidate of (await detail(operator,id,pool)).contents.filter(x=>x.kind!=='source')) await production(operator,id,'candidate',{contentId:candidate.content_id,expectedContentVersion:candidate.version,state:'accepted'});
        const batchAgain=await detail(operator,id,pool);
        await assert.rejects(production(operator,id,'candidateBatch',{state:'rejected',items:[{contentId:batchAgain.contents.find(x=>x.kind!=='source')!.content_id,expectedContentVersion:batchAgain.contents.find(x=>x.kind!=='source')!.version}]}),/core_conflict/);
        d=await detail(operator,id,pool);
        for (const c of d.contents.filter(x => x.kind !== 'source'))
            await production(operator, id, 'candidate', { contentId: c.content_id, expectedContentVersion: c.version, state: 'accepted' });
        await production(operator, id, 'projectionPolicy', { graph: true });
        let review = await command(operator, id, 'submit');
        await command(reviewer, id, 'approve', { reviewId: review.reviewId });
        const release = await command(operator, id, 'publish', { reviewId: review.reviewId });
        assert.equal(release.state, 'staged');
        await assert.rejects(readRelease(operator, id, String(release.releaseId), pool), /release_unavailable/);
        await admin.query("UPDATE karda_kb.knowledge_release_projection SET required=jsonb_set(required,'{vector}','true') WHERE release_id=$1",[release.releaseId]);
        let embeds=0;const modelTicket={token:'synthetic-not-a-real-ticket',executionId:randomUUID(),costSubjectId:randomUUID(),environment:'stable',expiresAt:Date.now()/1000+60};
        const first = await runTask(operator, id, String(release.taskId), { objects,operations:{prepare:async()=>modelTicket,post:async(_ticket,path,body)=>{assert.equal(path,'/v1/embed');assert.equal(body.workspaceId,undefined);assert.equal(body.tenantId,undefined);embeds++;return{vectors:(body.texts as string[]).map(()=>[1,0]),modelCode:'fixture-vector'};}}, jena: async (rdf) => { const report = await executeJena(rdf); assert.equal(report.conforms, true); return { engine: report.engine, version: report.version }; } }, pool);
        assert.equal(first.done, true, JSON.stringify(first));assert.equal(embeds,1);
        assert.ok((await admin.query('SELECT search_data FROM karda_kb.knowledge_release_projection WHERE release_id=$1',[release.releaseId])).rows[0].search_data.vector.vectors.length);
        assert.equal((await publishedView(operator, id, '', pool)).items.length, 5,'unfiltered release contains source and all four accepted candidates');
        await assert.rejects(publishedView(operator,id,'Delivery',pool),/core_operations_model_accounting_required/,'interactive model search retains its separate execution requirement');
        // A new source/body revision makes the prior approved candidate stale, then an independent new review is required.
        await command(operator, id, 'rename', { name: 'T2 revised fixture' });
        review = await command(operator, id, 'submit');
        await command(reviewer, id, 'approve', { reviewId: review.reviewId });
        const second = await command(operator, id, 'publish', { reviewId: review.reviewId });
        const failure = await runTask(operator, id, String(second.taskId), { objects, jena: async () => { throw Error('semantic_jena_unavailable'); } }, pool);
        assert.equal(failure.done, false);
        assert.equal((await detail(operator, id, pool)).head.release_id, release.releaseId);
        let state = (await productionView(operator, id, pool)).tasks.find(x => x.id === second.taskId)!;
        await production(operator, id, 'taskControl', { taskId: state.id, expectedRevision: state.revision, operation: 'retry' });
        assert.equal((await runTask(operator, id, String(second.taskId), { objects, jena: async (rdf) => { const report = await executeJena(rdf); return { engine: report.engine, version: report.version }; } }, pool)).done, true);
        assert.equal((await publishedView(operator,id,'Delivery',pool)).items.length,3,'fulltext-only production remains queryable without an extra model call');
        await command(operator, id, 'withdraw');
        await assert.rejects(publishedView(operator, id, 'Delivery', pool), /release_unavailable/);
        assert.equal((await admin.query('SELECT count(*)::int AS n FROM karda_kb.knowledge_release_projection WHERE release_id=$1', [second.releaseId])).rows[0].n, 1, 'withdrawal does not rely on deleting stale projections');
        // Live model/OCR accounting is fail-closed for platform, never given a fabricated tenant/workspace.
        const ai = await production(operator, id, 'process', { sourceId: uploaded.sourceId, modelExtraction: true });
        const result = await runTask(operator, id, String(ai.taskId), { objects }, pool);
        assert.equal(result.done, false);
        assert.equal('error' in result ? result.error : '', 'core_operations_model_accounting_required');
        // N1: the same scoped task succeeds with the operations adapter, without tenant impersonation or local token billing.
        let aiState=(await productionView(operator,id,pool)).tasks.find(x=>x.id===ai.taskId)!;
        await production(operator,id,'taskControl',{taskId:aiState.id,expectedRevision:aiState.revision,operation:'retry'});
        let extractionCalls=0;const aiResult=await runTask(operator,id,String(ai.taskId),{objects,operations:{prepare:async(taskId,callId)=>{assert.equal(taskId,ai.taskId);assert.match(callId,/^[a-f0-9-]{36}$/);return modelTicket;},post:async(_ticket,path,body)=>{extractionCalls++;assert.equal(path,'/v1/chat');assert.equal(body.workspaceId,undefined);assert.equal(body.tenantId,undefined);return{content:'{"assertions":[]}'};}}},pool);
        assert.equal(aiResult.done,true,JSON.stringify(aiResult));assert.equal(extractionCalls,1);
        const unknownSource=await uploadSource(operator,id,{title:'Unknown model response',filename:'unknown.txt',mime:'text/plain',rights:'Synthetic',validity:'current',uri:'https://example.gov/unknown',bytes:Buffer.from('Unknown supplier response must not cause another paid invocation.'),requestId:randomUUID()},undefined,pool,objects);
        assert.equal((await runTask(operator,id,unknownSource.taskId,{objects},pool)).done,true);
        const unknown=await production(operator,id,'process',{sourceId:unknownSource.sourceId,modelExtraction:true});let paidCalls=0;
        const lostAdapter={prepare:async()=>modelTicket,post:async()=>{paidCalls++;throw Error('fixture_response_lost_after_dispatch');}};
        assert.equal((await runTask(operator,id,String(unknown.taskId),{objects,operations:lostAdapter},pool)).done,false);
        aiState=(await productionView(operator,id,pool)).tasks.find(x=>x.id===unknown.taskId)!;assert.equal(aiState.state,'paused');
        await production(operator,id,'taskControl',{taskId:aiState.id,expectedRevision:aiState.revision,operation:'retry'});
        assert.equal((await runTask(operator,id,String(unknown.taskId),{objects,operations:lostAdapter},pool)).done,false);assert.equal(paidCalls,1,'retry never repeats an unknown paid call');
        // Durable grant creation survives a lost response. Product service uses an explicit task grant plus current local roles.
        const opSub=(await operator.resolve()).subject;let createAttempts=0,replayedIntent:any=null,revoked=false;const grantId=randomUUID();
        const fixtureGrant={id:grantId,kind:'product_service',task_id:String(unknown.taskId),task_type:'knowledge.process',audiences:['atlas'],expires_at:new Date(Date.now()+3600000).toISOString(),revoked:false,revision:'1'};
        const grantClient={grant:async(_credential:any,command:string,fields:any,revision?:string,key?:string)=>{if(command==='create'){fixtureGrant.expires_at=fields.expires_at;createAttempts++;if(!replayedIntent)replayedIntent={fields,revision,key};else assert.deepEqual({fields,revision,key},replayedIntent,'response-loss retry preserves the exact command');if(createAttempts===1)throw Error('fixture_lost_grant_response');return fixtureGrant;}if(command==='revoke'){revoked=true;return{...fixtureGrant,revoked:true,revision:'2'};}return fixtureGrant;},context:async()=>{if(revoked)throw Error('core_execution_revoked');return{execution_available:true,environment:'stable'};}} as unknown as OperationsExecutionClient;
        const platformAuthority={environment:'production',access:async()=>({product:'karda' as const,subject:opSub,authorized:true,role:'owner' as const,authorizationVersion:'1',environment:'production'}),members:async()=>({items:[],nextCursor:null,authorizationVersion:'1'})};
        const grantCommand=async(action:string,extra:Record<string,unknown>={})=>{const t=(await productionView(operator,id,pool)).tasks.find(x=>x.id===unknown.taskId)!;return withPlatformAuthority(platformAuthority,()=>executionCommand(operator,{sub:opSub,rpsid:'fixture-session-handle'},{kb:id,task:unknown.taskId,expectedRevision:t.revision,action,kind:'product_service',hours:1,note:'N1 synthetic task grant',requestId:randomUUID(),...extra},pool,grantClient,async()=>({subject_token:'fixture-subject-token'})));};
        await assert.rejects(grantCommand('authorize'),/fixture_lost_grant_response/);
        assert.ok((await admin.query('SELECT checkpoint FROM karda_kb.knowledge_production_task WHERE id=$1',[unknown.taskId])).rows[0].checkpoint.operationsGrantIntent);
        await grantCommand('authorize');assert.equal(createAttempts,2);
        const bound=(await admin.query('SELECT checkpoint FROM karda_kb.knowledge_production_task WHERE id=$1',[unknown.taskId])).rows[0].checkpoint;
        assert.equal(bound.operationsGrantIntent,undefined);assert.equal(JSON.stringify(bound).includes(grantId),false,'task credential is encrypted');
        const credential=binding(String(unknown.taskId),id,bound.operationsBinding);assert.throws(()=>binding(String(unknown.taskId),randomUUID(),bound.operationsBinding),/binding_invalid/);
        await admin.query("INSERT INTO karda_kb.ops_platform_member(sub,platform_role,active,authority_version,environment) VALUES($1,'owner',true,'1','production')",[opSub]);
        const assignment=randomUUID();await admin.query("INSERT INTO karda_kb.ops_role_assignment(id,sub,role_id,scope,created_by) VALUES($1,$2,'00000000-0000-4000-9000-000000000001',$3,$2)",[assignment,opSub,JSON.stringify({type:'libraries',ids:[id]})]);
        const service=await serviceTaskActor(credential,grantClient,pool);assert.deepEqual((await service.resolve()).actions.production,[id]);
        await admin.query("UPDATE karda_kb.ops_role_assignment SET state='suspended',revision=revision+1 WHERE id=$1",[assignment]);assert.deepEqual((await service.resolve()).actions.production,[],'local role withdrawal is observed without a cached authorization');
        await grantCommand('revoke');await assert.rejects(service.resolve(),/execution_revoked/);
        assert.throws(()=>reconciledCalls([{call_id:'other',quota_status:'settled',cost_status:'confirmed'}],'original'),/reconciliation_required/);
        assert.throws(()=>reconciledCalls([{call_id:'original',quota_status:'pending',cost_status:'pending'}],'original'),/reconciliation_required/);
        assert.equal(reconciledCalls([{call_id:'original',quota_status:'settled',cost_status:'confirmed'}],'original').length,1);
        const pdf=await uploadSource(operator,id,{title:'OCR operations fixture',filename:'ocr.pdf',mime:PDF_MIME,rights:'Synthetic',validity:'current',uri:'https://example.gov/ocr',bytes:syntheticPdf(['Original OCR document']),requestId:randomUUID()},undefined,pool,objects);
        assert.equal((await runTask(operator,id,pdf.taskId,{objects},pool)).done,true);
        const ocr=await production(operator,id,'ocr',{sourceId:pdf.sourceId,model:'fixture-vision'});
        assert.equal((await runTask(operator,id,String(ocr.taskId),{objects,render:async()=>['fixture-image'],operations:{prepare:async()=>modelTicket,post:async(_ticket,path,body)=>{assert.equal(path,'/v1/parse');assert.equal(body.workspaceId,undefined);return{task:'ocr',modelCode:'fixture-vision',pages:[{pageIndex:0,spans:[{bbox:[0,0,1,1],text:'Recognized evidence fixture'}]}]};}}},pool)).done,true);
        // A real scan has no native snapshot; only the exact retained upload may bridge to OCR.
        const scan=await uploadSource(operator,id,{title:'Image-only upload',filename:'scan.pdf',mime:PDF_MIME,rights:'Synthetic',validity:'current',uri:'https://example.gov/scan',bytes:syntheticPdf(['Scan fixture']),requestId:randomUUID()},undefined,pool,objects);
        assert.equal((await runTask(operator,id,scan.taskId,{objects,normalize:async()=>{throw Error('source_extraction_refused');}},pool)).done,false);
        const beforeScan=await detail(operator,id,pool);assert.equal(beforeScan.contents.find(x=>x.content_id===scan.sourceId)?.validity,'unknown');
        const scanOcr=await production(operator,id,'ocr',{sourceId:scan.sourceId});let scanCalls=0;
        assert.equal((await runTask(operator,id,String(scanOcr.taskId),{objects,render:async()=>['scan-image'],operations:{prepare:async()=>modelTicket,post:async(_ticket,path,body)=>{scanCalls++;assert.equal(path,'/v1/parse');assert.equal(body.endpointCode,'chat/vision');assert.equal(body.modelCode,undefined);assert.equal(body.taskId,scanOcr.taskId);return{task:'ocr',modelCode:'resolved-vision',pages:[{pageIndex:0,spans:[{bbox:[0,0,1,1],text:'Scan 123.45'}]}]};}}},pool)).done,true);
        assert.equal(scanCalls,1);const afterScan=await detail(operator,id,pool),scanSource=afterScan.contents.find(x=>x.content_id===scan.sourceId)!;
        assert.equal(scanSource.body,'Scan 123.45');assert.equal(scanSource.validity,'current');
        const scanSnapshot=(await productionView(operator,id,pool)).snapshots.find(x=>x.revision_id===scanSource.id)!;assert.equal(scanSnapshot.asset_id,scan.assetId);assert.equal(scanSnapshot.locators[0].page,1);
        await assert.rejects(production(tenant,id,'ocr',{sourceId:scan.sourceId}),/not_found|forbidden/);
        const unconfirmed=await uploadSource(operator,id,{title:'Unconfirmed scan',filename:'unknown.pdf',mime:PDF_MIME,rights:'Synthetic',validity:'unknown',uri:'https://example.gov/unknown',bytes:syntheticPdf(['Unknown']),requestId:randomUUID()},undefined,pool,objects);
        await assert.rejects(production(operator,id,'ocr',{sourceId:unconfirmed.sourceId,validity:'current'}),/source_unavailable/);
        // N1: core assets and proposal originals use the same physical-object inventory and shared headroom.
        const workspace=tenantScope.workspace!,used=BigInt((await admin.query('SELECT karda_kb.core_storage_inventory($1) AS used',[workspace])).rows[0].used);let remoteValue=0n;
        const gauge={report:async(_ws:string,value:bigint)=>{remoteValue=value;},remaining:async()=>used+4n-remoteValue};
        const uploads=await Promise.allSettled([0,1].map(i=>uploadSource(tenant,tenantId,{title:'Shared headroom '+i,filename:'headroom.txt',mime:'text/plain',rights:'Synthetic',validity:'current',uri:'https://example.gov/shared',bytes:Buffer.from('abc'),requestId:randomUUID()},undefined,pool,objects,gauge)));
        assert.equal(uploads.filter(x=>x.status==='fulfilled').length,1,'concurrent core writes cannot use shared headroom twice');
        const retained=BigInt((await admin.query('SELECT karda_kb.core_storage_inventory($1) AS used',[workspace])).rows[0].used);assert.equal(retained,used+3n);assert.equal(remoteValue,retained);
        const original=(await admin.query('SELECT a.*,k.responsible_team_id FROM karda_kb.knowledge_source_asset a JOIN karda_kb.knowledge_base k ON k.id=a.kb_id WHERE a.kb_id=$1 LIMIT 1',[tenantId])).rows[0];
        await admin.query('INSERT INTO karda_kb.knowledge_change_proposal(id,space_id,kb_id,team_id,author,changes,note,attachments) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),tenantScope.space,tenantId,original.responsible_team_id,'customer:'+tenantScope.subject,'[]','N1 retained references',JSON.stringify([{objectKey:original.object_key,bytes:Number(original.byte_size),state:'ready'},{objectKey:'fixture-orphan/'+randomUUID(),bytes:2,state:'excluded',billingWorkspace:randomUUID()}])]);
        assert.equal(BigInt((await admin.query('SELECT karda_kb.core_storage_inventory($1) AS used',[workspace])).rows[0].used),retained+2n,'merge references count once; uncertain/excluded originals stay counted under asset ownership');
        assert.equal((await pool.query('SELECT karda_kb.core_object_referenced($1) AS yes',[original.object_key])).rows[0].yes,true,'cleanup sees retained core references even without an RLS content scope');
        // N2: Runos output enters the same source qualification pipeline; unknown dispatch is not replayed.
        const capabilityInput={capability:'example.reader',version:'1.2.3',operation:'fetch',arguments:{id:'fixture'},textPath:'data.text',title:'Runos source',rights:'Synthetic evidence only',uri:'https://example.gov/runos'};
        await assert.rejects(production(tenant,tenantId,'capability',capabilityInput),/forbidden/);
        const cap=await production(operator,id,'capability',capabilityInput);let invokes=0;
        const runos={prepare:async()=>modelTicket,resolve:async()=>({capability_id:'example.reader',version:'1.2.3',primitive_type:'connector',state:'stable',contract:{operations:[{operation:'fetch',riskLevel:'read',interactionMode:'sync'}]}}),invoke:async()=>{invokes++;return{data:{text:'Runos imported evidence paragraph.'}};}};
        const capResult=await runTask(operator,id,String(cap.taskId),{runos},pool);assert.equal(capResult.done,true);assert.equal(invokes,1);
        assert.equal((await productionView(operator,id,pool,String(cap.taskId))).tasks[0].id,cap.taskId,'explicit task link prioritizes the scoped record');
        assert.equal((await productionView(tenant,tenantId,pool,String(cap.taskId))).tasks.some(t=>t.id===cap.taskId),false,'focus task cannot cross workspace scope');
        const capSource=(await detail(operator,id,pool)).contents.find(x=>x.title==='Runos source')!;assert.equal(capSource.validity,'unknown');assert.equal(capSource.body,'Runos imported evidence paragraph.');
        await assert.rejects(production(operator,id,'process',{sourceId:capSource.content_id}),/source_unavailable/);
        await runTask(operator,id,String(cap.taskId),{runos},pool);assert.equal(invokes,1);
        const lostCap=await production(operator,id,'capability',capabilityInput);const lostDeps={...runos,invoke:async()=>{invokes++;throw Error('fixture_lost_response');}};
        assert.equal((await runTask(operator,id,String(lostCap.taskId),{runos:lostDeps},pool)).done,false);const beforeRetry=invokes;
        const lostState=(await productionView(operator,id,pool)).tasks.find(x=>x.id===lostCap.taskId)!;await production(operator,id,'taskControl',{taskId:lostCap.taskId,expectedRevision:lostState.revision,operation:'resume'});
        assert.equal((await runTask(operator,id,String(lostCap.taskId),{runos},pool)).done,false);assert.equal(invokes,beforeRetry,'resume preserves uncertain supplier call checkpoint');
        // M3 uses the existing watermark table; no employee session or fake workspace.
        const inventoryScope={type:'operations' as const,product_id:randomUUID(),environment:'stable' as const,cost_subject_id:randomUUID()};let remoteBytes=0n,remoteAt=new Date(0),limit=0n,lateSnapshot=false;
        const inventoryClient={prepare:async()=>inventoryScope,report:async(_scope:unknown,value:bigint,at:Date)=>{remoteBytes=value;remoteAt=at;if(lateSnapshot){lateSnapshot=false;const db=await pool.connect();try{await db.query('BEGIN');await queueOperations(db,inventoryAdmission);await db.query('COMMIT');}finally{db.release();}}return{status:'applied',current:{value:value.toString(),observed_at:at.toISOString()},received_at:new Date().toISOString()};},capacity:async()=>({value:remoteBytes.toString(),observedAt:remoteAt.toISOString(),receivedAt:new Date().toISOString(),remaining:(limit>remoteBytes?limit-remoteBytes:0n).toString(),limit:limit.toString(),overage:'0',admission:'allowed',fresh:true})} as unknown as OperationsInventoryClient;
        const inventoryAdmission=await prepareOperations(pool,inventoryClient);limit=remoteBytes+3n;
        try{
         const reservations=await Promise.allSettled([0,1].map(index=>scoped(operator,'source',id,async db=>{await admitOperations(db,inventoryAdmission,3n);await db.query("INSERT INTO karda_kb.knowledge_source_asset(id,space_id,kb_id,source_id,mime,filename,object_key,byte_size,binary_hash) VALUES($1,$2,$3,$4,'text/plain','retained.bin',$5,3,$6)",[randomUUID(),PLATFORM_SPACE,id,capSource.content_id,'M3-uncertain/'+randomUUID(),'0'.repeat(64)]);await queueOperations(db,inventoryAdmission);},pool)));
         assert.equal(reservations.filter(r=>r.status==='fulfilled').length,1,'shared operations headroom admits exactly one writer');
         const pendingInventory=(await admin.query('SELECT * FROM karda_kb.storage_watermark WHERE scope_id=$1',[inventoryAdmission.id])).rows[0];assert.equal(pendingInventory.workspace_id,null);assert.equal(pendingInventory.pending,true);
         lateSnapshot=true;await flushOperations(inventoryAdmission,pool);assert.equal((await admin.query('SELECT pending FROM karda_kb.storage_watermark WHERE scope_id=$1',[inventoryAdmission.id])).rows[0].pending,true,'old response cannot clear new pending');await flushOperations(inventoryAdmission,pool);
         assert.equal((await admin.query('SELECT pending FROM karda_kb.storage_watermark WHERE scope_id=$1',[inventoryAdmission.id])).rows[0].pending,false);
         await assert.rejects(admin.query("UPDATE karda_kb.storage_watermark SET environment='beta' WHERE scope_id=$1",[inventoryAdmission.id]),/immutable/);
        }finally{await admin.query('DELETE FROM karda_kb.storage_watermark WHERE scope_id=$1',[inventoryAdmission.id]);}
        // Cancel while external parser is running; the late result must not commit.
        const pending = await uploadSource(operator, id, { title: 'Cancel fixture', filename: 'late.pdf', mime: PDF_MIME, rights: 'Synthetic', validity: 'current', uri: 'https://example.gov/late', bytes: syntheticPdf(['Late source text']), requestId: randomUUID() }, undefined, pool, objects);
        const late = await runTask(operator, id, pending.taskId, { objects, normalize: async (mime, bytes) => { const current = (await productionView(operator, id, pool)).tasks.find(t => t.id === pending.taskId)!; await production(operator, id, 'taskControl', { taskId: current.id, expectedRevision: current.revision, operation: 'cancel' }); return normalizeSource(mime, bytes); } }, pool);
        assert.equal(late.done, false);
        assert.equal((await productionView(operator, id, pool)).tasks.find(t => t.id === pending.taskId)!.state, 'cancelled');
        // Representative formats go through the actual pinned normalizer and the new task adapter.
        for (const [mime, bytes] of [[DOCX_MIME, syntheticNumberedDocx()], [XLSX_MIME, syntheticXlsxRanges()], [PPTX_MIME, syntheticPptxStories()]] as const) {
            const f = await uploadSource(operator, id, { title: mime, filename: 'fixture.bin', mime, rights: 'Synthetic', validity: 'current', uri: 'https://example.gov/formats', bytes, requestId: randomUUID() }, undefined, pool, objects);
            const r = await runTask(operator, id, f.taskId, { objects }, pool);
            assert.equal(r.done, true);
            const snapshot = (await productionView(operator, id, pool)).snapshots.find(x => x.revision_id === ('revisionId' in r ? r.revisionId : null));
            assert.ok(snapshot?.locators.length);
        }
        // API pagination and persisted scanner checkpoints use the same current core.
        const connectionId = randomUUID();
        await production(operator, id, 'connectionSave', { connectionId, expectedRevision: 0, rights: 'Synthetic API terms', config: { kind: 'api', name: 'Synthetic API', url: 'https://example.gov/api', discovery: 'links', includePaths: [], excludePaths: [], maxPages: 20, intervalMinutes: 0, reconcile: false, auth: 'none', headerName: '', api: { itemsPath: 'items', idPath: 'id', titlePath: 'title', contentPath: 'text', deletedPath: '', nextPath: 'next', pagination: 'next', parameter: 'page', start: 1, pageSize: 100, cursorPath: 'cursor', cursorParameter: 'cursor' } } });
        const sync = await production(operator, id, 'sync', { connectionId });
        const transport = async (address: string) => ({ status: 200, url: address, body: JSON.stringify({ items: [{ id: address.includes('page=2') ? 'two' : 'one', title: 'API evidence', text: 'A retained source paragraph.' }], next: address.includes('page=2') ? null : 'https://example.gov/api?page=2', cursor: 'last' }), etag: null, modified: null, contentType: 'application/json', location: null });
        assert.equal((await runTask(operator, id, String(sync.taskId), { objects, transport }, pool)).done, false);
        assert.equal((await runTask(operator, id, String(sync.taskId), { objects, transport }, pool)).done, true);
        assert.equal((await productionView(operator, id, pool)).connections[0].cursor, 'last');
        const savedConnection=(await productionView(operator,id,pool)).connections.find(c=>c.id===connectionId)!;
        await production(operator,id,'connectionSave',{connectionId,expectedRevision:savedConnection.revision,rights:savedConnection.rights,config:{...savedConnection.config,name:'Renamed API evidence'}});
        assert.equal((await productionView(operator,id,pool)).connections.find(c=>c.id===connectionId)?.cursor,'last','renaming must retain the successful scan checkpoint');
        const count = (await detail(operator, id, pool)).contents.filter(x => x.kind === 'source').length;
        const sync2 = await production(operator, id, 'sync', { connectionId });
        await runTask(operator, id, String(sync2.taskId), { objects, transport }, pool);
        await runTask(operator, id, String(sync2.taskId), { objects, transport }, pool);
        assert.equal((await detail(operator, id, pool)).contents.filter(x => x.kind === 'source').length, count, 'repeated sync does not duplicate source identities');

        // S1 full core visual adapter: original inventory, edits, review, handoff and source invalidation.
        const visualKb=randomUUID();ids.push(visualKb);await execute(operator,{action:'create',id:visualKb,name:'S1 visual',requestId:randomUUID(),note:'Visual adapter fixture'},pool);
        await admin.query("INSERT INTO karda_kb.knowledge_membership(space_id,team_id,realm,subject) SELECT space_id,responsible_team_id,'workforce',$2 FROM karda_kb.knowledge_base WHERE id=$1 ON CONFLICT DO NOTHING",[visualKb,(await reviewer.resolve()).subject]);
        const visualUpload=await uploadSource(operator,visualKb,{title:'Visual PDF',filename:'visual.pdf',mime:PDF_MIME,rights:'Synthetic fixture',validity:'current',uri:'https://example.gov/visual',bytes:syntheticPdf(["Visual source page for S1 acceptance."]),requestId:randomUUID()},undefined,pool,objects);
        assert.equal((await runTask(operator,visualKb,visualUpload.taskId,{objects},pool)).done,true);
        const visualTask=await production(operator,visualKb,'visual',{sourceId:visualUpload.sourceId});assert.equal((await runTask(operator,visualKb,String(visualTask.taskId),{objects},pool)).done,true);
        let visualState=(await productionView(operator,visualKb,pool)).tasks.find(t=>t.id===visualTask.taskId)!;const key=(visualState.result as any).locators[0].key;
        const visualCmd=async(who:Actor,operation:string,extra:any={})=>{visualState=(await productionView(operator,visualKb,pool)).tasks.find(t=>t.id===visualTask.taskId)!;return coreVisualCommand(who,{action:'coreVisual',operation,id:visualKb,taskId:visualState.id,key,expectedRevision:visualState.revision,requestId:randomUUID(),note:'S1 visual fixture',...extra},pool)};
        await assert.rejects(visualCmd(tenant,'save',{payload:{},region:[0,0,1,1]}),/not_found|forbidden/);
        const v=visualPayload({blocks:[transcript('Human verified visual text','human',[0,0,1,1])],blank:false,limitations:['Human representation']});await visualCmd(operator,'save',{payload:v,region:[0,0,1,1]});
        await assert.rejects(visualCmd(operator,'accept'),/independent/);await visualCmd(reviewer,'accept');const handoff:any=await visualCmd(operator,'handoff');
        const derived=(await detail(operator,visualKb,pool)).contents.find(r=>r.content_id===handoff.representation.derivedContentId)!;assert.equal((derived as any).candidate_state,'pending');assert.equal(derived.validity,'unknown');assert.match(derived.body,/Human verified visual text/);
        await assert.rejects(visualCmd(operator,'handoff'),/conflict/);const visible=await overview(operator,pool);assert.ok(visible.libraries.some(k=>k.id===visualKb));assert.ok(!((await overview(tenant,pool)).libraries.some(k=>k.id===visualKb)));
        const dependencyRows=(await detail(operator,visualKb,pool)).contents;await scoped(operator,'read',visualKb,db=>assertVisualDependencies(db,visualKb,dependencyRows),pool);await assert.rejects(scoped(operator,'read',visualKb,db=>assertVisualDependencies(db,visualKb,dependencyRows.filter(r=>r.content_id!==visualUpload.sourceId)),pool),/visual_source_changed/);
        const source=(await detail(operator,visualKb,pool)).contents.find(r=>r.content_id===visualUpload.sourceId)!;
        await command(operator,visualKb,'save',{contentId:source.content_id,kind:'source',expectedContentVersion:source.version,title:source.title,body:source.body+' changed',uri:source.uri,rights:source.rights,validity:'current'});
        await assert.rejects(visualCmd(operator,'save',{payload:v,region:[0,0,1,1]}),/source_changed/);
        assert.equal((await pool.query('SELECT count(*)::int AS n FROM karda_kb.knowledge_production_task')).rows[0].n, 0);
        await assert.rejects(productionView(tenant, id, pool), /not_found/);
        assert.equal(JSON.stringify(await productionView(operator, id, pool)).includes('delegation_cipher'), false);
    }
    finally {
        if(oldOpsSecret===undefined)delete process.env.KARDA_OPS_CLIENT_SECRET;else process.env.KARDA_OPS_CLIENT_SECRET=oldOpsSecret;
        await admin.query('DELETE FROM karda_kb.ops_role_assignment WHERE sub=ANY($1::varchar[])',[subjects]);
        await admin.query('DELETE FROM karda_kb.ops_platform_member WHERE sub=ANY($1::varchar[])',[subjects]);
        if (savedDB === undefined)
            delete process.env.DATABASE_URL;
        else
            process.env.DATABASE_URL = savedDB;
        if (oldJar === undefined)
            delete process.env.KARDA_JENA_JAR;
        else
            process.env.KARDA_JENA_JAR = oldJar;
        await pool.end();
        for (const table of ['knowledge_revision_provenance','knowledge_disclosure','knowledge_source_license','knowledge_change_proposal','knowledge_collaboration_invitation','knowledge_task_event', 'knowledge_production_task', 'knowledge_release_projection', 'knowledge_source_snapshot', 'knowledge_source_asset', 'knowledge_source_connection', 'knowledge_release_member', 'knowledge_release_head', 'knowledge_release', 'knowledge_review', 'knowledge_audit'])
            await admin.query('DELETE FROM karda_kb.' + table + ' WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.knowledge_command_receipt WHERE subject=ANY($1::varchar[])', [subjects]);
        await admin.query('UPDATE karda_kb.knowledge_content SET head_id=NULL WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.knowledge_revision WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.knowledge_content WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.document WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.assertion WHERE kb_id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM karda_kb.knowledge_base WHERE id=ANY($1::uuid[])', [ids]);
        await admin.query('DELETE FROM vx_provision.app_instance WHERE workspace_id=ANY($1::uuid[])', [snapshots.map(s => s.workspace).filter(Boolean)]);
        await admin.query('DELETE FROM karda_kb.knowledge_membership WHERE subject=ANY($1::varchar[])', [subjects]);
        await admin.query('DELETE FROM karda_kb.storage_watermark WHERE workspace_id=ANY($1::uuid[])',[snapshots.map(s=>s.workspace).filter(Boolean)]);
        await admin.query('DELETE FROM local_usage.raw WHERE workspace_id=ANY($1::uuid[])', [snapshots.map(s => s.workspace).filter(Boolean)]);
        await admin.end();
    }
});
