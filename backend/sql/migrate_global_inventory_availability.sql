-- BrajMart global inventory availability migration (additive and rollback-safe).
-- NULL manual_stock_override means automatic availability. 0 means an admin has
-- explicitly disabled purchasing without changing physical stock.

SET @has_manual_stock_override = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'manual_stock_override'
);
SET @bm_sql = IF(
  @has_manual_stock_override = 0,
  'ALTER TABLE products ADD COLUMN manual_stock_override TINYINT(1) NULL AFTER in_stock',
  'SELECT 1'
);
PREPARE bm_stmt FROM @bm_sql; EXECUTE bm_stmt; DEALLOCATE PREPARE bm_stmt;

SET @has_inventory_updated_at = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'inventory_updated_at'
);
SET @bm_sql = IF(
  @has_inventory_updated_at = 0,
  'ALTER TABLE products ADD COLUMN inventory_updated_at DATETIME NULL AFTER manual_stock_override',
  'SELECT 1'
);
PREPARE bm_stmt FROM @bm_sql; EXECUTE bm_stmt; DEALLOCATE PREPARE bm_stmt;

SET @has_inventory_updated_by = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'products' AND column_name = 'inventory_updated_by'
);
SET @bm_sql = IF(
  @has_inventory_updated_by = 0,
  'ALTER TABLE products ADD COLUMN inventory_updated_by VARCHAR(120) NULL AFTER inventory_updated_at',
  'SELECT 1'
);
PREPARE bm_stmt FROM @bm_sql; EXECUTE bm_stmt; DEALLOCATE PREPARE bm_stmt;

-- Preserve existing explicit out-of-stock states during the one-time rollout.
UPDATE products
SET manual_stock_override = CASE WHEN in_stock = 0 THEN 0 ELSE NULL END,
    inventory_updated_at = COALESCE(inventory_updated_at, updated_at)
WHERE manual_stock_override IS NULL;

CREATE INDEX idx_products_inventory_availability
  ON products (manual_stock_override, stock_quantity, reserved_quantity);

SET @has_hero_display_mode = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'hero_slides' AND column_name = 'display_mode'
);
SET @bm_sql = IF(
  @has_hero_display_mode = 0,
  "ALTER TABLE hero_slides ADD COLUMN display_mode ENUM('dynamic','image_only') NOT NULL DEFAULT 'dynamic' AFTER overlay",
  'SELECT 1'
);
PREPARE bm_stmt FROM @bm_sql; EXECUTE bm_stmt; DEALLOCATE PREPARE bm_stmt;

SET @has_hero_text_theme = (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'hero_slides' AND column_name = 'text_theme'
);
SET @bm_sql = IF(
  @has_hero_text_theme = 0,
  "ALTER TABLE hero_slides ADD COLUMN text_theme ENUM('light','dark') NOT NULL DEFAULT 'light' AFTER display_mode",
  'SELECT 1'
);
PREPARE bm_stmt FROM @bm_sql; EXECUTE bm_stmt; DEALLOCATE PREPARE bm_stmt;

