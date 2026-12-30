import type { PoolConnection, ResultSetHeader } from 'mysql2/promise';
import { dbExecute, dbQuery } from './db';
import { boolFromDb } from './dbHelpers';
import { allocatePaise, productTaxFromRow, ProductTax } from './productTax';
import { resolveProductSelection } from './productSelection';
import { getShippingFee } from './shippingFee';
import { resolveInventoryAvailability } from './inventoryAvailability';

export type RawOrderItem = {
  productId?: string | number;
  id?: string | number;
  _id?: string | number;
  quantity?: number | string;
  selectedSize?: string;
  selectedPieces?: string | number;
  selectedAttributes?: Record<string, string>;
  selections?: Record<string, string>;
};

export type PricedOrderItem = Partial<ProductTax> & {
  productId: string;
  sku: string;
  slug: string;
  name: string;
  image: string;
  category: string;
  categoryId?: number | null;
  quantity: number;
  price: number;
  selectedSize?: string;
  selectedPieces?: string | number;
  selectedAttributes?: Record<string, string>;
  selections?: Record<string, string>;
};

type SettingsRow = {
  free_shipping_threshold?: any;
  shipping_fee?: any;
  packaging_rate?: any;
  tax_rate?: any;
  min_order_amount?: any;
  max_order_quantity?: any;
  cod_enabled?: any;
  cod_fee?: any;
};

const asInt = (value: any) => {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  const i = Math.floor(n);
  return i;
};

export const getCheckoutSettings = async () => {
  const rows = await dbQuery<SettingsRow>('SELECT free_shipping_threshold, shipping_fee, packaging_rate, tax_rate, min_order_amount, max_order_quantity, cod_enabled, cod_fee FROM settings LIMIT 1');
  const row = rows?.[0] || ({} as SettingsRow);
  return {
    freeShippingThreshold: Number(row.free_shipping_threshold ?? 299) || 299,
    shippingFee: getShippingFee(row.shipping_fee),
    // tax_rate remains the rollout-compatible source while older backend instances exist.
    packagingRate: Number(row.tax_rate ?? row.packaging_rate ?? 0) || 0,
    minOrderAmount: Number(row.min_order_amount ?? 0) || 0,
    maxOrderQuantity: Number(row.max_order_quantity ?? 0) || 0,
    codEnabled: boolFromDb(row.cod_enabled ?? 1),
    codFee: Math.max(0, Number(row.cod_fee ?? 40) || 0),
  };
};

export const computeTotals = (itemsSubtotal: number, settings: { freeShippingThreshold: number; shippingFee: number; packagingRate: number }) => {
  const shipping = itemsSubtotal >= settings.freeShippingThreshold ? 0 : settings.shippingFee;
  const packaging = Math.round(itemsSubtotal * Math.max(0, settings.packagingRate) / 100);
  const total = itemsSubtotal + packaging + shipping;
  return { itemsSubtotal, packaging, shipping, total };
};

const normalizeCouponCode = (value: unknown) => String(value ?? '').trim().toUpperCase().replace(/\s+/g, '');

const STORE_TIME_ZONE = process.env.STORE_TIME_ZONE || 'Asia/Kolkata';

const padDatePart = (value: number) => String(value).padStart(2, '0');

const storeNowDateTime = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: STORE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const byType = new Map(parts.map((part) => [part.type, part.value]));
  return `${byType.get('year')}-${byType.get('month')}-${byType.get('day')} ${byType.get('hour')}:${byType.get('minute')}:${byType.get('second')}`;
};

const couponDateTime = (value: unknown) => {
  if (!value) return null;
  if (value instanceof Date) {
    return `${value.getUTCFullYear()}-${padDatePart(value.getUTCMonth() + 1)}-${padDatePart(value.getUTCDate())} ${padDatePart(value.getUTCHours())}:${padDatePart(value.getUTCMinutes())}:${padDatePart(value.getUTCSeconds())}`;
  }
  const text = String(value).trim();
  const match = text.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  return `${match[1]} ${match[2]}:${match[3] || '00'}`;
};

export const markCouponUsed = async (rawCode: unknown, connection?: PoolConnection) => {
  const code = normalizeCouponCode(rawCode);
  if (!code) return false;
  const sql = 'UPDATE coupons SET used_count = used_count + 1, updated_at = NOW() WHERE code = ? AND (usage_limit IS NULL OR used_count < usage_limit)';
  const result = connection ? (await connection.execute<ResultSetHeader>(sql, [code]))[0] : await dbExecute(sql, [code]);
  return Number(result?.affectedRows || 0) > 0;
};

export const applyCouponToTotals = async (
  rawCode: unknown,
  items: PricedOrderItem[],
  totals: { itemsSubtotal: number; packaging: number; shipping: number; total: number }
) => {
  const code = normalizeCouponCode(rawCode);
  if (!code) {
    return {
      valid: false as const,
      message: 'Enter a coupon code',
      totals,
      coupon: null,
    };
  }

  const rows = await dbQuery<any>('SELECT * FROM coupons WHERE code = ? AND is_active = 1 AND archived_at IS NULL LIMIT 1', [code]);
  const coupon = rows[0];
  if (!coupon) {
    return { valid: false as const, message: 'Invalid or inactive coupon code', totals, coupon: null };
  }

  const now = storeNowDateTime();
  const startsAt = couponDateTime(coupon.starts_at);
  const endsAt = couponDateTime(coupon.ends_at);
  if (startsAt && startsAt > now) {
    return { valid: false as const, message: 'This coupon is not active yet', totals, coupon: null };
  }
  if (endsAt && endsAt < now) {
    return { valid: false as const, message: 'This coupon has expired', totals, coupon: null };
  }
  if (coupon.usage_limit !== null && coupon.usage_limit !== undefined && Number(coupon.used_count || 0) >= Number(coupon.usage_limit)) {
    return { valid: false as const, message: 'This coupon usage limit has been reached', totals, coupon: null };
  }

  const scopeType = String(coupon.scope_type || 'all');
  const scopeValue = String(coupon.scope_value || '');
  const eligibleItems = items.filter((item) => {
    if (scopeType === 'all') return true;
    if (scopeType === 'product') return String(item.productId) === scopeValue;
    if (scopeType === 'category') return String(item.category || '').trim().toLowerCase() === scopeValue.trim().toLowerCase();
    return false;
  });
  if (eligibleItems.length === 0) {
    return { valid: false as const, message: 'Coupon is not applicable to these products', totals, coupon: null };
  }

  const eligibleSubtotal = eligibleItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const minOrderAmount = Number(coupon.min_order_amount || 0);
  if (minOrderAmount > 0 && totals.itemsSubtotal < minOrderAmount) {
    return { valid: false as const, message: `Minimum order amount for this coupon is ${minOrderAmount}`, totals, coupon: null };
  }

  let productDiscount = 0;
  const discountType = String(coupon.discount_type || 'amount');
  const discountValue = Math.max(0, Number(coupon.discount_value || 0));
  if (discountType === 'percent') {
    productDiscount = Math.round(eligibleSubtotal * discountValue / 100);
  } else {
    productDiscount = Math.min(discountValue, eligibleSubtotal);
  }

  const maxDiscount = Number(coupon.max_discount || 0);
  if (maxDiscount > 0) productDiscount = Math.min(productDiscount, maxDiscount);
  productDiscount = Math.min(productDiscount, eligibleSubtotal);

  const freeShipping = Boolean(Number(coupon.free_shipping)) ? totals.shipping : 0;
  const freePackaging = Boolean(Number(coupon.free_packaging)) ? totals.packaging : 0;
  const discountAmount = Math.min(totals.total, productDiscount + freeShipping + freePackaging);
  // Save coupon eligibility with the order; later edits to a coupon must not
  // move its discount between products with different GST rates.
  const itemDiscounts = allocatePaise(Math.round(productDiscount * 100), items.map((item) => eligibleItems.includes(item) ? Math.round(item.price * 100) * item.quantity : 0));
  const nextTotals = {
    ...totals,
    couponDiscount: discountAmount,
    total: Math.max(0, totals.total - discountAmount),
  };
  const description = [
    productDiscount > 0 ? `${discountType === 'percent' ? `${discountValue}%` : `₹${productDiscount}`} off` : '',
    freeShipping > 0 ? 'free shipping' : '',
    freePackaging > 0 ? 'free packaging' : '',
  ].filter(Boolean).join(', ');

  return {
    valid: true as const,
    message: 'Coupon applied',
    totals: nextTotals,
    coupon: {
      id: Number(coupon.id),
      code,
      discountAmount,
      productDiscount,
      itemDiscounts,
      freeShipping,
      freePackaging,
      description: description || 'Coupon benefit applied',
    },
  };
};

export const priceAndValidateOrderItems = async (items: any[]) => {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return { ok: false as const, message: 'Cart is empty' };

  const ids = list
    .map((it: RawOrderItem) => it.productId ?? it.id ?? it._id)
    .map((v) => String(v ?? '').trim())
    .filter(Boolean);

  if (ids.length === 0) return { ok: false as const, message: 'Missing product ids' };

  // De-duplicate ids for query.
  const uniqueIds = Array.from(new Set(ids));
  const placeholders = uniqueIds.map(() => '?').join(',');
  const rows = await dbQuery<any>(
    `SELECT id, sku, products.*
     FROM products
     WHERE id IN (${placeholders}) AND archived_at IS NULL`,
    uniqueIds
  );
  const byId = new Map<string, any>((rows || []).map((r) => [String(r.id), r]));

  const pricedItems: PricedOrderItem[] = [];
  const requestedByProduct = new Map<string, number>();
  let subtotal = 0;

  for (const raw of list as RawOrderItem[]) {
    const rawId = raw.productId ?? raw.id ?? raw._id;
    const productId = String(rawId ?? '').trim();
    if (!productId) return { ok: false as const, message: 'Missing product id for one of the items' };

    const product = byId.get(productId);
    if (!product) return { ok: false as const, message: 'One of the products in your cart no longer exists' };

    const quantity = asInt(raw.quantity ?? 1);
    if (!quantity || quantity <= 0) return { ok: false as const, message: `Invalid quantity for ${product.name}` };

    const selection = resolveProductSelection(product, {
      selectedSize: raw.selectedSize,
      selectedPieces: raw.selectedPieces,
      selectedAttributes: raw.selectedAttributes || raw.selections,
    });
    if (!selection.ok) return { ok: false as const, message: `${product.name}: ${selection.message}` };
    const price = selection.price;

    const availability = resolveInventoryAvailability(product);
    const inStock = availability.isPurchasable;
    if (!inStock) return { ok: false as const, message: `${product.name} is out of stock` };
    const requestedQuantity = (requestedByProduct.get(productId) || 0) + quantity;
    requestedByProduct.set(productId, requestedQuantity);
    if (product.stock_quantity !== null && product.stock_quantity !== undefined) {
      const stockQuantity = asInt(product.stock_quantity);
      const reservedQuantity = asInt(product.reserved_quantity ?? 0) || 0;
      const availableStock = Math.max(0, (stockQuantity || 0) - reservedQuantity);
      if (availableStock < requestedQuantity) {
        return { ok: false as const, message: `Only ${availableStock} available for ${product.name}` };
      }
    }

    subtotal += quantity * price;

    pricedItems.push({
      ...productTaxFromRow(product),
      productId,
      sku: selection.sku,
      slug: String(product.slug || ''),
      name: String(product.name || ''),
      image: String(product.image || ''),
      category: String(product.category || ''),
      categoryId: product.category_id == null ? null : Number(product.category_id),
      quantity,
      price,
      selectedSize: selection.selectedSize,
      selectedPieces: selection.selectedPieces,
      selectedAttributes: selection.selectedAttributes,
      selections: raw.selections,
    });
  }

  return { ok: true as const, items: pricedItems, itemsSubtotal: subtotal };
};

export const isPrasadamItem = (item: { name?: unknown; category?: unknown; slug?: unknown }) => {
  const text = `${item.category || ''} ${item.name || ''} ${item.slug || ''}`.toLowerCase();
  return /\bprasadam\b|\bprasad\b/.test(text);
};

export const hasPrasadamItems = (items: Array<{ name?: unknown; category?: unknown; slug?: unknown }>) =>
  Array.isArray(items) && items.some(isPrasadamItem);
