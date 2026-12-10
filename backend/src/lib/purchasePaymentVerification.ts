import { cashfreeAmountMatches, checkCashfreePayment, isCashfreeToken } from './cashfree';
import { dbQuery } from './db';

const clean = (value: unknown) => String(value ?? '').trim();

export const getPaidGatewayRows = (orderId: string, method: 'cashfree' | 'cod') => {
  const methodAliases = method === 'cod' ? ['cod', 'cash on delivery'] : [method];
  const placeholders = methodAliases.map(() => '?').join(', ');
  return dbQuery(
    `SELECT ps.token, ps.payment_id, ps.amount, ps.updated_at AS status_updated_at,
            p.transaction_id, p.amount AS payment_amount, p.updated_at AS payment_updated_at
       FROM payment_status ps
       INNER JOIN payments p ON p.order_id = ps.order_id
        AND p.transaction_id = ps.payment_id
        AND p.status = 'paid'
        AND LOWER(COALESCE(p.method, '')) IN (${placeholders})
      WHERE ps.order_id = ?
        AND ps.status = 'paid'
        AND LOWER(COALESCE(ps.method, '')) IN (${placeholders})
      ORDER BY COALESCE(p.updated_at, ps.updated_at) DESC
      LIMIT 10`,
    [...methodAliases, orderId, ...methodAliases]
  );
};

export const verifyCashfreePurchase = async (
  order: { id: string | number; total: unknown; status?: unknown },
  paymentId?: string,
  statusToken?: string,
) => {
  if (['pending_payment', 'cancelled', 'canceled', 'failed'].includes(clean(order.status).toLowerCase())) {
    return { ok: false as const, reason: 'cashfree_order_not_confirmed' };
  }

  const total = Number(order.total);
  const rows = await getPaidGatewayRows(String(order.id), 'cashfree');
  const paidRow = rows.find((row) => {
    const token = clean(row.token);
    const storedPaymentId = clean(row.payment_id);
    return isCashfreeToken(token)
      && /^\d+$/.test(storedPaymentId)
      && clean(row.transaction_id) === storedPaymentId
      && cashfreeAmountMatches(row.amount, total)
      && cashfreeAmountMatches(row.payment_amount, total)
      && (!paymentId || clean(paymentId) === storedPaymentId)
      && (!statusToken || clean(statusToken) === token);
  });
  if (!paidRow) return { ok: false as const, reason: 'cashfree_payment_not_confirmed' };

  try {
    const gateway = await checkCashfreePayment(clean(paidRow.token), total, { liveOnly: true });
    if (gateway.status !== 'paid' || gateway.paymentId !== clean(paidRow.payment_id)) {
      return { ok: false as const, reason: 'cashfree_gateway_not_paid' };
    }
  } catch {
    return { ok: false as const, reason: 'cashfree_verification_failed' };
  }
  const verifiedAt = new Date(paidRow.payment_updated_at || paidRow.status_updated_at || '');
  return Number.isFinite(verifiedAt.getTime()) && verifiedAt.getTime() <= Date.now() + 300_000
    ? { ok: true as const, verifiedAt }
    : { ok: false as const, reason: 'cashfree_payment_time_invalid' };
};
