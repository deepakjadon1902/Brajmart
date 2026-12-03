-- BrajMart GA4 consent grants and revocation support.
-- Review the target database identity and take a verified backup before execution.
-- This migration is prepared only; it was not executed by the coding agent.
-- Legacy contexts have no grant_id and therefore fail closed after deployment.

CREATE TABLE IF NOT EXISTS google_analytics_consent_grants (
  grant_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  token_hash CHAR(64) NOT NULL,
  status ENUM('active','revoked') NOT NULL DEFAULT 'active',
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at DATETIME NULL,
  PRIMARY KEY (grant_id),
  UNIQUE KEY uq_google_consent_token_hash (token_hash),
  KEY idx_google_consent_status_expiry (status, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS google_order_contexts (
  order_id BIGINT UNSIGNED NOT NULL,
  measurement_id VARCHAR(40) NOT NULL,
  client_id VARCHAR(128) NOT NULL,
  session_id VARCHAR(30) NULL,
  grant_id BIGINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (order_id),
  KEY idx_google_context_grant (grant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS google_purchase_events (
  event_key VARCHAR(190) NOT NULL,
  order_id BIGINT UNSIGNED NOT NULL,
  grant_id BIGINT UNSIGNED NULL,
  status ENUM('pending','sending','submitted','failed','cancelled') NOT NULL DEFAULT 'pending',
  payload JSON NOT NULL,
  attempts INT NOT NULL DEFAULT 1,
  last_error VARCHAR(100) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (event_key),
  KEY idx_google_purchase_order (order_id),
  KEY idx_google_purchase_grant_status (grant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @table_name := 'google_order_contexts';
SET @column_name := 'grant_id';
SET @ddl := IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @table_name AND COLUMN_NAME = @column_name) = 0,
  'ALTER TABLE google_order_contexts ADD COLUMN grant_id BIGINT UNSIGNED NULL AFTER session_id',
  'SELECT "google_order_contexts.grant_id already exists"'
);
PREPARE brajmart_stmt FROM @ddl; EXECUTE brajmart_stmt; DEALLOCATE PREPARE brajmart_stmt;

SET @table_name := 'google_purchase_events';
SET @column_name := 'grant_id';
SET @ddl := IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @table_name AND COLUMN_NAME = @column_name) = 0,
  'ALTER TABLE google_purchase_events ADD COLUMN grant_id BIGINT UNSIGNED NULL AFTER order_id',
  'SELECT "google_purchase_events.grant_id already exists"'
);
PREPARE brajmart_stmt FROM @ddl; EXECUTE brajmart_stmt; DEALLOCATE PREPARE brajmart_stmt;

SET @table_name := 'google_order_contexts';
SET @index_name := 'idx_google_context_grant';
SET @ddl := IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @table_name AND INDEX_NAME = @index_name) = 0,
  'CREATE INDEX idx_google_context_grant ON google_order_contexts (grant_id)',
  'SELECT "google_order_contexts grant index already exists"'
);
PREPARE brajmart_stmt FROM @ddl; EXECUTE brajmart_stmt; DEALLOCATE PREPARE brajmart_stmt;

ALTER TABLE google_purchase_events
  MODIFY COLUMN status ENUM('pending','sending','submitted','failed','cancelled') NOT NULL DEFAULT 'pending';

SET @table_name := 'google_purchase_events';
SET @index_name := 'idx_google_purchase_grant_status';
SET @ddl := IF(
  (SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = @table_name AND INDEX_NAME = @index_name) = 0,
  'CREATE INDEX idx_google_purchase_grant_status ON google_purchase_events (grant_id, status)',
  'SELECT "google_purchase_events grant index already exists"'
);
PREPARE brajmart_stmt FROM @ddl; EXECUTE brajmart_stmt; DEALLOCATE PREPARE brajmart_stmt;

-- Never reuse consent snapshots or pending retries created before grant binding.
UPDATE google_purchase_events
   SET status = 'cancelled', last_error = 'consent_generation_missing', updated_at = NOW()
 WHERE grant_id IS NULL AND status IN ('pending','failed','sending');
