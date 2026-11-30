-- N2: same durable production pipeline; no new accounting ledger or tables.
ALTER TABLE karda_kb.knowledge_production_task DROP CONSTRAINT IF EXISTS knowledge_production_task_kind_check;
ALTER TABLE karda_kb.knowledge_production_task ADD CONSTRAINT knowledge_production_task_kind_check CHECK(kind IN ('parse','scan','process','project','visual','ocr','capability'));
