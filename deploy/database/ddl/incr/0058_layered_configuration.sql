BEGIN;
-- BEGIN LAYERED CONFIGURATION
CREATE TABLE IF NOT EXISTS karda_kb.config_profile (
 level VARCHAR(24) NOT NULL CHECK(level IN ('operations','product_default','product_force','tenant','library','personal')),scope_key VARCHAR(160) NOT NULL,revision INTEGER NOT NULL DEFAULT 1,"values" JSONB NOT NULL DEFAULT '{}',updated_by VARCHAR(160) NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),PRIMARY KEY(level,scope_key),CHECK(jsonb_typeof("values")='object')
);
CREATE TABLE IF NOT EXISTS karda_kb.config_version (
 id UUID PRIMARY KEY,level VARCHAR(24) NOT NULL,scope_key VARCHAR(160) NOT NULL,revision INTEGER NOT NULL,"values" JSONB NOT NULL,registry_version VARCHAR(64) NOT NULL,config_hash VARCHAR(64) NOT NULL,request_id UUID NOT NULL,request_hash VARCHAR(64) NOT NULL,created_by VARCHAR(160) NOT NULL,note TEXT NOT NULL,restored_from INTEGER,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(level,scope_key,revision),UNIQUE(created_by,request_id)
);
CREATE OR REPLACE FUNCTION karda_kb.config_context() RETURNS JSONB LANGUAGE sql STABLE AS $$ SELECT COALESCE(NULLIF(current_setting('karda.config_scope',true),''),'{}')::jsonb $$;
CREATE OR REPLACE FUNCTION karda_kb.config_allowed(l TEXT,s TEXT,w BOOLEAN DEFAULT false) RETURNS BOOLEAN LANGUAGE sql STABLE AS $$ SELECT CASE WHEN l IN ('operations','product_default','product_force') THEN CASE WHEN w THEN karda_kb.config_context()->>'product_write'='true' ELSE (l<>'operations' AND karda_kb.config_context()->>'verified'='true') OR karda_kb.config_context()->>'product_read'='true' END ELSE COALESCE(karda_kb.config_context()->'scopes'->l ? s,false) AND (NOT w OR COALESCE(karda_kb.config_context()->'writes'->l ? s,false)) END $$;
ALTER TABLE karda_kb.config_profile ENABLE ROW LEVEL SECURITY;ALTER TABLE karda_kb.config_profile FORCE ROW LEVEL SECURITY;
ALTER TABLE karda_kb.config_version ENABLE ROW LEVEL SECURITY;ALTER TABLE karda_kb.config_version FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS config_read ON karda_kb.config_profile;CREATE POLICY config_read ON karda_kb.config_profile FOR SELECT USING(karda_kb.config_allowed(level,scope_key));
DROP POLICY IF EXISTS config_insert ON karda_kb.config_profile;CREATE POLICY config_insert ON karda_kb.config_profile FOR INSERT WITH CHECK(karda_kb.config_allowed(level,scope_key,true));
DROP POLICY IF EXISTS config_update ON karda_kb.config_profile;CREATE POLICY config_update ON karda_kb.config_profile FOR UPDATE USING(karda_kb.config_allowed(level,scope_key,true)) WITH CHECK(karda_kb.config_allowed(level,scope_key,true));
DROP POLICY IF EXISTS config_read ON karda_kb.config_version;CREATE POLICY config_read ON karda_kb.config_version FOR SELECT USING(karda_kb.config_allowed(level,scope_key));
DROP POLICY IF EXISTS config_insert ON karda_kb.config_version;CREATE POLICY config_insert ON karda_kb.config_version FOR INSERT WITH CHECK(karda_kb.config_allowed(level,scope_key,true));
CREATE OR REPLACE FUNCTION karda_kb.config_impact() RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ BEGIN IF karda_kb.config_context()->>'product_write' IS DISTINCT FROM 'true' THEN RETURN NULL;END IF; RETURN jsonb_build_object('tenantProfiles',(SELECT count(*) FROM karda_kb.config_profile WHERE level='tenant'),'libraryProfiles',(SELECT count(*) FROM karda_kb.config_profile WHERE level='library'),'personalProfiles',(SELECT count(*) FROM karda_kb.config_profile WHERE level='personal'),'inFlightTasks',(SELECT count(*) FROM karda_kb.knowledge_production_task WHERE state IN ('running','queued')),'unconfiguredTenantCount',NULL,'detail','known_profile_counts_only; no tenant private data');END $$;
-- Preserve the four real display consumers. Retired legacy domain/job-mode settings remain in historical tables only.
DO $$ BEGIN IF to_regclass('karda_kb.ops_product_settings') IS NOT NULL THEN INSERT INTO karda_kb.config_profile(level,scope_key,"values",updated_by) SELECT 'operations','karda',jsonb_build_object('operations.displayName',config->>'displayName','operations.description',config->>'description','operations.announcement',config->>'announcement','operations.supportUrl',config->>'supportUrl'),'migration:0058' FROM karda_kb.ops_product_settings WHERE product_code='karda' ON CONFLICT DO NOTHING;END IF;END $$;
DO $$ BEGIN IF to_regclass('karda_kb.supply_preference') IS NOT NULL THEN INSERT INTO karda_kb.config_profile(level,scope_key,revision,"values",updated_by) SELECT 'personal',consumer_key,revision,jsonb_strip_nulls(jsonb_build_object('supply.topK',config->'topK','supply.contextBytes',config->'contextBytes','supply.defaultService',CASE WHEN config->>'defaultService' IS NOT NULL THEN config->'defaultService' END,'supply.kbIds',config->'kbIds')),'migration:0058' FROM karda_kb.supply_preference ON CONFLICT DO NOTHING;END IF;END $$;
DO $$ BEGIN IF to_regclass('karda_kb.ops_product_settings') IS NOT NULL THEN INSERT INTO karda_kb.config_profile(level,scope_key,"values",updated_by) SELECT 'product_force','karda',jsonb_build_object('production.automaticEnabled',false),'migration:0058' FROM karda_kb.ops_product_settings WHERE product_code='karda' AND config->>'automaticDispatchEnabled'='false' ON CONFLICT DO NOTHING;END IF;END $$;
INSERT INTO karda_kb.config_version(id,level,scope_key,revision,"values",registry_version,config_hash,request_id,request_hash,created_by,note) SELECT gen_random_uuid(),level,scope_key,revision,"values",'karda-config/v1',encode(sha256(convert_to("values"::text,'UTF8')),'hex'),gen_random_uuid(),encode(sha256(convert_to("values"::text,'UTF8')),'hex'),updated_by,'Preserved legacy configuration; original audit retained' FROM karda_kb.config_profile WHERE updated_by='migration:0058' ON CONFLICT(level,scope_key,revision) DO NOTHING;
-- END LAYERED CONFIGURATION
-- BEGIN LAYERED CONFIGURATION LOCKS
REVOKE ALL ON FUNCTION karda_kb.config_impact() FROM PUBLIC;GRANT EXECUTE ON FUNCTION karda_kb.config_impact() TO karda_svc;
GRANT SELECT,INSERT ON karda_kb.config_profile,karda_kb.config_version TO karda_svc;
REVOKE UPDATE,DELETE ON karda_kb.config_profile,karda_kb.config_version FROM karda_svc;
GRANT UPDATE(revision,"values",updated_by,updated_at) ON karda_kb.config_profile TO karda_svc;
REVOKE INSERT,UPDATE,DELETE ON karda_kb.ops_product_settings,karda_kb.ops_product_settings_version,karda_kb.supply_preference FROM karda_svc;
-- END LAYERED CONFIGURATION LOCKS
COMMIT;
