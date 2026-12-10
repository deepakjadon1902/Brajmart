-- Create the Meta purchase tracking tables during database setup or deployment.
-- Existing tables and rows are preserved.

CREATE TABLE IF NOT EXISTS meta_conversion_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_id VARCHAR(190) NOT NULL,
  event_name VARCHAR(80) NOT NULL,
  order_id BIGINT UNSIGNED NULL,
  status ENUM('pending','sent','failed','skipped') NOT NULL DEFAULT 'pending',
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  response JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_meta_conversion_event_id (event_id),
  KEY idx_meta_conversion_order_event (order_id, event_name),
  KEY idx_meta_conversion_status_updated (status, updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS meta_order_contexts (
  order_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  client_ip VARCHAR(64) NULL,
  client_user_agent TEXT NULL,
  fbp VARCHAR(255) NULL,
  fbc VARCHAR(255) NULL,
  event_source_url TEXT NULL,
  external_id VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_meta_order_contexts_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
