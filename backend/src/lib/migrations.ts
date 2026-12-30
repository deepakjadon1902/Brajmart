import { dbExecute, dbQuery, isDbConnected, withMigrationDdlPermit } from './db';
import bcrypt from 'bcryptjs';
import { ensureCommerceIntelligenceSchema } from './commerceIntelligence';
import { ensureShippingLabelsSchema } from './shippingLabels';
import { ensureDeliveryServiceSchema } from './deliveryService';
import { isConfirmedLocalMigrationDatabaseIdentity, isLocalMigrationCliInvocation, resolveAutomaticMigrationDecision } from './automaticMigrationPolicy';

const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

const tableExists = async (table: string) => {
  const rows = await dbQuery<any>(
    'SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ? LIMIT 1',
    [table]
  );
  return Boolean(rows.length);
};

const columnExists = async (table: string, column: string) => {
  const rows = await dbQuery<any>(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ? LIMIT 1`,
    [table, column]
  );
  return Boolean(rows.length);
};

const columnIsNullable = async (table: string, column: string) => {
  const rows = await dbQuery<any>(
    `SELECT is_nullable FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ? LIMIT 1`,
    [table, column]
  );
  return String(rows[0]?.is_nullable || '').toUpperCase() === 'YES';
};

const indexExists = async (table: string, indexName: string) => {
  const rows = await dbQuery<any>(
    `SELECT 1 FROM information_schema.statistics
     WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ? LIMIT 1`,
    [table, indexName]
  );
  return Boolean(rows.length);
};

const ensureOrderPricingSchema = async () => {
  const MIGRATION_KEY = '2026-07-01_packaging_percentage_order_breakdown_v2_compat';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  if (!(await columnExists('settings', 'packaging_rate'))) {
    if (await columnExists('settings', 'packaging_cost')) {
      await dbExecute('ALTER TABLE settings ADD COLUMN packaging_rate DECIMAL(5,2) NOT NULL DEFAULT 0');
      await dbExecute('UPDATE settings SET packaging_rate = packaging_cost');
    } else if (await columnExists('settings', 'tax_rate')) {
      await dbExecute('ALTER TABLE settings ADD COLUMN packaging_rate DECIMAL(5,2) NOT NULL DEFAULT 0');
      await dbExecute('UPDATE settings SET packaging_rate = tax_rate');
    } else {
      await dbExecute('ALTER TABLE settings ADD COLUMN packaging_rate DECIMAL(5,2) NOT NULL DEFAULT 0');
    }
  }
  if (!(await columnExists('settings', 'tax_rate'))) {
    await dbExecute('ALTER TABLE settings ADD COLUMN tax_rate DECIMAL(5,2) NOT NULL DEFAULT 0');
    await dbExecute('UPDATE settings SET tax_rate = packaging_rate');
  }
  const settingsToggleColumns = [
    ['cod_enabled', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['upi_enabled', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['card_enabled', 'TINYINT(1) NOT NULL DEFAULT 1'],
  ] as const;
  for (const [column, definition] of settingsToggleColumns) {
    if (!(await columnExists('settings', column))) {
      await dbExecute(`ALTER TABLE settings ADD COLUMN ${column} ${definition}`);
    }
  }

  const orderColumns = [
    ['items_subtotal', 'DECIMAL(10,2) NULL AFTER items'],
    ['packaging_amount', 'DECIMAL(10,2) NULL AFTER items_subtotal'],
    ['packaging_rate', 'DECIMAL(5,2) NULL AFTER packaging_amount'],
    ['shipping_amount', 'DECIMAL(10,2) NULL AFTER packaging_rate'],
  ] as const;
  for (const [column, definition] of orderColumns) {
    if (!(await columnExists('orders', column))) {
      await dbExecute(`ALTER TABLE orders ADD COLUMN ${column} ${definition}`);
    }
  }

  await setMigrationDone(MIGRATION_KEY);
};

const ensureOrderCodSchema = async () => {
  const MIGRATION_KEY = '2026-07-23_order_cod_breakdown';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  const orderColumns = [
    ['cod_amount', 'DECIMAL(10,2) NULL AFTER shipping_amount'],
    ['cod_available', 'TINYINT(1) NULL AFTER cod_amount'],
    ['cod_pincode', 'VARCHAR(10) NULL AFTER cod_available'],
    ['cod_message', 'TEXT NULL AFTER cod_pincode'],
  ] as const;
  for (const [column, definition] of orderColumns) {
    if (!(await columnExists('orders', column))) {
      await dbExecute(`ALTER TABLE orders ADD COLUMN ${column} ${definition}`);
    }
  }

  await setMigrationDone(MIGRATION_KEY);
};

const ensurePhaseZeroCommerceSchema = async () => {
  const MIGRATION_KEY = '2026-08-25_phase_zero_commerce_integrity';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  if (!(await columnExists('settings', 'cod_fee'))) {
    await dbExecute('ALTER TABLE settings ADD COLUMN cod_fee DECIMAL(10,2) NOT NULL DEFAULT 40 AFTER cod_enabled');
  }

  const productColumns = [
    ['stock_quantity', 'INT NULL AFTER in_stock'],
    ['reserved_quantity', 'INT NOT NULL DEFAULT 0 AFTER stock_quantity'],
    ['low_stock_threshold', 'INT NOT NULL DEFAULT 3 AFTER reserved_quantity'],
    ['sku', 'VARCHAR(120) NULL AFTER slug'],
    ['cod_enabled', 'TINYINT(1) NULL AFTER in_stock'],
  ] as const;
  for (const [column, definition] of productColumns) {
    if (!(await columnExists('products', column))) {
      await dbExecute(`ALTER TABLE products ADD COLUMN ${column} ${definition}`);
    }
  }

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS inventory_transactions (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      product_id BIGINT UNSIGNED NOT NULL,
      order_id BIGINT UNSIGNED NULL,
      type ENUM('RESTOCK','RESERVE','RELEASE','SALE','ADJUSTMENT','CANCELLATION','RETURN') NOT NULL,
      quantity INT NOT NULL,
      previous_quantity INT NULL,
      new_quantity INT NULL,
      previous_reserved INT NULL,
      new_reserved INT NULL,
      reason VARCHAR(255) NOT NULL DEFAULT '',
      created_by VARCHAR(120) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_inventory_transactions_product (product_id),
      KEY idx_inventory_transactions_order (order_id),
      CONSTRAINT fk_inventory_transactions_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      CONSTRAINT fk_inventory_transactions_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS checkout_sessions (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      idempotency_key VARCHAR(120) NOT NULL,
      user_id BIGINT UNSIGNED NULL,
      customer_email VARCHAR(255) NOT NULL DEFAULT '',
      cart_hash VARCHAR(64) NOT NULL,
      order_id BIGINT UNSIGNED NULL,
      payment_token VARCHAR(255) NULL,
      amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      status ENUM('active','paid','failed','cancelled','expired') NOT NULL DEFAULT 'active',
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_checkout_sessions_key (idempotency_key),
      KEY idx_checkout_sessions_order (order_id),
      KEY idx_checkout_sessions_token (payment_token),
      KEY idx_checkout_sessions_status_expires (status, expires_at),
      CONSTRAINT fk_checkout_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      CONSTRAINT fk_checkout_sessions_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await setMigrationDone(MIGRATION_KEY);
};

const ensureGlobalInventoryAvailabilitySchema = async () => {
  const MIGRATION_KEY = '2026-12-30_global_inventory_availability_v1';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  const columns = [
    ['manual_stock_override', 'TINYINT(1) NULL AFTER in_stock'],
    ['inventory_updated_at', 'DATETIME NULL AFTER manual_stock_override'],
    ['inventory_updated_by', 'VARCHAR(120) NULL AFTER inventory_updated_at'],
  ] as const;
  for (const [column, definition] of columns) {
    if (!(await columnExists('products', column))) {
      await dbExecute(`ALTER TABLE products ADD COLUMN ${column}`);
    }
  }

  // Keep any legacy admin-disabled state intact while making all future stock
  // changes derive from one nullable manual restriction.
  await dbExecute(
    'UPDATE products SET manual_stock_override = CASE WHEN in_stock = 0 THEN 0 ELSE NULL END, inventory_updated_at = COALESCE(inventory_updated_at, updated_at) WHERE manual_stock_override IS NULL'
  );
  if (!(await indexExists('products', 'idx_products_inventory_availability'))) {
    await dbExecute('CREATE INDEX idx_products_inventory_availability ON products (manual_stock_override, stock_quantity, reserved_quantity)');
  }
  await setMigrationDone(MIGRATION_KEY);
};

const ensureHeroBannerSchema = async () => {
  const MIGRATION_KEY = '2026-12-30_hero_banner_display_modes_v1';
  if (await isMigrationDone(MIGRATION_KEY)) return;
  if (await tableExists('hero_slides')) {
    if (!(await columnExists('hero_slides', 'display_mode'))) {
      await dbExecute("ALTER TABLE hero_slides ADD COLUMN display_mode ENUM('dynamic','image_only') NOT NULL DEFAULT 'dynamic' AFTER overlay");
    }
    if (!(await columnExists('hero_slides', 'text_theme'))) {
      await dbExecute("ALTER TABLE hero_slides ADD COLUMN text_theme ENUM('light','dark') NOT NULL DEFAULT 'light' AFTER display_mode");
    }
  }
  await setMigrationDone(MIGRATION_KEY);
};

const ensureDeliveryCodColumns = async () => {
  const MIGRATION_KEY = '2026-09-02_delivery_partner_cod_rules';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  if (!(await columnExists('products', 'cod_enabled'))) {
    await dbExecute('ALTER TABLE products ADD COLUMN cod_enabled TINYINT(1) NULL AFTER in_stock');
  }
  if (!(await columnExists('categories', 'cod_enabled'))) {
    await dbExecute('ALTER TABLE categories ADD COLUMN cod_enabled TINYINT(1) NOT NULL DEFAULT 0 AFTER product_count');
  }
  await ensureDeliveryServiceSchema();

  await setMigrationDone(MIGRATION_KEY);
};

const ensurePurposeCollectionsSchema = async () => {
  const MIGRATION_KEY = '2026-08-25_phase_one_purpose_collections';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS collections (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      slug VARCHAR(160) NOT NULL,
      name VARCHAR(255) NOT NULL,
      description TEXT NULL,
      purpose_key VARCHAR(120) NULL,
      sort_order INT NOT NULL DEFAULT 0,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_collections_slug (slug),
      KEY idx_collections_active_sort (is_active, sort_order)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS collection_products (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      collection_id BIGINT UNSIGNED NOT NULL,
      product_id BIGINT UNSIGNED NOT NULL,
      sort_order INT NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_collection_products_item (collection_id, product_id),
      KEY idx_collection_products_collection_sort (collection_id, sort_order),
      KEY idx_collection_products_product (product_id),
      CONSTRAINT fk_collection_products_collection FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
      CONSTRAINT fk_collection_products_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await setMigrationDone(MIGRATION_KEY);
};

const ensureCouponSchema = async () => {
  const MIGRATION_KEY = '2026-08-06_coupon_system';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS coupons (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      code VARCHAR(80) NOT NULL,
      title VARCHAR(255) NULL,
      discount_type ENUM('amount','percent') NOT NULL DEFAULT 'amount',
      discount_value DECIMAL(10,2) NOT NULL DEFAULT 0,
      max_discount DECIMAL(10,2) NULL,
      free_shipping TINYINT(1) NOT NULL DEFAULT 0,
      free_packaging TINYINT(1) NOT NULL DEFAULT 0,
      scope_type ENUM('all','product','category') NOT NULL DEFAULT 'all',
      scope_value VARCHAR(255) NULL,
      min_order_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
      usage_limit INT NULL,
      used_count INT NOT NULL DEFAULT 0,
      starts_at DATETIME NULL,
      ends_at DATETIME NULL,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_coupons_code (code),
      KEY idx_coupons_active_code (is_active, code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  const orderColumns = [
    ['coupon_code', 'VARCHAR(80) NULL AFTER cod_message'],
    ['coupon_discount', 'DECIMAL(10,2) NULL AFTER coupon_code'],
    ['coupon_details', 'JSON NULL AFTER coupon_discount'],
  ] as const;
  for (const [column, definition] of orderColumns) {
    if (!(await columnExists('orders', column))) {
      await dbExecute(`ALTER TABLE orders ADD COLUMN ${column} ${definition}`);
    }
  }

  await setMigrationDone(MIGRATION_KEY);
};

const ensureEmailFollowupSchema = async () => {
  const MIGRATION_KEY = '2026-11-02_email_cart_followups_and_offers';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS email_contact_preferences (
      email VARCHAR(255) NOT NULL,
      user_id BIGINT UNSIGNED NULL,
      customer_name VARCHAR(255) NOT NULL DEFAULT '',
      cart_reminder_consent TINYINT(1) NOT NULL DEFAULT 0,
      offer_email_consent TINYINT(1) NOT NULL DEFAULT 0,
      whatsapp_followup_consent TINYINT(1) NOT NULL DEFAULT 0,
      cart_reminder_consented_at DATETIME NULL,
      offer_email_consented_at DATETIME NULL,
      whatsapp_followup_consented_at DATETIME NULL,
      consent_source VARCHAR(40) NOT NULL DEFAULT '',
      consent_version VARCHAR(40) NOT NULL DEFAULT '',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (email),
      KEY idx_email_contact_preferences_user (user_id),
      KEY idx_email_contact_preferences_offers (offer_email_consent, email),
      KEY idx_email_contact_preferences_whatsapp (whatsapp_followup_consent, email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS cart_reminder_jobs (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      email VARCHAR(255) NOT NULL,
      user_id BIGINT UNSIGNED NULL,
      customer_name VARCHAR(255) NOT NULL DEFAULT '',
      items JSON NOT NULL,
      items_subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
      activity_at DATETIME NOT NULL,
      due_at DATETIME NOT NULL,
      status ENUM('pending','sending','sent','cancelled','failed','uncertain') NOT NULL DEFAULT 'pending',
      attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
      idempotency_key CHAR(64) NOT NULL,
      last_error VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_cart_reminder_idempotency (idempotency_key),
      KEY idx_cart_reminder_due (status, due_at),
      KEY idx_cart_reminder_email_status (email, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS email_unsubscribe_tokens (
      token_hash CHAR(64) NOT NULL,
      email VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      used_at DATETIME NULL,
      PRIMARY KEY (token_hash),
      KEY idx_email_unsubscribe_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS offer_email_deliveries (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      campaign_key CHAR(64) NOT NULL,
      coupon_id BIGINT UNSIGNED NOT NULL,
      email VARCHAR(255) NOT NULL,
      customer_name VARCHAR(255) NOT NULL DEFAULT '',
      status ENUM('pending','sending','sent','failed','uncertain','cancelled') NOT NULL DEFAULT 'pending',
      attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
      idempotency_key CHAR(64) NOT NULL,
      last_error VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_offer_campaign_recipient (campaign_key, email),
      UNIQUE KEY uq_offer_email_idempotency (idempotency_key),
      KEY idx_offer_email_queue (status, id),
      CONSTRAINT fk_offer_email_coupon FOREIGN KEY (coupon_id) REFERENCES coupons(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await setMigrationDone(MIGRATION_KEY);
};

const ensureFreeShippingThresholdDefault = async () => {
  const MIGRATION_KEY = '2026-07-07_free_shipping_threshold_299';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  await dbExecute(
    'UPDATE settings SET free_shipping_threshold = 299 WHERE free_shipping_threshold IS NULL OR free_shipping_threshold = 0 OR free_shipping_threshold = 499'
  );

  await setMigrationDone(MIGRATION_KEY);
};

const ensurePhase5bAdminSafetySchema = async () => {
  const MIGRATION_KEY = '2026-08-27_phase_5b_admin_safety';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  const archiveTables = ['products', 'categories', 'subcategories', 'blogs', 'coupons', 'collections'] as const;
  for (const table of archiveTables) {
    if (!(await columnExists(table, 'archived_at'))) {
      await dbExecute(`ALTER TABLE ${table} ADD COLUMN archived_at DATETIME NULL`);
    }
    if (!(await columnExists(table, 'archived_by'))) {
      await dbExecute(`ALTER TABLE ${table} ADD COLUMN archived_by VARCHAR(120) NULL`);
    }
    if (!(await columnExists(table, 'archive_reason'))) {
      await dbExecute(`ALTER TABLE ${table} ADD COLUMN archive_reason VARCHAR(255) NULL`);
    }
  }

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS admin_audit_logs (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      admin_id VARCHAR(80) NULL,
      admin_email VARCHAR(255) NULL,
      action VARCHAR(80) NOT NULL,
      entity_type VARCHAR(80) NOT NULL,
      entity_id VARCHAR(120) NOT NULL,
      before_data JSON NULL,
      after_data JSON NULL,
      reason VARCHAR(255) NULL,
      metadata JSON NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_admin_audit_created (created_at),
      KEY idx_admin_audit_action (action),
      KEY idx_admin_audit_entity (entity_type, entity_id),
      KEY idx_admin_audit_admin (admin_email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  const archiveIndexes = [
    ['products', 'idx_products_archived_at'],
    ['categories', 'idx_categories_archived_at'],
    ['blogs', 'idx_blogs_archived_status'],
    ['coupons', 'idx_coupons_archived_active'],
    ['collections', 'idx_collections_archived_active'],
  ] as const;
  for (const [table, indexName] of archiveIndexes) {
    if (await indexExists(table, indexName)) continue;
    if (table === 'blogs') {
      await dbExecute(`CREATE INDEX ${indexName} ON blogs (archived_at, status)`);
    } else if (table === 'coupons') {
      await dbExecute(`CREATE INDEX ${indexName} ON coupons (archived_at, is_active)`);
    } else if (table === 'collections') {
      await dbExecute(`CREATE INDEX ${indexName} ON collections (archived_at, is_active)`);
    } else {
      await dbExecute(`CREATE INDEX ${indexName} ON ${table} (archived_at)`);
    }
  }

  await setMigrationDone(MIGRATION_KEY);
};

const ensurePhase5cReviewsSchema = async () => {
  const MIGRATION_KEY = '2026-08-27_phase_5c_reviews';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS reviews (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      product_id BIGINT UNSIGNED NOT NULL,
      user_id BIGINT UNSIGNED NOT NULL,
      order_id BIGINT UNSIGNED NOT NULL,
      rating TINYINT UNSIGNED NOT NULL,
      title VARCHAR(120) NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      status ENUM('PENDING','APPROVED','REJECTED','HIDDEN') NOT NULL DEFAULT 'PENDING',
      is_verified_purchase TINYINT(1) NOT NULL DEFAULT 1,
      helpful_count INT NOT NULL DEFAULT 0,
      report_count INT NOT NULL DEFAULT 0,
      approved_at DATETIME NULL,
      rejected_at DATETIME NULL,
      hidden_at DATETIME NULL,
      rejection_reason VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_reviews_user_product_order (user_id, product_id, order_id),
      KEY idx_reviews_product_status_created (product_id, status, created_at),
      KEY idx_reviews_user_product (user_id, product_id),
      KEY idx_reviews_status_created (status, created_at),
      KEY idx_reviews_order (order_id),
      CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
      CONSTRAINT fk_reviews_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
      CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
      CONSTRAINT fk_reviews_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await setMigrationDone(MIGRATION_KEY);
};

const ensureOpenModeratedReviewsSchema = async () => {
  const MIGRATION_KEY = '2026-08-29_open_moderated_reviews';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  if (!(await columnIsNullable('reviews', 'user_id'))) {
    await dbExecute('ALTER TABLE reviews MODIFY user_id BIGINT UNSIGNED NULL');
  }
  if (!(await columnIsNullable('reviews', 'order_id'))) {
    await dbExecute('ALTER TABLE reviews MODIFY order_id BIGINT UNSIGNED NULL');
  }
  if (!(await columnExists('reviews', 'reviewer_type'))) {
    await dbExecute("ALTER TABLE reviews ADD COLUMN reviewer_type ENUM('USER','GUEST') NOT NULL DEFAULT 'USER' AFTER is_verified_purchase");
  }
  if (!(await columnExists('reviews', 'guest_name'))) {
    await dbExecute('ALTER TABLE reviews ADD COLUMN guest_name VARCHAR(120) NULL AFTER reviewer_type');
  }
  if (!(await columnExists('reviews', 'guest_email'))) {
    await dbExecute('ALTER TABLE reviews ADD COLUMN guest_email VARCHAR(190) NULL AFTER guest_name');
  }
  if (!(await indexExists('reviews', 'idx_reviews_guest_product_email'))) {
    await dbExecute('CREATE INDEX idx_reviews_guest_product_email ON reviews (product_id, guest_email, status, created_at)');
  }

  await setMigrationDone(MIGRATION_KEY);
};

const ensureCoreTables = async () => {
  await dbExecute(`
    CREATE TABLE IF NOT EXISTS subcategories (
      id INT NOT NULL AUTO_INCREMENT,
      category_id INT NOT NULL,
      name VARCHAR(255) NOT NULL,
      display_order INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY idx_subcategories_category_id (category_id),
      UNIQUE KEY uq_subcategories_category_name (category_id, name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await dbExecute(`
    CREATE TABLE IF NOT EXISTS admins (
      id INT NOT NULL AUTO_INCREMENT,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      password VARCHAR(255) NOT NULL,
      status VARCHAR(50) DEFAULT 'active',
      last_login TIMESTAMP NULL DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_admins_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

const ensureCustomerInterestSchema = async () => {
  await dbExecute(`
    CREATE TABLE IF NOT EXISTS wishlists (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL UNIQUE,
      items JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_wishlists_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

const syncAdminFromEnv = async () => {
  if (String(process.env.ADMIN_SYNC_ON_START || '').toLowerCase() === 'false') return;

  const email = String(process.env.ADMIN_EMAIL || '').trim();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const name = String(process.env.ADMIN_NAME || 'Admin').trim() || 'Admin';
  if (!email || !password) return;

  const hash = await bcrypt.hash(password, 12);
  const existing = await dbQuery<any>('SELECT id FROM admins WHERE LOWER(email) = ? LIMIT 1', [email.toLowerCase()]);
  const forceSingle = String(process.env.ADMIN_FORCE_SINGLE || 'true').toLowerCase() !== 'false';

  if (forceSingle) {
    await dbExecute('UPDATE admins SET status = ? WHERE LOWER(email) <> ?', ['blocked', email.toLowerCase()]);
  }

  if (existing[0]?.id) {
    await dbExecute('UPDATE admins SET name = ?, password = ?, status = ? WHERE id = ?', [name, hash, 'active', existing[0].id]);
  } else {
    await dbExecute('INSERT INTO admins (name, email, password, status) VALUES (?, ?, ?, ?)', [name, email, hash, 'active']);
  }
};

const getCategoryIdByName = async (name: string): Promise<number | null> => {
  const rows = await dbQuery<any>(
    'SELECT id FROM categories WHERE LOWER(TRIM(name)) = ? LIMIT 1',
    [norm(name)]
  );
  const id = rows?.[0]?.id;
  return id ? Number(id) : null;
};

const getOrCreateSubcategory = async (categoryId: number, name: string): Promise<number> => {
  const existing = await dbQuery<any>(
    'SELECT id FROM subcategories WHERE category_id = ? AND LOWER(TRIM(name)) = ? LIMIT 1',
    [categoryId, norm(name)]
  );
  if (existing?.[0]?.id) return Number(existing[0].id);

  const inserted: any = await dbExecute(
    'INSERT INTO subcategories (category_id, name, display_order) VALUES (?, ?, ?)',
    [categoryId, name.trim(), 0]
  );
  return Number(inserted.insertId);
};

const setMigrationDone = async (key: string) => {
  await dbExecute(
    `CREATE TABLE IF NOT EXISTS app_migrations (
      id INT NOT NULL AUTO_INCREMENT,
      migration_key VARCHAR(190) NOT NULL,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_app_migrations_key (migration_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`
  );
  await dbExecute('INSERT IGNORE INTO app_migrations (migration_key) VALUES (?)', [key]);
};

const isMigrationDone = async (key: string) => {
  await dbExecute(
    `CREATE TABLE IF NOT EXISTS app_migrations (
      id INT NOT NULL AUTO_INCREMENT,
      migration_key VARCHAR(190) NOT NULL,
      applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_app_migrations_key (migration_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`
  );
  const rows = await dbQuery<any>('SELECT migration_key FROM app_migrations WHERE migration_key = ? LIMIT 1', [key]);
  return Boolean(rows?.length);
};

const runMigrationBody = async () => {
  await ensureCoreTables();
  await ensureCustomerInterestSchema();
  await syncAdminFromEnv();
  await ensureOrderPricingSchema();
  await ensureOrderCodSchema();
  await ensureCouponSchema();
  await ensureEmailFollowupSchema();
  await ensurePhaseZeroCommerceSchema();
  await ensureGlobalInventoryAvailabilitySchema();
  await ensureHeroBannerSchema();
  await ensureDeliveryCodColumns();
  await ensurePurposeCollectionsSchema();
  await ensureFreeShippingThresholdDefault();
  await ensurePhase5bAdminSafetySchema();
  await ensurePhase5cReviewsSchema();
  await ensureOpenModeratedReviewsSchema();
  await ensureCommerceIntelligenceSchema();
  await ensureShippingLabelsSchema();
  await migratePendingOnlineProcessingOrders();
  await migrateDeityShringarIntoIdolsSubcategory();
};

export const runDataMigrations = async () => {
  // Keep the migration implementation fail-closed even if a future startup
  // path imports and calls it without going through index.ts.
  if (!resolveAutomaticMigrationDecision(process.env).allowed || !isLocalMigrationCliInvocation()) return;
  if (!isDbConnected()) return;
  const identityRows = await dbQuery<any>(
    'SELECT DATABASE() AS database_name, @@hostname AS server_hostname, CAST(@@server_id AS CHAR) AS server_id, CAST(@@port AS CHAR) AS server_port',
  );
  if (!identityRows[0] || !isConfirmedLocalMigrationDatabaseIdentity({
    databaseName: String(process.env.LOCAL_MIGRATION_DB_NAME || ''),
    hostname: String(process.env.LOCAL_MIGRATION_DB_HOSTNAME || ''),
    serverId: String(process.env.LOCAL_MIGRATION_DB_SERVER_ID || ''),
    port: String(process.env.LOCAL_MIGRATION_DB_PORT || ''),
  }, {
    databaseName: identityRows[0].database_name,
    hostname: identityRows[0].server_hostname,
    serverId: identityRows[0].server_id,
    port: identityRows[0].server_port,
  })) {
    throw new Error('Local migration database identity did not match the explicitly confirmed target; no migrations were run');
  }
  await withMigrationDdlPermit(runMigrationBody);
};

const migratePendingOnlineProcessingOrders = async () => {
  const MIGRATION_KEY = '2026-10-13_pending_online_processing_to_pending_payment';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  await dbExecute(`
    UPDATE orders o
       SET o.status = 'pending_payment'
     WHERE o.status = 'processing'
       AND LOWER(COALESCE(o.payment_method, '')) NOT IN ('cod', 'cash on delivery')
       AND NOT EXISTS (
         SELECT 1 FROM payments p
          WHERE p.order_id = o.id
            AND p.status = 'paid'
       )
       AND NOT EXISTS (
         SELECT 1 FROM payment_status ps
          WHERE ps.order_id = o.id
            AND ps.status = 'paid'
       )
  `);

  await setMigrationDone(MIGRATION_KEY);
};

// Converts the "Deity Shringar Collection" category into a subcategory under "Idols & Shringar",
// and moves its products accordingly. Idempotent.
const migrateDeityShringarIntoIdolsSubcategory = async () => {
  const MIGRATION_KEY = '2026-05-23_deity_shringar_as_subcategory_of_idols';
  if (await isMigrationDone(MIGRATION_KEY)) return;

  const parentName = 'Idols & Shringar';
  const childName = 'Deity Shringar Collection';

  const parentId = await getCategoryIdByName(parentName);
  const childCategoryId = await getCategoryIdByName(childName);
  if (!parentId || !childCategoryId) {
    // If the DB doesn't have these categories (yet), skip gracefully.
    return;
  }

  // Ensure subcategory exists under parent.
  const subcategoryId = await getOrCreateSubcategory(parentId, childName);

  // Move products:
  // - any product whose category_id points at the child category, or whose legacy category name matches it
  //   becomes category_id=parentId and subcategory_id=subcategoryId.
  await dbExecute(
    `UPDATE products
     SET category_id = ?, subcategory_id = ?, category = ?
     WHERE category_id = ? OR LOWER(TRIM(category)) = ?`,
    [parentId, subcategoryId, parentName, childCategoryId, norm(childName)]
  );

  // Keep categories.product_count consistent (best-effort).
  try {
    await dbExecute('UPDATE categories SET product_count = (SELECT COUNT(*) FROM products WHERE category_id = categories.id) WHERE id IN (?, ?)', [parentId, childCategoryId]);
  } catch {
    // ignore
  }

  // Remove the old category now that its products are moved (safe: only if no products remain).
  const remaining = await dbQuery<any>(
    'SELECT COUNT(*) AS c FROM products WHERE category_id = ? OR LOWER(TRIM(category)) = ?',
    [childCategoryId, norm(childName)]
  );
  const count = Number(remaining?.[0]?.c ?? 0);
  if (count === 0) {
    await dbExecute('DELETE FROM categories WHERE id = ?', [childCategoryId]);
  }

  await setMigrationDone(MIGRATION_KEY);
};
