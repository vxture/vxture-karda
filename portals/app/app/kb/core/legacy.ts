import type { Pool } from 'pg';
import { scoped, setScope, audit } from './repository';
import { actorKey, stableId, uuid, type Actor } from './contract';
import { putRevision, enqueue } from './production-store';
import type { Delegator } from './production';
export async function legacyInventory(actor: Actor, pool?: Pool) { const s = await actor.resolve(); if (s.kind !== 'tenant')
    return { libraries: [] }; return scoped(actor, 'read', undefined, async (db, s) => ({ libraries: (await db.query('SELECT k.id,k.name,k.owner_type,CASE WHEN EXISTS(SELECT 1 FROM vx_provision.app_instance i WHERE i.workspace_id=k.workspace_id AND i.tenant_id=$3 AND i.product_code=$4 AND i.status=$5) THEN true ELSE false END AS ownership_verified,(SELECT count(*)::int FROM karda_kb.document d WHERE d.kb_id=k.id) AS documents FROM karda_kb.knowledge_base k WHERE k.space_id IS NULL AND k.owner_type IN ($6,$7) AND k.workspace_id=$1 AND (k.owner_sub IS NULL OR k.owner_sub=$2) AND k.deleted_at IS NULL', [s.workspace, s.subject, s.tenant, 'karda', 'provisioned', 'tenant', 'user'])).rows }), pool); }
export async function adoptLegacy(actor: Actor, kb: string, delegate?: Delegator, pool?: Pool) { return scoped(actor, 'create', undefined, async (db, s) => { if (s.kind !== 'tenant')
    throw Error('core_forbidden'); const team = stableId(s.space + ':team:' + s.workspace); await db.query('INSERT INTO karda_kb.knowledge_space(id,kind,tenant_ref) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [s.space, s.kind, s.tenant]); await db.query('INSERT INTO karda_kb.knowledge_team(id,space_id,name) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [team, s.space, '租户团队 ' + s.workspace]); await db.query("INSERT INTO karda_kb.knowledge_membership(space_id,team_id,realm,subject,duty) VALUES($1,$2,$3,$4,'manager') ON CONFLICT DO NOTHING",[s.space,team,s.realm,s.subject]);await db.query('SELECT karda_kb.core_adopt_legacy($1,$2)', [uuid(kb), team]); await setScope(db, s, [kb], [kb], true); const docs = (await db.query('SELECT * FROM karda_kb.document WHERE kb_id=$1', [kb])).rows; const missing: string[] = []; for (const doc of docs) {
    const source = await putRevision(db, s, kb, doc.id, { kind: 'source', title: doc.title, body: 'Legacy source requires rights and content verification', uri: 'https://karda.ruyin.work/legacy/' + doc.id, rights: '历史来源权利待人工确认', validity: 'unknown' }, 0);
    if (!doc.storage_ref || !doc.size_bytes || Number(doc.size_bytes) > 8388608 || !doc.content_hash) {
        missing.push(doc.id);
        continue;
    }
    const asset = stableId('legacy:' + doc.id);
    await db.query('INSERT INTO karda_kb.knowledge_source_asset(id,space_id,kb_id,source_id,mime,filename,object_key,byte_size,binary_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)', [asset, s.space, kb, doc.id, doc.mime ?? 'application/octet-stream', doc.title, doc.storage_ref, doc.size_bytes, doc.content_hash]);
    await enqueue(db, s, kb, 'parse', 'parse:' + asset, { sourceId: doc.id, revisionId: source.revisionId, assetId: asset }, { validity: 'unknown' }, delegate ? id => delegate(id, kb) : undefined);
} await audit(db, s, kb, 'legacy_adopt', 'Verified tenant ownership; preserve original IDs and history', { documents: docs.length, missing }); return { id: kb, documents: docs.length, unresolved: missing, historyPreserved: true }; }, pool); }
