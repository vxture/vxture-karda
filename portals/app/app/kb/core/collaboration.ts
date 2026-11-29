import { previousCommand, saveCommand } from './command-receipt';
/** Team lifecycle and invitation commands. Recipients prove their own live identity. */
import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { actorKey, fingerprint, integer, permitted, text, uuid, type Actor, type AuthoritySnapshot, type Action } from './contract';
import { scoped, setScope, audit } from './repository';
async function manager(db: PoolClient, team: string) { if (!(await db.query('SELECT karda_kb.core_is_team_manager($1) AS yes', [uuid(team)])).rows[0].yes)
    throw Error('core_team_manager_required'); }
export async function teamsView(actor: Actor, pool?: Pool) { return scoped(actor, 'read', undefined, async (db) => { const directory = (await db.query('SELECT karda_kb.core_team_directory() AS value')).rows[0].value; const members = (await db.query('SELECT team_id,realm,subject,duty,state,revision FROM karda_kb.knowledge_membership WHERE karda_kb.core_is_team_manager(team_id)')).rows; return { ...directory, members }; }, pool); }
export async function teamCommand(actor: Actor, c: Record<string, unknown>, pool?: Pool) {
    const action = text(c.action, 40);
    return scoped(actor, ['invitationAnswer', 'collaborationLeave'].includes(action) ? 'read' : 'create', undefined, async (db, s) => {
        const note = text(c.note, 2000);
        const requestId = uuid(c.requestId), fp = fingerprint(c);
        const old = (await db.query('SELECT fingerprint,result FROM karda_kb.knowledge_command_receipt WHERE space_id=$1 AND realm=$2 AND subject=$3 AND request_id=$4', [s.space, s.realm, s.subject, requestId])).rows[0];
        if (old) {
            if (old.fingerprint !== fp)
                throw Error('core_idempotency_conflict');
            return old.result;
        }
        let result: Record<string, unknown> = {};
        if(action==='teamClaim'){await db.query('SELECT karda_kb.core_claim_team_manager($1)',[uuid(c.teamId)]);result={teamId:c.teamId};}
        else if (action === 'collaborationLeave') {
            await db.query('SELECT karda_kb.core_leave_collaboration($1,$2)', [uuid(c.invitationId), integer(c.expectedRevision)]);
            result = { invitationId: c.invitationId };
        }
        else if (action === 'teamCreate') {
            const id = uuid(c.teamId);
            await db.query('INSERT INTO karda_kb.knowledge_space(id,kind,tenant_ref) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [s.space, s.kind, s.tenant]);
            await db.query('INSERT INTO karda_kb.knowledge_team(id,space_id,name,workspace_ref) VALUES($1,$2,$3,$4)', [id, s.space, text(c.name, 255), s.workspace]);
            await db.query("INSERT INTO karda_kb.knowledge_membership(space_id,team_id,realm,subject,duty) VALUES($1,$2,$3,$4,'manager')", [s.space, id, s.realm, s.subject]);
            result = { teamId: id };
        }
        else if (action === 'teamInvite') {
            const team = uuid(c.teamId);
            await manager(db, team);
            const realm = text(c.realm, 16), subject = text(c.subject, 128);
            if (realm !== s.realm)
                throw Error('core_team_home_required');
            const id = randomUUID();
            await db.query("INSERT INTO karda_kb.knowledge_collaboration_invitation(id,space_id,kind,team_id,target_realm,target_subject,expires_at,created_by,note) VALUES($1,$2,'team',$3,$4,$5,$6,$7,$8)", [id, s.space, team, realm, subject, expiry(c.expiresAt), actorKey(s), note]);
            result = { invitationId: id };
        }
        else if (action === 'invitationAnswer') {
            const id = uuid(c.invitationId);
            await db.query('SELECT karda_kb.core_accept_invitation($1,$2,$3)', [id, integer(c.expectedRevision), text(c.answer, 16)]);
            result = { invitationId: id };
        }
        else if (action === 'teamMember') {
            const team = uuid(c.teamId);
            await manager(db, team);
            const realm = text(c.realm, 16), subject = text(c.subject, 128), state = c.state === 'inactive' ? 'inactive' : 'active', duty = c.duty === 'manager' ? 'manager' : 'member';
            const current = (await db.query('SELECT * FROM karda_kb.knowledge_membership WHERE team_id=$1 AND realm=$2 AND subject=$3 FOR UPDATE', [team, realm, subject])).rows[0];
            if (!current || current.revision !== integer(c.expectedRevision))
                throw Error('core_conflict');
            if (current.duty === 'manager' && (duty !== 'manager' || state !== 'active')) {
                const count = (await db.query("SELECT count(*)::int AS n FROM karda_kb.knowledge_membership WHERE team_id=$1 AND duty='manager' AND state='active'", [team])).rows[0].n;
                if (count <= 1)
                    throw Error('core_last_manager');
            }
            await db.query('UPDATE karda_kb.knowledge_membership SET state=$4,duty=$5,revision=revision+1 WHERE team_id=$1 AND realm=$2 AND subject=$3', [team, realm, subject, state, duty]);
            result = { teamId: team };
        }
        else if (action === 'teamState') {
            const team = uuid(c.teamId);
            await manager(db, team);
            const current = (await db.query('SELECT * FROM karda_kb.knowledge_team WHERE id=$1 FOR UPDATE', [team])).rows[0];
            if (current.revision !== integer(c.expectedRevision))
                throw Error('core_conflict');
            if (c.state === 'inactive' && Number((await db.query('SELECT karda_kb.core_team_responsibility_count($1) AS n',[team])).rows[0].n)>0)
                throw Error('core_responsibility_transfer_required');
            await db.query('UPDATE karda_kb.knowledge_team SET state=$2,revision=revision+1 WHERE id=$1', [team, c.state === 'inactive' ? 'inactive' : 'active']);
            result = { teamId: team };
        }
        else if (action === 'teamInviteRevoke') {
            const i = (await db.query('SELECT * FROM karda_kb.knowledge_collaboration_invitation WHERE id=$1 FOR UPDATE', [uuid(c.invitationId)])).rows[0];
            if (!i || i.kind !== 'team' || i.revision !== integer(c.expectedRevision))
                throw Error('core_conflict');
            await manager(db, i.team_id);
            await db.query("UPDATE karda_kb.knowledge_collaboration_invitation SET state='revoked',revision=revision+1 WHERE id=$1", [i.id]);
            result = { invitationId: i.id };
        }
        else
            throw Error('core_invalid_action');
        await audit(db, s, null, action, note, {...result,requestId,command:c});
        await db.query('INSERT INTO karda_kb.knowledge_command_receipt(space_id,realm,subject,request_id,fingerprint,result) VALUES($1,$2,$3,$4,$5,$6)', [s.space, s.realm, s.subject, requestId, fp, JSON.stringify(result)]);
        return result;
    }, pool);
}
export function expiry(value: unknown) { const date = new Date(String(value)); if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now() || date.getTime() > Date.now() + 366 * 86400000)
    throw Error('core_invalid_expiry'); return date.toISOString(); }
export async function collaborationView(actor: Actor, kb: string, pool?: Pool) { return scoped(actor, 'read', uuid(kb), async (db, s) => ({ limited: !!s.collaboration?.contentIds.length || s.collaboration?.mode === 'contribution', mode: s.collaboration?.mode ?? 'responsible', invitations: s.collaboration ? [] : (await db.query('SELECT * FROM karda_kb.knowledge_collaboration_invitation WHERE kb_id=$1 ORDER BY created_at DESC', [kb])).rows, stewardships: s.collaboration ? [] : (await db.query('SELECT * FROM karda_kb.knowledge_stewardship WHERE kb_id=$1', [kb])).rows, proposals: (await db.query('SELECT * FROM karda_kb.knowledge_change_proposal WHERE kb_id=$1 ORDER BY updated_at DESC LIMIT 200', [kb])).rows }), pool); }
export async function collaborationCommand(actor: Actor, c: Record<string, unknown>, pool?: Pool) {
    const kb = uuid(c.id), action = text(c.action, 40);
    return scoped(actor, 'archive', kb, async (db, s) => {
        const receipt = await previousCommand(db, s, c);
        if (receipt)
            return receipt;
        if (s.collaboration)
            throw Error('core_responsible_team_required');
        const k = (await db.query('SELECT * FROM karda_kb.knowledge_base WHERE id=$1 FOR UPDATE', [kb])).rows[0];
        await manager(db, k.responsible_team_id);
        const note = text(c.note, 2000);
        let result: Record<string, unknown> = { id: kb };
        if (action === 'collaborationInvite') {
            if (k.owner_sub)
                throw Error('core_private_owner_required');
            const target = uuid(c.teamId);
            if((await db.query("SELECT 1 FROM karda_kb.knowledge_collaboration_invitation WHERE kb_id=$1 AND target_team=$2 AND state IN ('pending','accepted') AND expires_at>now()",[kb,target])).rowCount)throw Error('core_collaboration_exists');if (target === k.responsible_team_id)
                throw Error('core_invalid_team');
            const mode = c.mode === 'direct' ? 'direct' : 'contribution';
            if (!Array.isArray(c.actions) || !c.actions.length || c.actions.some(a => !['read', 'edit', 'source', 'production', 'review', 'publish'].includes(String(a)) || !permitted(s, a as Action, kb)))
                throw Error('core_invalid_actions');
            const ids = Array.isArray(c.contentIds) ? [...new Set(c.contentIds.map(uuid))] : [];
            if (ids.length > 200 || ids.length && c.actions.some(a => ['production', 'review', 'publish'].includes(String(a))))
                throw Error('core_invalid_scope');
            if (ids.length) {
                const found = await db.query('SELECT id FROM karda_kb.knowledge_content WHERE kb_id=$1 AND id=ANY($2::uuid[])', [kb, ids]);
                if (found.rowCount !== ids.length)
                    throw Error('core_invalid_scope');
            }
            const id = randomUUID();
            await db.query("INSERT INTO karda_kb.knowledge_collaboration_invitation(id,space_id,kb_id,kind,team_id,target_team,actions,content_ids,mode,expires_at,created_by,note) VALUES($1,$2,$3,'collaboration',$4,$5,$6,$7,$8,$9,$10,$11)", [id, s.space, kb, k.responsible_team_id, target, JSON.stringify([...new Set(['read', ...c.actions])]), JSON.stringify(ids), mode, expiry(c.expiresAt), actorKey(s), note]);
            result.invitationId = id;
        }
        else if (action === 'collaborationEnd') {
            const id = uuid(c.invitationId);
            const i = (await db.query('SELECT * FROM karda_kb.knowledge_collaboration_invitation WHERE id=$1 AND kb_id=$2 FOR UPDATE', [id, kb])).rows[0];
            if (!i || i.revision !== integer(c.expectedRevision))
                throw Error('core_conflict');
            await db.query("UPDATE karda_kb.knowledge_collaboration_invitation SET state='ended',revision=revision+1 WHERE id=$1", [id]);
            await db.query("UPDATE karda_kb.knowledge_stewardship SET state='inactive',revision=revision+1 WHERE invitation_id=$1", [id]);
            result.invitationId = id;
        }
        else if (action === 'responsibilityTransfer') {
            const team = uuid(c.teamId);
            await manager(db, team);
            const t = (await db.query("SELECT id FROM karda_kb.knowledge_team WHERE id=$1 AND space_id=$2 AND state='active' AND (workspace_ref IS NULL OR workspace_ref=$3)", [team, s.space, s.workspace])).rows[0];
            if (!t || k.core_revision !== integer(c.expectedRevision))
                throw Error('core_conflict');
            await db.query('UPDATE karda_kb.knowledge_base SET responsible_team_id=$2,core_revision=core_revision+1 WHERE id=$1', [kb, team]);
            result.teamId = team;
        }
        else
            throw Error('core_invalid_action');
        await audit(db, s, kb, action, note, result);
        await saveCommand(db, s, c, result);
        return result;
    }, pool);
}
