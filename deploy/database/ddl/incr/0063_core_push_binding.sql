BEGIN;
ALTER TABLE karda_kb.knowledge_push_consumer ADD COLUMN IF NOT EXISTS core_binding JSONB;
GRANT UPDATE(core_binding) ON karda_kb.knowledge_push_consumer TO karda_svc;
COMMIT;
