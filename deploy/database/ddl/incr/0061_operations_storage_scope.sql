BEGIN;
ALTER TABLE karda_kb.storage_watermark ADD COLUMN IF NOT EXISTS scope_id UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE karda_kb.storage_watermark ADD COLUMN IF NOT EXISTS scope_type VARCHAR(16) NOT NULL DEFAULT 'tenant';
ALTER TABLE karda_kb.storage_watermark ADD COLUMN IF NOT EXISTS product_id UUID;
ALTER TABLE karda_kb.storage_watermark ADD COLUMN IF NOT EXISTS environment VARCHAR(16);
ALTER TABLE karda_kb.storage_watermark ADD COLUMN IF NOT EXISTS cost_subject_id UUID;
ALTER TABLE karda_kb.storage_watermark ADD COLUMN IF NOT EXISTS confirmed_value BIGINT;
ALTER TABLE karda_kb.storage_watermark ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ;
ALTER TABLE karda_kb.storage_watermark ADD COLUMN IF NOT EXISTS error_code VARCHAR(128);
ALTER TABLE karda_kb.storage_watermark DROP CONSTRAINT IF EXISTS storage_watermark_pkey;
ALTER TABLE karda_kb.storage_watermark ALTER COLUMN workspace_id DROP NOT NULL;
ALTER TABLE karda_kb.storage_watermark ADD CONSTRAINT storage_watermark_pkey PRIMARY KEY(scope_id);
CREATE UNIQUE INDEX IF NOT EXISTS storage_watermark_workspace_key ON karda_kb.storage_watermark(workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS storage_watermark_operations_key ON karda_kb.storage_watermark(product_id,environment) WHERE scope_type='operations';
-- A deployment database owns one operations inventory; beta uses its isolated database.
CREATE UNIQUE INDEX IF NOT EXISTS storage_watermark_operations_deployment_key ON karda_kb.storage_watermark(scope_type) WHERE scope_type='operations';
ALTER TABLE karda_kb.storage_watermark DROP CONSTRAINT IF EXISTS storage_watermark_scope_check;
ALTER TABLE karda_kb.storage_watermark ADD CONSTRAINT storage_watermark_scope_check CHECK((scope_type='tenant' AND workspace_id IS NOT NULL AND product_id IS NULL AND environment IS NULL AND cost_subject_id IS NULL) OR (scope_type='operations' AND workspace_id IS NULL AND product_id IS NOT NULL AND environment IS NOT NULL AND environment IN ('stable','beta') AND cost_subject_id IS NOT NULL));
CREATE OR REPLACE FUNCTION karda_kb.storage_identity_immutable() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN IF ROW(NEW.scope_id,NEW.scope_type,NEW.workspace_id,NEW.product_id,NEW.environment,NEW.cost_subject_id) IS DISTINCT FROM ROW(OLD.scope_id,OLD.scope_type,OLD.workspace_id,OLD.product_id,OLD.environment,OLD.cost_subject_id) THEN RAISE EXCEPTION 'inventory_scope_immutable';END IF;RETURN NEW;END;$$;
DROP TRIGGER IF EXISTS storage_identity_immutable ON karda_kb.storage_watermark;
CREATE TRIGGER storage_identity_immutable BEFORE UPDATE ON karda_kb.storage_watermark FOR EACH ROW EXECUTE FUNCTION karda_kb.storage_identity_immutable();
CREATE OR REPLACE FUNCTION karda_kb.core_operations_storage_inventory() RETURNS BIGINT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE total BIGINT;BEGIN
-- Only the verified product-owned platform space is an operations owner; NULL alone is never ownership.
IF EXISTS(SELECT 1 FROM karda_kb.document d JOIN karda_kb.knowledge_base k ON k.id=d.kb_id WHERE k.workspace_id IS NULL AND d.storage_ref IS NOT NULL AND (k.owner_type<>'platform' OR k.space_id IS DISTINCT FROM '6b617264-6100-4000-8000-000000000001'::uuid OR d.size_bytes IS NULL OR d.size_bytes<0)) THEN RAISE EXCEPTION 'inventory_ownership_required';END IF;
IF EXISTS(SELECT 1 FROM karda_kb.stored_object o JOIN karda_kb.knowledge_base k ON k.id=o.kb_id WHERE k.owner_type='platform' AND k.space_id='6b617264-6100-4000-8000-000000000001' AND o.state<>'deleted') THEN RAISE EXCEPTION 'inventory_ownership_conflict';END IF;
IF EXISTS(SELECT 1 FROM karda_kb.knowledge_change_proposal p JOIN karda_kb.knowledge_base k ON k.id=p.kb_id CROSS JOIN LATERAL jsonb_array_elements(p.attachments) a WHERE k.owner_type='platform' AND k.space_id='6b617264-6100-4000-8000-000000000001' AND (a->>'objectKey' IS NULL OR a->>'bytes' IS NULL OR a->>'bytes'!~'^(0|[1-9][0-9]*)$' OR (a->>'billingWorkspace') IS NOT NULL)) THEN RAISE EXCEPTION 'inventory_ownership_required';END IF;
WITH refs AS (
 SELECT d.storage_ref object_key,d.size_bytes n,k.workspace_id,k.owner_type,k.space_id FROM karda_kb.document d JOIN karda_kb.knowledge_base k ON k.id=d.kb_id WHERE d.storage_ref IS NOT NULL
 UNION ALL SELECT a.object_key,a.byte_size,k.workspace_id,k.owner_type,k.space_id FROM karda_kb.knowledge_source_asset a JOIN karda_kb.knowledge_base k ON k.id=a.kb_id
 UNION ALL SELECT a->>'objectKey',(a->>'bytes')::bigint,k.workspace_id,k.owner_type,k.space_id FROM karda_kb.knowledge_change_proposal p JOIN karda_kb.knowledge_base k ON k.id=p.kb_id CROSS JOIN LATERAL jsonb_array_elements(p.attachments) a
 UNION ALL SELECT o.object_key,o.size_bytes,o.workspace_id,k.owner_type,k.space_id FROM karda_kb.stored_object o JOIN karda_kb.knowledge_base k ON k.id=o.kb_id WHERE o.state<>'deleted'
),own AS(SELECT object_key,max(n) n FROM refs WHERE owner_type='platform' AND space_id='6b617264-6100-4000-8000-000000000001' AND workspace_id IS NULL GROUP BY object_key),bad AS(SELECT 1 FROM own a JOIN refs b USING(object_key) WHERE b.workspace_id IS NOT NULL OR b.owner_type<>'platform' OR b.space_id IS DISTINCT FROM '6b617264-6100-4000-8000-000000000001'::uuid)
SELECT CASE WHEN EXISTS(SELECT 1 FROM bad) THEN NULL ELSE COALESCE(sum(n),0)::bigint END INTO total FROM own;
IF total IS NULL THEN RAISE EXCEPTION 'inventory_ownership_conflict';END IF;RETURN total;END;$$;
REVOKE ALL ON FUNCTION karda_kb.core_operations_storage_inventory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_operations_storage_inventory() TO karda_svc;
GRANT UPDATE(confirmed_value,confirmed_at,error_code) ON karda_kb.storage_watermark TO karda_svc;
COMMIT;
