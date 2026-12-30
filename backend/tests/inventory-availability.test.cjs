const assert = require('node:assert/strict');
const { test } = require('node:test');
const { resolveInventoryAvailability } = require('../src/lib/inventoryAvailability');

test('manual out-of-stock always wins over positive sellable quantity', () => {
  const result = resolveInventoryAvailability({
    stock_quantity: 9,
    reserved_quantity: 0,
    in_stock: 1,
    manual_stock_override: 0,
  });
  assert.equal(result.isPurchasable, false);
  assert.equal(result.status, 'OUT_OF_STOCK');
  assert.equal(result.reason, 'manual_override');
  assert.equal(result.sellableQuantity, 9);
});

test('clearing the manual restriction restores only real sellable inventory', () => {
  const available = resolveInventoryAvailability({
    stock_quantity: 10,
    reserved_quantity: 4,
    in_stock: 1,
    manual_stock_override: null,
  });
  assert.equal(available.isPurchasable, true);
  assert.equal(available.sellableQuantity, 6);

  const empty = resolveInventoryAvailability({
    stock_quantity: 4,
    reserved_quantity: 4,
    in_stock: 0,
    manual_stock_override: null,
  });
  assert.equal(empty.isPurchasable, false);
  assert.equal(empty.status, 'OUT_OF_STOCK');
});

test('unmanaged legacy products continue to use their canonical in_stock value', () => {
  assert.equal(resolveInventoryAvailability({ stock_quantity: null, in_stock: 1 }).isPurchasable, true);
  assert.equal(resolveInventoryAvailability({ stock_quantity: null, in_stock: 0 }).isPurchasable, false);
});

test('archived products cannot be purchased even with stock', () => {
  const result = resolveInventoryAvailability({
    stock_quantity: 8,
    reserved_quantity: 0,
    in_stock: 1,
    archived_at: '2026-12-30T00:00:00.000Z',
  });
  assert.equal(result.isPurchasable, false);
  assert.equal(result.reason, 'archived');
});
