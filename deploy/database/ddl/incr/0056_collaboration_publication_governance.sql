BEGIN;
-- BEGIN COLLABORATIVE GOVERNANCE
ALTER TABLE karda_kb.knowledge_team ADD COLUMN IF NOT EXISTS workspace_ref UUID;
ALTER TABLE karda_kb.knowledge_membership ADD COLUMN IF NOT EXISTS duty VARCHAR(16) NOT NULL DEFAULT 'member' CHECK(duty IN ('manager','member'));
ALTER TABLE karda_kb.knowledge_stewardship DROP CONSTRAINT IF EXISTS knowledge_stewardship_space_id_team_id_fkey;
ALTER TABLE karda_kb.knowledge_stewardship ADD COLUMN IF NOT EXISTS mode VARCHAR(16) NOT NULL DEFAULT 'direct' CHECK(mode IN ('direct','contribution'));
ALTER TABLE karda_kb.knowledge_stewardship ADD COLUMN IF NOT EXISTS content_ids JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE karda_kb.knowledge_stewardship ADD COLUMN IF NOT EXISTS invitation_id UUID;
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_collaboration_invitation (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID,kind VARCHAR(16) NOT NULL CHECK(kind IN ('team','collaboration')),team_id UUID NOT NULL REFERENCES karda_kb.knowledge_team(id),target_team UUID REFERENCES karda_kb.knowledge_team(id),target_realm VARCHAR(16) CHECK(target_realm IN ('customer','workforce')),target_subject VARCHAR(128),actions JSONB NOT NULL DEFAULT '[]',content_ids JSONB NOT NULL DEFAULT '[]',mode VARCHAR(16) NOT NULL DEFAULT 'contribution' CHECK(mode IN ('contribution','direct')),state VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','rejected','revoked','ended')),revision INTEGER NOT NULL DEFAULT 1,expires_at TIMESTAMPTZ NOT NULL,created_by VARCHAR(160) NOT NULL,accepted_by VARCHAR(160),note TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id),CHECK((kind='team' AND kb_id IS NULL AND target_realm IS NOT NULL AND target_subject IS NOT NULL) OR (kind='collaboration' AND kb_id IS NOT NULL AND target_team IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_change_proposal (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,team_id UUID NOT NULL REFERENCES karda_kb.knowledge_team(id),author VARCHAR(160) NOT NULL,changes JSONB NOT NULL,attachments JSONB NOT NULL DEFAULT '[]',state VARCHAR(16) NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','submitted','returned','withdrawn','rejected','merged')),revision INTEGER NOT NULL DEFAULT 1,reviewed_by VARCHAR(160),note TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_revision_provenance (
 revision_id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,team_id UUID NOT NULL REFERENCES karda_kb.knowledge_team(id),authors JSONB NOT NULL,contribution_id UUID REFERENCES karda_kb.knowledge_change_proposal(id),merged_by VARCHAR(160),created_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id,revision_id) REFERENCES karda_kb.knowledge_revision(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_source_license (
 space_id UUID NOT NULL,kb_id UUID NOT NULL,source_id UUID PRIMARY KEY,revision INTEGER NOT NULL DEFAULT 1,capabilities JSONB NOT NULL,expires_at TIMESTAMPTZ,basis TEXT NOT NULL,updated_by VARCHAR(160) NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id,source_id) REFERENCES karda_kb.knowledge_content(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_disclosure (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,manifest_hash VARCHAR(64) NOT NULL,manifest JSONB NOT NULL,payload JSONB NOT NULL,rights JSONB NOT NULL,state VARCHAR(16) NOT NULL CHECK(state IN ('submitted','approved','rejected','revoked')),submitted_by VARCHAR(160) NOT NULL,reviewed_by VARCHAR(160),note TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id),UNIQUE(space_id,kb_id,id)
);
ALTER TABLE karda_kb.knowledge_release ADD COLUMN IF NOT EXISTS disclosure_id UUID;
ALTER TABLE karda_kb.knowledge_release ADD COLUMN IF NOT EXISTS public_payload JSONB;
CREATE OR REPLACE FUNCTION karda_kb.core_collaboration_access() RETURNS TABLE(kb_id UUID,space_id UUID,actions JSONB,content_ids JSONB,mode VARCHAR,team_id UUID,stamp TEXT) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT st.kb_id,st.space_id,st.actions,st.content_ids,st.mode,st.team_id,st.id::text||':'||st.revision::text||':'||m.revision::text||':'||t.revision::text FROM karda_kb.knowledge_stewardship st JOIN karda_kb.knowledge_team t ON t.id=st.team_id AND t.state='active' JOIN karda_kb.knowledge_membership m ON m.team_id=t.id AND m.state='active' JOIN karda_kb.knowledge_collaboration_invitation i ON i.id=st.invitation_id AND i.state='accepted' WHERE st.state='active' AND (st.expires_at IS NULL OR st.expires_at>now()) AND i.expires_at>now() AND m.realm=karda_kb.core_scope()->>'realm' AND m.subject=karda_kb.core_scope()->>'subject' AND t.space_id::text=karda_kb.core_scope()->>'home' AND (t.workspace_ref IS NULL OR t.workspace_ref::text=karda_kb.core_scope()->>'workspace')
$$;
CREATE OR REPLACE FUNCTION karda_kb.core_team_directory() RETURNS JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('teams',COALESCE((SELECT jsonb_agg(to_jsonb(t)||jsonb_build_object('duty',m.duty)) FROM karda_kb.knowledge_team t JOIN karda_kb.knowledge_membership m ON m.team_id=t.id WHERE t.space_id::text=karda_kb.core_scope()->>'home' AND (t.workspace_ref IS NULL OR t.workspace_ref::text=karda_kb.core_scope()->>'workspace') AND m.realm=karda_kb.core_scope()->>'realm' AND m.subject=karda_kb.core_scope()->>'subject' AND m.state='active'),'[]'::jsonb),'invitations',COALESCE((SELECT jsonb_agg(to_jsonb(i)) FROM karda_kb.knowledge_collaboration_invitation i WHERE (i.kind='team' AND i.target_realm=karda_kb.core_scope()->>'realm' AND i.target_subject=karda_kb.core_scope()->>'subject') OR EXISTS(SELECT 1 FROM karda_kb.knowledge_membership m JOIN karda_kb.knowledge_team t ON t.id=m.team_id WHERE m.team_id=COALESCE(i.target_team,i.team_id) AND m.realm=karda_kb.core_scope()->>'realm' AND m.subject=karda_kb.core_scope()->>'subject' AND m.duty='manager' AND m.state='active' AND t.state='active' AND t.space_id::text=karda_kb.core_scope()->>'home' AND (t.workspace_ref IS NULL OR t.workspace_ref::text=karda_kb.core_scope()->>'workspace'))),'[]'::jsonb))
$$;
CREATE OR REPLACE FUNCTION karda_kb.core_is_team_manager(t UUID) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT EXISTS(SELECT 1 FROM karda_kb.knowledge_membership m JOIN karda_kb.knowledge_team x ON x.id=m.team_id WHERE m.team_id=t AND m.realm=karda_kb.core_scope()->>'realm' AND m.subject=karda_kb.core_scope()->>'subject' AND m.state='active' AND m.duty='manager' AND x.space_id::text=karda_kb.core_scope()->>'home' AND (x.workspace_ref IS NULL OR x.workspace_ref::text=karda_kb.core_scope()->>'workspace')) $$;
CREATE OR REPLACE FUNCTION karda_kb.core_content_allowed(s UUID,k UUID,c UUID) RETURNS BOOLEAN LANGUAGE sql STABLE AS $$ SELECT karda_kb.core_allowed(s,k,'read') AND (NOT(karda_kb.core_scope() ? 'content_ids') OR karda_kb.core_scope()->'content_ids' ? c::text) $$;
CREATE OR REPLACE FUNCTION karda_kb.core_home_member(team UUID) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT EXISTS(SELECT 1 FROM karda_kb.knowledge_membership m JOIN karda_kb.knowledge_team t ON t.id=m.team_id WHERE t.id=team AND t.state='active' AND t.space_id::text=karda_kb.core_scope()->>'home' AND (t.workspace_ref IS NULL OR t.workspace_ref::text=karda_kb.core_scope()->>'workspace') AND m.realm=karda_kb.core_scope()->>'realm' AND m.subject=karda_kb.core_scope()->>'subject' AND m.state='active') $$;
CREATE OR REPLACE FUNCTION karda_kb.core_library_admitted(s UUID,k UUID) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT EXISTS(SELECT 1 FROM karda_kb.knowledge_base b WHERE b.id=k AND b.space_id=s AND ((s::text=karda_kb.core_scope()->>'home' AND karda_kb.core_home_member(b.responsible_team_id) AND (b.workspace_id IS NULL OR b.workspace_id::text=karda_kb.core_scope()->>'workspace') AND (b.owner_sub IS NULL OR b.owner_sub=karda_kb.core_scope()->>'subject')) OR EXISTS(SELECT 1 FROM karda_kb.core_collaboration_access() a WHERE a.kb_id=k AND a.space_id=s))) $$;
CREATE OR REPLACE FUNCTION karda_kb.core_allowed(s UUID,k UUID,a TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE AS $$ SELECT COALESCE((karda_kb.core_scope()->>'space')=s::text AND ((karda_kb.core_scope()->a) ? '*' OR (karda_kb.core_scope()->a) ? k::text) AND karda_kb.core_library_admitted(s,k),false) $$;
CREATE OR REPLACE FUNCTION karda_kb.core_contributor_active(k UUID,t UUID,a TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT EXISTS(SELECT 1 FROM karda_kb.knowledge_membership m JOIN karda_kb.knowledge_team x ON x.id=m.team_id WHERE m.team_id=t AND m.realm||':'||m.subject=a AND m.state='active' AND x.state='active') AND (EXISTS(SELECT 1 FROM karda_kb.knowledge_base b WHERE b.id=k AND b.responsible_team_id=t) OR EXISTS(SELECT 1 FROM karda_kb.knowledge_stewardship st JOIN karda_kb.knowledge_collaboration_invitation i ON i.id=st.invitation_id WHERE st.kb_id=k AND st.team_id=t AND st.state='active' AND st.expires_at>now() AND i.state='accepted' AND i.expires_at>now())) $$;
CREATE OR REPLACE FUNCTION karda_kb.core_platform_library_exists(ids UUID[]) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT cardinality(ids)=(SELECT count(*) FROM karda_kb.knowledge_base WHERE id=ANY(ids) AND space_id='6b617264-6100-4000-8000-000000000001' AND deleted_at IS NULL) $$;
CREATE OR REPLACE FUNCTION karda_kb.core_storage_used() RETURNS BIGINT LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT COALESCE((SELECT sum(a.byte_size) FROM karda_kb.knowledge_source_asset a JOIN karda_kb.knowledge_base k ON k.id=a.kb_id WHERE k.workspace_id::text=karda_kb.core_scope()->>'workspace'),0)+COALESCE((SELECT sum(size_bytes) FROM karda_kb.stored_object WHERE workspace_id::text=karda_kb.core_scope()->>'workspace' AND state<>'deleted'),0)+COALESCE((SELECT sum((a->>'bytes')::bigint) FROM karda_kb.knowledge_change_proposal p,jsonb_array_elements(p.attachments) a WHERE a->>'billingWorkspace'=karda_kb.core_scope()->>'workspace' AND NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_source_asset s WHERE s.id::text=a->>'assetId')),0) $$;
-- END COLLABORATIVE GOVERNANCE
-- BEGIN COLLABORATIVE GOVERNANCE POLICIES
DO $$ DECLARE t TEXT; BEGIN FOREACH t IN ARRAY ARRAY['knowledge_collaboration_invitation','knowledge_change_proposal','knowledge_revision_provenance','knowledge_source_license','knowledge_disclosure'] LOOP
 EXECUTE format('ALTER TABLE karda_kb.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE karda_kb.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('DROP POLICY IF EXISTS governance_read ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS governance_insert ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS governance_update ON karda_kb.%I',t);
 IF t='knowledge_collaboration_invitation' THEN
 EXECUTE format('CREATE POLICY governance_read ON karda_kb.%I FOR SELECT USING(karda_kb.core_allowed(space_id,kb_id,''read'') OR karda_kb.core_is_team_manager(team_id))',t);
 EXECUTE format('CREATE POLICY governance_insert ON karda_kb.%I FOR INSERT WITH CHECK((kind=''collaboration'' AND karda_kb.core_allowed(space_id,kb_id,''write'')) OR (kind=''team'' AND space_id::text=karda_kb.core_scope()->>''home'' AND karda_kb.core_is_team_manager(team_id)))',t);
 EXECUTE format('CREATE POLICY governance_update ON karda_kb.%I FOR UPDATE USING(karda_kb.core_allowed(space_id,kb_id,''write'') OR karda_kb.core_is_team_manager(team_id))',t);
 ELSIF t='knowledge_change_proposal' THEN
 EXECUTE format('CREATE POLICY governance_read ON karda_kb.%I FOR SELECT USING(karda_kb.core_allowed(space_id,kb_id,''read'') AND (karda_kb.core_scope()->>''limited'' IS DISTINCT FROM ''true'' OR author=karda_kb.core_scope()->>''actor''))',t);
 EXECUTE format('CREATE POLICY governance_insert ON karda_kb.%I FOR INSERT WITH CHECK(karda_kb.core_allowed(space_id,kb_id,''read'') AND author=karda_kb.core_scope()->>''actor'')',t);
 EXECUTE format('CREATE POLICY governance_update ON karda_kb.%I FOR UPDATE USING(karda_kb.core_allowed(space_id,kb_id,''write'') OR (karda_kb.core_allowed(space_id,kb_id,''read'') AND author=karda_kb.core_scope()->>''actor''))',t);
 ELSE
 EXECUTE format('CREATE POLICY governance_read ON karda_kb.%I FOR SELECT USING(karda_kb.core_allowed(space_id,kb_id,''read'') AND karda_kb.core_scope()->>''limited'' IS DISTINCT FROM ''true'')',t);
 EXECUTE format('CREATE POLICY governance_insert ON karda_kb.%I FOR INSERT WITH CHECK(karda_kb.core_allowed(space_id,kb_id,''write'') AND karda_kb.core_scope()->>''limited'' IS DISTINCT FROM ''true'')',t);
 IF t IN ('knowledge_source_license','knowledge_disclosure') THEN EXECUTE format('CREATE POLICY governance_update ON karda_kb.%I FOR UPDATE USING(karda_kb.core_allowed(space_id,kb_id,''write'') AND karda_kb.core_scope()->>''limited'' IS DISTINCT FROM ''true'')',t);END IF;
 END IF;END LOOP;END $$;
DROP POLICY IF EXISTS core_kb_read ON karda_kb.knowledge_base;
CREATE POLICY core_kb_read ON karda_kb.knowledge_base FOR SELECT USING(space_id IS NULL OR (karda_kb.core_allowed(space_id,id,'read') AND ((karda_kb.core_home_member(responsible_team_id) AND (workspace_id IS NULL OR workspace_id::text=karda_kb.core_scope()->>'workspace') AND (owner_sub IS NULL OR owner_sub=karda_kb.core_scope()->>'subject')) OR karda_kb.core_scope()->'collaborative' ? id::text)));
DROP POLICY IF EXISTS core_read ON karda_kb.knowledge_content;
CREATE POLICY core_read ON karda_kb.knowledge_content FOR SELECT USING(karda_kb.core_content_allowed(space_id,kb_id,id));
DROP POLICY IF EXISTS core_read ON karda_kb.knowledge_revision;
CREATE POLICY core_read ON karda_kb.knowledge_revision FOR SELECT USING(karda_kb.core_content_allowed(space_id,kb_id,content_id));
DROP POLICY IF EXISTS core_write ON karda_kb.knowledge_revision;
CREATE POLICY core_write ON karda_kb.knowledge_revision FOR INSERT WITH CHECK(karda_kb.core_allowed(space_id,kb_id,'write') AND karda_kb.core_content_allowed(space_id,kb_id,content_id));
DROP POLICY IF EXISTS core_update ON karda_kb.knowledge_content;
CREATE POLICY core_update ON karda_kb.knowledge_content FOR UPDATE USING(karda_kb.core_allowed(space_id,kb_id,'write') AND karda_kb.core_content_allowed(space_id,kb_id,id));
DROP POLICY IF EXISTS core_write ON karda_kb.knowledge_content;
CREATE POLICY core_write ON karda_kb.knowledge_content FOR INSERT WITH CHECK(karda_kb.core_allowed(space_id,kb_id,'write') AND karda_kb.core_content_allowed(space_id,kb_id,id));
DO $$ DECLARE t TEXT; BEGIN FOREACH t IN ARRAY ARRAY['knowledge_review','knowledge_release','knowledge_release_member','knowledge_release_head','knowledge_release_projection','knowledge_task_event','knowledge_production_task','knowledge_audit'] LOOP
 EXECUTE format('DROP POLICY IF EXISTS governance_full_read ON karda_kb.%I',t);EXECUTE format('CREATE POLICY governance_full_read ON karda_kb.%I AS RESTRICTIVE FOR SELECT USING(karda_kb.core_scope()->>''limited'' IS DISTINCT FROM ''true'')',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['knowledge_source_asset','knowledge_source_snapshot','knowledge_source_connection'] LOOP
 EXECUTE format('DROP POLICY IF EXISTS governance_full_read ON karda_kb.%I',t);EXECUTE format('CREATE POLICY governance_full_read ON karda_kb.%I AS RESTRICTIVE FOR SELECT USING(karda_kb.core_scope()->>''limited'' IS DISTINCT FROM ''true'')',t);
 END LOOP;END $$;
DROP POLICY IF EXISTS governance_team_update ON karda_kb.knowledge_team;
CREATE POLICY governance_team_update ON karda_kb.knowledge_team FOR UPDATE USING(karda_kb.core_is_team_manager(id));
DROP POLICY IF EXISTS governance_member_update ON karda_kb.knowledge_membership;
CREATE POLICY governance_member_update ON karda_kb.knowledge_membership FOR UPDATE USING(karda_kb.core_is_team_manager(team_id));
DROP POLICY IF EXISTS governance_steward_update ON karda_kb.knowledge_stewardship;
CREATE POLICY governance_steward_update ON karda_kb.knowledge_stewardship FOR UPDATE USING(karda_kb.core_allowed(space_id,kb_id,'write'));
-- END COLLABORATIVE GOVERNANCE POLICIES
-- BEGIN COLLABORATIVE GOVERNANCE AUDIT
DROP POLICY IF EXISTS governance_team_audit ON karda_kb.knowledge_audit;
CREATE POLICY governance_team_audit ON karda_kb.knowledge_audit FOR INSERT WITH CHECK(actor=karda_kb.core_scope()->>'actor' AND ((kb_id IS NULL AND space_id::text=karda_kb.core_scope()->>'home') OR (action LIKE 'proposal%' AND karda_kb.core_allowed(space_id,kb_id,'read'))));
-- END COLLABORATIVE GOVERNANCE AUDIT

-- BEGIN COLLABORATIVE GOVERNANCE PROVENANCE
DROP POLICY IF EXISTS governance_read ON karda_kb.knowledge_revision_provenance;
DROP POLICY IF EXISTS governance_insert ON karda_kb.knowledge_revision_provenance;
CREATE POLICY governance_read ON karda_kb.knowledge_revision_provenance FOR SELECT USING(EXISTS(SELECT 1 FROM karda_kb.knowledge_revision r WHERE r.id=revision_id AND r.kb_id=knowledge_revision_provenance.kb_id AND karda_kb.core_content_allowed(r.space_id,r.kb_id,r.content_id)));
CREATE POLICY governance_insert ON karda_kb.knowledge_revision_provenance FOR INSERT WITH CHECK(karda_kb.core_allowed(space_id,kb_id,'write') AND EXISTS(SELECT 1 FROM karda_kb.knowledge_revision r WHERE r.id=revision_id AND r.kb_id=knowledge_revision_provenance.kb_id AND karda_kb.core_content_allowed(r.space_id,r.kb_id,r.content_id)));
-- END COLLABORATIVE GOVERNANCE PROVENANCE

-- BEGIN COLLABORATIVE GOVERNANCE ACCEPT
CREATE OR REPLACE FUNCTION karda_kb.core_accept_invitation(target UUID,expected INTEGER,answer TEXT) RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE i karda_kb.knowledge_collaboration_invitation%ROWTYPE;t karda_kb.knowledge_team%ROWTYPE;s JSONB;BEGIN s:=karda_kb.core_scope();IF answer NOT IN ('accept','reject') THEN RAISE EXCEPTION 'core_invalid_action';END IF;
SELECT * INTO i FROM karda_kb.knowledge_collaboration_invitation WHERE id=target FOR UPDATE;IF NOT FOUND OR i.state<>'pending' OR i.revision<>expected OR i.expires_at<=now() THEN RAISE EXCEPTION 'core_invitation_unavailable';END IF;
IF i.kind='team' THEN SELECT * INTO t FROM karda_kb.knowledge_team WHERE id=i.team_id AND state='active';IF NOT FOUND OR i.target_realm<>s->>'realm' OR i.target_subject<>s->>'subject' OR t.space_id::text<>s->>'home' OR (t.workspace_ref IS NOT NULL AND t.workspace_ref::text<>s->>'workspace') THEN RAISE EXCEPTION 'core_forbidden';END IF;
IF NOT karda_kb.core_is_team_manager_for(i.team_id,i.created_by) THEN RAISE EXCEPTION 'core_authority_changed';END IF;
IF answer='accept' THEN INSERT INTO karda_kb.knowledge_membership(space_id,team_id,realm,subject,duty) VALUES(t.space_id,t.id,s->>'realm',s->>'subject','member') ON CONFLICT(team_id,realm,subject) DO UPDATE SET state='active',revision=knowledge_membership.revision+1,duty='member';END IF;
ELSE IF NOT karda_kb.core_is_team_manager(i.target_team) OR NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_team WHERE id=i.target_team AND state='active') THEN RAISE EXCEPTION 'core_forbidden';END IF;IF NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_base k JOIN karda_kb.knowledge_team x ON x.id=k.responsible_team_id WHERE k.id=i.kb_id AND k.deleted_at IS NULL AND x.state='active') THEN RAISE EXCEPTION 'core_authority_changed';END IF;
IF answer='accept' THEN INSERT INTO karda_kb.knowledge_stewardship(id,space_id,kb_id,team_id,actions,expires_at,mode,content_ids,invitation_id) VALUES(i.id,i.space_id,i.kb_id,i.target_team,i.actions,i.expires_at,i.mode,i.content_ids,i.id);END IF;END IF;
UPDATE karda_kb.knowledge_collaboration_invitation SET state=CASE WHEN answer='accept' THEN 'accepted' ELSE 'rejected' END,revision=revision+1,accepted_by=s->>'actor' WHERE id=target;RETURN i.kb_id;END $$;
CREATE OR REPLACE FUNCTION karda_kb.core_is_team_manager_for(t UUID,a TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT EXISTS(SELECT 1 FROM karda_kb.knowledge_membership m JOIN karda_kb.knowledge_team x ON x.id=m.team_id WHERE m.team_id=t AND m.realm||':'||m.subject=a AND m.state='active' AND m.duty='manager' AND x.state='active') $$;
REVOKE ALL ON FUNCTION karda_kb.core_accept_invitation(UUID,INTEGER,TEXT),karda_kb.core_is_team_manager_for(UUID,TEXT) FROM PUBLIC;
CREATE OR REPLACE FUNCTION karda_kb.core_leave_collaboration(target UUID,expected INTEGER) RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$ DECLARE i karda_kb.knowledge_collaboration_invitation%ROWTYPE;BEGIN SELECT * INTO i FROM karda_kb.knowledge_collaboration_invitation WHERE id=target FOR UPDATE;IF NOT FOUND OR i.kind<>'collaboration' OR i.revision<>expected OR i.state<>'accepted' OR NOT karda_kb.core_is_team_manager(i.target_team) THEN RAISE EXCEPTION 'core_forbidden';END IF;UPDATE karda_kb.knowledge_collaboration_invitation SET state='ended',revision=revision+1 WHERE id=target;UPDATE karda_kb.knowledge_stewardship SET state='inactive',revision=revision+1 WHERE invitation_id=target;INSERT INTO karda_kb.knowledge_audit(id,space_id,kb_id,actor,action,note,payload) VALUES(gen_random_uuid(),i.space_id,i.kb_id,karda_kb.core_scope()->>'actor','collaborationLeave','Receiving team ended collaboration',jsonb_build_object('invitationId',target));RETURN i.kb_id;END $$;
REVOKE ALL ON FUNCTION karda_kb.core_leave_collaboration(UUID,INTEGER) FROM PUBLIC;
CREATE OR REPLACE FUNCTION karda_kb.core_claim_team_manager(target UUID) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$ DECLARE t karda_kb.knowledge_team%ROWTYPE;s JSONB;BEGIN s:=karda_kb.core_scope();SELECT * INTO t FROM karda_kb.knowledge_team WHERE id=target FOR UPDATE;IF NOT FOUND OR t.state<>'active' OR s->>'create'<>'true' OR t.space_id::text<>s->>'home' OR (t.workspace_ref IS NOT NULL AND t.workspace_ref::text<>s->>'workspace') OR EXISTS(SELECT 1 FROM karda_kb.knowledge_membership WHERE team_id=target AND state='active' AND duty='manager') THEN RAISE EXCEPTION 'core_team_claim_denied';END IF;UPDATE karda_kb.knowledge_membership SET duty='manager',revision=revision+1 WHERE team_id=target AND realm=s->>'realm' AND subject=s->>'subject' AND state='active';IF NOT FOUND THEN RAISE EXCEPTION 'core_team_membership_required';END IF;END $$;
REVOKE ALL ON FUNCTION karda_kb.core_claim_team_manager(UUID) FROM PUBLIC;
CREATE OR REPLACE FUNCTION karda_kb.core_lock_library_access(target UUID) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$ BEGIN
 PERFORM 1 FROM karda_kb.knowledge_base b JOIN karda_kb.knowledge_team t ON t.id=b.responsible_team_id JOIN karda_kb.knowledge_membership m ON m.team_id=t.id WHERE b.id=target AND t.state='active' AND m.state='active' AND m.realm=karda_kb.core_scope()->>'realm' AND m.subject=karda_kb.core_scope()->>'subject' AND t.space_id::text=karda_kb.core_scope()->>'home' AND (b.workspace_id IS NULL OR b.workspace_id::text=karda_kb.core_scope()->>'workspace') AND (b.owner_sub IS NULL OR b.owner_sub=karda_kb.core_scope()->>'subject') FOR SHARE OF t,m;
 IF FOUND THEN RETURN;END IF;
 PERFORM 1 FROM karda_kb.knowledge_stewardship st JOIN karda_kb.knowledge_team t ON t.id=st.team_id JOIN karda_kb.knowledge_membership m ON m.team_id=t.id JOIN karda_kb.knowledge_collaboration_invitation i ON i.id=st.invitation_id WHERE st.kb_id=target AND st.state='active' AND t.state='active' AND m.state='active' AND i.state='accepted' AND st.expires_at>now() AND i.expires_at>now() AND m.realm=karda_kb.core_scope()->>'realm' AND m.subject=karda_kb.core_scope()->>'subject' AND t.space_id::text=karda_kb.core_scope()->>'home' AND (t.workspace_ref IS NULL OR t.workspace_ref::text=karda_kb.core_scope()->>'workspace') FOR SHARE OF st,t,m,i;
 IF NOT FOUND THEN RAISE EXCEPTION 'core_authority_changed';END IF;END $$;
REVOKE ALL ON FUNCTION karda_kb.core_lock_library_access(UUID) FROM PUBLIC;
CREATE OR REPLACE FUNCTION karda_kb.core_team_responsibility_count(target UUID) RETURNS BIGINT LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT CASE WHEN karda_kb.core_is_team_manager(target) THEN (SELECT count(*) FROM karda_kb.knowledge_base WHERE responsible_team_id=target AND deleted_at IS NULL) ELSE NULL END $$;
REVOKE ALL ON FUNCTION karda_kb.core_team_responsibility_count(UUID) FROM PUBLIC;
-- END COLLABORATIVE GOVERNANCE ACCEPT
-- BEGIN COLLABORATIVE GOVERNANCE LOCKS
REVOKE ALL ON FUNCTION karda_kb.core_collaboration_access(),karda_kb.core_team_directory(),karda_kb.core_is_team_manager(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_collaboration_access(),karda_kb.core_team_directory(),karda_kb.core_is_team_manager(UUID) TO karda_svc;
REVOKE UPDATE,DELETE ON karda_kb.knowledge_collaboration_invitation,karda_kb.knowledge_change_proposal,karda_kb.knowledge_revision_provenance,karda_kb.knowledge_source_license,karda_kb.knowledge_disclosure FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.knowledge_collaboration_invitation,karda_kb.knowledge_change_proposal,karda_kb.knowledge_revision_provenance,karda_kb.knowledge_source_license,karda_kb.knowledge_disclosure TO karda_svc;
GRANT UPDATE(state,revision,accepted_by) ON karda_kb.knowledge_collaboration_invitation TO karda_svc;
GRANT UPDATE(changes,attachments,state,revision,reviewed_by,note,updated_at) ON karda_kb.knowledge_change_proposal TO karda_svc;
GRANT UPDATE(state,reviewed_by) ON karda_kb.knowledge_disclosure TO karda_svc;
GRANT UPDATE(capabilities,expires_at,basis,revision,updated_by,updated_at) ON karda_kb.knowledge_source_license TO karda_svc;
GRANT UPDATE(name,state,revision,workspace_ref) ON karda_kb.knowledge_team TO karda_svc;
GRANT UPDATE(state,revision,duty) ON karda_kb.knowledge_membership TO karda_svc;
GRANT UPDATE(state,revision,expires_at) ON karda_kb.knowledge_stewardship TO karda_svc;
REVOKE ALL ON FUNCTION karda_kb.core_home_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_home_member(UUID) TO karda_svc;
REVOKE ALL ON FUNCTION karda_kb.core_library_admitted(UUID,UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_library_admitted(UUID,UUID) TO karda_svc;
REVOKE ALL ON FUNCTION karda_kb.core_contributor_active(UUID,UUID,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_contributor_active(UUID,UUID,TEXT) TO karda_svc;
REVOKE ALL ON FUNCTION karda_kb.core_platform_library_exists(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_platform_library_exists(UUID[]) TO karda_svc;
GRANT UPDATE(responsible_team_id) ON karda_kb.knowledge_base TO karda_svc;
-- END COLLABORATIVE GOVERNANCE LOCKS
GRANT EXECUTE ON FUNCTION karda_kb.core_accept_invitation(UUID,INTEGER,TEXT),karda_kb.core_leave_collaboration(UUID,INTEGER),karda_kb.core_claim_team_manager(UUID),karda_kb.core_lock_library_access(UUID),karda_kb.core_team_responsibility_count(UUID) TO karda_svc;
COMMIT;
