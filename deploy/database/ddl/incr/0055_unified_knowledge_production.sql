BEGIN;
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_source_asset (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,source_id UUID NOT NULL,mime VARCHAR(128) NOT NULL,filename VARCHAR(255) NOT NULL,object_key TEXT NOT NULL,byte_size BIGINT NOT NULL CHECK(byte_size>0 AND byte_size<=8388608),binary_hash VARCHAR(64) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(space_id,kb_id,id),UNIQUE(space_id,kb_id,source_id,binary_hash),FOREIGN KEY(space_id,kb_id,source_id) REFERENCES karda_kb.knowledge_content(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_source_snapshot (
 revision_id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,asset_id UUID,parser_version VARCHAR(128) NOT NULL,text_hash VARCHAR(64) NOT NULL,locators JSONB NOT NULL,visual JSONB,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id,revision_id) REFERENCES karda_kb.knowledge_revision(space_id,kb_id,id),FOREIGN KEY(space_id,kb_id,asset_id) REFERENCES karda_kb.knowledge_source_asset(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_source_connection (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,config JSONB NOT NULL,rights TEXT NOT NULL,credential_cipher TEXT,state VARCHAR(16) NOT NULL CHECK(state IN ('active','paused')),revision INTEGER NOT NULL DEFAULT 1,cursor TEXT,heads JSONB NOT NULL DEFAULT '[]',last_result JSONB,next_due TIMESTAMPTZ,created_by VARCHAR(160) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(space_id,kb_id,id),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_production_task (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,kind VARCHAR(16) NOT NULL CHECK(kind IN ('parse','scan','process','project','visual','ocr')),source_id UUID,source_revision_id UUID,asset_id UUID,connection_id UUID,release_id UUID,state VARCHAR(16) NOT NULL CHECK(state IN ('queued','running','paused','failed','cancelled','done')),revision INTEGER NOT NULL DEFAULT 1,attempt INTEGER NOT NULL DEFAULT 0,lease_id UUID,lease_until TIMESTAMPTZ,next_attempt TIMESTAMPTZ NOT NULL DEFAULT now(),input JSONB NOT NULL DEFAULT '{}',checkpoint JSONB NOT NULL DEFAULT '{}',result JSONB,error_code VARCHAR(128),dedup_key VARCHAR(128) NOT NULL,actor_realm VARCHAR(16) NOT NULL,actor_subject VARCHAR(128) NOT NULL,delegation_cipher TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(space_id,kb_id,id),UNIQUE(kb_id,dedup_key),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id),FOREIGN KEY(space_id,kb_id,source_revision_id) REFERENCES karda_kb.knowledge_revision(space_id,kb_id,id),FOREIGN KEY(space_id,kb_id,asset_id) REFERENCES karda_kb.knowledge_source_asset(space_id,kb_id,id),FOREIGN KEY(space_id,kb_id,connection_id) REFERENCES karda_kb.knowledge_source_connection(space_id,kb_id,id),FOREIGN KEY(space_id,kb_id,release_id) REFERENCES karda_kb.knowledge_release(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_task_event (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,task_id UUID NOT NULL,step VARCHAR(32) NOT NULL,state VARCHAR(16) NOT NULL,note TEXT NOT NULL,payload JSONB NOT NULL DEFAULT '{}',created_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id,task_id) REFERENCES karda_kb.knowledge_production_task(space_id,kb_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.knowledge_release_projection (
 space_id UUID NOT NULL,kb_id UUID NOT NULL,release_id UUID PRIMARY KEY,state VARCHAR(16) NOT NULL CHECK(state IN ('staged','building','ready','failed')),required JSONB NOT NULL,expected_head_version INTEGER NOT NULL,search_data JSONB,graph_data JSONB,rdf JSONB,fingerprint VARCHAR(64),error_code VARCHAR(128),created_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id,release_id) REFERENCES karda_kb.knowledge_release(space_id,kb_id,id)
);
ALTER TABLE karda_kb.knowledge_content ADD COLUMN IF NOT EXISTS candidate_state VARCHAR(16) NOT NULL DEFAULT 'accepted' CHECK(candidate_state IN ('pending','accepted','rejected'));
DO $$ DECLARE t TEXT; BEGIN FOREACH t IN ARRAY ARRAY['knowledge_source_asset','knowledge_source_snapshot','knowledge_source_connection','knowledge_production_task','knowledge_task_event','knowledge_release_projection'] LOOP
 EXECUTE format('ALTER TABLE karda_kb.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE karda_kb.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('DROP POLICY IF EXISTS core_read ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS core_insert ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS core_update ON karda_kb.%I',t);
 EXECUTE format('CREATE POLICY core_read ON karda_kb.%I FOR SELECT USING(karda_kb.core_allowed(space_id,kb_id,''read''))',t);
 EXECUTE format('CREATE POLICY core_insert ON karda_kb.%I FOR INSERT WITH CHECK(karda_kb.core_allowed(space_id,kb_id,''write''))',t);
 IF t IN ('knowledge_source_connection','knowledge_production_task','knowledge_release_projection') THEN EXECUTE format('CREATE POLICY core_update ON karda_kb.%I FOR UPDATE USING(karda_kb.core_allowed(space_id,kb_id,''write'')) WITH CHECK(karda_kb.core_allowed(space_id,kb_id,''write''))',t);END IF;
 END LOOP;END $$;
CREATE OR REPLACE FUNCTION karda_kb.core_pending_tasks() RETURNS TABLE(id UUID,space_id UUID,kb_id UUID,actor_realm VARCHAR,actor_subject VARCHAR,delegation_cipher TEXT) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT id,space_id,kb_id,actor_realm,actor_subject,delegation_cipher FROM karda_kb.knowledge_production_task WHERE (state='queued' AND next_attempt<=now() OR state='running' AND lease_until<now()) AND delegation_cipher IS NOT NULL ORDER BY next_attempt,id LIMIT 10 $$;
CREATE OR REPLACE FUNCTION karda_kb.core_storage_used() RETURNS BIGINT LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT COALESCE((SELECT sum(a.byte_size) FROM karda_kb.knowledge_source_asset a JOIN karda_kb.knowledge_base k ON k.id=a.kb_id WHERE k.workspace_id::text=karda_kb.core_scope()->>'workspace'),0)+COALESCE((SELECT sum(size_bytes) FROM karda_kb.stored_object WHERE workspace_id::text=karda_kb.core_scope()->>'workspace' AND state<>'deleted'),0) $$;
REVOKE ALL ON FUNCTION karda_kb.core_pending_tasks(),karda_kb.core_storage_used() FROM PUBLIC;
REVOKE UPDATE,DELETE ON karda_kb.knowledge_source_asset,karda_kb.knowledge_source_snapshot,karda_kb.knowledge_source_connection,karda_kb.knowledge_production_task,karda_kb.knowledge_task_event,karda_kb.knowledge_release_projection FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.knowledge_source_asset,karda_kb.knowledge_source_snapshot,karda_kb.knowledge_source_connection,karda_kb.knowledge_production_task,karda_kb.knowledge_task_event,karda_kb.knowledge_release_projection TO karda_svc;
GRANT UPDATE(candidate_state) ON karda_kb.knowledge_content TO karda_svc;
GRANT UPDATE(config,rights,credential_cipher,state,revision,cursor,heads,last_result,next_due) ON karda_kb.knowledge_source_connection TO karda_svc;
GRANT UPDATE(state,revision,attempt,lease_id,lease_until,next_attempt,checkpoint,result,error_code,delegation_cipher,updated_at) ON karda_kb.knowledge_production_task TO karda_svc;
GRANT UPDATE(state,search_data,graph_data,rdf,fingerprint,error_code) ON karda_kb.knowledge_release_projection TO karda_svc;
GRANT EXECUTE ON FUNCTION karda_kb.core_pending_tasks(),karda_kb.core_storage_used() TO karda_svc;

CREATE OR REPLACE FUNCTION karda_kb.core_block_task(target UUID,cipher TEXT) RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$ UPDATE karda_kb.knowledge_production_task SET state='paused',error_code='core_current_authority_required',lease_id=NULL,lease_until=NULL,revision=revision+1 WHERE id=target AND delegation_cipher=cipher AND (state='queued' OR state='running' AND lease_until<now()) $$;
REVOKE ALL ON FUNCTION karda_kb.core_block_task(UUID,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_block_task(UUID,TEXT) TO karda_svc;

-- BEGIN UNIFIED PRODUCTION SCHEDULE
CREATE OR REPLACE FUNCTION karda_kb.core_due_sync() RETURNS TABLE(id UUID,space_id UUID,kb_id UUID,actor_realm VARCHAR,actor_subject VARCHAR,delegation_cipher TEXT,connection_id UUID) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT t.id,t.space_id,t.kb_id,t.actor_realm,t.actor_subject,t.delegation_cipher,c.id FROM karda_kb.knowledge_source_connection c JOIN LATERAL (SELECT * FROM karda_kb.knowledge_production_task q WHERE q.connection_id=c.id AND q.kind='scan' AND q.state='done' ORDER BY q.created_at DESC LIMIT 1) t ON true WHERE c.state='active' AND c.next_due<=now() AND (c.config->>'intervalMinutes')::integer>0 AND t.delegation_cipher IS NOT NULL AND NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_production_task x WHERE x.connection_id=c.id AND x.state IN ('queued','running','paused')) LIMIT 5 $$;
REVOKE ALL ON FUNCTION karda_kb.core_due_sync() FROM PUBLIC;
-- END UNIFIED PRODUCTION SCHEDULE
GRANT EXECUTE ON FUNCTION karda_kb.core_due_sync() TO karda_svc;

-- BEGIN UNIFIED PRODUCTION LEGACY
CREATE OR REPLACE FUNCTION karda_kb.core_adopt_legacy(target UUID,team UUID) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE s JSONB; tenant UUID; BEGIN s:=karda_kb.core_scope();IF s->>'realm'<>'customer' OR s->>'create'<>'true' THEN RAISE EXCEPTION 'core_forbidden';END IF;
SELECT tenant_ref INTO tenant FROM karda_kb.knowledge_space WHERE id=(s->>'space')::uuid AND kind='tenant';
IF tenant IS NULL OR NOT EXISTS(SELECT 1 FROM vx_provision.app_instance WHERE workspace_id=(s->>'workspace')::uuid AND tenant_id=tenant AND product_code='karda' AND status='provisioned') THEN RAISE EXCEPTION 'core_legacy_tenant_unverified';END IF;
IF NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_team WHERE id=team AND space_id=(s->>'space')::uuid) THEN RAISE EXCEPTION 'core_scope_required';END IF;
UPDATE karda_kb.knowledge_base SET space_id=(s->>'space')::uuid,responsible_team_id=team,core_revision=core_revision+1 WHERE id=target AND owner_type IN ('tenant','user') AND deleted_at IS NULL AND space_id IS NULL AND workspace_id=(s->>'workspace')::uuid AND (owner_sub IS NULL OR owner_sub=s->>'subject');IF NOT FOUND THEN RAISE EXCEPTION 'core_legacy_unavailable';END IF;
END $$;
REVOKE ALL ON FUNCTION karda_kb.core_adopt_legacy(UUID,UUID) FROM PUBLIC;
DO $$ DECLARE t TEXT; BEGIN FOREACH t IN ARRAY ARRAY['document','entry','assertion','entity','binding','processing_task'] LOOP
 EXECUTE format('ALTER TABLE karda_kb.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE karda_kb.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('DROP POLICY IF EXISTS unified_legacy_read ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS unified_legacy_write ON karda_kb.%I',t);
 EXECUTE format('CREATE POLICY unified_legacy_read ON karda_kb.%I FOR SELECT USING(EXISTS(SELECT 1 FROM karda_kb.knowledge_base k WHERE k.id=kb_id AND (k.space_id IS NULL OR karda_kb.core_allowed(k.space_id,k.id,''read''))))',t);
 EXECUTE format('CREATE POLICY unified_legacy_write ON karda_kb.%I FOR ALL USING(EXISTS(SELECT 1 FROM karda_kb.knowledge_base k WHERE k.id=kb_id AND k.space_id IS NULL)) WITH CHECK(EXISTS(SELECT 1 FROM karda_kb.knowledge_base k WHERE k.id=kb_id AND k.space_id IS NULL))',t);
 END LOOP;END $$;

DO $$ DECLARE t TEXT; relation TEXT; BEGIN FOR t,relation IN SELECT * FROM (VALUES
 ('span','document d WHERE d.id=document_id'),('document_text_snapshot','document d WHERE d.id=document_id'),
 ('evidence','assertion d WHERE d.id=assertion_id'),('assertion_mention','assertion d WHERE d.id=assertion_id')
) AS related(name,join_sql) LOOP
 EXECUTE format('ALTER TABLE karda_kb.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE karda_kb.%I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('DROP POLICY IF EXISTS unified_legacy_read ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS unified_legacy_write ON karda_kb.%I',t);
 EXECUTE format('CREATE POLICY unified_legacy_read ON karda_kb.%I FOR SELECT USING(EXISTS(SELECT 1 FROM karda_kb.%s))',t,relation);
 EXECUTE format('CREATE POLICY unified_legacy_write ON karda_kb.%I FOR ALL USING(EXISTS(SELECT 1 FROM karda_kb.%s AND EXISTS(SELECT 1 FROM karda_kb.knowledge_base k WHERE k.id=d.kb_id AND k.space_id IS NULL))) WITH CHECK(EXISTS(SELECT 1 FROM karda_kb.%s AND EXISTS(SELECT 1 FROM karda_kb.knowledge_base k WHERE k.id=d.kb_id AND k.space_id IS NULL)))',t,relation,relation);
 END LOOP;END $$;
-- END UNIFIED PRODUCTION LEGACY
GRANT EXECUTE ON FUNCTION karda_kb.core_adopt_legacy(UUID,UUID) TO karda_svc;
COMMIT;
