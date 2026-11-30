import {reviewDecision} from './review-policy';
import { previousCommand, saveCommand } from './command-receipt';
/** Public disclosure is a reviewed, bounded payload, not a library flag. */
import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { actorKey, fingerprint, integer, text, uuid, type Actor, type AuthoritySnapshot } from './contract';
import { scoped, audit } from './repository';
import { independent } from './provenance';
import { expiry } from './collaboration';
export interface LicenseCapabilities {
    metadata: boolean;
    knowledge: boolean;
    excerpt: boolean;
    fullText: boolean;
    sourceLink: boolean;
    original: boolean;
    export: boolean;
}
function capabilities(v: unknown): LicenseCapabilities {
    if (!v || typeof v !== 'object' || Array.isArray(v))
        throw Error('core_invalid_license');
    const keys = ['metadata', 'knowledge', 'excerpt', 'fullText', 'sourceLink', 'original', 'export'];
    if (Object.keys(v).some(k => !keys.includes(k)) || keys.some(k => typeof (v as any)[k] !== 'boolean'))
        throw Error('core_invalid_license');
    return v as LicenseCapabilities;
}
export async function publicationPreview(db: PoolClient, kb: string, manifest: any) {
    const rows = (await db.query('SELECT r.* FROM karda_kb.knowledge_content c JOIN karda_kb.knowledge_revision r ON r.id=c.head_id WHERE c.kb_id=$1 AND NOT c.archived AND c.candidate_state<>$2 ORDER BY c.id', [kb, 'rejected'])).rows;
    const licenses = (await db.query('SELECT * FROM karda_kb.knowledge_source_license WHERE kb_id=$1', [kb])).rows;
    const sources = new Map(rows.filter(x => x.kind === 'source').map(x => [x.id, x]));
    const rights: any[] = [], items: any[] = [], issues: string[] = [];
    for (const src of sources.values()) {
        const license = licenses.find(x => x.source_id === src.content_id);
        if (!license || license.expires_at && license.expires_at <= new Date()) {
            issues.push('source_license_required:' + src.content_id);
            continue;
        }
        const caps = capabilities(license.capabilities);
        if (!caps.metadata) {
            issues.push('source_metadata_restricted:' + src.content_id);
            continue;
        }
        rights.push({ sourceId: src.content_id, sourceRevision: src.id, licenseRevision: license.revision, capabilities: caps, expiresAt: license.expires_at?.toISOString() ?? null, basisHash: fingerprint(license.basis) });
        items.push({ id: src.content_id, kind: 'source', title: src.title, body: caps.fullText ? src.body : '', ...(caps.sourceLink ? { uri: src.uri } : {}) });
    }
    for (const r of rows.filter(x => x.kind !== 'source')) {
        const src = r.source_revision_id ? sources.get(r.source_revision_id) : null;
        const right = src ? rights.find(x => x.sourceId === src.content_id) : null;
        if (r.source_revision_id && (!src || !right)) {
            issues.push('private_source_dependency:' + r.content_id);
            continue;
        }
        if (right && !right.capabilities.knowledge) {
            issues.push('knowledge_distribution_restricted:' + r.content_id);
            continue;
        }
        if (['document', 'evidence'].includes(r.kind) && right && (!right.capabilities.excerpt || !right.capabilities.fullText && (r.body === src?.body || r.end_offset - r.start_offset >= src?.body.length))) {
            issues.push('excerpt_distribution_restricted:' + r.content_id);
            continue;
        }
        items.push({ id: r.content_id, kind: r.kind, title: r.title, body: r.body, ...(src ? { sourceId: src.content_id } : {}), ...(r.kind === 'relation' ? { subjectId: r.subject_id, objectId: r.object_id, predicate: r.predicate } : {}) });
    }
    const ids = new Set(items.map(x => x.id));
    for (const i of items)
        if (i.kind === 'relation' && (!ids.has(i.subjectId) || !ids.has(i.objectId)))
            issues.push('private_relation_dependency:' + i.id);
    return { ready: issues.length === 0, issues, rights, payload: { schema: 'karda-public-payload/v1', library: { id: kb, name: manifest.kb.name, description: manifest.kb.description }, items }, manifestHash: fingerprint(manifest) };
}
export async function checkDisclosure(db: PoolClient, kb: string, id: string, manifest: any) {
    const row = (await db.query("SELECT * FROM karda_kb.knowledge_disclosure WHERE id=$1 AND kb_id=$2 AND state='approved'", [uuid(id), kb])).rows[0];
    if (!row || row.manifest_hash !== fingerprint(manifest))
        throw Error('core_disclosure_required');
    const current = await publicationPreview(db, kb, manifest);
    if (!current.ready || fingerprint(current.rights) !== fingerprint(row.rights) || fingerprint(current.payload) !== fingerprint(row.payload))
        throw Error('core_disclosure_stale');
    return row;
}
export async function checkReleaseQualification(db: PoolClient, kb: string, release: any) {
    if (release.audience !== 'platform_all')
        return;
    const d = (await db.query("SELECT * FROM karda_kb.knowledge_disclosure WHERE id=$1 AND kb_id=$2 AND state='approved'", [release.disclosure_id, kb])).rows[0];
    if (!d || d.manifest_hash !== release.manifest_hash)
        throw Error('core_disclosure_revoked');
    for (const right of d.rights) {
        const license = (await db.query('SELECT * FROM karda_kb.knowledge_source_license WHERE kb_id=$1 AND source_id=$2', [kb, right.sourceId])).rows[0];
        if (!license || license.revision !== right.licenseRevision || license.expires_at && license.expires_at <= new Date())
            throw Error('core_source_license_revoked');
    }
}
export async function publicationView(actor: Actor, kb: string, manifest: () => Promise<any>, pool?: Pool) {
    return scoped(actor, 'read', uuid(kb), async (db, s) => {
        if (s.collaboration?.contentIds.length || s.collaboration?.mode === 'contribution')
            throw Error('core_full_scope_required');
        return { licenses: (await db.query('SELECT * FROM karda_kb.knowledge_source_license WHERE kb_id=$1', [kb])).rows, disclosures: (await db.query('SELECT * FROM karda_kb.knowledge_disclosure WHERE kb_id=$1 ORDER BY created_at DESC LIMIT 100', [kb])).rows };
    }, pool);
}
export async function publicationCommand(actor: Actor, c: Record<string, unknown>, makeManifest: (db: PoolClient, kb: string) => Promise<any>, pool?: Pool) {
    const kb = uuid(c.id), action = text(c.action, 40), required = action === 'licenseSave' ? 'source' : ['disclosureApprove', 'disclosureReject'].includes(action) ? 'review' : 'publish';
    return scoped(actor, required, kb, async (db, s) => {
        const receipt = await previousCommand(db, s, c);
        if (receipt)
            return receipt;
        if (s.collaboration)
            throw Error('core_responsible_team_required');
        const note = text(c.note, 2000);
        let result: Record<string, unknown> = { id: kb };
        let licenseHistory: Record<string, unknown> | null = null;
        if (action === 'licenseSave') {
            const cid = uuid(c.sourceId);
            const source = (await db.query("SELECT id FROM karda_kb.knowledge_content WHERE id=$1 AND kb_id=$2 AND kind='source'", [cid, kb])).rows[0];
            if (!source)
                throw Error('core_not_found');
            const old = (await db.query('SELECT revision FROM karda_kb.knowledge_source_license WHERE source_id=$1 FOR UPDATE', [cid])).rows[0];
            if ((old?.revision ?? 0) !== integer(c.expectedRevision))
                throw Error('core_conflict');
            const caps = capabilities(c.capabilities), end = c.expiresAt ? expiry(c.expiresAt) : null, basis = text(c.basis, 4000);
            await db.query('INSERT INTO karda_kb.knowledge_source_license(space_id,kb_id,source_id,capabilities,expires_at,basis,updated_by) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(source_id) DO UPDATE SET capabilities=EXCLUDED.capabilities,expires_at=EXCLUDED.expires_at,basis=EXCLUDED.basis,updated_by=EXCLUDED.updated_by,revision=knowledge_source_license.revision+1,updated_at=now()', [s.space, kb, cid, JSON.stringify(caps), end, basis, actorKey(s)]);
            await db.query("UPDATE karda_kb.knowledge_release_head SET state='withdrawn',version=version+1 WHERE kb_id=$1 AND release_id IN (SELECT id FROM karda_kb.knowledge_release WHERE kb_id=$1 AND audience='platform_all')", [kb]);
            licenseHistory = { sourceId: cid, revision: (old?.revision ?? 0) + 1, capabilities: caps, expiresAt: end, basis };
            result.sourceId = cid;
        }
        else if (action === 'disclosureSubmit') {
            const m = await makeManifest(db, kb), preview = await publicationPreview(db, kb, m);
            if (!preview.ready)
                throw Error('core_disclosure_dependencies');
            const id = randomUUID();
            await db.query("INSERT INTO karda_kb.knowledge_disclosure(id,space_id,kb_id,manifest_hash,manifest,payload,rights,state,submitted_by,note) VALUES($1,$2,$3,$4,$5,$6,$7,'submitted',$8,$9)", [id, s.space, kb, fingerprint(m), JSON.stringify(m), JSON.stringify(preview.payload), JSON.stringify(preview.rights), actorKey(s), note]);
            result.disclosureId = id;
        }
        else {
            const id = uuid(c.disclosureId), d = (await db.query('SELECT * FROM karda_kb.knowledge_disclosure WHERE id=$1 AND kb_id=$2 FOR UPDATE', [id, kb])).rows[0];
            if (!d)
                throw Error('core_not_found');
            if (action === 'disclosureRevoke') {
                await db.query("UPDATE karda_kb.knowledge_disclosure SET state='revoked' WHERE id=$1", [id]);
                await db.query("UPDATE karda_kb.knowledge_release_head SET state='withdrawn',version=version+1 WHERE kb_id=$1 AND release_id IN (SELECT id FROM karda_kb.knowledge_release WHERE disclosure_id=$2)", [kb, id]);
            }
            else {
                if (d.state !== 'submitted')
                    throw Error('core_invalid_state');
                const m = await makeManifest(db, kb), preview = await publicationPreview(db, kb, m);
                if (d.manifest_hash !== fingerprint(m) || !preview.ready || fingerprint(d.rights) !== fingerprint(preview.rights) || fingerprint(d.payload) !== fingerprint(preview.payload))
                    throw Error('core_disclosure_stale');
                if (action === 'disclosureApprove')
                    Object.assign(result,reviewDecision(s,[d.submitted_by,...m.members.flatMap((x:any)=>x.authors??[x.author])],c.ownerConfirm));
                else if (action !== 'disclosureReject')
                    throw Error('core_invalid_action');
                await db.query('UPDATE karda_kb.knowledge_disclosure SET state=$2,reviewed_by=$3 WHERE id=$1', [id, action === 'disclosureApprove' ? 'approved' : 'rejected', actorKey(s)]);
            }
            result.disclosureId = id;
        }
        await audit(db, s, kb, action, note, { ...result, ...(licenseHistory ? { license: licenseHistory } : {}) });
        await saveCommand(db, s, c, result);
        return result;
    }, pool);
}
