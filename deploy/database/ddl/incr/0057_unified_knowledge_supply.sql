BEGIN;
-- BEGIN KNOWLEDGE SUPPLY
CREATE TABLE IF NOT EXISTS karda_kb.supply_bundle (
 id UUID PRIMARY KEY,space_id UUID NOT NULL REFERENCES karda_kb.knowledge_space(id),workspace_id UUID,kind VARCHAR(16) NOT NULL CHECK(kind IN ('service','collection')),revision INTEGER NOT NULL DEFAULT 1,active_version UUID,state VARCHAR(16) NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','active','stopped')),created_by VARCHAR(160) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS karda_kb.supply_bundle_version (
 id UUID PRIMARY KEY,bundle_id UUID NOT NULL REFERENCES karda_kb.supply_bundle(id),space_id UUID NOT NULL,version INTEGER NOT NULL,config JSONB NOT NULL,config_hash VARCHAR(64) NOT NULL,created_by VARCHAR(160) NOT NULL,approved_by VARCHAR(160),approved_at TIMESTAMPTZ,note TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(bundle_id,version)
);
CREATE TABLE IF NOT EXISTS karda_kb.supply_policy (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,kb_id UUID NOT NULL,selector_kind VARCHAR(16) NOT NULL CHECK(selector_kind IN ('all','tenant','subject','product')),selector_value VARCHAR(160) NOT NULL,actions JSONB NOT NULL,fields JSONB NOT NULL DEFAULT '[]',service_id UUID,starts_at TIMESTAMPTZ NOT NULL,expires_at TIMESTAMPTZ,state VARCHAR(16) NOT NULL DEFAULT 'active',revision INTEGER NOT NULL DEFAULT 1,reason TEXT NOT NULL,created_by VARCHAR(160) NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),FOREIGN KEY(space_id,kb_id) REFERENCES karda_kb.knowledge_base(space_id,id)
);
CREATE TABLE IF NOT EXISTS karda_kb.supply_execution (
 id UUID PRIMARY KEY,consumer_key VARCHAR(64) NOT NULL,request_id UUID NOT NULL,input_hash VARCHAR(64) NOT NULL,manifest JSONB NOT NULL,manifest_hash VARCHAR(64) NOT NULL,action VARCHAR(16) NOT NULL,status INTEGER NOT NULL,result_count INTEGER NOT NULL,output_bytes INTEGER NOT NULL,reason_code VARCHAR(128),created_at TIMESTAMPTZ NOT NULL DEFAULT now(),UNIQUE(consumer_key,request_id)
);
CREATE TABLE IF NOT EXISTS karda_kb.supply_preference (
 consumer_key VARCHAR(64) PRIMARY KEY,revision INTEGER NOT NULL DEFAULT 1,config JSONB NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS karda_kb.supply_entity_mapping (
 id UUID PRIMARY KEY,space_id UUID NOT NULL,bundle_id UUID NOT NULL REFERENCES karda_kb.supply_bundle(id),left_ref JSONB NOT NULL,right_ref JSONB NOT NULL,state VARCHAR(16) NOT NULL CHECK(state IN ('submitted','approved','rejected','revoked')),submitted_by VARCHAR(160) NOT NULL,reviewed_by VARCHAR(160),expires_at TIMESTAMPTZ,note TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS karda_kb.supply_feedback (
 id UUID PRIMARY KEY,consumer_key VARCHAR(64) NOT NULL,execution_id UUID NOT NULL REFERENCES karda_kb.supply_execution(id),rating VARCHAR(16) NOT NULL CHECK(rating IN ('useful','incorrect','missing')),note TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION karda_kb.supply_current(target UUID,fixed UUID DEFAULT NULL) RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r karda_kb.knowledge_release%ROWTYPE;d karda_kb.knowledge_disclosure%ROWTYPE;h karda_kb.knowledge_release_head%ROWTYPE;qual JSONB;BEGIN
IF COALESCE(karda_kb.core_scope()->>'consumer','')='' THEN RETURN NULL;END IF;
SELECT * INTO h FROM karda_kb.knowledge_release_head WHERE kb_id=target AND state='active';IF NOT FOUND THEN RETURN NULL;END IF;
SELECT * INTO r FROM karda_kb.knowledge_release WHERE id=COALESCE(fixed,h.release_id) AND kb_id=target AND audience='platform_all';IF NOT FOUND OR r.public_payload IS NULL THEN RETURN NULL;END IF;
IF NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_base WHERE id=target AND deleted_at IS NULL) OR NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_release_projection WHERE release_id=r.id AND state='ready') THEN RETURN NULL;END IF;
SELECT * INTO d FROM karda_kb.knowledge_disclosure WHERE id=r.disclosure_id AND kb_id=target AND state='approved' AND manifest_hash=r.manifest_hash;IF NOT FOUND THEN RETURN NULL;END IF;
IF EXISTS(SELECT 1 FROM jsonb_array_elements(d.rights) x WHERE NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_source_license l WHERE l.source_id::text=x->>'sourceId' AND l.kb_id=target AND l.revision=(x->>'licenseRevision')::integer AND (l.expires_at IS NULL OR l.expires_at>now()))) THEN RETURN NULL;END IF;
IF EXISTS(SELECT 1 FROM jsonb_array_elements(r.manifest->'rights') x WHERE NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_content c JOIN karda_kb.knowledge_revision s ON s.id=c.head_id WHERE c.kb_id=target AND c.id::text=x->>'contentId' AND NOT c.archived AND s.validity IN ('current','historical') AND s.rights=x->>'rights')) THEN RETURN NULL;END IF;
SELECT jsonb_agg(jsonb_build_object('id',p.id,'revision',p.revision,'actions',p.actions,'fields',p.fields,'serviceId',p.service_id)) INTO qual FROM karda_kb.supply_policy p WHERE p.kb_id=target AND p.state='active' AND p.starts_at<=now() AND (p.expires_at IS NULL OR p.expires_at>now()) AND (p.selector_kind='all' OR p.selector_kind='tenant' AND p.selector_value=karda_kb.core_scope()->>'tenant' OR p.selector_kind='subject' AND p.selector_value=karda_kb.core_scope()->>'principal' OR p.selector_kind='product' AND p.selector_value=karda_kb.core_scope()->>'product');
RETURN jsonb_build_object('kbId',target,'releaseId',r.id,'headId',h.release_id,'headVersion',h.version,'releasedAt',r.created_at,'hash',r.manifest_hash,'payload',r.public_payload,'citations',(SELECT jsonb_agg(jsonb_build_object('contentId',m->>'contentId','revisionId',m->>'revisionId','kind',m->>'kind','hash',m->>'hash','start',(SELECT start_offset FROM karda_kb.knowledge_revision WHERE id::text=m->>'revisionId'),'end',(SELECT end_offset FROM karda_kb.knowledge_revision WHERE id::text=m->>'revisionId'))) FROM jsonb_array_elements(r.manifest->'members') m),'rights',d.rights,'schema',CASE WHEN r.manifest->'kb'->'schema' IS NULL OR r.manifest->'kb'->'schema'='null'::jsonb THEN NULL ELSE jsonb_build_object('namespace',r.manifest->'kb'->'schema'->>'namespace','schemaId',r.manifest->'kb'->'schema'->>'schemaId','version',r.manifest->'kb'->'schema'->>'version') END,'rules',r.manifest->'kb'->'rules','policies',COALESCE(qual,'[]'::jsonb));END $$;
CREATE OR REPLACE FUNCTION karda_kb.supply_catalog() RETURNS SETOF JSONB LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT v FROM (SELECT karda_kb.supply_current(kb_id) AS v FROM karda_kb.knowledge_release_head WHERE state='active' ORDER BY kb_id LIMIT 1000) q WHERE v IS NOT NULL $$;
CREATE OR REPLACE FUNCTION karda_kb.supply_original(target UUID,release UUID,source UUID,service UUID DEFAULT NULL) RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ DECLARE v JSONB;right_item JSONB;asset karda_kb.knowledge_source_asset%ROWTYPE;BEGIN v:=karda_kb.supply_current(target,release);IF v IS NULL THEN RETURN NULL;END IF;SELECT x INTO right_item FROM jsonb_array_elements(v->'rights') x WHERE x->>'sourceId'=source::text AND x->'capabilities'->>'original'='true';IF right_item IS NULL THEN RETURN NULL;END IF;IF EXISTS(SELECT 1 FROM jsonb_array_elements(v->'policies') p WHERE (p->>'serviceId' IS NULL OR p->>'serviceId'=service::text) AND (p->'actions' ? 'original' OR p->'fields' ? 'original')) THEN RETURN NULL;END IF;SELECT a.* INTO asset FROM karda_kb.knowledge_source_snapshot snap JOIN karda_kb.knowledge_source_asset a ON a.id=snap.asset_id WHERE snap.revision_id::text=right_item->>'sourceRevision' AND a.source_id=source AND a.kb_id=target;IF NOT FOUND THEN RETURN NULL;END IF;RETURN jsonb_build_object('key',asset.object_key,'hash',asset.binary_hash,'bytes',asset.byte_size,'mime',asset.mime,'filename',asset.filename);END $$;
CREATE OR REPLACE FUNCTION karda_kb.supply_bundle_public(target UUID) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT EXISTS(SELECT 1 FROM karda_kb.supply_bundle b JOIN karda_kb.supply_bundle_version v ON v.id=b.active_version WHERE b.id=target AND b.state='active' AND v.config->>'audience'='platform_all') AND COALESCE(karda_kb.core_scope()->>'consumer','')<>'' $$;
-- END KNOWLEDGE SUPPLY
-- BEGIN KNOWLEDGE SUPPLY POLICIES
CREATE OR REPLACE FUNCTION karda_kb.supply_manage(s UUID,w UUID) RETURNS BOOLEAN LANGUAGE sql STABLE AS $$ SELECT s::text=karda_kb.core_scope()->>'space' AND karda_kb.core_scope()->>'create'='true' AND (w IS NULL OR w::text=karda_kb.core_scope()->>'workspace') $$;
DO $$ DECLARE t TEXT; BEGIN FOREACH t IN ARRAY ARRAY['supply_bundle','supply_bundle_version','supply_policy','supply_execution','supply_preference','supply_entity_mapping','supply_feedback'] LOOP
 EXECUTE format('ALTER TABLE karda_kb.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE karda_kb.%I FORCE ROW LEVEL SECURITY',t);EXECUTE format('DROP POLICY IF EXISTS supply_read ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS supply_insert ON karda_kb.%I',t);EXECUTE format('DROP POLICY IF EXISTS supply_update ON karda_kb.%I',t);
 IF t IN ('supply_execution','supply_preference','supply_feedback') THEN
 EXECUTE format('CREATE POLICY supply_read ON karda_kb.%I FOR SELECT USING(consumer_key=karda_kb.core_scope()->>''consumer'')',t);EXECUTE format('CREATE POLICY supply_insert ON karda_kb.%I FOR INSERT WITH CHECK(consumer_key=karda_kb.core_scope()->>''consumer'')',t);IF t='supply_preference' THEN EXECUTE format('CREATE POLICY supply_update ON karda_kb.%I FOR UPDATE USING(consumer_key=karda_kb.core_scope()->>''consumer'')',t);END IF;
 ELSIF t='supply_bundle' THEN
 EXECUTE format('CREATE POLICY supply_read ON karda_kb.%I FOR SELECT USING(karda_kb.supply_manage(space_id,workspace_id) OR (state=''active'' AND active_version IS NOT NULL AND karda_kb.supply_bundle_public(id)) OR (space_id::text=karda_kb.core_scope()->>''home'' AND workspace_id::text=karda_kb.core_scope()->>''workspace''))',t);
 EXECUTE format('CREATE POLICY supply_insert ON karda_kb.%I FOR INSERT WITH CHECK(karda_kb.supply_manage(space_id,workspace_id))',t);EXECUTE format('CREATE POLICY supply_update ON karda_kb.%I FOR UPDATE USING(karda_kb.supply_manage(space_id,workspace_id))',t);
 ELSIF t='supply_bundle_version' THEN
 EXECUTE format('CREATE POLICY supply_read ON karda_kb.%I FOR SELECT USING(EXISTS(SELECT 1 FROM karda_kb.supply_bundle b WHERE b.id=bundle_id AND karda_kb.supply_manage(b.space_id,b.workspace_id)) OR (config->>''audience''=''platform_all'' AND approved_by IS NOT NULL AND karda_kb.supply_bundle_public(bundle_id)) OR EXISTS(SELECT 1 FROM karda_kb.supply_bundle b WHERE b.id=bundle_id AND b.space_id::text=karda_kb.core_scope()->>''home'' AND b.workspace_id::text=karda_kb.core_scope()->>''workspace''))',t);EXECUTE format('CREATE POLICY supply_insert ON karda_kb.%I FOR INSERT WITH CHECK(EXISTS(SELECT 1 FROM karda_kb.supply_bundle b WHERE b.id=bundle_id AND karda_kb.supply_manage(b.space_id,b.workspace_id)))',t);
 ELSIF t='supply_policy' THEN
 EXECUTE format('CREATE POLICY supply_read ON karda_kb.%I FOR SELECT USING(karda_kb.core_allowed(space_id,kb_id,''read''))',t);EXECUTE format('CREATE POLICY supply_insert ON karda_kb.%I FOR INSERT WITH CHECK(karda_kb.core_allowed(space_id,kb_id,''write''))',t);EXECUTE format('CREATE POLICY supply_update ON karda_kb.%I FOR UPDATE USING(karda_kb.core_allowed(space_id,kb_id,''write''))',t);
 ELSE
 EXECUTE format('CREATE POLICY supply_read ON karda_kb.%I FOR SELECT USING(EXISTS(SELECT 1 FROM karda_kb.supply_bundle b WHERE b.id=bundle_id AND karda_kb.supply_manage(b.space_id,b.workspace_id)) OR (state=''approved'' AND karda_kb.supply_bundle_public(bundle_id)))',t);EXECUTE format('CREATE POLICY supply_insert ON karda_kb.%I FOR INSERT WITH CHECK(EXISTS(SELECT 1 FROM karda_kb.supply_bundle b WHERE b.id=bundle_id AND karda_kb.supply_manage(b.space_id,b.workspace_id)))',t);EXECUTE format('CREATE POLICY supply_update ON karda_kb.%I FOR UPDATE USING(EXISTS(SELECT 1 FROM karda_kb.supply_bundle b WHERE b.id=bundle_id AND karda_kb.supply_manage(b.space_id,b.workspace_id)))',t);
 END IF;END LOOP;END $$;
DROP POLICY IF EXISTS supply_update ON karda_kb.supply_bundle_version;
CREATE POLICY supply_update ON karda_kb.supply_bundle_version FOR UPDATE USING(EXISTS(SELECT 1 FROM karda_kb.supply_bundle b WHERE b.id=bundle_id AND karda_kb.supply_manage(b.space_id,b.workspace_id)));
-- END KNOWLEDGE SUPPLY POLICIES
-- BEGIN KNOWLEDGE SUPPLY LOCKS
REVOKE ALL ON FUNCTION karda_kb.supply_current(UUID,UUID),karda_kb.supply_catalog(),karda_kb.supply_original(UUID,UUID,UUID,UUID),karda_kb.supply_bundle_public(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.supply_current(UUID,UUID),karda_kb.supply_catalog(),karda_kb.supply_original(UUID,UUID,UUID,UUID),karda_kb.supply_bundle_public(UUID) TO karda_svc;
REVOKE UPDATE,DELETE ON karda_kb.supply_bundle,karda_kb.supply_bundle_version,karda_kb.supply_policy,karda_kb.supply_execution,karda_kb.supply_preference,karda_kb.supply_entity_mapping,karda_kb.supply_feedback FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.supply_bundle,karda_kb.supply_bundle_version,karda_kb.supply_policy,karda_kb.supply_execution,karda_kb.supply_preference,karda_kb.supply_entity_mapping,karda_kb.supply_feedback TO karda_svc;
GRANT UPDATE(revision,active_version,state) ON karda_kb.supply_bundle TO karda_svc;
GRANT UPDATE(state,revision) ON karda_kb.supply_policy TO karda_svc;
GRANT UPDATE(config,revision,updated_at) ON karda_kb.supply_preference TO karda_svc;
GRANT UPDATE(state,reviewed_by) ON karda_kb.supply_entity_mapping TO karda_svc;
GRANT UPDATE(approved_by,approved_at) ON karda_kb.supply_bundle_version TO karda_svc;
-- END KNOWLEDGE SUPPLY LOCKS
COMMIT;
