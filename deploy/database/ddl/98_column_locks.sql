-- Column-level UPDATE whitelist (governance section 7). REVOKE table UPDATE, then
-- GRANT only the writable columns. Anchor columns (id, *_id reference keys,
-- created_at) are never writable. Append-only / link tables get no UPDATE at all.
-- Adding a writable column requires updating this whitelist, or the service write
-- fails with permission denied.

-- --- vx_provision ---
REVOKE UPDATE ON vx_provision.app_instance FROM karda_svc;
GRANT UPDATE (status, env, provisioned_at, updated_at)
  ON vx_provision.app_instance TO karda_svc;

REVOKE UPDATE, DELETE ON vx_provision.provision_anchor FROM karda_svc;

-- webhook_delivery: append-only idempotency ledger -> no UPDATE.
REVOKE UPDATE ON vx_provision.webhook_delivery FROM karda_svc;

REVOKE UPDATE ON vx_provision.provision_seq FROM karda_svc;
GRANT UPDATE (last_seq, updated_at)
  ON vx_provision.provision_seq TO karda_svc;

-- --- local_authz ---
REVOKE UPDATE ON local_authz.member FROM karda_svc;
GRANT UPDATE (display_name, avatar_hash, status, updated_at)
  ON local_authz.member TO karda_svc;

-- role / permission catalogs are seeded via db-init, not mutated at runtime.
REVOKE UPDATE ON local_authz.role FROM karda_svc;
REVOKE UPDATE ON local_authz.permission FROM karda_svc;

-- link tables: insert/delete only.
REVOKE UPDATE ON local_authz.member_role FROM karda_svc;
REVOKE UPDATE ON local_authz.role_permission FROM karda_svc;

-- --- local_usage ---
-- raw: the flush job flips `flushed`; nothing else is mutable.
REVOKE UPDATE ON local_usage.raw FROM karda_svc;
GRANT UPDATE (flushed, attempts, next_attempt_at, last_error, flushed_at) ON local_usage.raw TO karda_svc;

REVOKE UPDATE ON local_usage.checkpoint FROM karda_svc;
GRANT UPDATE (flushed_at) ON local_usage.checkpoint TO karda_svc;

-- --- karda_kb (domain; authority = docs/30-design/210-data-model.md section 4) ---
-- Anchor columns are absent from every whitelist below: id, all *_id reference
-- keys, and created_at. Ownership and lineage (workspace_id, owner_type,
-- owner_sub, origin_kb_id, origin_snapshot_at) are equally immutable - once a
-- library's owner or provenance is established, changing it would rewrite
-- history rather than record it.

REVOKE UPDATE ON karda_kb.knowledge_base FROM karda_svc;
GRANT UPDATE (name, description, publish_state, processing_template_id,
              processing_params, embedding_model, fulltext_enabled, graph_enabled,
              retrieval_defaults, source_mode, governance_enabled, default_verifier,
              default_verify_interval_days, exempt_synced_content, deleted_at,
              updated_at)
  ON karda_kb.knowledge_base TO karda_svc;

REVOKE UPDATE ON karda_kb.folder FROM karda_svc;
GRANT UPDATE (name, updated_at) ON karda_kb.folder TO karda_svc;

-- document: kb_id / source / source_ref / content_hash stay immutable - they are
-- the provenance and the dedup key; a mutable hash would make the idempotency
-- index lie.
REVOKE UPDATE ON karda_kb.document FROM karda_svc;
GRANT UPDATE (title, folder_id, processing_template_id, storage_ref,
              content_state, failure_reason, failed_at, verification_state,
              verifier, verified_at, expires_at, sensitivity, business_meta,
              active_chunk_version, updated_at)
  ON karda_kb.document TO karda_svc;
-- storage_ref IS writable: the pipeline fills it once the raw file lands in
-- karda's object storage, and a controlled rebuild may relocate it. source /
-- connector_code / source_ref / content_hash stay immutable - they are the
-- provenance and the dedup key.
-- active_chunk_version is writable: the atomic swap flips it at commit
-- (kb/processing/commit.ts), and without this grant NO document ever becomes
-- retrievable - the swap fails with `permission denied for table document` and
-- the pipeline can never publish a version.
--
-- It used to live only in incr/0001, because when that increment shipped the
-- column did not exist yet at the moment 98 ran on a live DB. That reasoning
-- expired the moment the baseline absorbed the increment: db-init runs
-- baseline -> 97 -> 98, so on a FRESH database the column is there before this
-- file. Leaving the grant only in the increment meant every newly-initialised
-- environment - beta, and the first production install - got a pipeline that
-- could not commit, while every migrated database was fine. Restored 2026-08-26,
-- found by a get_context probe; incr/0001 keeps its copy for old databases.
-- General rule for any writable column added by an increment: see incr/README.md.

REVOKE UPDATE ON karda_kb.entry FROM karda_svc;
GRANT UPDATE (title, folder_id, content_template_id, template_version, fields,
              content_state, failure_reason, failed_at, verification_state,
              verifier, verified_at, expires_at, sensitivity, business_meta,
              updated_at)
  ON karda_kb.entry TO karda_svc;

-- chunk: derived data, rebuilt rather than edited. Granting nothing here forces
-- content changes through the processing pipeline's atomic replace, so index and
-- source cannot silently diverge via a stray UPDATE.
REVOKE UPDATE ON karda_kb.chunk FROM karda_svc;

-- Template and field declarations are seeded / changed through the admin path,
-- and evolution means a new version row - never an in-place edit.
REVOKE UPDATE ON karda_kb.processing_template FROM karda_svc;
REVOKE UPDATE ON karda_kb.content_template FROM karda_svc;
REVOKE UPDATE ON karda_kb.content_template_field FROM karda_svc;
REVOKE UPDATE ON karda_kb.kb_metadata_field FROM karda_svc;

-- binding: kb_id / connector_code / external_source_id / created_by are the
-- subscription's identity and its OBO provenance - changing any of them would
-- silently repoint an existing sync at a different source or owner rather than
-- creating a new subscription.
REVOKE UPDATE ON karda_kb.binding FROM karda_svc;
GRANT UPDATE (mode, state, cursor, last_synced_at, updated_at)
  ON karda_kb.binding TO karda_svc;

-- kb_attachment: a working-set link, insert/delete only - attaching and
-- detaching are the only operations, so there is no UPDATE to grant. The table is
-- added by incr/0002, which db-init applies AFTER this file, so its SELECT/INSERT/
-- DELETE grant travels with that increment (incr/README.md); there is nothing to
-- REVOKE here because 97's `ON ALL TABLES` grant also predates the table.

-- --- karda_kb ops read models (240-ops-read-models) ---
-- These four tables are in 00_baseline.sql (fresh DBs get them here) AND in
-- incr/0004 (live DBs adopt them there). db-init applies baseline -> 97 -> 98 ->
-- incr/*, so at THIS point they exist on a fresh DB and do NOT exist on a live
-- one - hence the existence guard. Without it the statements below fail on a
-- live database; without the statements at all, a FRESH database ends up with
-- 97's blanket SELECT/INSERT/DELETE and no column lock, i.e. the two ledgers
-- would be deletable and the two task tables would have no UPDATE grant at all
-- (their state machine could not advance). Both halves are needed.
-- incr/0004 repeats them unguarded for the live path; both are idempotent.
DO $$
BEGIN
  IF to_regclass('karda_kb.processing_task') IS NOT NULL THEN
    -- document_id / kb_id / created_in_product / created_by / queued_at are the
    -- task's identity and provenance - immutable. `tier` IS writable on purpose:
    -- a controlled rebuild demotes a task from interactive to bulk so it stops
    -- crowding the interactive queue (110-processing's queue discipline).
    REVOKE UPDATE ON karda_kb.processing_task FROM karda_svc;
    GRANT UPDATE (tier, state, current_stage, failure_class, failure_reason,
                  attempt, started_at, finished_at, updated_at)
      ON karda_kb.processing_task TO karda_svc;

    -- Only the closing fields: stage and started_at are history once written.
    REVOKE UPDATE ON karda_kb.processing_task_stage FROM karda_svc;
    GRANT UPDATE (outcome, ended_at, note)
      ON karda_kb.processing_task_stage TO karda_svc;

    -- Append-only ledgers. DELETE is revoked too, because 97 hands out
    -- SELECT/INSERT/DELETE to every table in the schema and a served call is not
    -- something that stops having happened. Retention is a policy job, not a
    -- runtime capability (240 section 6).
    REVOKE UPDATE, DELETE ON karda_kb.supply_call FROM karda_svc;
    REVOKE UPDATE, DELETE ON karda_kb.supply_call_asset FROM karda_svc;
  END IF;
END $$;

-- --- karda_kb evaluation runner (240 section 8, built in batch 14) ------------
-- Same two-place pattern as the ops read models above, and for the same reason:
-- these four are in 00_baseline.sql (fresh DBs get them here) AND in incr/0005
-- (live DBs adopt them there). db-init applies baseline -> 97 -> 98 -> incr/*,
-- so at THIS point they exist on a fresh DB and do NOT exist on a live one -
-- hence the guard. Without it these statements fail on a live database; without
-- them at all, a FRESH database keeps 97's blanket SELECT/INSERT/DELETE and no
-- column lock, so a run's baseline label would be editable after the fact and a
-- result could be rewritten - neither is evidence any more.
-- incr/0005 repeats them unguarded for the live path; both are idempotent.
DO $$
BEGIN
  IF to_regclass('karda_kb.eval_set') IS NOT NULL THEN
    -- workspace_id / created_by are identity and authorship. Repointing an
    -- existing set at another workspace is not an edit, it is a leak.
    REVOKE UPDATE ON karda_kb.eval_set FROM karda_svc;
    GRANT UPDATE (name, description, kb_scope, updated_at)
      ON karda_kb.eval_set TO karda_svc;

    -- set_id is immutable: moving a question between sets would silently change
    -- what every past run of BOTH sets measured.
    REVOKE UPDATE ON karda_kb.eval_question FROM karda_svc;
    GRANT UPDATE (question, expected_evidence, note, position, updated_at)
      ON karda_kb.eval_question TO karda_svc;

    -- Everything that DEFINES the comparison is immutable - which set, which
    -- baseline, which quality tier, which top_k, when it started. Only the
    -- closing fields are writable: a run opens `running` and is completed once.
    -- A run whose baseline label could be edited afterwards is not evidence.
    REVOKE UPDATE ON karda_kb.eval_run FROM karda_svc;
    GRANT UPDATE (state, question_count, recall_hit_pct, citation_precision_pct,
                  grounded_answer_pct, gap_count, degraded, error_code, finished_at)
      ON karda_kb.eval_run TO karda_svc;

    -- A measurement, written once. DELETE stays (97 grants it) so a bad RUN can
    -- be removed and cascade - unlike supply_call, an eval run is an experiment
    -- artifact, not a record that a service call happened.
    REVOKE UPDATE ON karda_kb.eval_run_result FROM karda_svc;
  END IF;
END $$;

-- --- assertion layer (incr/0006) ---------------------------------------------
--
-- Guarded on existence: a database that has not yet taken incr/0006 must not
-- fail this file. The increment carries the same locks unguarded, because the
-- tables are created in the same transaction there.
DO $$
BEGIN
  IF to_regclass('karda_kb.assertion') IS NOT NULL THEN
    -- assertion: kb_id is the assertion's home and its authorization anchor -
    -- repointing one at another library is not an edit, it is a leak (the same
    -- reasoning that locks eval_set.workspace_id).
    --
    -- The extraction record is immutable: `extracted_by`, `extraction_run` and
    -- `confidence` say what the machine did and how sure it was. Editing them
    -- afterwards would erase the only basis for judging the extractor.
    --
    -- `kind`, `subject`, `statement`, `asserted_by` and the validity window ARE
    -- writable: a mis-extracted kind or a wrong `asserted_by` is precisely the sort
    -- of error verification exists to catch, and catching it has to mean fixing it.
    REVOKE UPDATE ON karda_kb.assertion FROM karda_svc;
    GRANT UPDATE (kind, subject, statement, asserted_by, as_of, valid_until,
                  content_state, failure_reason, failed_at,
                  verification_state, verifier, verified_at, expires_at,
                  superseded_by, updated_at)
      ON karda_kb.assertion TO karda_svc;

    -- span: a measurement of one version of one document, written once. UPDATE is
    -- revoked entirely - a span whose offsets or excerpt could be rewritten cannot
    -- anchor a citation. A rebuild does not edit spans; it produces new ones at a
    -- new document_version.
    REVOKE UPDATE ON karda_kb.span FROM karda_svc;

    -- evidence: an edge, written once. If the stance was wrong the edge was wrong -
    -- delete it and add the right one (97 grants DELETE). Allowing a flip from
    -- `supports` to `contradicts` in place would rewrite the history of an
    -- adjudication that already happened.
    REVOKE UPDATE ON karda_kb.evidence FROM karda_svc;

    -- entity: kb_id is immutable for the same reason as assertion.kb_id. Name, kind
    -- and aliases are editable - an entity registry that cannot absorb "it is also
    -- called X" is not a registry.
    REVOKE UPDATE ON karda_kb.entity FROM karda_svc;
    GRANT UPDATE (name, kind, aliases, updated_at)
      ON karda_kb.entity TO karda_svc;

    -- assertion_mention: the whole row IS the key. Changing any part of it means a
    -- different mention, so it is delete-and-insert, never update.
    REVOKE UPDATE ON karda_kb.assertion_mention FROM karda_svc;
  END IF;
END $$;

REVOKE UPDATE, DELETE ON vx_provision.access_revision FROM karda_svc;
GRANT SELECT, INSERT ON vx_provision.access_revision TO karda_svc;
GRANT UPDATE (generation, published_generation, updated_at) ON vx_provision.access_revision TO karda_svc;

REVOKE UPDATE, DELETE ON karda_kb.stored_object FROM karda_svc;
REVOKE UPDATE, DELETE ON karda_kb.storage_watermark FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.storage_watermark TO karda_svc;
GRANT UPDATE (value, observed_at, pending, attempts, retry_at) ON karda_kb.storage_watermark TO karda_svc;
GRANT SELECT, INSERT ON karda_kb.stored_object TO karda_svc;
GRANT UPDATE (state, retain_until, attempts, retry_at, updated_at) ON karda_kb.stored_object TO karda_svc;

-- Explicit product-role grant boundary.

GRANT USAGE ON SCHEMA local_authz TO karda_svc;
GRANT SELECT, INSERT ON local_authz.member TO karda_svc;
GRANT SELECT, INSERT, DELETE ON local_authz.member_role, local_authz.owner_anchor TO karda_svc;
REVOKE DELETE ON local_authz.member FROM karda_svc;
GRANT SELECT, INSERT ON local_authz.role_audit TO karda_svc;
GRANT SELECT ON local_authz.role, local_authz.permission, local_authz.role_permission TO karda_svc;
REVOKE INSERT, UPDATE, DELETE ON local_authz.role, local_authz.permission, local_authz.role_permission FROM karda_svc;
REVOKE UPDATE ON local_authz.member, local_authz.member_role, local_authz.owner_anchor FROM karda_svc;
GRANT UPDATE (display_name, avatar_hash, status, updated_at) ON local_authz.member TO karda_svc;
REVOKE UPDATE, DELETE ON local_authz.role_audit FROM karda_svc;

-- BEGIN SEMANTIC LOCKS
GRANT SELECT, INSERT ON karda_kb.semantic_schema_version, karda_kb.semantic_review,
  karda_kb.semantic_compile_run, karda_kb.semantic_release, karda_kb.semantic_release_head,
  karda_kb.semantic_relation, karda_kb.semantic_relation_assertion,
  karda_kb.semantic_release_source, karda_kb.semantic_release_review, karda_kb.semantic_event_receipt TO karda_svc;
REVOKE UPDATE, DELETE ON karda_kb.semantic_schema_version, karda_kb.semantic_review,
  karda_kb.semantic_compile_run, karda_kb.semantic_release, karda_kb.semantic_release_head,
  karda_kb.semantic_relation, karda_kb.semantic_relation_assertion,
  karda_kb.semantic_release_source, karda_kb.semantic_release_review, karda_kb.semantic_event_receipt FROM karda_svc;
GRANT UPDATE (generation, release_id, updated_at) ON karda_kb.semantic_release_head TO karda_svc;
-- END SEMANTIC LOCKS

-- BEGIN SEMANTIC TASK LOCKS
GRANT SELECT, INSERT ON karda_kb.semantic_compile_task TO karda_svc;
REVOKE UPDATE, DELETE ON karda_kb.semantic_compile_task FROM karda_svc;
GRANT UPDATE (state,attempt,lease_id,lease_until,run_id,result,error_code,updated_at)
  ON karda_kb.semantic_compile_task TO karda_svc;
-- END SEMANTIC TASK LOCKS

-- BEGIN DOCUMENT TEXT LOCKS
GRANT SELECT, INSERT ON karda_kb.document_text_snapshot TO karda_svc;
REVOKE UPDATE, DELETE ON karda_kb.document_text_snapshot FROM karda_svc;
-- END DOCUMENT TEXT LOCKS

-- BEGIN TOPIC DOSSIER LOCKS
GRANT SELECT, INSERT ON karda_kb.topic_dossier TO karda_svc;
REVOKE UPDATE, DELETE ON karda_kb.topic_dossier FROM karda_svc;
-- END TOPIC DOSSIER LOCKS

-- BEGIN TOPIC SUMMARY LOCKS
GRANT SELECT, INSERT ON karda_kb.topic_summary TO karda_svc;
REVOKE UPDATE, DELETE ON karda_kb.topic_summary FROM karda_svc;
-- END TOPIC SUMMARY LOCKS

-- BEGIN KNOWLEDGE ROLLOUT LOCKS
GRANT SELECT, INSERT ON karda_kb.knowledge_rollout_event TO karda_svc;
REVOKE UPDATE, DELETE ON karda_kb.knowledge_rollout_event FROM karda_svc;
-- END KNOWLEDGE ROLLOUT LOCKS

-- BEGIN DOCUMENT OCR LOCKS
REVOKE UPDATE, DELETE ON karda_kb.document_ocr_draft FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.document_ocr_draft TO karda_svc;
GRANT UPDATE (state,payload,payload_hash,error_code,committed_version) ON karda_kb.document_ocr_draft TO karda_svc;
-- END DOCUMENT OCR LOCKS

-- BEGIN MAINTENANCE TASK LOCKS
REVOKE UPDATE, DELETE ON karda_kb.maintenance_task_event FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.maintenance_task_event TO karda_svc;
-- END MAINTENANCE TASK LOCKS

-- BEGIN COMPILE PROFILE LOCKS
REVOKE UPDATE, DELETE ON karda_kb.compile_profile_version, karda_kb.compile_profile_activation FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.compile_profile_version, karda_kb.compile_profile_activation TO karda_svc;
-- END COMPILE PROFILE LOCKS

-- BEGIN KNOWLEDGE SUBSCRIPTION LOCKS
REVOKE UPDATE, DELETE ON karda_kb.knowledge_subscription, karda_kb.knowledge_subscription_event FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.knowledge_subscription, karda_kb.knowledge_subscription_event TO karda_svc;
GRANT UPDATE (enabled,sequence,ack_sequence,last_revision,updated_at) ON karda_kb.knowledge_subscription TO karda_svc;
-- END KNOWLEDGE SUBSCRIPTION LOCKS

-- BEGIN INDEX REBUILD LOCKS
REVOKE UPDATE, DELETE ON karda_kb.index_rebuild, karda_kb.index_rebuild_item, karda_kb.index_rebuild_event FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.index_rebuild, karda_kb.index_rebuild_item, karda_kb.index_rebuild_event TO karda_svc;
GRANT UPDATE (state,revision,updated_at) ON karda_kb.index_rebuild TO karda_svc;
GRANT UPDATE (state,attempt,lease_id,lease_until,candidate,candidate_hash,error_code,updated_at) ON karda_kb.index_rebuild_item TO karda_svc;
-- END INDEX REBUILD LOCKS

-- BEGIN PILOT WORKFLOW LOCKS
REVOKE UPDATE, DELETE ON karda_kb.pilot_case, karda_kb.pilot_observation, karda_kb.pilot_event FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.pilot_case, karda_kb.pilot_observation, karda_kb.pilot_event TO karda_svc;
GRANT UPDATE (state,revision,verdict,reviewed_observation,updated_at) ON karda_kb.pilot_case TO karda_svc;
-- END PILOT WORKFLOW LOCKS

-- BEGIN KNOWLEDGE DELIVERY LOCKS
REVOKE UPDATE, DELETE ON karda_kb.knowledge_delivery_event FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.knowledge_delivery_event TO karda_svc;
GRANT UPDATE (delivery_revision,delivery_sequence,delivery_attempt,delivery_status,delivery_worker,lease_id,lease_until,retry_after) ON karda_kb.knowledge_subscription TO karda_svc;
-- END KNOWLEDGE DELIVERY LOCKS

-- BEGIN LIBRARY SHARING LOCKS
REVOKE UPDATE, DELETE ON karda_kb.library_sharing_event FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.library_sharing_event TO karda_svc;
-- END LIBRARY SHARING LOCKS

-- BEGIN SOURCE MANAGEMENT LOCKS
REVOKE UPDATE, DELETE ON karda_kb.source_control_event,karda_kb.source_sync_run,karda_kb.source_sync_item,karda_kb.source_document_head FROM karda_svc;
GRANT SELECT, INSERT ON karda_kb.source_control_event,karda_kb.source_sync_run,karda_kb.source_sync_item,karda_kb.source_document_head TO karda_svc;
GRANT UPDATE(state,updated_at) ON karda_kb.source_sync_run TO karda_svc;
GRANT UPDATE(state,attempt,lease_id,lease_until,document_id,outcome,error_code,updated_at) ON karda_kb.source_sync_item TO karda_svc;
GRANT UPDATE(source_version,event,content_hash,document_id,updated_at) ON karda_kb.source_document_head TO karda_svc;
-- END SOURCE MANAGEMENT LOCKS


-- BEGIN KNOWLEDGE SERVICES LOCKS
REVOKE UPDATE,DELETE ON karda_kb.knowledge_service,karda_kb.knowledge_service_version,karda_kb.knowledge_service_event,karda_kb.knowledge_service_call FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.knowledge_service,karda_kb.knowledge_service_version,karda_kb.knowledge_service_event,karda_kb.knowledge_service_call TO karda_svc;
GRANT UPDATE(draft,revision,state,active_version,updated_at) ON karda_kb.knowledge_service TO karda_svc;
GRANT UPDATE(state,status,error_code,latency_ms,output_bytes,steps,usage,finished_at) ON karda_kb.knowledge_service_call TO karda_svc;
GRANT UPDATE(context_metadata) ON karda_kb.knowledge_service_call TO karda_svc;
-- END KNOWLEDGE SERVICES LOCKS


-- BEGIN PRODUCTION CENTER LOCKS
REVOKE UPDATE,DELETE ON karda_kb.production_plan,karda_kb.production_unit,karda_kb.production_step,karda_kb.production_event FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.production_plan,karda_kb.production_unit,karda_kb.production_step,karda_kb.production_event TO karda_svc;
GRANT UPDATE(state,revision,updated_at) ON karda_kb.production_plan TO karda_svc;
GRANT UPDATE(state,attempt,lease_id,lease_until,receipt,error_code,updated_at) ON karda_kb.production_step TO karda_svc;
-- END PRODUCTION CENTER LOCKS


-- BEGIN KNOWLEDGE PUSH LOCKS
REVOKE UPDATE,DELETE ON karda_kb.knowledge_change_event,karda_kb.knowledge_push_consumer,karda_kb.knowledge_push_delivery,karda_kb.knowledge_push_attempt,karda_kb.knowledge_push_control FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.knowledge_change_event,karda_kb.knowledge_push_consumer,karda_kb.knowledge_push_delivery,karda_kb.knowledge_push_attempt,karda_kb.knowledge_push_control TO karda_svc;
GRANT UPDATE(name,endpoint,service_id,event_types,kb_ids,state,revision,config_revision,key_id,key_cipher,verified_at,scope_since,updated_at) ON karda_kb.knowledge_push_consumer TO karda_svc;
GRANT UPDATE(state,attempt,total_attempts,lease_id,lease_until,retry_after,error_code,http_status,updated_at) ON karda_kb.knowledge_push_delivery TO karda_svc;
GRANT UPDATE(state,http_status,error_code,latency_ms,finished_at) ON karda_kb.knowledge_push_attempt TO karda_svc;
-- END KNOWLEDGE PUSH LOCKS

-- BEGIN GRAPH CENTERS LOCKS
REVOKE UPDATE,DELETE ON karda_kb.graph_index,karda_kb.graph_asset,karda_kb.graph_asset_version,karda_kb.graph_control FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.graph_index,karda_kb.graph_asset,karda_kb.graph_asset_version,karda_kb.graph_control TO karda_svc;
GRANT UPDATE(state,revision,attempt,lease_id,lease_until,target_hash,active_hash,node_count,edge_count,manifest,error_code,updated_at) ON karda_kb.graph_index TO karda_svc;
GRANT UPDATE(title,visibility,draft,revision,state,active_version,updated_at) ON karda_kb.graph_asset TO karda_svc;
-- END GRAPH CENTERS LOCKS

-- BEGIN ENTITY CONSISTENCY LOCKS
REVOKE UPDATE,DELETE ON karda_kb.identity_head,karda_kb.identity_version,karda_kb.identity_control FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.identity_head,karda_kb.identity_version,karda_kb.identity_control TO karda_svc;
GRANT UPDATE(draft,revision,active_version,updated_at) ON karda_kb.identity_head TO karda_svc;
-- END ENTITY CONSISTENCY LOCKS

-- BEGIN AGENT CONTRIBUTION LOCKS
REVOKE UPDATE,DELETE ON karda_kb.knowledge_contribution,karda_kb.knowledge_contribution_version,karda_kb.knowledge_contribution_event FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.knowledge_contribution,karda_kb.knowledge_contribution_version,karda_kb.knowledge_contribution_event TO karda_svc;
GRANT UPDATE(payload_version,state,revision,assignee,similar_hash,plan_id,artifact_document_id,prepared_documents,handoff_state,lease_id,lease_until,error_code,updated_at) ON karda_kb.knowledge_contribution TO karda_svc;
-- END AGENT CONTRIBUTION LOCKS

-- BEGIN AUTOMATIC CONNECTOR LOCKS
REVOKE UPDATE,DELETE ON karda_kb.automatic_connector,karda_kb.automatic_connector_version,karda_kb.automatic_connector_run,karda_kb.automatic_connector_head,karda_kb.automatic_connector_event FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.automatic_connector,karda_kb.automatic_connector_version,karda_kb.automatic_connector_run,karda_kb.automatic_connector_head,karda_kb.automatic_connector_event TO karda_svc;
GRANT UPDATE(config,config_version,credential_cipher,revision,state,confirmed,interval_minutes,next_due,cursor,updated_at) ON karda_kb.automatic_connector TO karda_svc;
GRANT UPDATE(state,revision,scan,apply_offset,current_batch,deletions,deletion_state,lease_id,lease_until,attempt,error_code,updated_at) ON karda_kb.automatic_connector_run TO karda_svc;
GRANT UPDATE(url,title,content_hash,etag,modified,deleted,source_version,document_id,last_run) ON karda_kb.automatic_connector_head TO karda_svc;
-- END AUTOMATIC CONNECTOR LOCKS


-- BEGIN VISUAL KNOWLEDGE LOCKS
REVOKE UPDATE,DELETE ON karda_kb.visual_run,karda_kb.visual_asset,karda_kb.visual_revision,karda_kb.visual_event FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.visual_run,karda_kb.visual_asset,karda_kb.visual_revision,karda_kb.visual_event TO karda_svc;
GRANT UPDATE(state,revision,coverage,updated_at) ON karda_kb.visual_run TO karda_svc;
GRANT UPDATE(draft,revision,state,active_version,image_ref,image_hash,image_bytes,width,height,lease_id,lease_until,attempt,error_code,request_key,updated_at) ON karda_kb.visual_asset TO karda_svc;
GRANT UPDATE(derived_document) ON karda_kb.visual_revision TO karda_svc;
-- END VISUAL KNOWLEDGE LOCKS

-- BEGIN PRODUCT OPERATIONS LOCKS
REVOKE UPDATE,DELETE ON karda_kb.ops_member,karda_kb.ops_audit,karda_kb.public_library,karda_kb.public_artifact,karda_kb.public_release,karda_kb.public_job FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.ops_member,karda_kb.ops_audit,karda_kb.public_library,karda_kb.public_artifact,karda_kb.public_release,karda_kb.public_job TO karda_svc;
GRANT UPDATE(roles,status,revision,updated_at) ON karda_kb.ops_member TO karda_svc;
GRANT UPDATE(title,domain,description,revision,state,reviewed_hash,reviewed_by,active_release,updated_at) ON karda_kb.public_library TO karda_svc;
GRANT UPDATE(payload,revision,updated_at) ON karda_kb.public_artifact TO karda_svc;
GRANT UPDATE(state,result,error_code,attempt,updated_at) ON karda_kb.public_job TO karda_svc;
GRANT UPDATE(mode,delegation_cipher,next_attempt_at,revision,dispatch_attempt) ON karda_kb.public_job TO karda_svc;
-- END PRODUCT OPERATIONS LOCKS


-- BEGIN PRODUCT MEMBER ROLE LOCKS
REVOKE UPDATE,DELETE ON karda_kb.ops_platform_member,karda_kb.ops_role,karda_kb.ops_role_version,karda_kb.ops_role_assignment,karda_kb.ops_authorization_receipt FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.ops_platform_member,karda_kb.ops_role,karda_kb.ops_role_version,karda_kb.ops_role_assignment,karda_kb.ops_authorization_receipt TO karda_svc;
GRANT UPDATE(platform_role,active,display_name,authority_version,environment,observed_at) ON karda_kb.ops_platform_member TO karda_svc;
GRANT UPDATE(name,description,state,revision,permissions,updated_at) ON karda_kb.ops_role TO karda_svc;
GRANT UPDATE(scope,state,revision,created_by,updated_at) ON karda_kb.ops_role_assignment TO karda_svc;
-- END PRODUCT MEMBER ROLE LOCKS

-- BEGIN PUBLIC DISTRIBUTION LOCKS
GRANT SELECT,INSERT ON karda_kb.public_binding,karda_kb.public_binding_event,karda_kb.public_delivery,karda_kb.public_feedback TO karda_svc;
REVOKE UPDATE,DELETE ON karda_kb.public_binding,karda_kb.public_binding_event,karda_kb.public_delivery,karda_kb.public_feedback FROM karda_svc;
GRANT UPDATE(enabled,mode,release_id,member_rule,revision,updated_by,updated_at) ON karda_kb.public_binding TO karda_svc;
GRANT UPDATE(state,status,result_count,error_code,finished_at) ON karda_kb.public_delivery TO karda_svc;
GRANT UPDATE(state,resolution,revision,updated_by,updated_at) ON karda_kb.public_feedback TO karda_svc;
GRANT UPDATE(distribution) ON karda_kb.public_library TO karda_svc;
-- END PUBLIC DISTRIBUTION LOCKS

-- BEGIN OPERATIONS CENTER LOCKS
REVOKE UPDATE,DELETE ON karda_kb.ops_product_settings,karda_kb.ops_product_settings_version FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.ops_product_settings,karda_kb.ops_product_settings_version TO karda_svc;
GRANT UPDATE(revision,config,updated_by,updated_at) ON karda_kb.ops_product_settings TO karda_svc;
-- END OPERATIONS CENTER LOCKS

-- T1 immutable core (0054).
REVOKE UPDATE,DELETE ON karda_kb.knowledge_space,karda_kb.knowledge_team,karda_kb.knowledge_membership,karda_kb.knowledge_stewardship,karda_kb.knowledge_content,karda_kb.knowledge_revision,karda_kb.knowledge_review,karda_kb.knowledge_release,karda_kb.knowledge_release_member,karda_kb.knowledge_release_head,karda_kb.knowledge_command_receipt,karda_kb.knowledge_audit FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.knowledge_space,karda_kb.knowledge_team,karda_kb.knowledge_membership,karda_kb.knowledge_stewardship,karda_kb.knowledge_content,karda_kb.knowledge_revision,karda_kb.knowledge_review,karda_kb.knowledge_release,karda_kb.knowledge_release_member,karda_kb.knowledge_release_head,karda_kb.knowledge_command_receipt,karda_kb.knowledge_audit TO karda_svc;
GRANT UPDATE(head_id,version,archived) ON karda_kb.knowledge_content TO karda_svc;
GRANT UPDATE(state,reviewed_by) ON karda_kb.knowledge_review TO karda_svc;
GRANT UPDATE(release_id,version,state) ON karda_kb.knowledge_release_head TO karda_svc;
GRANT UPDATE(core_revision) ON karda_kb.knowledge_base TO karda_svc;

GRANT EXECUTE ON FUNCTION karda_kb.core_workspace_library_count() TO karda_svc;

-- BEGIN UNIFIED PRODUCTION LOCKS
REVOKE ALL ON FUNCTION karda_kb.core_pending_tasks(),karda_kb.core_storage_used() FROM PUBLIC;
REVOKE UPDATE,DELETE ON karda_kb.knowledge_source_asset,karda_kb.knowledge_source_snapshot,karda_kb.knowledge_source_connection,karda_kb.knowledge_production_task,karda_kb.knowledge_task_event,karda_kb.knowledge_release_projection FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.knowledge_source_asset,karda_kb.knowledge_source_snapshot,karda_kb.knowledge_source_connection,karda_kb.knowledge_production_task,karda_kb.knowledge_task_event,karda_kb.knowledge_release_projection TO karda_svc;
GRANT UPDATE(candidate_state) ON karda_kb.knowledge_content TO karda_svc;
GRANT UPDATE(config,rights,credential_cipher,state,revision,cursor,heads,last_result,next_due) ON karda_kb.knowledge_source_connection TO karda_svc;
GRANT UPDATE(state,revision,attempt,lease_id,lease_until,next_attempt,checkpoint,result,error_code,delegation_cipher,updated_at) ON karda_kb.knowledge_production_task TO karda_svc;
GRANT UPDATE(state,search_data,graph_data,rdf,fingerprint,error_code) ON karda_kb.knowledge_release_projection TO karda_svc;
GRANT EXECUTE ON FUNCTION karda_kb.core_pending_tasks(),karda_kb.core_storage_used() TO karda_svc;

-- END UNIFIED PRODUCTION LOCKS

GRANT EXECUTE ON FUNCTION karda_kb.core_block_task(UUID,TEXT) TO karda_svc;

GRANT EXECUTE ON FUNCTION karda_kb.core_due_sync() TO karda_svc;

GRANT EXECUTE ON FUNCTION karda_kb.core_adopt_legacy(UUID,UUID) TO karda_svc;

-- BEGIN COLLABORATIVE GOVERNANCE LOCKS
REVOKE ALL ON FUNCTION karda_kb.core_collaboration_access(),karda_kb.core_team_directory(),karda_kb.core_is_team_manager(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_collaboration_access(),karda_kb.core_team_directory(),karda_kb.core_is_team_manager(UUID) TO karda_svc;
REVOKE UPDATE,DELETE ON karda_kb.knowledge_collaboration_invitation,karda_kb.knowledge_change_proposal,karda_kb.knowledge_revision_provenance,karda_kb.knowledge_source_license,karda_kb.knowledge_disclosure FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.knowledge_collaboration_invitation,karda_kb.knowledge_change_proposal,karda_kb.knowledge_revision_provenance,karda_kb.knowledge_source_license,karda_kb.knowledge_disclosure TO karda_svc;
GRANT UPDATE(state,revision,accepted_by) ON karda_kb.knowledge_collaboration_invitation TO karda_svc;
GRANT UPDATE(changes,attachments,state,revision,reviewed_by,note,updated_at) ON karda_kb.knowledge_change_proposal TO karda_svc;
GRANT UPDATE(state,reviewed_by) ON karda_kb.knowledge_disclosure TO karda_svc;
GRANT UPDATE(capabilities,expires_at,basis,revision,updated_by,updated_at) ON karda_kb.knowledge_source_license TO karda_svc;
GRANT UPDATE(name,state,revision,workspace_ref) ON karda_kb.knowledge_team TO karda_svc;
GRANT UPDATE(state,revision,duty) ON karda_kb.knowledge_membership TO karda_svc;
GRANT UPDATE(state,revision,expires_at) ON karda_kb.knowledge_stewardship TO karda_svc;
REVOKE ALL ON FUNCTION karda_kb.core_home_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_home_member(UUID) TO karda_svc;
REVOKE ALL ON FUNCTION karda_kb.core_library_admitted(UUID,UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_library_admitted(UUID,UUID) TO karda_svc;
REVOKE ALL ON FUNCTION karda_kb.core_contributor_active(UUID,UUID,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_contributor_active(UUID,UUID,TEXT) TO karda_svc;
REVOKE ALL ON FUNCTION karda_kb.core_platform_library_exists(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_platform_library_exists(UUID[]) TO karda_svc;
GRANT UPDATE(responsible_team_id) ON karda_kb.knowledge_base TO karda_svc;
-- END COLLABORATIVE GOVERNANCE LOCKS
GRANT EXECUTE ON FUNCTION karda_kb.core_accept_invitation(UUID,INTEGER,TEXT),karda_kb.core_leave_collaboration(UUID,INTEGER),karda_kb.core_claim_team_manager(UUID),karda_kb.core_lock_library_access(UUID),karda_kb.core_team_responsibility_count(UUID) TO karda_svc;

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

-- BEGIN LAYERED CONFIGURATION LOCKS
REVOKE ALL ON FUNCTION karda_kb.config_impact() FROM PUBLIC;GRANT EXECUTE ON FUNCTION karda_kb.config_impact() TO karda_svc;
GRANT SELECT,INSERT ON karda_kb.config_profile,karda_kb.config_version TO karda_svc;
REVOKE UPDATE,DELETE ON karda_kb.config_profile,karda_kb.config_version FROM karda_svc;
GRANT UPDATE(revision,"values",updated_by,updated_at) ON karda_kb.config_profile TO karda_svc;
REVOKE INSERT,UPDATE,DELETE ON karda_kb.ops_product_settings,karda_kb.ops_product_settings_version,karda_kb.supply_preference FROM karda_svc;
-- END LAYERED CONFIGURATION LOCKS

REVOKE ALL ON FUNCTION karda_kb.core_storage_inventory(UUID),karda_kb.core_pending_execution_tasks() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_storage_inventory(UUID),karda_kb.core_pending_execution_tasks() TO karda_svc;

REVOKE ALL ON FUNCTION karda_kb.core_object_referenced(TEXT),karda_kb.core_block_execution_task(UUID,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.core_object_referenced(TEXT),karda_kb.core_block_execution_task(UUID,TEXT) TO karda_svc;

GRANT UPDATE(confirmed_value,confirmed_at,error_code) ON karda_kb.storage_watermark TO karda_svc;

GRANT UPDATE(core_binding) ON karda_kb.knowledge_push_consumer TO karda_svc;

REVOKE ALL ON FUNCTION karda_kb.config_library_parent(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION karda_kb.config_library_parent(UUID) TO karda_svc;
