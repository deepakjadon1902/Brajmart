// Read-only production readiness check for the verified Meta Purchase path.
// It never creates tables, reads orders, or sends a Meta event.
const path = require('path');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
dotenv.config();

const EXPECTED_PIXEL_ID = '1824114108557446';
const EXPECTED_API_VERSION = 'v25.0';
const requiredColumns = {
  meta_order_contexts: ['order_id', 'client_user_agent', 'fbp', 'fbc', 'event_source_url', 'external_id'],
  meta_conversion_events: ['event_id', 'event_name', 'order_id', 'status', 'attempts', 'response'],
};

const failures = [];
if (String(process.env.META_PIXEL_ID || '').trim() !== EXPECTED_PIXEL_ID) failures.push('META_PIXEL_ID must be 1824114108557446');
if (!String(process.env.META_CONVERSIONS_API_TOKEN || '').trim()) failures.push('META_CONVERSIONS_API_TOKEN is missing');
if (String(process.env.META_CONVERSIONS_API_VERSION || '').trim() !== EXPECTED_API_VERSION) failures.push('META_CONVERSIONS_API_VERSION must be v25.0');
if (String(process.env.NODE_ENV || '').trim().toLowerCase() === 'production' && String(process.env.META_TEST_EVENT_CODE || '').trim()) {
  failures.push('META_TEST_EVENT_CODE must be empty in production');
}

(async () => {
  if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_NAME) {
    failures.push('DB_HOST, DB_USER and DB_NAME are required for the schema check');
  } else {
    try {
      const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME,
        port: Number(process.env.DB_PORT || 3306),
        connectTimeout: 10_000,
      });
      const [rows] = await connection.query(
        `SELECT table_name, column_name
           FROM information_schema.columns
          WHERE table_schema = DATABASE()
            AND table_name IN (${Object.keys(requiredColumns).map(() => '?').join(', ')})`,
        Object.keys(requiredColumns),
      );
      await connection.end();
      const found = new Map();
      for (const row of rows) {
        const table = String(row.TABLE_NAME || row.table_name);
        const column = String(row.COLUMN_NAME || row.column_name);
        if (!found.has(table)) found.set(table, new Set());
        found.get(table).add(column);
      }
      for (const [table, columns] of Object.entries(requiredColumns)) {
        const present = found.get(table) || new Set();
        const missing = columns.filter((column) => !present.has(column));
        if (missing.length) failures.push(`${table} is missing: ${missing.join(', ')}`);
      }
    } catch (error) {
      failures.push(`database schema check failed (${error.code || 'unknown_error'})`);
    }
  }

  if (failures.length) {
    console.error(JSON.stringify({ ok: false, failures }, null, 2));
    process.exitCode = 1;
    return;
  }
  console.log(JSON.stringify({ ok: true, pixelId: EXPECTED_PIXEL_ID, apiVersion: EXPECTED_API_VERSION, tables: Object.keys(requiredColumns) }));
})();
