BEGIN;
CREATE TABLE IF NOT EXISTS karda_kb.ops_product_settings (
 product_code VARCHAR(32) PRIMARY KEY CHECK(product_code='karda'),revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),config JSONB NOT NULL,updated_by VARCHAR(128) NOT NULL,updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS karda_kb.ops_product_settings_version (
 product_code VARCHAR(32) NOT NULL CHECK(product_code='karda'),revision INTEGER NOT NULL CHECK(revision>0),config JSONB NOT NULL,config_hash VARCHAR(64) NOT NULL,request_id UUID NOT NULL UNIQUE,fingerprint VARCHAR(64) NOT NULL,result JSONB NOT NULL,created_by VARCHAR(128) NOT NULL,note TEXT NOT NULL,restored_from INTEGER,created_at TIMESTAMPTZ NOT NULL DEFAULT now(),PRIMARY KEY(product_code,revision)
);
REVOKE UPDATE,DELETE ON karda_kb.ops_product_settings,karda_kb.ops_product_settings_version FROM karda_svc;
GRANT SELECT,INSERT ON karda_kb.ops_product_settings,karda_kb.ops_product_settings_version TO karda_svc;
GRANT UPDATE(revision,config,updated_by,updated_at) ON karda_kb.ops_product_settings TO karda_svc;
COMMIT;
