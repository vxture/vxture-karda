import {coreConfig,sourceAllowed} from '../configuration/runtime';
/** Proposal originals are retained separately until an authorized atomic merge. */
import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { actorKey, permitted, stableId, text, uuid, type Actor } from './contract';
import { scoped, audit } from './repository';
import { getRawObjectStore, type ObjectStore } from '../storage/objectstore';
import { sourceHash } from '../processing/source-snapshot';
import { normalizeSource } from '../processing/source-normalizer';
import { canonicalText, parseFastPath } from '../processing/ir';
import {prepareStorage,admitStorage,queueAdmission,flushStorage} from './storage';
import type {GaugeTransport} from '../storage/gauge';
export async function proposalFile(actor: Actor, kb: string, input: {
    proposalId: string;
    teamId: string;
    filename: string;
    mime: string;
    bytes: Buffer;
    note: string;
}, pool?: Pool, objects?: ObjectStore,gauge?:GaugeTransport) { uuid(kb); uuid(input.proposalId); uuid(input.teamId); text(input.note, 2000); if (!input.bytes.length || input.bytes.length > 8388608)
    throw Error('core_source_budget'); const home = await actor.resolve(); if (!permitted(home, 'edit', kb))
    throw Error('core_forbidden'); const ownership=await scoped(actor,'read',kb,async db=>(await db.query('SELECT workspace_id,owner_type,space_id FROM karda_kb.knowledge_base WHERE id=$1',[kb])).rows[0],pool),workspace=ownership.workspace_id,admission=await prepareStorage(workspace,pool,gauge,ownership.owner_type==='platform'&&ownership.space_id==='6b617264-6100-4000-8000-000000000001'); const hash = sourceHash(input.bytes), assetId = stableId('proposal:' + input.proposalId + ':' + hash), sourceId = stableId('proposal-source:' + assetId), store = objects ?? getRawObjectStore(); const reserved = await scoped(actor, 'read', kb, async (db, s) => { sourceAllowed(await coreConfig(db,s,kb),input.mime,input.bytes.length);if (s.collaboration?.contentIds.length)
    throw Error('core_full_scope_required'); const teams = (await db.query('SELECT karda_kb.core_team_directory() AS value')).rows[0].value.teams; if (!teams.some((t: any) => t.id === input.teamId && t.state === 'active') || s.collaboration && s.collaboration.teamId !== input.teamId)
    throw Error('core_team_membership_required'); let p = (await db.query('SELECT * FROM karda_kb.knowledge_change_proposal WHERE id=$1 AND kb_id=$2 FOR UPDATE', [input.proposalId, kb])).rows[0]; if (p && (p.author !== actorKey(s) || !['draft', 'returned'].includes(p.state)))
    throw Error('core_invalid_state'); if (!p) {
    await db.query('INSERT INTO karda_kb.knowledge_change_proposal(id,space_id,kb_id,team_id,author,changes,note) VALUES($1,$2,$3,$4,$5,$6,$7)', [input.proposalId, s.space, kb, input.teamId, actorKey(s), '[]', input.note]);
    p = { attachments: [], revision: 1 };
} const previous = p.attachments.find((x: any) => x.assetId === assetId); if (previous)
    return { space: s.space, revision: p.revision, meta: previous, done: previous.state === 'ready' }; if (p.attachments.length >= 20)
    throw Error('core_source_budget'); await admitStorage(db,admission,input.bytes.length); const objectId = kb + '_proposal_' + input.proposalId + '_' + assetId, meta = { assetId, sourceId, objectId, objectKey: s.space + '/' + objectId + '/' + hash.slice(0, 2) + '/' + hash, filename: text(input.filename, 255), mime: text(input.mime, 128), hash, bytes: input.bytes.length, billingWorkspace: workspace, state: 'reserved' }; await db.query('UPDATE karda_kb.knowledge_change_proposal SET attachments=$2,revision=revision+1,updated_at=now() WHERE id=$1', [input.proposalId, JSON.stringify([...p.attachments, meta])]); await queueAdmission(db,admission); await audit(db, s, kb, 'proposalFile', input.note, { proposalId: input.proposalId, assetId, hash, state: 'reserved' }); return { space: s.space, revision: p.revision + 1, meta, done: false }; }, pool); if (reserved.done)
    return { id: kb, proposalId: input.proposalId, reused: true }; await flushStorage(admission,pool); const object = await store.put(reserved.space, reserved.meta.objectId, input.bytes); if (object.key!==reserved.meta.objectKey || object.contentHash !== hash || object.sizeBytes !== input.bytes.length)
    throw Error('core_object_mismatch'); const value = input.mime.startsWith('text/') ? canonicalText(input.bytes.toString('utf8')) : null; const parsed = value !== null ? { text: value, parserVersion: 'fast-1', locators: parseFastPath(value).elements.map((e, i) => ({ ...e.range, ordinal: i })) } : await normalizeSource(input.mime, input.bytes); if (!parsed.text.trim() || parsed.text.includes(String.fromCharCode(0)) || parsed.text.length > 500000)
    throw Error('core_text_budget'); return scoped(actor, 'read', kb, async (db, s) => { sourceAllowed(await coreConfig(db,s,kb),input.mime,input.bytes.length);const p = (await db.query('SELECT * FROM karda_kb.knowledge_change_proposal WHERE id=$1 AND kb_id=$2 FOR UPDATE', [input.proposalId, kb])).rows[0]; if (!p || p.author !== actorKey(s) || p.revision !== reserved.revision || !['draft', 'returned'].includes(p.state))
    throw Error('core_conflict'); const attachments = p.attachments.map((a: any) => a.assetId === assetId ? { ...a, state: 'ready', textHash: sourceHash(parsed.text), parser: parsed.parserVersion, locators: parsed.locators } : a); const changes = [...p.changes.filter((x: any) => x.contentId !== sourceId), { contentId: sourceId, expectedVersion: 0, operation: 'save', value: { kind: 'source', title: input.filename, body: parsed.text, uri: 'https://karda.ruyin.work/proposal/' + input.proposalId, rights: '投稿来源权利待人工确认', validity: 'unknown' } }]; await db.query("UPDATE karda_kb.knowledge_change_proposal SET changes=$2,attachments=$3,state='draft',revision=revision+1,updated_at=now() WHERE id=$1", [input.proposalId, JSON.stringify(changes), JSON.stringify(attachments)]); await audit(db, s, kb, 'proposalFile', input.note, { proposalId: p.id, assetId, state: 'ready', parser: parsed.parserVersion }); return { id: kb, proposalId: p.id, sourceId, parsed: true }; }, pool); }
export async function proposalOriginal(actor: Actor, kb: string, id: string, asset: string, pool?: Pool, objects?: ObjectStore) { const read = () => scoped(actor, 'read', uuid(kb), async (db) => { const p = (await db.query('SELECT attachments FROM karda_kb.knowledge_change_proposal WHERE id=$1 AND kb_id=$2', [uuid(id), kb])).rows[0]; const meta = p?.attachments.find((a: any) => a.assetId === uuid(asset)); if (!meta)
    throw Error('core_not_found'); return meta; }, pool); const meta = await read(), bytes = await (objects ?? getRawObjectStore()).get(meta.objectKey); if (!bytes || sourceHash(bytes) !== meta.hash)
    throw Error('core_object_unavailable'); await read(); return { bytes, mime: meta.mime, filename: meta.filename }; }
