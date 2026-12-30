/**
 * Canonical inventory availability rules shared by catalog, cart, checkout,
 * recommendations and order reservation paths.
 *
 * `manual_stock_override` is intentionally nullable:
 *   NULL = derive from sellable quantity / legacy unmanaged stock
 *   0    = administrator has explicitly disabled purchasing
 */
export type InventoryAvailabilityRow = {
  stock_quantity?: unknown;
  reserved_quantity?: unknown;
  in_stock?: unknown;
  manual_stock_override?: unknown;
  archived_at?: unknown;
  price?: unknown;
};

export type InventoryAvailability = {
  physicalQuantity: number | null;
  reservedQuantity: number;
  sellableQuantity: number | null;
  manuallyOutOfStock: boolean;
  isArchived: boolean;
  isPurchasable: boolean;
  status: 'IN_STOCK' | 'OUT_OF_STOCK' | 'UNMANAGED' | 'INVALID';
  reason: 'manual_override' | 'sellable_quantity' | 'legacy_unmanaged' | 'archived' | 'invalid';
};

const finiteInt = (value: unknown, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.floor(parsed) : fallback;
};

export const resolveInventoryAvailability = (row: InventoryAvailabilityRow): InventoryAvailability => {
  const physicalQuantity = row.stock_quantity === null || row.stock_quantity === undefined || row.stock_quantity === ''
    ? null
    : finiteInt(row.stock_quantity);
  const reservedQuantity = Math.max(0, finiteInt(row.reserved_quantity));
  const sellableQuantity = physicalQuantity === null ? null : Math.max(0, physicalQuantity - reservedQuantity);
  const manuallyOutOfStock = row.manual_stock_override !== null
    && row.manual_stock_override !== undefined
    && row.manual_stock_override !== ''
    && Number(row.manual_stock_override) === 0;
  const isArchived = Boolean(row.archived_at);
  const invalid = physicalQuantity !== null
    ? physicalQuantity < 0 || reservedQuantity < 0 || reservedQuantity > physicalQuantity
    : false;

  if (isArchived) {
    return {
      physicalQuantity,
      reservedQuantity,
      sellableQuantity,
      manuallyOutOfStock,
      isArchived,
      isPurchasable: false,
      status: 'OUT_OF_STOCK',
      reason: 'archived',
    };
  }
  if (invalid) {
    return {
      physicalQuantity,
      reservedQuantity,
      sellableQuantity,
      manuallyOutOfStock,
      isArchived,
      isPurchasable: false,
      status: 'INVALID',
      reason: 'invalid',
    };
  }
  if (manuallyOutOfStock) {
    return {
      physicalQuantity,
      reservedQuantity,
      sellableQuantity,
      manuallyOutOfStock,
      isArchived,
      isPurchasable: false,
      status: 'OUT_OF_STOCK',
      reason: 'manual_override',
    };
  }
  if (sellableQuantity === null) {
    const purchasable = Number(row.in_stock) !== 0;
    return {
      physicalQuantity,
      reservedQuantity,
      sellableQuantity,
      manuallyOutOfStock,
      isArchived,
      isPurchasable: purchasable,
      status: purchasable ? 'UNMANAGED' : 'OUT_OF_STOCK',
      reason: 'legacy_unmanaged',
    };
  }
  const purchasable = sellableQuantity > 0;
  return {
    physicalQuantity,
    reservedQuantity,
    sellableQuantity,
    manuallyOutOfStock,
    isArchived,
    isPurchasable: purchasable,
    status: purchasable ? 'IN_STOCK' : 'OUT_OF_STOCK',
    reason: 'sellable_quantity',
  };
};

/** SQL expression used after a stock/reservation mutation. */
export const effectiveInStockSql = `CASE
  WHEN manual_stock_override = 0 THEN 0
  WHEN stock_quantity IS NULL THEN in_stock
  WHEN stock_quantity - COALESCE(reserved_quantity, 0) > 0 THEN 1
  ELSE 0
END`;

export const inventoryStatusFromRow = (row: InventoryAvailabilityRow) => resolveInventoryAvailability(row).status;

