import {nativeCandidates} from './native-candidates';
import {CoreTopics,effectivePackage} from './semantic-services';
import {CoreGraphStore,semanticIdentity} from './semantic-adapters';
import {corePool} from './repository';
import {generateTopicSummary,validateTopicSummary,TOPIC_SUMMARY_PROMPT,type TopicSummary} from '../semantic/topic-summary';
import {getGenerationClient} from '../retrieval/generation';
import {composeTopicDossier,type TopicDossier} from '../semantic/topic-dossier';
import {coreChange} from './change-event';
import {capabilityInput,capabilityText,readContract,type OperationsRunos} from './operations-runos';
import {coreConfig,enabled,sourceAllowed,fence} from '../configuration/runtime';
import {qualityReport} from './quality';
import {checkReleaseQualification} from './publication';
import {ExecutionError} from '../../operations/lib/execution-client';
import type {OperationsModel} from './operations-model';
import {extractContent} from '../retrieval/generation';
import {EXTRACTION_SYSTEM_PROMPT,parseExtractionResponse,rebase} from '../atlas/extract';
import {extractVectors,extractModelCode} from '../atlas/embed';
import {extractSelection,embedSelection,ocrSelection} from '../atlas/selection';
import {renderOcrPages,ocrPayload} from '../processing/pdf-ocr';
import { QuotaError, UnavailableError } from '../processing/orchestrator';
import { getExtractionClient } from '../atlas/extract';
import { windowDocument } from '../assertions/extract-run';
import { prepare, type PreparedAssertion } from '../assertions/extract';
/** Durable, scoped work. External parsing/model/Jena calls never hold a DB transaction. */
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { scoped } from './repository';
import { permitted, stableId, fingerprint, type Actor, type AuthoritySnapshot } from './contract';
import { putRevision, currentSource, enqueue, event, type ProductionTask } from './production-store';
import { parseFastPath, canonicalText } from '../processing/ir';
import { normalizeSource } from '../processing/source-normalizer';
import { snapshotIR, sourceHash, type SourceSnapshot } from '../processing/source-snapshot';
import { scanPage, type Head } from '../connectors/automatic/scanner';
import { publicGet, type Transport } from '../connectors/automatic/network';
import { config as parseConfig, type Scan } from '../connectors/automatic/contract';
import { getRawObjectStore, type ObjectStore } from '../storage/objectstore';
import { visualSource } from '../visual/source';
import { recognizePdf } from '../processing/pdf-ocr';
import { getAtlasCore } from '../atlas/wiring';
import { AtlasEmbedClient } from '../atlas/embed';
import { buildProjection, validateProjection, type ProjectedRevision } from './projection';
export interface WorkerDeps {
    objects?: ObjectStore;
    operations?:OperationsModel;
    runos?:OperationsRunos;
    render?:typeof renderOcrPages;
    normalize?: typeof normalizeSource;
    transport?: Transport;
    jena?: typeof validateProjection;
    secret?: (connection: string, cipher: string) => string;
    delegate?: (task: string, kb: string) => string;
    automatic?:boolean;
}
async function guard(db: import('pg').PoolClient, t: ProductionTask) { const now = (await db.query<ProductionTask>('SELECT * FROM karda_kb.knowledge_production_task WHERE id=$1 AND kb_id=$2 FOR UPDATE', [t.id, t.kb_id])).rows[0]; if (!now || now.lease_id !== t.lease_id || now.state !== 'running' || !now.lease_until || now.lease_until <= new Date())
    throw Error('core_task_changed'); if (t.source_id && t.source_revision_id) {
    const src = await currentSource(db, t.kb_id, t.source_id);
    if (src.id !== t.source_revision_id)
        throw Error('core_source_changed');
} if (t.connection_id) {
    const connection = (await db.query('SELECT revision,state FROM karda_kb.knowledge_source_connection WHERE id=$1', [t.connection_id])).rows[0];
    if (!connection || connection.state !== 'active' || connection.revision !== t.input.connectionRevision)
        throw Error('core_connection_changed');
} return now; }
export async function runTask(actor: Actor, kb: string, taskId: string, deps: WorkerDeps = {}, pool?: Pool) {
    let task: ProductionTask | null = null;
    const kind = await scoped(actor, 'read', kb, async (db) => (await db.query('SELECT kind FROM karda_kb.knowledge_production_task WHERE id=$1 AND kb_id=$2', [taskId, kb])).rows[0]?.kind, pool);
    if (!kind)
        throw Error('core_not_found');
    const action = kind === 'project' ? 'publish' : 'production';
    try {
        const claimed = await scoped(actor, action, kb, async (db, s) => { const t = (await db.query<ProductionTask>('SELECT * FROM karda_kb.knowledge_production_task WHERE id=$1 AND kb_id=$2 FOR UPDATE', [taskId, kb])).rows[0]; if (!t)
            throw Error('core_not_found'); if (t.state === 'done')
            return null; if (!['queued', 'running'].includes(t.state) || t.state === 'running' && t.lease_until && t.lease_until > new Date())
            throw Error('core_task_busy'); const policy=await coreConfig(db,s,kb);enabled(policy);if(deps.automatic&&!policy.values['production.automaticEnabled'])throw Error('config_automatic_paused');if (t.attempt >= policy.values['production.maxAttempts'])
            throw Error('core_task_attempt_limit'); if (t.kind === 'project' ? !permitted(s, 'publish', kb) : !permitted(s, 'source', kb))
            throw Error('core_forbidden'); if (['process', 'ocr', 'visual', 'capability'].includes(t.kind) && !permitted(s, 'edit', kb))
            throw Error('core_forbidden'); const lease = randomUUID(); const updated = (await db.query<ProductionTask>("UPDATE karda_kb.knowledge_production_task SET state='running',lease_id=$2,lease_until=now()+interval '4 minutes',attempt=attempt+1,revision=revision+1,updated_at=now() WHERE id=$1 RETURNING *", [taskId, lease])).rows[0]; await event(db, s, kb, taskId, t.kind, 'running', 'Step claimed'); if (t.release_id)
            await db.query("UPDATE karda_kb.knowledge_release_projection SET state='building',error_code=NULL WHERE release_id=$1", [t.release_id]); return updated; }, pool);
        if (!claimed)
            return { done: true, duplicate: true };
        task = claimed;
        if(claimed.checkpoint.operationsRevoked)throw Error('core_execution_revoked');
        if(claimed.checkpoint.operationsGrantIntent)throw Error('core_execution_authorization_required');
        const t = claimed;
        const inputs = await scoped(actor, action, kb, async (db, s) => { await guard(db, t);const policy=await coreConfig(db,s,kb);enabled(policy);if(deps.automatic&&!policy.values['production.automaticEnabled'])throw Error('config_automatic_paused');fence((t.input.effectiveConfig as any)??policy,policy);return { topic:t.input.mode==='topic'?(await new CoreTopics(pool??corePool(),new CoreGraphStore(pool??corePool(),db,s,kb)).handle(semanticIdentity(s),kb,{action:'summary_prepare',id:String(t.input.summaryId),dossierId:String(t.input.dossierId)})).modelInput:null,s, source: t.source_id ? await currentSource(db, kb, t.source_id) : null, asset: t.asset_id ? (await db.query('SELECT * FROM karda_kb.knowledge_source_asset WHERE id=$1', [t.asset_id])).rows[0] : null, connection: t.connection_id ? (await db.query('SELECT * FROM karda_kb.knowledge_source_connection WHERE id=$1', [t.connection_id])).rows[0] : null, snapshot: t.source_revision_id ? (await db.query('SELECT * FROM karda_kb.knowledge_source_snapshot WHERE revision_id=$1', [t.source_revision_id])).rows[0] : null, projection: t.release_id ? (await db.query('SELECT p.*,r.manifest,r.audience,r.disclosure_id,r.manifest_hash FROM karda_kb.knowledge_release_projection p JOIN karda_kb.knowledge_release r ON r.id=p.release_id WHERE p.release_id=$1', [t.release_id])).rows[0] : null, rows: t.release_id ? (await db.query<ProjectedRevision>('SELECT r.* FROM karda_kb.knowledge_release_member m JOIN karda_kb.knowledge_revision r ON r.id=m.revision_id AND r.kb_id=m.kb_id WHERE m.release_id=$1 ORDER BY r.content_id', [t.release_id])).rows : [] }; }, pool);
        let parsed: SourceSnapshot | undefined, visual: unknown, scan: Scan | undefined, project: ReturnType<typeof buildProjection> | undefined, vector: unknown, extracted: PreparedAssertion[] | undefined, extractRejected: unknown, topicSummary:TopicSummary|undefined;
        const checkpoint = { ...t.checkpoint };
        const external = async <T>(key: string, call: () => Promise<T>, metadata:Record<string,unknown>={}): Promise<T> => { const saved = checkpoint[key] as {
            state: string;
            value?: T;
        } | undefined; if (saved?.state === 'done')
            return saved.value as T; if (saved?.state === 'calling')
            throw Error('core_external_outcome_unknown'); const store = async (value: unknown) => scoped(actor, action, kb, async (db, current) => { if (fingerprint(current) !== fingerprint(inputs.s))
            throw Error('core_authority_changed'); await guard(db, t);const policy=await coreConfig(db,current,kb);enabled(policy);fence((t.input.effectiveConfig as any)??policy,policy);checkpoint[key] = value; await db.query('UPDATE karda_kb.knowledge_production_task SET checkpoint=$2 WHERE id=$1', [t.id, JSON.stringify(checkpoint)]); }, pool); await store({ state: 'calling',...metadata }); let value:T;try{value=await call();}catch(error){if(metadata.callId)throw Error('core_external_outcome_unknown');throw error;} await store({ state: 'done',...metadata, value }); return value; };
        const modelPost=async(key:string,path:string,body:Record<string,unknown>)=>{const prior=checkpoint[key] as any;if(prior?.state==='done')return prior.value;if(prior?.state==='calling')throw Error('core_external_outcome_unknown');if(!deps.operations)throw Error('core_operations_model_accounting_required');const callId=stableId(t.id+':'+key+':'+String((checkpoint.operationsRecovery as any)?.[key]??0));await scoped(actor,action,kb,async db=>{await guard(db,t);},pool);const ticket=await deps.operations.prepare(t.id,callId);return external(key,()=>deps.operations!.post(ticket,path,{...body,taskId:t.id,requestId:callId}),{callId,executionId:ticket.executionId,costSubjectId:ticket.costSubjectId,environment:ticket.environment,path,startedAt:new Date().toISOString()});};
        await scoped(actor,action,kb,async(db,s)=>{const policy=await coreConfig(db,s,kb);enabled(policy);if(inputs.asset)sourceAllowed((t.input.effectiveConfig as any)??policy,inputs.asset.mime,Number(inputs.asset.byte_size));},pool);const objects = deps.objects ?? getRawObjectStore();
        let bytes: Buffer | null = null;
        if (inputs.asset) {
            bytes = await objects.get(inputs.asset.object_key);
            if (!bytes || sourceHash(bytes) !== inputs.asset.binary_hash)
                throw Error('core_object_unavailable');
        }
        if (t.kind === 'parse') {
            if (!bytes || !inputs.asset)
                throw Error('core_source_unavailable');
            if (inputs.asset.mime.startsWith('text/')) {
                const value = canonicalText(bytes.toString('utf8'));
                if (value.includes('\u0000') || !value.trim() || value.length > 500000)
                    throw Error('core_text_budget');
                parsed = { contentHash: sourceHash(bytes), mime: inputs.asset.mime, parserVersion: 'fast-1', textHash: sourceHash(value), text: value, locators: parseFastPath(value).elements.map((e, i) => ({ ...e.range, ordinal: i })) };
            }
            else
                parsed = await (deps.normalize ?? normalizeSource)(inputs.asset.mime, bytes);
            if (parsed.text.length > 500000)
                throw Error('core_text_budget');
        }
        else if(t.kind==='capability') {
 if(inputs.s.kind!=='platform'||!deps.runos)throw Error('core_runos_execution_required');
 await scoped(actor,action,kb,async(db,s)=>sourceAllowed(await coreConfig(db,s,kb),'text/plain',0),pool);
 const input=capabilityInput(t.input),key='runos',prior=checkpoint[key] as any;
 let value:unknown;
 if(prior?.state==='done')value=prior.value;
 else {
  if(prior?.state==='calling')throw Error('core_external_outcome_unknown');
  const callId=stableId(t.id+':runos:'+String((checkpoint.operationsRecovery as any)?.[key]??0));
  const ticket=await deps.runos.prepare(t.id,callId);
  // Resolve is read-only, does not invoke the provider, and is safe to repeat before dispatch.
  readContract(await deps.runos.resolve(ticket,t.id,callId,input),input);
  value=await external(key,()=>deps.runos!.invoke(ticket,t.id,callId,input),{callId,executionId:ticket.executionId,costSubjectId:ticket.costSubjectId,environment:ticket.environment,capability:input.capability,version:input.version,operation:input.operation,startedAt:new Date().toISOString()});
 }
 const body=capabilityText(value,input.textPath);
 parsed={contentHash:sourceHash(body),mime:'text/plain',parserVersion:'runos-connector/v1',textHash:sourceHash(body),text:body,locators:parseFastPath(body).elements.map((e,i)=>({...e.range,ordinal:i}))};
 }
 else if (t.kind === 'visual') {
            if (!bytes || !inputs.asset)
                throw Error('core_source_unavailable');
            visual = (await visualSource('inventory', inputs.asset.mime, bytes)).locators;
        }
        else if (t.kind === 'ocr') {
            if (!bytes || inputs.asset?.mime !== 'application/pdf')
                throw Error('core_ocr_pdf_required');
            const core = getAtlasCore();
            if (inputs.s.kind!=='platform'&&(!core || !inputs.s.tenant || !inputs.s.workspace))
                throw Error('core_model_unavailable');
            const model = String(t.input.model ?? '');
            if(inputs.s.kind==='platform'){if(!deps.operations)throw Error('core_operations_model_accounting_required');const images=await (deps.render??renderOcrPages)(bytes!);const selection=ocrSelection(model);const body={task:'ocr',...selection,pages:images.map((imageBase64,pageIndex)=>({pageIndex,imageBase64}))};if(Buffer.byteLength(JSON.stringify(body))>16*1024*1024)throw Error('ocr_image_budget');parsed=ocrPayload(await modelPost('ocr','/v1/parse',body),bytes!,images.length,selection.modelCode).snapshot;}else parsed = await external('ocr', async () => (await recognizePdf(core!, { org: inputs.s.tenant!, ws: inputs.s.workspace! }, t.id, model, bytes!)).snapshot);
        }
        else if (t.kind === 'scan') {
            const c = inputs.connection;
            if (!c)
                throw Error('core_connection_inactive');
            const cfg = parseConfig(c.config), secret = c.credential_cipher ? (deps.secret?.(c.id, c.credential_cipher) ?? null) : null;
            scan = await scanPage((t.checkpoint.scan ?? t.input.initial) as Scan, cfg, secret, c.heads as Head[], deps.transport ?? publicGet);
        }
        else if(t.kind==='process'&&t.input.mode==='topic'){
 if(!inputs.topic||inputs.topic.inputHash!==t.input.inputHash)throw Error('semantic_topic_conflict');const topic=inputs.topic;if(JSON.stringify(topic).length>120000)throw Error('semantic_topic_budget');
 if(inputs.s.kind==='platform'){const raw=extractContent(await modelPost('topic','/v1/chat',{...extractSelection(),temperature:0,maxTokens:4096,messages:[{role:'system',content:TOPIC_SUMMARY_PROMPT},{role:'user',content:JSON.stringify(topic)}]}));if(raw===null||Buffer.byteLength(raw)>65536)throw Error('semantic_summary_invalid_output');let value:unknown;try{value=JSON.parse(raw);}catch{throw Error('semantic_summary_invalid_output');}topicSummary=validateTopicSummary(value,topic);}
 else{const client=getGenerationClient();if(!client||!inputs.s.tenant||!inputs.s.workspace)throw Error('core_model_unavailable');const generated=await external('topic',()=>generateTopicSummary(topic,{tenantId:inputs.s.tenant!,workspaceId:inputs.s.workspace!,taskId:t.id},client));topicSummary=generated.payload;}
 }
        else if (t.kind === 'process' && t.input.mode === 'model') {
            if (inputs.s.kind!=='platform'&&(!inputs.s.tenant || !inputs.s.workspace))
                throw Error('core_scope_required');
            const windows = windowDocument(inputs.source.body);
            if (windows.length > 20)
                throw Error('core_extraction_budget');
            const client = getExtractionClient(), raw = [];
            for (const [windowIndex, window] of windows.entries()) {
                const live = await actor.resolve();
                if (fingerprint(live) !== (inputs.s.homeAuthority??fingerprint(inputs.s)))
                    throw Error('core_authority_changed');
                if(inputs.s.kind==='platform'){const value=await modelPost('extract_'+windowIndex,'/v1/chat',{...extractSelection(),messages:[{role:'system',content:EXTRACTION_SYSTEM_PROMPT},{role:'user',content:window.text}],temperature:0,maxTokens:8192});const content=extractContent(value);if(content===null)throw Error('core_model_response_invalid');raw.push(...rebase(parseExtractionResponse(content),window.baseOffset));}else raw.push(...await external('extract_' + windowIndex, () => client.extract({ window, tenantId: inputs.s.tenant!, workspaceId: inputs.s.workspace!, taskId: t.id })));
            }
            const prepared = prepare(raw, { documentId: inputs.source.content_id, documentVersion: inputs.source.version, textLength: inputs.source.body.length }, inputs.source.body);
            extracted = prepared.accepted;
            extractRejected = prepared.rejected;
        }
        else if (t.kind === 'project') {
            if (!inputs.projection)
                throw Error('core_not_found');
            project = buildProjection(kb, inputs.rows, inputs.projection.required.schema);
            if (inputs.projection.required.jena)
                await (deps.jena ?? validateProjection)(project.rdf);
            if (inputs.projection.required.vector) {
                if (project.search.length > 100)
                    throw Error('core_vector_budget');
                const core = getAtlasCore();
                if (inputs.s.kind!=='platform'&&(!core || !inputs.s.tenant || !inputs.s.workspace))
                    throw Error('core_model_unavailable');
                if(inputs.s.kind==='platform'){const texts=project!.search.map(x=>x.title+'\n'+x.body).slice(0,100);if(texts.length){const value=await modelPost('vector','/v1/embed',{...embedSelection(inputs.projection.required.model??null),texts});const vectors=extractVectors(value),modelCode=extractModelCode(value);if(!vectors||vectors.length!==texts.length||!modelCode||vectors.some(v=>!v.length||v.some(n=>!Number.isFinite(n))))throw Error('core_model_response_invalid');vector={vectors,modelCode};}else vector={vectors:[],modelCode:'none'};}else vector = await external('vector', () => new AtlasEmbedClient(core!, { context: async () => ({ org: inputs.s.tenant!, ws: inputs.s.workspace! }), taskId: t.id }).embed(project!.search.map(x => x.title + '\n' + x.body).slice(0, 100), inputs.projection.required.model ?? null));
            }
        }
        return await scoped(actor, action, kb, async (db, s) => {
            await guard(db, t);const policy=await coreConfig(db,s,kb);enabled(policy);fence((t.input.effectiveConfig as any)??policy,policy);if(inputs.asset)sourceAllowed(policy,inputs.asset.mime,Number(inputs.asset.byte_size));
            if (t.kind === 'project' && !permitted(s, 'publish', kb) || t.kind !== 'project' && !permitted(s, 'source', kb) || ['process', 'ocr', 'visual', 'capability'].includes(t.kind) && !permitted(s, 'edit', kb))
                throw Error('core_forbidden');
            let result: Record<string, unknown> = {}, again = false;
            if(topicSummary){const topics=new CoreTopics(pool??corePool(),new CoreGraphStore(pool??corePool(),db,s,kb));const saved=await topics.handle(semanticIdentity(s),kb,{action:'summary_save',id:String(t.input.summaryId),dossierId:String(t.input.dossierId),payload:topicSummary,selection:extractSelection()});result={summaryId:t.input.summaryId,dossierId:t.input.dossierId,saved:true};}
            else if (parsed) {
                if(t.kind==='capability')sourceAllowed(policy,'text/plain',Buffer.byteLength(parsed.text));
                const source = inputs.source??{content_id:stableId(t.id+':source'),title:t.input.title,uri:t.input.uri,rights:t.input.rights,version:0};
                const saved = await putRevision(db, s, kb, source.content_id, { kind: 'source', title: source.title, body: parsed.text, uri: String(t.input.uri ?? source.uri), rights: String(t.input.rights ?? source.rights), validity: t.kind === 'ocr' ? String(t.input.validity ?? source.validity) : String(t.input.validity ?? 'unknown') }, source.version);
                await db.query('INSERT INTO karda_kb.knowledge_source_snapshot(revision_id,space_id,kb_id,asset_id,parser_version,text_hash,locators) VALUES($1,$2,$3,$4,$5,$6,$7)', [saved.revisionId, s.space, kb, t.asset_id, parsed.parserVersion, parsed.textHash, JSON.stringify(parsed.locators)]);
                if (s.workspace)
                    await db.query("INSERT INTO local_usage.raw(workspace_id,metric,amount,idempotency_key) VALUES($1,'karda.ingest',1,$2) ON CONFLICT(idempotency_key) DO NOTHING", [s.workspace, 'karda.ingest:core:' + source.content_id]);
                result = { ...saved, parser: parsed.parserVersion, characters: parsed.text.length, ...(t.kind==='ocr'?{modelCode:(checkpoint.ocr as any)?.value?.modelCode}: {}) };
            }
            else if (t.kind === 'visual') {
                await event(db, s, kb, t.id, 'visual', 'done', 'Visual inventory retained', { locators: visual });
                result = { locators: visual, sourceRevision: t.source_revision_id };
            }
            else if (t.kind === 'process') {
                const source = inputs.source;
                const ir = inputs.snapshot && inputs.snapshot.parser_version !== 'fast-1' ? snapshotIR({ contentHash: '0'.repeat(64), mime: inputs.asset?.mime ?? 'application/pdf', parserVersion: inputs.snapshot.parser_version, textHash: sourceHash(source.body), text: source.body, locators: inputs.snapshot.locators }) : parseFastPath(source.body);
                const native = nativeCandidates(source.body, ir);
                const elements = extracted ? extracted.map(x => ({ type: 'paragraph', text: x.statement, range: { start: x.span.startOffset, end: x.span.endOffset } })) : native.elements;
                if (elements.length > 500)
                    throw Error('core_candidate_budget');
                let count = 0;
                for (const [elementIndex, e] of elements.entries()) {
                    for (const kind of ['fact', 'evidence']) {
                        const cid = stableId(t.id + ':' + kind + ':' + elementIndex + ':' + e.range.start);
                        await putRevision(db, s, kb, cid, { kind, title: e.text.slice(0, 120), body: e.text, sourceRevisionId: source.id, startOffset: e.range.start, endOffset: e.range.end }, 0, true);
                        count++;
                    }
                }
                if (extracted) {
                    for (const [index, a] of extracted.entries()) {
                        for (const mention of a.mentions) {
                            const entity = stableId(t.id + ':entity:' + mention);
                            if (!(await db.query('SELECT id FROM karda_kb.knowledge_content WHERE id=$1', [entity])).rowCount)
                                await putRevision(db, s, kb, entity, { kind: 'entity', title: mention, body: mention }, 0, true);
                            const fact = stableId(t.id + ':fact:' + index + ':' + a.span.startOffset), relation = stableId(t.id + ':mention:' + index + ':' + mention);
                            await putRevision(db, s, kb, relation, { kind: 'relation', title: '提及 ' + mention, body: '', sourceRevisionId: source.id, subjectId: fact, objectId: entity, predicate: 'mentions' }, 0, true);
                        }
                    }
                }
                result = { candidates: count, parser: extracted ? 'atlas-chat-extract/v1' : native.grouped ? 'native-articles/v1' : ir.parserVersion, sourceRevision: source.id, assertionProvenance: extracted?.map(x => ({ kind: x.kind, assertedBy: x.assertedBy, asOf: x.asOf, validUntil: x.validUntil, confidence: x.confidence, subject: x.subject })), rejected: extractRejected ?? [] };
            }
            else if (scan) {
                await db.query('UPDATE karda_kb.knowledge_production_task SET checkpoint=$2 WHERE id=$1', [t.id, JSON.stringify({ scan })]);
                if (scan.pending.length)
                    again = true;
                else {
                    if (scan.errors.length || scan.truncated)
                        throw Error(scan.errors[0]?.code ?? 'core_scan_incomplete');
                    const conn = inputs.connection, heads: Head[] = [...conn.heads];
                    for (const record of scan.records) {
                        const cid = stableId(conn.id + ':' + record.key);
                        const previous = (await db.query('SELECT c.version,r.* FROM karda_kb.knowledge_content c JOIN karda_kb.knowledge_revision r ON r.id=c.head_id WHERE c.id=$1 AND c.kb_id=$2', [cid, kb])).rows[0];
                        if (record.deleted) {
                            if (previous)
                                await putRevision(db, s, kb, cid, { kind: 'source', title: previous.title, body: previous.body, uri: previous.uri, rights: previous.rights, validity: 'withdrawn' }, previous.version);
                        }
                        else if (record.content !== null && (!previous || sourceHash(previous.body) !== sourceHash(record.content) || previous.rights !== conn.rights)) {
                            const saved = await putRevision(db, s, kb, cid, { kind: 'source', title: record.title, body: record.content, uri: record.url, rights: conn.rights, validity: 'unknown' }, previous?.version ?? 0);
                            await db.query('INSERT INTO karda_kb.knowledge_source_snapshot(revision_id,space_id,kb_id,parser_version,text_hash,locators) VALUES($1,$2,$3,$4,$5,$6)', [saved.revisionId, s.space, kb, 'fast-1', sourceHash(record.content), JSON.stringify(parseFastPath(record.content).elements.map((e, i) => ({ ...e.range, ordinal: i })))]);
                        }
                        const h = { key: record.key, url: record.url, title: record.title, contentHash: record.contentHash, etag: record.etag, modified: record.modified, deleted: record.deleted };
                        const i = heads.findIndex(x => x.key === h.key);
                        if (i >= 0)
                            heads[i] = h;
                        else
                            heads.push(h);
                    }
                    await db.query("UPDATE karda_kb.knowledge_source_connection SET heads=$2,cursor=$3,last_result=$4,next_due=now()+($5::int*interval '1 minute') WHERE id=$1", [conn.id, JSON.stringify(heads), scan.nextCursor, JSON.stringify({ records: scan.records.length, complete: scan.complete }), Math.max(conn.config.intervalMinutes,policy.values['sync.minIntervalMinutes'])]);
                    result = { records: scan.records.length, cursor: scan.nextCursor };
                }
            }
            else if (project) {
                const p = inputs.projection;if(policy.values['publication.blockWarnings']&&qualityReport(inputs.rows as any,p.required.schema).counts.warnings)throw Error('config_quality_warnings');await checkReleaseQualification(db,kb,p);
                const head = (await db.query('SELECT version FROM karda_kb.knowledge_release_head WHERE kb_id=$1 FOR UPDATE', [kb])).rows[0];
                if ((head?.version ?? 0) !== p.expected_head_version)
                    throw Error('core_publish_head_changed');
                for (const right of p.manifest.rights) {
                    const source = await currentSource(db, kb, right.contentId);
                    if (source.id !== right.revisionId || !['current', 'historical'].includes(source.validity) || source.rights !== right.rights)
                        throw Error('core_source_changed');
                }
                await db.query("UPDATE karda_kb.knowledge_release_projection SET state='ready',search_data=$2,graph_data=$3,rdf=$4,fingerprint=$5,error_code=NULL WHERE release_id=$1", [t.release_id, JSON.stringify({ items: project.search, vector: vector ?? null }), JSON.stringify(project.graph), JSON.stringify(project.rdf), fingerprint(project)]);
                await db.query("INSERT INTO karda_kb.knowledge_release_head(space_id,kb_id,release_id,state) VALUES($1,$2,$3,'active') ON CONFLICT(kb_id) DO UPDATE SET release_id=EXCLUDED.release_id,state='active',version=knowledge_release_head.version+1", [s.space, kb, t.release_id]);
                await coreChange(db,s,kb,'knowledge.published','release:'+t.release_id,{releaseId:t.release_id});
                result = { releaseId: t.release_id, searchItems: project.search.length, nodes: project.graph.nodes.length, edges: project.graph.edges.length };
            }
            await db.query("UPDATE karda_kb.knowledge_production_task SET state=$2::varchar,result=$3,attempt=CASE WHEN $2::varchar='queued' THEN 0 ELSE attempt END,lease_id=NULL,lease_until=NULL,error_code=NULL,revision=revision+1,next_attempt=now(),updated_at=now() WHERE id=$1", [t.id, again ? 'queued' : 'done', JSON.stringify(result)]);
            await event(db, s, kb, t.id, t.kind, again ? 'queued' : 'done', again ? 'Checkpoint persisted' : 'Step completed', result);
            return { done: !again, ...result };
        }, pool);
    }
    catch (e) {
        const code = e instanceof ExecutionError ? (/QUOTA/.test(e.code)?'core_model_quota_required':/REVOKED|POLICY|TOKEN/.test(e.code)?'core_execution_revoked':e.code.startsWith('core_')?e.code:'core_operations_execution_required') : e instanceof QuotaError ? 'core_model_quota_required' : e instanceof UnavailableError ? 'core_model_access_required' : e instanceof Error && /^[a-z][a-z_0-9]+$/.test(e.message) ? e.message : 'core_production_unavailable';
        if (!task)
            throw e;
        if (task) {
            const t = task;
            await scoped(actor, action, kb, async (db, s) => { const blocked = /config_|outcome_unknown|required|unavailable|forbidden|changed|stale|revoked|quota|attempt_limit/.test(code); const transitioned = await db.query("UPDATE karda_kb.knowledge_production_task SET state=$3,error_code=$4,lease_id=NULL,lease_until=NULL,revision=revision+1,next_attempt=now()+interval '30 seconds',updated_at=now() WHERE id=$1 AND lease_id=$2", [t.id, t.lease_id, blocked ? 'paused' : /timeout|automatic_http_5|automatic_dns_unavailable/.test(code) && t.attempt < Math.min(3,Number((t.input.effectiveConfig as any)?.values?.['production.maxAttempts']??5)) ? 'queued' : 'failed', code]); if (!transitioned.rowCount)
                return; if (t.release_id)
                await db.query("UPDATE karda_kb.knowledge_release_projection SET state='failed',error_code=$2 WHERE release_id=$1 AND state<>'ready'", [t.release_id, code]); await event(db, s, kb, t.id, t.kind, blocked ? 'paused' : 'failed', code); }, pool).catch(() => { });
        }
        return { done: false, error: code };
    }
}
