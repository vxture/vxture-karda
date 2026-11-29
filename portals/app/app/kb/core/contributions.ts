import { sourceHash } from '../processing/source-snapshot';
import { platformLimit, validateCapacityLimit } from '../lib/capacity';
import { previousCommand, saveCommand } from './command-receipt';
/** Proposals carry typed changes; only an atomic merge changes the knowledge head. */
import type { Pool } from 'pg';
import { actorKey, content, integer, permitted, text, uuid, type Actor } from './contract';
import { scoped, audit } from './repository';
import { putRevision } from './production-store';
import { recordProvenance, independent } from './provenance';
export async function contributionCommand(actor: Actor, c: Record<string, unknown>, pool?: Pool) {
    const action = text(c.action, 40), kb = uuid(c.id), merging = ['proposalMerge', 'proposalReturn', 'proposalReject'].includes(action);
    return scoped(actor, merging ? 'edit' : 'read', kb, async (db, s) => {
        const receipt = await previousCommand(db, s, c);
        if (receipt)
            return receipt;
        if (!merging && !permitted(await actor.resolve(), 'edit', kb))
            throw Error('core_forbidden');
        const id = uuid(c.proposalId), note = text(c.note, 2000);
        const old = (await db.query('SELECT * FROM karda_kb.knowledge_change_proposal WHERE id=$1 AND kb_id=$2 FOR UPDATE', [id, kb])).rows[0];
        if (action === 'proposalSave') {
            if (old && (old.author !== actorKey(s) || !['draft', 'returned'].includes(old.state) || old.revision !== integer(c.expectedRevision)))
                throw Error('core_conflict');
            if (!old && integer(c.expectedRevision) !== 0)
                throw Error('core_conflict');
            if (!Array.isArray(c.changes) || !c.changes.length || c.changes.length > 100)
                throw Error('core_invalid_changes');
            const changes = c.changes.map((v: any) => {
                const cid = uuid(v.contentId), version = integer(v.expectedVersion), operation = v.operation === 'archive' ? 'archive' : 'save';
                if (s.collaboration?.contentIds.length && !s.collaboration.contentIds.includes(cid))
                    throw Error('core_forbidden');
                const value = operation === 'save' ? content(v.value) : null;
                return { contentId: cid, expectedVersion: version, operation, value };
            });
            if (new Set(changes.map(x => x.contentId)).size !== changes.length)
                throw Error('core_duplicate_content');
            const team = uuid(c.teamId);
            const membership = (await db.query('SELECT karda_kb.core_team_directory() AS value')).rows[0].value.teams.some((t: any) => t.id === team && t.state === 'active');
            if (!membership)
                throw Error('core_team_membership_required');
            if (s.collaboration && s.collaboration.teamId !== team)
                throw Error('core_forbidden');
            if (old)
                await db.query("UPDATE karda_kb.knowledge_change_proposal SET changes=$2,state='draft',revision=revision+1,note=$3,updated_at=now() WHERE id=$1", [id, JSON.stringify(changes), note]);
            else
                await db.query('INSERT INTO karda_kb.knowledge_change_proposal(id,space_id,kb_id,team_id,author,changes,note) VALUES($1,$2,$3,$4,$5,$6,$7)', [id, s.space, kb, team, actorKey(s), JSON.stringify(changes), note]);
        }
        else {
            if (!old || old.revision !== integer(c.expectedRevision))
                throw Error('core_conflict');
            if (!merging && old.author !== actorKey(s))
                throw Error('core_forbidden');
            if (action === 'proposalInputExclude') {
                if (!['draft', 'returned'].includes(old.state))
                    throw Error('core_invalid_state');
                const asset = uuid(c.assetId), entry = old.attachments.find((a: any) => a.assetId === asset);
                if (!entry)
                    throw Error('core_not_found');
                await db.query('UPDATE karda_kb.knowledge_change_proposal SET attachments=$2,changes=$3,revision=revision+1,updated_at=now() WHERE id=$1', [id, JSON.stringify(old.attachments.map((a: any) => a.assetId === asset ? { ...a, state: 'excluded' } : a)), JSON.stringify(old.changes.filter((x: any) => x.contentId !== entry.sourceId))]);
            }
            else if (action === 'proposalSubmit') {
                if (!old.changes.length || old.attachments.some((a: any) => !['ready', 'excluded'].includes(a.state)))
                    throw Error('core_proposal_input_pending');
                if (!['draft', 'returned'].includes(old.state))
                    throw Error('core_invalid_state');
                await db.query("UPDATE karda_kb.knowledge_change_proposal SET state='submitted',revision=revision+1,updated_at=now() WHERE id=$1", [id]);
            }
            else if (action === 'proposalWithdraw') {
                if (!['draft', 'returned', 'submitted'].includes(old.state))
                    throw Error('core_invalid_state');
                await db.query("UPDATE karda_kb.knowledge_change_proposal SET state='withdrawn',revision=revision+1,updated_at=now() WHERE id=$1", [id]);
            }
            else if (merging) {
                if (s.collaboration || old.state !== 'submitted')
                    throw Error('core_responsible_team_required');
                if (action === 'proposalMerge') {
                    independent(actorKey(s), [old.author]);
                    if (!(await db.query('SELECT karda_kb.core_contributor_active($1,$2,$3) AS yes', [kb, old.team_id, old.author])).rows[0].yes)
                        throw Error('core_contributor_inactive');
                    for (const change of old.changes) {
                        const row = (await db.query('SELECT * FROM karda_kb.knowledge_content WHERE kb_id=$1 AND id=$2 FOR UPDATE', [kb, change.contentId])).rows[0];
                        if ((row?.version ?? 0) !== change.expectedVersion)
                            throw Error('core_conflict');
                        if (change.operation === 'archive') {
                            if (!row)
                                throw Error('core_not_found');
                            if (row.kind === 'source' && !permitted(s, 'source', kb))
                                throw Error('core_forbidden');
                            await db.query('UPDATE karda_kb.knowledge_content SET archived=true,version=version+1 WHERE id=$1', [row.id]);
                            if (row.kind === 'source')
                                await db.query("UPDATE karda_kb.knowledge_release_head SET state='withdrawn',version=version+1 WHERE kb_id=$1", [kb]);
                        }
                        else {
                            const v = change.value;
                            if (v.kind === 'source' && !permitted(s, 'source', kb))
                                throw Error('core_forbidden');
                            const saved = await putRevision(db, s, kb, change.contentId, v, change.expectedVersion, false, { author: old.author, team: old.team_id, proposal: id });
                            if (!saved)
                                throw Error('core_merge_failed');
                            const attachment = old.attachments.find((a: any) => a.sourceId === change.contentId);
                            if (attachment) {
                                if (attachment.state !== 'ready' || v.kind !== 'source' || sourceHash(v.body) !== attachment.textHash)
                                    throw Error('core_proposal_input_pending');
                                if (s.workspace) {
                                    const limit = validateCapacityLimit(await platformLimit(s.workspace, 'storage.bytes'));
                                    const used = Number((await db.query('SELECT karda_kb.core_storage_used() AS used')).rows[0].used);
                                    if (limit !== -1 && used + attachment.bytes > limit && attachment.billingWorkspace !== s.workspace)
                                        throw Error('capacity_exceeded');
                                }
                                await db.query('INSERT INTO karda_kb.knowledge_source_asset(id,space_id,kb_id,source_id,mime,filename,object_key,byte_size,binary_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)', [attachment.assetId, s.space, kb, change.contentId, attachment.mime, attachment.filename, attachment.objectKey, attachment.bytes, attachment.hash]);
                                await db.query('INSERT INTO karda_kb.knowledge_source_snapshot(revision_id,space_id,kb_id,asset_id,parser_version,text_hash,locators) VALUES($1,$2,$3,$4,$5,$6,$7)', [saved.revisionId, s.space, kb, attachment.assetId, attachment.parser, sourceHash(v.body), JSON.stringify(attachment.locators)]);
                            }
                        }
                    }
                }
                await db.query('UPDATE karda_kb.knowledge_change_proposal SET state=$2,revision=revision+1,reviewed_by=$3,note=$4,updated_at=now() WHERE id=$1', [id, action === 'proposalMerge' ? 'merged' : action === 'proposalReturn' ? 'returned' : 'rejected', actorKey(s), note]);
            }
            else
                throw Error('core_invalid_action');
        }
        await audit(db, s, kb, action, note, { proposalId: id, changes: c.changes ?? old?.changes ?? [], priorRevision: old?.revision ?? 0 });
        const result = { id: kb, proposalId: id };
        await saveCommand(db, s, c, result);
        return result;
    }, pool);
}
