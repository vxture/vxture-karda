BEGIN;
-- Accept new PDF output alongside immutable historical PDF, OCR and Office snapshots.
-- No table/column/grant changes and no row rewrites. Apply only through db-init.
DO $$
DECLARE constraint_name TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='karda_kb.document_text_snapshot'::regclass AND contype='c'
      AND pg_get_constraintdef(oid) LIKE '%pypdf-7.2.0-v1%') THEN RETURN; END IF;
  FOR constraint_name IN
    SELECT conname FROM pg_constraint
    WHERE conrelid='karda_kb.document_text_snapshot'::regclass AND contype='c'
      AND pg_get_constraintdef(oid) LIKE '%parser_version%'
      AND pg_get_constraintdef(oid) LIKE '%mime%'
  LOOP
    EXECUTE format('ALTER TABLE karda_kb.document_text_snapshot DROP CONSTRAINT %I',constraint_name);
  END LOOP;
  ALTER TABLE karda_kb.document_text_snapshot ADD CONSTRAINT document_text_snapshot_parser_check CHECK (
    (mime='application/pdf' AND parser_version IN ('pypdf-6.21.4-v1','pypdf-7.2.0-v1','atlas-ocr-v1')) OR
    (mime='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      AND parser_version IN ('docx-main-body-v1','docx-body-tables-v2','docx-referenced-stories-v3','docx-cell-grid-v4','docx-numbered-stories-v5')) OR
    (mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' AND parser_version IN ('xlsx-literal-cells-v1','xlsx-cell-ranges-v2')) OR
    (mime='application/vnd.openxmlformats-officedocument.presentationml.presentation' AND parser_version IN ('pptx-slide-text-v1','pptx-cell-grid-v2','pptx-authored-stories-v3')));
END $$;
COMMIT;
