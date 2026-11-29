-- T1 unified resource core. No deletion of legacy knowledge or identity records.
BEGIN;
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_space (
 id UUID PRIMARY KEY, kind VARCHAR(16) NOT NULL CHECK(kind IN ('platform','tenant')), tenant_ref UUID, revision INTEGER NOT NULL DEFAULT 1, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), CHECK((kind='tenant')=(tenant_ref IS NOT NULL)), UNIQUE(kind,tenant_ref)
);
CREATE UNIQUE INDEX IF NOT EXISTS uidx_knowledge_platform_space ON karda_kb.knowledge_space(kind) WHERE kind='platform';
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_team (
 id UUID PRIMARY KEY,space_id UUID NOT NULL REFERENCES karda_kb.knowledge_space(id),name VARCHAR(255) NOT NULL,state VARCHAR(16) NOT NULL DEFAULT 'active' CHECK(state IN ('active','inactive')),revision INTEGER NOT NULL DEFAULT 1,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(space_id,id),UNIQUE(space_id,name)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_membership (
 space_id UUID NOT NULL,team_id UUID NOT NULL,realm VARCHAR(16) NOT NULL CHECK(realm IN ('workforce','customer')),subject VARCHAR(128) NOT NULL,state VARCHAR(16) NOT NULL DEFAULT 'active' CHECK(state IN ('active','inactive')),revision INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(team_id,realm,subject),FOREIGN KEY(space_id,team_id) REFERENCES karda_kb.knowledge_team(space_id,id)
);
ALTER TABLE karda_kb.knowledge_base ALTER COLUMN workspace_id DROP NOT NULL;
ALTER TABLE karda_kb.knowledge_base ADD COLUMN IF NOT EXISTS space_id UUID REFERENCES karda_kb.knowledge_space(id);
ALTER TABLE karda_kb.knowledge_base ADD COLUMN IF NOT EXISTS responsible_team_id UUID;
ALTER TABLE karda_kb.knowledge_base ADD COLUMN IF NOT EXISTS core_revision INTEGER NOT NULL DEFAULT 1;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='uq_core_kb_scope') THEN ALTER TABLE karda_kb.knowledge_base ADD CONSTRAINT uq_core_kb_scope UNIQUE(space_id,id); END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='fk_core_kb_team') THEN ALTER TABLE karda_kb.knowledge_base ADD CONSTRAINT fk_core_kb_team FOREIGN KEY(space_id,responsible_team_id) REFERENCES karda_kb.knowledge_team(space_id,id); END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='chk_core_kb_scope') THEN ALTER TABLE karda_kb.knowledge_base ADD CONSTRAINT chk_core_kb_scope CHECK((space_id IS NULL AND workspace_id IS NOT NULL) OR (space_id IS NOT NULL AND responsible_team_id IS NOT NULL)); END IF;
END $$;
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_stewardship (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,team_id UUID,realm VARCHAR(16),subject VARCHAR(128),actions JSONB NOT NULL,expires_at TIMESTAMPTZ,state VARCHAR(16) NOT NULL DEFAULT 'active',revision INTEGER NOT NULL DEFAULT 1,CHECK((team_id IS NOT NULL AND realm IS NULL AND subject IS NULL) OR (team_id IS NULL AND realm IN ('workforce','customer') AND subject IS NOT NULL)),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id),FOREIGN KEY(space_id,team_id) REFERENCES karda_kb.knowledge_team(space_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_content (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,kind VARCHAR(16) NOT NULL CHECK(kind IN ('source','document','fact','evidence','entity','relation')),head_id UUID,version INTEGER NOT NULL DEFAULT 0,archived BOOLEAN NOT NULL DEFAULT false,created_by VARCHAR(160) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(space_id,kb_id,id),UNIQUE(space_id,kb_id,id,kind),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_revision (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,content_id UUID NOT NULL,kind VARCHAR(16) NOT NULL,title VARCHAR(512) NOT NULL,body TEXT NOT NULL DEFAULT '',uri TEXT,rights TEXT,validity VARCHAR(16),source_revision_id UUID,start_offset INTEGER,end_offset INTEGER,subject_id UUID,object_id UUID,predicate VARCHAR(128),content_hash VARCHAR(64) NOT NULL,created_by VARCHAR(160) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(space_id,kb_id,id),UNIQUE(space_id,kb_id,content_id,id),FOREIGN KEY(space_id,kb_id,content_id,kind) REFERENCES karda_kb.knowledge_content(space_id,kb_id,id,kind),FOREIGN KEY(space_id,kb_id,source_revision_id) REFERENCES karda_kb.knowledge_revision(space_id,kb_id,id),FOREIGN KEY(space_id,kb_id,subject_id) REFERENCES karda_kb.knowledge_content(space_id,kb_id,id),FOREIGN KEY(space_id,kb_id,object_id) REFERENCES karda_kb.knowledge_content(space_id,kb_id,id),
 CHECK(kind<>'source' OR (uri IS NOT NULL AND rights IS NOT NULL AND validity IN ('current','historical','unknown','withdrawn'))),CHECK(kind NOT IN ('fact','evidence','document') OR (source_revision_id IS NOT NULL AND start_offset>=0 AND end_offset>start_offset)),CHECK(kind<>'relation' OR (subject_id IS NOT NULL AND object_id IS NOT NULL AND predicate IS NOT NULL AND source_revision_id IS NOT NULL))
);
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='fk_core_content_head') THEN ALTER TABLE karda_kb.knowledge_content ADD CONSTRAINT fk_core_content_head FOREIGN KEY(space_id,kb_id,id,head_id) REFERENCES karda_kb.knowledge_revision(space_id,kb_id,content_id,id) DEFERRABLE INITIALLY DEFERRED;END IF;END $$;
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_review (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,manifest_hash VARCHAR(64) NOT NULL,manifest JSONB NOT NULL,state VARCHAR(16) NOT NULL CHECK(state IN ('submitted','approved','rejected')),submitted_by VARCHAR(160) NOT NULL,reviewed_by VARCHAR(160),note TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id),UNIQUE(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_release (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,review_id UUID NOT NULL,manifest_hash VARCHAR(64) NOT NULL,manifest JSONB NOT NULL,audience VARCHAR(16) NOT NULL CHECK(audience IN ('private','platform_all')),created_by VARCHAR(160) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(space_id,kb_id,id),FOREIGN KEY(space_id,kb_id,review_id) REFERENCES karda_kb.knowledge_review(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_release_member (
 space_id UUID NOT NULL,kb_id UUID NOT NULL,release_id UUID NOT NULL,revision_id UUID NOT NULL,PRIMARY KEY(release_id,revision_id),FOREIGN KEY(space_id,kb_id,release_id) REFERENCES karda_kb.knowledge_release(space_id,kb_id,id),FOREIGN KEY(space_id,kb_id,revision_id) REFERENCES karda_kb.knowledge_revision(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_release_head (
 space_id UUID NOT NULL,kb_id UUID PRIMARY KEY,release_id UUID,version INTEGER NOT NULL DEFAULT 1,state VARCHAR(16) NOT NULL CHECK(state IN ('active','withdrawn')),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id),FOREIGN KEY(space_id,kb_id,release_id) REFERENCES karda_kb.knowledge_release(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_command_receipt (
 space_id UUID NOT NULL,realm VARCHAR(16) NOT NULL,subject VARCHAR(128) NOT NULL,request_id UUID NOT NULL,fingerprint VARCHAR(64) NOT NULL,result JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),PRIMARY KEY(space_id,realm,subject,request_id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_audit (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID,actor VARCHAR(160) NOT NULL,action VARCHAR(32) NOT NULL,note TEXT NOT NULL,payload JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id)
);
-- RLS trusts server-established transaction context, not browser selectors.
CREATE OR REPLACE FUNCTION karda_kb.core_scope() RETURNS JSONB LANGUAGE sql STABLE AS $$ SELECT COALESCE(NULLIF(current_setting('karda.core_scope',true),''),'{}')::jsonb $$;
CREATE OR REPLACE FUNCTION karda_kb.core_allowed(s UUID,k UUID,a TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE AS $$ SELECT COALESCE((karda_kb.core_scope()->>'space')=s::text AND ((karda_kb.core_scope()->a) ? '*' OR (karda_kb.core_scope()->a) ? k::text),false) $$;
DO $$ DECLARE t TEXT; BEGIN
 FOREACH t IN ARRAY ARRAY['knowledge_space','knowledge_team','knowledge_membership','knowledge_stewardship','knowledge_content','knowledge_revision','knowledge_review','knowledge_release','knowledge_release_member','knowledge_release_head','knowledge_command_receipt','knowledge_audit'] LOOP
 EXECUTE format('ALTER TABLE karda_kb.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE karda_kb.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('DROP POLICY IF EXISTS core_read ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS core_write ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS core_update ON karda_kb.%I',t);
 IF t='knowledge_space' THEN
 EXECUTE format('CREATE POLICY core_read ON karda_kb.%I FOR SELECT USING (id::text=karda_kb.core_scope()->>''space'')',t);
 EXECUTE format('CREATE POLICY core_write ON karda_kb.%I FOR INSERT WITH CHECK(id::text=karda_kb.core_scope()->>''space'' AND karda_kb.core_scope()->>''create''=''true'')',t);
 ELSIF t IN ('knowledge_team','knowledge_membership') THEN
 EXECUTE format('CREATE POLICY core_read ON karda_kb.%I FOR SELECT USING (space_id::text=karda_kb.core_scope()->>''space'')',t);
 EXECUTE format('CREATE POLICY core_write ON karda_kb.%I FOR INSERT WITH CHECK(space_id::text=karda_kb.core_scope()->>''space'' AND karda_kb.core_scope()->>''create''=''true'')',t);
 ELSIF t='knowledge_command_receipt' THEN
 EXECUTE format('CREATE POLICY core_read ON karda_kb.%I FOR SELECT USING (space_id::text=karda_kb.core_scope()->>''space'' AND realm=karda_kb.core_scope()->>''realm'' AND subject=karda_kb.core_scope()->>''subject'')',t);
 EXECUTE format('CREATE POLICY core_write ON karda_kb.%I FOR INSERT WITH CHECK(space_id::text=karda_kb.core_scope()->>''space'' AND realm=karda_kb.core_scope()->>''realm'' AND subject=karda_kb.core_scope()->>''subject'')',t);
 ELSE
 EXECUTE format('CREATE POLICY core_read ON karda_kb.%I FOR SELECT USING (karda_kb.core_allowed(space_id,kb_id,''read''))',t);
 EXECUTE format('CREATE POLICY core_write ON karda_kb.%I FOR INSERT WITH CHECK (karda_kb.core_allowed(space_id,kb_id,''write''))',t);
 IF t IN ('knowledge_content','knowledge_review','knowledge_release_head') THEN EXECUTE format('CREATE POLICY core_update ON karda_kb.%I FOR UPDATE USING (karda_kb.core_allowed(space_id,kb_id,''write'')) WITH CHECK (karda_kb.core_allowed(space_id,kb_id,''write''))',t);END IF;
 END IF;
 END LOOP;END $$;
ALTER TABLE karda_kb.knowledge_base ENABLE ROW LEVEL SECURITY;
ALTER TABLE karda_kb.knowledge_base FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS core_kb_read ON karda_kb.knowledge_base;
CREATE POLICY core_kb_read ON karda_kb.knowledge_base FOR SELECT USING (space_id IS NULL OR (karda_kb.core_allowed(space_id,id,'read') AND (workspace_id IS NULL OR workspace_id::text=karda_kb.core_scope()->>'workspace') AND (owner_sub IS NULL OR owner_sub=karda_kb.core_scope()->>'subject')));
DROP POLICY IF EXISTS core_kb_insert ON karda_kb.knowledge_base;
CREATE POLICY core_kb_insert ON karda_kb.knowledge_base FOR INSERT WITH CHECK ((space_id IS NULL AND workspace_id IS NOT NULL) OR (karda_kb.core_scope()->>'create'='true' AND space_id::text=karda_kb.core_scope()->>'space' AND ((owner_type='platform' AND workspace_id IS NULL) OR (owner_type IN ('tenant','user') AND workspace_id::text=karda_kb.core_scope()->>'workspace'))));
DROP POLICY IF EXISTS core_kb_update ON karda_kb.knowledge_base;
CREATE POLICY core_kb_update ON karda_kb.knowledge_base FOR UPDATE USING (space_id IS NULL OR karda_kb.core_allowed(space_id,id,'write')) WITH CHECK (space_id IS NULL OR karda_kb.core_allowed(space_id,id,'write'));
REVOKE UPDATE,DELETE ON karda_kb.knowledge_space,karda_kb.knowledge_team,karda_kb.knowledge_membership,karda_kb.knowledge_stewardship,karda_kb.knowledge_content,karda_kb.knowledge_revision,karda_kb.knowledge_review,karda_kb.knowledge_release,karda_kb.knowledge_release_member,karda_kb.knowledge_release_head,karda_kb.knowledge_command_receipt,karda_kb.knowledge_audit FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.knowledge_space,karda_kb.knowledge_team,karda_kb.knowledge_membership,karda_kb.knowledge_stewardship,karda_kb.knowledge_content,karda_kb.knowledge_revision,karda_kb.knowledge_review,karda_kb.knowledge_release,karda_kb.knowledge_release_member,karda_kb.knowledge_release_head,karda_kb.knowledge_command_receipt,karda_kb.knowledge_audit TO karda_svc;
GRANT UPDATE(head_id,version,archived) ON karda_kb.knowledge_content TO karda_svc;
GRANT UPDATE(state,reviewed_by) ON karda_kb.knowledge_review TO karda_svc;
GRANT UPDATE(release_id,version,state) ON karda_kb.knowledge_release_head TO karda_svc;
GRANT UPDATE(core_revision) ON karda_kb.knowledge_base TO karda_svc;

-- Aggregate quota count includes private and legacy libraries without exposing them.
CREATE OR REPLACE FUNCTION karda_kb.core_workspace_library_count() RETURNS BIGINT LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT count(*) FROM karda_kb.knowledge_base WHERE deleted_at IS NULL AND workspace_id::text=karda_kb.core_scope()->>'workspace' AND karda_kb.core_scope()->>'realm'='customer' AND karda_kb.core_scope()->>'create'='true' $$;
REVOKE ALL ON FUNCTION karda_kb.core_workspace_library_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_workspace_library_count() TO karda_svc;
ALTER ROLE karda_svc NOBYPASSRLS;
COMMIT;
