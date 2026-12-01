BEGIN;
-- Configuration ownership is metadata, exposed only to a server-authorized configuration scope.
CREATE OR REPLACE FUNCTION karda_kb.config_library_parent(k UUID) RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE owner TEXT;
BEGIN
 IF NOT karda_kb.config_allowed('library',k::text,false) THEN RAISE EXCEPTION 'config_forbidden'; END IF;
 SELECT space_id::text||':'||COALESCE(workspace_id::text,'') INTO owner FROM karda_kb.knowledge_base WHERE id=k AND deleted_at IS NULL;
 IF owner IS NULL THEN RAISE EXCEPTION 'config_not_found'; END IF;
 RETURN owner;
END $$;
REVOKE ALL ON FUNCTION karda_kb.config_library_parent(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.config_library_parent(UUID) TO karda_svc;
COMMIT;
