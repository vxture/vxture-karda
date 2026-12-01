BEGIN;
-- Deliver only the caller's own feedback to the responsible libraries in its recorded execution.
-- No arbitrary target library, subject, manifest or response body is accepted from callers.
CREATE OR REPLACE FUNCTION karda_kb.supply_deliver_feedback(target UUID) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE f RECORD; ref JSONB; b RECORD; n INTEGER:=0;
BEGIN
 IF COALESCE(karda_kb.core_scope()->>'consumer','')='' THEN RAISE EXCEPTION 'supply_scope_denied'; END IF;
 SELECT sf.id,sf.rating,sf.note,se.id AS execution_id,se.request_id,se.manifest,se.manifest_hash
 INTO f FROM karda_kb.supply_feedback sf JOIN karda_kb.supply_execution se ON se.id=sf.execution_id
 WHERE sf.id=target AND sf.consumer_key=karda_kb.core_scope()->>'consumer' AND se.consumer_key=sf.consumer_key;
 IF NOT FOUND THEN RAISE EXCEPTION 'supply_not_found'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(target::text,62));
 FOR ref IN SELECT DISTINCT value FROM jsonb_array_elements(COALESCE(f.manifest->'refs','[]'::jsonb)) LOOP
  SELECT id,space_id INTO b FROM karda_kb.knowledge_base WHERE id::text=ref->>'kbId' AND space_id IS NOT NULL AND deleted_at IS NULL;
  IF FOUND AND NOT EXISTS(SELECT 1 FROM karda_kb.knowledge_audit WHERE kb_id=b.id AND action='supplyFeedback' AND payload->>'feedbackId'=target::text) THEN
   INSERT INTO karda_kb.knowledge_audit(id,space_id,kb_id,actor,action,note,payload)
   VALUES(gen_random_uuid(),b.space_id,b.id,'consumer:'||(karda_kb.core_scope()->>'consumer'),'supplyFeedback',f.note,
    jsonb_build_object('feedbackId',target,'executionId',f.execution_id,'requestId',f.request_id,'manifestHash',f.manifest_hash,'releaseId',ref->>'releaseId','rating',f.rating));
   n:=n+1;
  END IF;
 END LOOP;
 RETURN n;
END $$;
REVOKE ALL ON FUNCTION karda_kb.supply_deliver_feedback(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.supply_deliver_feedback(UUID) TO karda_svc;
COMMIT;
