BEGIN;
-- N1 unified inventory: count each physical object once, including uncertain and excluded originals.
CREATE OR REPLACE FUNCTION karda_kb.core_storage_inventory(target UUID) RETURNS BIGINT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 DECLARE total BIGINT; BEGIN
 IF EXISTS(SELECT 1 FROM karda_kb.document d JOIN karda_kb.knowledge_base k ON k.id=d.kb_id WHERE k.workspace_id=target AND d.storage_ref IS NOT NULL AND (d.size_bytes IS NULL OR d.size_bytes<0) AND NOT EXISTS(SELECT 1 FROM karda_kb.stored_object o WHERE o.object_key=d.storage_ref AND o.workspace_id=target AND o.state<>'deleted')) THEN RAISE EXCEPTION 'capacity_unavailable'; END IF;
 SELECT COALESCE(sum(n),0)::bigint INTO total FROM (SELECT object_key,max(n) n FROM (
 SELECT object_key,size_bytes n FROM karda_kb.stored_object WHERE workspace_id=target AND state<>'deleted'
 UNION ALL SELECT d.storage_ref,d.size_bytes FROM karda_kb.document d JOIN karda_kb.knowledge_base k ON k.id=d.kb_id WHERE k.workspace_id=target AND d.storage_ref IS NOT NULL
 UNION ALL SELECT a.object_key,a.byte_size FROM karda_kb.knowledge_source_asset a JOIN karda_kb.knowledge_base k ON k.id=a.kb_id WHERE k.workspace_id=target
 UNION ALL SELECT a->>'objectKey',(a->>'bytes')::bigint FROM karda_kb.knowledge_change_proposal p JOIN karda_kb.knowledge_base k ON k.id=p.kb_id CROSS JOIN LATERAL jsonb_array_elements(p.attachments) a WHERE k.workspace_id=target
 ) objects GROUP BY object_key) unique_objects; RETURN total; END;
$$;
CREATE OR REPLACE FUNCTION karda_kb.core_storage_used() RETURNS BIGINT LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT karda_kb.core_storage_inventory((karda_kb.core_scope()->>'workspace')::uuid) $$;
CREATE OR REPLACE FUNCTION karda_kb.core_pending_execution_tasks() RETURNS TABLE(id UUID,space_id UUID,kb_id UUID,actor_subject VARCHAR,execution_binding TEXT,delegation_cipher TEXT) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT t.id,t.space_id,t.kb_id,t.actor_subject,t.checkpoint->>'operationsBinding',t.delegation_cipher FROM karda_kb.knowledge_production_task t WHERE t.actor_realm='workforce' AND t.checkpoint->>'operationsBinding' IS NOT NULL AND (t.state='queued' AND t.next_attempt<=now() OR t.state='running' AND t.lease_until<now()) ORDER BY t.next_attempt,t.id LIMIT 10 $$;
REVOKE ALL ON FUNCTION karda_kb.core_storage_inventory(UUID),karda_kb.core_storage_used(),karda_kb.core_pending_execution_tasks() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_storage_inventory(UUID),karda_kb.core_storage_used(),karda_kb.core_pending_execution_tasks() TO karda_svc;
CREATE OR REPLACE FUNCTION karda_kb.core_block_execution_task(target UUID,cipher TEXT) RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$ UPDATE karda_kb.knowledge_production_task SET state='paused',error_code='core_execution_authority_required',lease_id=NULL,lease_until=NULL,revision=revision+1 WHERE id=target AND checkpoint->>'operationsBinding'=cipher AND (state='queued' OR state='running' AND lease_until<now()) $$;
REVOKE ALL ON FUNCTION karda_kb.core_block_execution_task(UUID,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_block_execution_task(UUID,TEXT) TO karda_svc;
CREATE OR REPLACE FUNCTION karda_kb.core_object_referenced(target TEXT) RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT EXISTS(SELECT 1 FROM karda_kb.knowledge_source_asset WHERE object_key=target) OR EXISTS(SELECT 1 FROM karda_kb.knowledge_change_proposal p CROSS JOIN LATERAL jsonb_array_elements(p.attachments) a WHERE a->>'objectKey'=target) $$;
REVOKE ALL ON FUNCTION karda_kb.core_object_referenced(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_object_referenced(TEXT) TO karda_svc;
COMMIT;
