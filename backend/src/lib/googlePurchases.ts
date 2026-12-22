import type { Request } from 'express';
import { dbQuery, isDbConnected, withDbTransaction } from './db';
import { parseJson } from './dbHelpers';
import { cashfreeAmountMatches } from './cashfree';
import { getVerifiedRazorpayPurchase, orderItemId } from '../routes/metaConversions';
import { getPaidGatewayRows, verifyCashfreePurchase } from './purchasePaymentVerification';
import { lockActiveGoogleConsentGrant, lockActiveGoogleConsentGrantById, readGoogleConsentToken, revokeGoogleConsentGrant } from './googleConsent';

const clean = (value: unknown) => String(value ?? '').trim();
const config = () => ({ measurementId: clean(process.env.GA4_MEASUREMENT_ID), secret: clean(process.env.GA4_API_SECRET) });

// External analytics calls are non-blocking for checkout and capped so slow
// GA4 requests cannot consume the whole shared database connection pool.
let activeGoogleSends = 0;
const googleSendWaiters: Array<() => void> = [];
const withGoogleSendSlot = async <T,>(operation: () => Promise<T>): Promise<T> => {
  if (activeGoogleSends >= 2) await new Promise<void>((resolve) => googleSendWaiters.push(resolve));
  activeGoogleSends += 1;
  try { return await operation(); }
  finally {
    activeGoogleSends -= 1;
    googleSendWaiters.shift()?.();
  }
};
export const captureGoogleOrderContext = async (orderId: string | number, value: any, req?: Request) => {
  const { measurementId, secret } = config();
  const context = value?.googleAnalytics;
  if (!isDbConnected() || !secret || !/^G-[A-Z0-9]+$/.test(measurementId) || !/^\d+$/.test(String(orderId)) || !req || !context || context.measurementId !== measurementId) return;
  if (context.analyticsConsent === false) {
    await revokeGoogleConsentGrant(readGoogleConsentToken(req));
    return;
  }
  if (context.analyticsConsent !== true) return;
  if (!/^\d{1,20}\.\d{1,20}$/.test(clean(context.clientId))) return;
  const sessionId = /^\d{1,20}$/.test(clean(context.sessionId)) ? clean(context.sessionId) : null;
  await withDbTransaction(async (connection) => {
    const grantId = await lockActiveGoogleConsentGrant(connection, req);
    if (!grantId) return;
    // First eligible order capture wins. A later grant generation must never
    // re-authorize an order created under an older generation.
    await connection.execute(
      `INSERT IGNORE INTO google_order_contexts (order_id, measurement_id, client_id, session_id, grant_id)
       VALUES (?, ?, ?, ?, ?)`,
      [orderId, measurementId, context.clientId, sessionId, grantId]
    );
  });
};

export const buildGooglePurchaseParams = (order: any) => {
  const source = parseJson<any[]>(order.items, []);
  if (!Array.isArray(source) || !source.length || source.length > 200
    || source.some((item) => !item || typeof item !== 'object' || Array.isArray(item))) return null;
  const items = source.map((item) => {
    const category = clean(item.category || item.product?.category).slice(0, 100);
    const selectedSize = clean(item.selectedSize).slice(0, 64);
    const selectedPieces = clean(item.selectedPieces).slice(0, 32);
    const piecesVariant = selectedPieces
      ? (/^\d+$/.test(selectedPieces) ? `${selectedPieces} pieces` : selectedPieces)
      : '';
    const variant = [selectedSize, piecesVariant].filter(Boolean).join(' / ').slice(0, 128);
    return {
      item_id: orderItemId(item),
      item_name: clean(item.name || item.product?.name).slice(0, 100),
      ...(category ? { item_category: category } : {}),
      ...(variant ? { item_variant: variant } : {}),
      quantity: Number(item.quantity ?? 1),
      price: Number(item.price),
    };
  });
  if (items.some((item) => !item.item_id || !Number.isSafeInteger(item.quantity) || item.quantity <= 0 || !Number.isFinite(item.price) || item.price < 0)) return null;
  const subtotal = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  const coupon = parseJson<any>(order.coupon_details, {}) || {};
  const discount = Math.round(Number(order.coupon_discount ?? coupon.discountAmount ?? 0) * 100);
  const total = Math.round(Number(order.total) * 100);
  if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(subtotal) || subtotal <= 0 || !Number.isSafeInteger(discount) || discount < 0 || discount > subtotal || total < subtotal - discount) return null;
  // GA4 value is merchandise revenue. Keep shipping/fees and captured order_total
  // separate; distribute the saved coupon so item prices agree with that value.
  let remainingDiscount = discount;
  let remainingSubtotal = subtotal;
  const discountedItems = items.map((item) => {
    const lineTotal = Math.round(item.price * 100) * item.quantity;
    const lineDiscount = remainingSubtotal ? Math.floor(remainingDiscount * lineTotal / remainingSubtotal) : 0;
    remainingDiscount -= lineDiscount;
    remainingSubtotal -= lineTotal;
    return { ...item, price: Number(((lineTotal - lineDiscount) / item.quantity / 100).toFixed(6)) };
  });
  const shippingAndFees = total - subtotal + discount;
  return {
    transaction_id: String(order.id), currency: 'INR', value: (subtotal - discount) / 100,
    shipping: shippingAndFees / 100, order_total: total / 100,
    ...(clean(order.coupon_code || coupon.code) ? { coupon: clean(order.coupon_code || coupon.code) } : {}),
    items: discountedItems,
  };
};

const verifyCodPurchase = async (order: any, paymentId?: string, statusToken?: string) => {
  if (['pending_payment', 'cancelled', 'canceled', 'failed'].includes(clean(order.status).toLowerCase())) {
    return { ok: false as const, reason: 'cod_order_not_confirmed' };
  }
  const rows = await getPaidGatewayRows(String(order.id), 'cod');
  const total = Number(order.total);
  const paidRow = rows.find((row) => {
    const token = clean(row.token);
    const storedPaymentId = clean(row.payment_id);
    return token.length > 0
      && storedPaymentId === token
      && clean(row.transaction_id) === storedPaymentId
      && cashfreeAmountMatches(row.amount, total)
      && cashfreeAmountMatches(row.payment_amount, total)
      && (!paymentId || clean(paymentId) === storedPaymentId)
      && (!statusToken || clean(statusToken) === token);
  });
  if (!paidRow) return { ok: false as const, reason: 'cod_collection_not_confirmed' };
  const verifiedAt = new Date(paidRow.payment_updated_at || paidRow.status_updated_at || Date.now());
  return Number.isFinite(verifiedAt.getTime())
    ? { ok: true as const, verifiedAt }
    : { ok: false as const, reason: 'cod_collection_time_invalid' };
};

export const sendVerifiedGooglePurchaseForOrder = async (orderId: string | number, paymentId?: string, statusToken?: string) => {
  const { measurementId, secret } = config();
  if (!secret || !/^G-[A-Z0-9]+$/.test(measurementId)) return { ok: false, skipped: true, reason: 'google_not_configured' };
  if (!isDbConnected() || !/^\d+$/.test(String(orderId))) return { ok: false, skipped: true, reason: 'invalid_order' };
  const orders = await dbQuery<any>('SELECT * FROM orders WHERE id = ? LIMIT 1', [orderId]);
  const order = orders[0];
  if (!order) return { ok: false, skipped: true, reason: 'order_not_found' };
  const params = buildGooglePurchaseParams(order);
  if (!params) return { ok: false, skipped: true, reason: 'invalid_purchase_items' };

  const contexts = await dbQuery<any>('SELECT * FROM google_order_contexts WHERE order_id = ? LIMIT 1', [orderId]);
  const context = contexts[0];
  if (!context || context.measurement_id !== measurementId || !/^\d{1,20}\.\d{1,20}$/.test(clean(context.client_id)) || !/^\d+$/.test(String(context.grant_id || ''))) {
    return { ok: false, skipped: true, reason: 'google_consent_or_client_id_missing' };
  }
  const grantRows = await dbQuery<any>(
    `SELECT grant_id FROM google_analytics_consent_grants
      WHERE grant_id = ? AND status = 'active' AND expires_at > UTC_TIMESTAMP() LIMIT 1`,
    [context.grant_id]
  );
  if (!grantRows[0]) return { ok: false, skipped: true, reason: 'google_consent_or_client_id_missing' };

  const eventKey = `${measurementId}:order:${orderId}`;
  const existingEventRows = await dbQuery<any>(
    `SELECT status, payload, attempts, UNIX_TIMESTAMP(updated_at) AS updated_epoch, grant_id
       FROM google_purchase_events WHERE event_key = ? LIMIT 1`,
    [eventKey]
  );
  const preflightEvent = existingEventRows[0];
  if (preflightEvent) {
    if (String(preflightEvent.grant_id || '') !== String(context.grant_id)) {
      return { ok: false, skipped: true, reason: 'purchase_grant_mismatch' };
    }
    if (preflightEvent.status === 'submitted') return { ok: true, skipped: true, reason: 'duplicate_purchase_event' };
    if (preflightEvent.status === 'cancelled') return { ok: false, skipped: true, reason: 'purchase_consent_revoked' };
    if (preflightEvent.status === 'failed') {
      const updatedAt = Number(preflightEvent.updated_epoch) * 1000;
      const attempts = Math.max(1, Number(preflightEvent.attempts) || 1);
      const retryDelay = Math.min(60 * 60 * 1000, 15 * 1000 * (2 ** Math.min(attempts - 1, 8)));
      if (!Number.isFinite(updatedAt) || updatedAt <= 0 || Date.now() - updatedAt < retryDelay) {
        return { ok: true, skipped: true, reason: 'purchase_retry_backoff' };
      }
    }
    if (preflightEvent.status === 'pending' || preflightEvent.status === 'sending') {
      const updatedAt = Number(preflightEvent.updated_epoch) * 1000;
      if (!Number.isFinite(updatedAt) || updatedAt <= 0 || Date.now() - updatedAt < 2 * 60 * 1000) {
        return { ok: true, skipped: true, reason: 'purchase_already_pending' };
      }
    }
  }

  const method = clean(order.payment_method).toLowerCase();
  let verification: { ok: boolean; reason?: string; verifiedAt?: unknown };
  try {
    if (method === 'razorpay') {
      verification = await getVerifiedRazorpayPurchase({
        order_id: String(orderId), value: Number(order.total), contents: params.items.map((item) => ({ id: item.item_id })),
      }, paymentId, statusToken);
    } else if (method === 'cashfree') {
      verification = await verifyCashfreePurchase(order, paymentId, statusToken);
    } else if (method === 'cod' || method === 'cash on delivery') {
      verification = await verifyCodPurchase(order, paymentId, statusToken);
    } else {
      return { ok: false, skipped: true, reason: 'unsupported_payment_method' };
    }
  } catch {
    return { ok: false, skipped: true, reason: 'payment_verification_failed' };
  }
  if (!verification.ok) return { ok: false, skipped: true, reason: verification.reason };
  const eventTimeValue = verification.verifiedAt ?? Date.now();
  const eventTime = new Date(eventTimeValue as string | Date).getTime();
  if (!Number.isFinite(eventTime) || eventTime < Date.now() - 72 * 60 * 60 * 1000 || eventTime > Date.now() + 300_000) return { ok: false, skipped: true, reason: 'google_event_time_out_of_range' };
  const sessionId = Number(context.session_id);
  const payload = {
    client_id: context.client_id, timestamp_micros: Math.floor(eventTime * 1000),
    // This path is reachable only with an active server-issued grant created
    // by the site's explicit optional marketing-consent action. Reflect that
    // grant in the Measurement Protocol request instead of discarding the
    // consent signal on the server-owned purchase event.
    consent: { ad_user_data: 'GRANTED', ad_personalization: 'GRANTED' },
    events: [{ name: 'purchase', params: { ...params, ...(Number.isSafeInteger(sessionId) && sessionId > 0 ? { session_id: sessionId } : {}), engagement_time_msec: 1 } }],
  };
  return withGoogleSendSlot(() => withDbTransaction(async (connection) => {
    // Consent revocation takes the same row lock. If a request is already in
    // flight, revocation waits for it to finish; after revocation commits no
    // send or retry can start with this grant.
    const activeGrant = await lockActiveGoogleConsentGrantById(connection, context.grant_id);
    if (!activeGrant) return { ok: false, skipped: true, reason: 'google_consent_or_client_id_missing' };

    const [eventRows] = await connection.execute<any[]>(
      `SELECT status, payload, attempts, UNIX_TIMESTAMP(updated_at) AS updated_epoch, grant_id
         FROM google_purchase_events WHERE event_key = ? LIMIT 1 FOR UPDATE`,
      [eventKey]
    );
    const existingEvent = eventRows[0];
    let toSend = payload;

    if (existingEvent) {
      if (String(existingEvent.grant_id || '') !== String(context.grant_id)) {
        return { ok: false, skipped: true, reason: 'purchase_grant_mismatch' };
      }
      if (existingEvent.status === 'submitted') return { ok: true, skipped: true, reason: 'duplicate_purchase_event' };
      if (existingEvent.status === 'cancelled') return { ok: false, skipped: true, reason: 'purchase_consent_revoked' };
      if (existingEvent.status === 'failed') {
        const updatedAt = Number(existingEvent.updated_epoch) * 1000;
        const attempts = Math.max(1, Number(existingEvent.attempts) || 1);
        const retryDelay = Math.min(60 * 60 * 1000, 15 * 1000 * (2 ** Math.min(attempts - 1, 8)));
        if (!Number.isFinite(updatedAt) || updatedAt <= 0 || Date.now() - updatedAt < retryDelay) {
          return { ok: true, skipped: true, reason: 'purchase_retry_backoff' };
        }
      }
      if (existingEvent.status === 'pending' || existingEvent.status === 'sending') {
        const updatedAt = Number(existingEvent.updated_epoch) * 1000;
        if (!Number.isFinite(updatedAt) || updatedAt <= 0 || Date.now() - updatedAt < 2 * 60 * 1000) {
          return { ok: true, skipped: true, reason: 'purchase_already_pending' };
        }
      }
      toSend = parseJson(existingEvent.payload, payload);
      await connection.execute(
        `UPDATE google_purchase_events SET status = 'sending', attempts = attempts + 1,
           last_error = NULL, updated_at = NOW() WHERE event_key = ? AND grant_id = ?`,
        [eventKey, context.grant_id]
      );
    } else {
      await connection.execute(
        `INSERT INTO google_purchase_events (event_key, order_id, grant_id, status, payload)
         VALUES (?, ?, ?, 'sending', ?)`,
        [eventKey, orderId, context.grant_id, JSON.stringify(payload)]
      );
    }

    try {
      const url = new URL('https://www.google-analytics.com/mp/collect');
      url.searchParams.set('measurement_id', measurementId);
      url.searchParams.set('api_secret', secret);
      const response = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(toSend),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error('google_http_error');
      // Measurement Protocol 2xx confirms transport only, not processing.
      await connection.execute(
        `UPDATE google_purchase_events SET status = 'submitted', last_error = NULL, updated_at = NOW()
          WHERE event_key = ? AND grant_id = ?`,
        [eventKey, context.grant_id]
      );
      return { ok: true, submitted: true, transactionId: String(orderId) };
    } catch {
      await connection.execute(
        `UPDATE google_purchase_events SET status = 'failed', last_error = 'google_delivery_failed', updated_at = NOW()
          WHERE event_key = ? AND grant_id = ?`,
        [eventKey, context.grant_id]
      );
      return { ok: false, reason: 'google_delivery_failed' };
    }
  }));
};

export const retryGooglePurchaseDeliveries = async () => {
  const { measurementId, secret } = config();
  if (!isDbConnected() || !secret || !/^G-[A-Z0-9]+$/.test(measurementId)) return;
  const candidates = await dbQuery<{ order_id: string | number }>(
    `SELECT delivery.order_id
       FROM google_purchase_events AS delivery
       JOIN google_order_contexts AS attribution
         ON attribution.order_id = delivery.order_id AND attribution.grant_id = delivery.grant_id
       JOIN google_analytics_consent_grants AS consent ON consent.grant_id = delivery.grant_id
      WHERE attribution.measurement_id = ?
        AND delivery.event_key = CONCAT(attribution.measurement_id, ':order:', delivery.order_id)
        AND consent.status = 'active' AND consent.expires_at > UTC_TIMESTAMP()
        AND delivery.created_at > DATE_SUB(NOW(), INTERVAL 72 HOUR)
        AND (
          (delivery.status = 'failed' AND delivery.updated_at <= TIMESTAMPADD(SECOND,
            -LEAST(3600, 15 * POW(2, LEAST(GREATEST(delivery.attempts - 1, 0), 8))), NOW()))
          OR (delivery.status IN ('pending', 'sending') AND delivery.updated_at <= DATE_SUB(NOW(), INTERVAL 2 MINUTE))
        )
      ORDER BY delivery.updated_at, delivery.event_key
      LIMIT 8`,
    [measurementId],
  );
  for (const { order_id: orderId } of candidates) {
    await sendVerifiedGooglePurchaseForOrder(orderId).catch(() => {
      console.error('Google purchase retry could not be processed.');
    });
  }
};

export const startGooglePurchaseDeliveryRetry = () => {
  const environment = String(process.env.APP_ENV || process.env.NODE_ENV || '').trim().toLowerCase();
  if (environment !== 'production') return;
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await retryGooglePurchaseDeliveries();
    } catch {
      console.error('Google purchase retry scan failed.');
    } finally {
      running = false;
    }
  }, 60_000);
  timer.unref();
};
