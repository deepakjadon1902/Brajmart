"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.triggerRecentGatewayReconciliation = exports.reconcileRecentGatewayPayments = exports.reconcilePayUToken = exports.reconcileRazorpayToken = void 0;
const express_1 = require("express");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const email_1 = require("../lib/email");
const eta_1 = require("../lib/eta");
const dbHelpers_1 = require("../lib/dbHelpers");
const orderVisibility_1 = require("../lib/orderVisibility");
const orderPricing_1 = require("../lib/orderPricing");
const purchaseTracking_1 = require("../lib/purchaseTracking");
const razorpayVerification_1 = require("../lib/razorpayVerification");
const razorpayEnvironment_1 = require("../lib/razorpayEnvironment");
const payu_1 = require("../lib/payu");
const paymentSettlement_1 = require("../lib/paymentSettlement");
const cashfreeSettlement_1 = require("../lib/cashfreeSettlement");
const googlePurchases_1 = require("../lib/googlePurchases");
const router = (0, express_1.Router)();
const mapPaymentRow = (row) => ({
    _id: String(row.id),
    orderId: row.order_id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    method: row.method,
    amount: Number(row.amount),
    status: row.status,
    transactionId: row.transaction_id,
    createdAt: (0, dbHelpers_1.toIsoString)(row.created_at),
    updatedAt: (0, dbHelpers_1.toIsoString)(row.updated_at),
});
const mapPaymentStatusRow = (row) => ({
    token: row.token,
    status: row.status,
    orderId: row.order_id ?? undefined,
    amount: row.amount ?? undefined,
    method: row.method ?? undefined,
    paymentId: row.payment_id ?? undefined,
    failureReason: String(row.status || '') === 'failed' && String(row.method || '').toLowerCase() === 'cashfree'
        ? row.payment_id ? 'provider_failed' : 'expired'
        : undefined,
    createdAt: (0, dbHelpers_1.toIsoString)(row.created_at),
    updatedAt: (0, dbHelpers_1.toIsoString)(row.updated_at),
});
const mapOrderItemForMeta = (item) => {
    const product = item?.product && typeof item.product === 'object' ? item.product : item;
    return {
        productId: product?.productId ?? product?.id ?? product?._id ?? item?.productId ?? item?.id ?? item?._id,
        slug: product?.slug ?? item?.slug,
        name: product?.name ?? item?.name,
        price: Number(product?.price ?? item?.price ?? 0),
        quantity: Math.max(1, Number(item?.quantity ?? product?.quantity ?? 1) || 1),
    };
};
const mapPaymentStatusForClient = async (row) => {
    const base = mapPaymentStatusRow(row);
    if (String(row?.status || '') !== 'paid')
        return base;
    if (!row?.order_id)
        return { ...base, status: 'pending', verificationStatus: 'unverified' };
    const orderData = await getPaymentOrderDetails(row.order_id).catch(() => null);
    const orderRow = orderData?.orderRow;
    const details = orderData?.details;
    if (!orderRow || !details)
        return { ...base, status: 'pending', verificationStatus: 'unverified' };
    if (String(row.method || '').toLowerCase() === 'razorpay') {
        try {
            const amount = Number(orderRow.total);
            if (String(orderRow.payment_method || '').toLowerCase() !== 'razorpay' || Math.round(Number(row.amount) * 100) !== Math.round(amount * 100))
                throw new Error('Payment total mismatch');
            await (0, razorpayVerification_1.verifyCapturedRazorpayPayment)({ orderId: String(row.token), paymentId: String(row.payment_id || ''), amount });
        }
        catch {
            // A historical DB flag alone cannot display a verified payment receipt.
            return { ...base, status: 'pending', verificationStatus: 'unverified' };
        }
        void (0, purchaseTracking_1.sendVerifiedPurchaseForOrder)(orderRow.id, String(row.payment_id), String(row.token));
    }
    const billingAddress = details.billingAddress && typeof details.billingAddress === 'object' ? details.billingAddress : {};
    const shippingAddress = details.shippingAddress && typeof details.shippingAddress === 'object' ? details.shippingAddress : {};
    return {
        ...base,
        orderId: orderRow.id,
        amount: Number(row.amount || orderRow.total || 0),
        method: row.method || orderRow.payment_method || base.method,
        paymentId: row.payment_id || base.paymentId,
        customerEmail: orderRow.customer_email || billingAddress.email || shippingAddress.email || undefined,
        customerPhone: billingAddress.mobile || billingAddress.phone || shippingAddress.mobile || shippingAddress.phone || undefined,
        items: Array.isArray(details.items) ? details.items.map(mapOrderItemForMeta) : [],
    };
};
const getAdminPaymentRows = async () => {
    const rows = await (0, db_1.dbQuery)(`SELECT
       CONCAT('payment:', p.id) AS id,
       p.order_id,
       p.customer_name,
       p.customer_email,
       p.method,
       p.amount,
       p.status,
       p.transaction_id,
       CASE
         WHEN p.status = 'failed' AND LOWER(p.method) = 'cashfree' AND p.transaction_id LIKE 'cf_%' THEN 'expired'
         WHEN p.status = 'failed' AND LOWER(p.method) = 'cashfree' THEN 'provider_failed'
         ELSE NULL
       END AS failure_reason,
       p.created_at,
       p.updated_at
     FROM payments p
     WHERE ${(0, orderVisibility_1.finalPaymentWhereSql)('p')}
     UNION ALL
     SELECT
       CONCAT('status:', ps.token) AS id,
       ps.order_id,
       COALESCE(o.customer_name, '') AS customer_name,
       COALESCE(o.customer_email, '') AS customer_email,
       COALESCE(ps.method, o.payment_method, 'Unknown') AS method,
       COALESCE(ps.amount, o.total, 0) AS amount,
       ps.status,
       COALESCE(ps.payment_id, ps.token) AS transaction_id,
       CASE
         WHEN ps.status = 'failed' AND LOWER(COALESCE(ps.method, o.payment_method, '')) = 'cashfree' AND ps.payment_id IS NULL THEN 'expired'
         WHEN ps.status = 'failed' AND LOWER(COALESCE(ps.method, o.payment_method, '')) = 'cashfree' THEN 'provider_failed'
         ELSE NULL
       END AS failure_reason,
       ps.created_at,
       ps.updated_at
     FROM payment_status ps
     LEFT JOIN orders o ON o.id = ps.order_id
     WHERE ps.status IN ('paid', 'failed', 'refunded')
       AND NOT EXISTS (
       SELECT 1
       FROM payments p
       WHERE p.order_id = ps.order_id
          OR p.transaction_id = ps.token
          OR (ps.payment_id IS NOT NULL AND p.transaction_id = ps.payment_id)
       LIMIT 1
     )
     ORDER BY created_at DESC`);
    return rows.map((row) => ({
        _id: String(row.id),
        orderId: row.order_id,
        customerName: row.customer_name,
        customerEmail: row.customer_email,
        method: row.method,
        amount: Number(row.amount),
        status: row.status,
        transactionId: row.transaction_id,
        failureReason: row.failure_reason || undefined,
        createdAt: (0, dbHelpers_1.toIsoString)(row.created_at),
        updatedAt: (0, dbHelpers_1.toIsoString)(row.updated_at),
    }));
};
const getRazorpayConfig = () => {
    return (0, razorpayEnvironment_1.resolveRazorpayCredentials)();
};
const fetchRazorpayJson = async (path) => {
    const { keyId, keySecret } = getRazorpayConfig();
    if (!keyId || !keySecret)
        return null;
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
        headers: { Authorization: `Basic ${auth}` },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok)
        return null;
    return data;
};
const getPaymentOrderDetails = async (orderId) => {
    if (!orderId)
        return null;
    const orderRows = await (0, db_1.dbQuery)('SELECT * FROM orders WHERE id = ? LIMIT 1', [orderId]);
    const orderRow = orderRows[0];
    if (!orderRow)
        return null;
    return {
        orderRow,
        details: {
            items: (0, dbHelpers_1.parseJson)(orderRow.items, []),
            total: Number(orderRow.total),
            itemsSubtotal: orderRow.items_subtotal == null ? undefined : Number(orderRow.items_subtotal),
            shippingAmount: orderRow.shipping_amount == null ? undefined : Number(orderRow.shipping_amount),
            packagingAmount: orderRow.packaging_amount == null ? undefined : Number(orderRow.packaging_amount),
            packagingRate: orderRow.packaging_rate == null ? undefined : Number(orderRow.packaging_rate),
            codAmount: orderRow.cod_amount == null ? undefined : Number(orderRow.cod_amount),
            codAvailable: orderRow.cod_available == null ? undefined : Boolean(Number(orderRow.cod_available)),
            codPincode: orderRow.cod_pincode ?? undefined,
            codMessage: orderRow.cod_message ?? undefined,
            paymentMethod: orderRow.payment_method,
            shippingAddress: (0, dbHelpers_1.parseJson)(orderRow.shipping_address, {}),
            billingAddress: (0, dbHelpers_1.parseJson)(orderRow.billing_address, {}),
        },
    };
};
const hasPaidSettlement = async (orderId) => {
    if (!orderId)
        return false;
    const rows = await (0, db_1.dbQuery)(`SELECT 1
     FROM payments p
     WHERE p.order_id = ? AND p.status = 'paid'
     UNION ALL
     SELECT 1
     FROM payment_status ps
     WHERE ps.order_id = ? AND ps.status = 'paid'
     LIMIT 1`, [orderId, orderId]);
    return rows.length > 0;
};
const applyRazorpayStatus = async (params) => {
    const rows = await (0, db_1.dbQuery)('SELECT * FROM payment_status WHERE token = ? LIMIT 1', [params.token]);
    const current = rows[0];
    if (!current)
        return null;
    if (params.status === 'paid') {
        const orderData = await getPaymentOrderDetails(current.order_id);
        if (String(current.method || '').toLowerCase() !== 'razorpay'
            || String(orderData?.orderRow?.payment_method || '').toLowerCase() !== 'razorpay') {
            throw new Error('Payment must belong to a Razorpay checkout');
        }
        const total = Number(orderData?.orderRow?.total);
        if (!Number.isFinite(total) || Math.round(total * 100) !== Math.round(Number(current.amount) * 100)) {
            throw new Error('Razorpay payment amount does not match the stored order total');
        }
        await (0, razorpayVerification_1.verifyCapturedRazorpayPayment)({ orderId: params.token, paymentId: params.paymentId || '', amount: total });
    }
    if (String(current.status) === 'paid' && params.status === 'failed')
        return current;
    if (String(current.status) === params.status)
        return current;
    const orderId = current.order_id ?? null;
    if (params.status === 'failed' && await hasPaidSettlement(orderId)) {
        await (0, db_1.dbExecute)('UPDATE payment_status SET status = ?, updated_at = NOW() WHERE token = ?', ['paid', params.token]);
        const refreshed = await (0, db_1.dbQuery)('SELECT * FROM payment_status WHERE token = ? LIMIT 1', [params.token]);
        return refreshed[0] || current;
    }
    const paymentRows = orderId
        ? await (0, db_1.dbQuery)(`SELECT *
       FROM payments
       WHERE order_id = ?
       ORDER BY (status = 'paid') DESC, id DESC
       LIMIT 1`, [orderId])
        : [];
    let paymentRow = paymentRows[0];
    const transactionId = params.paymentId || paymentRow?.transaction_id || params.token;
    await (0, db_1.dbExecute)('UPDATE payment_status SET status = ?, payment_id = ?, updated_at = NOW() WHERE token = ?', [params.status, transactionId, params.token]);
    if (paymentRow) {
        await (0, db_1.dbExecute)('UPDATE payments SET status = ?, transaction_id = ?, updated_at = NOW() WHERE id = ?', [params.status, transactionId, paymentRow.id]);
        const refreshedPayments = await (0, db_1.dbQuery)('SELECT * FROM payments WHERE id = ? LIMIT 1', [paymentRow.id]);
        paymentRow = refreshedPayments[0] || paymentRow;
    }
    let orderData = null;
    if (orderId) {
        orderData = await getPaymentOrderDetails(orderId);
        if (orderData?.orderRow) {
            const orderStatus = params.status === 'paid' ? 'confirmed' : 'cancelled';
            const history = (0, dbHelpers_1.parseJson)(orderData.orderRow.status_history, []);
            if (!history.some((entry) => String(entry.note || '') === params.note)) {
                history.push({ status: orderStatus, date: new Date().toISOString(), note: params.note });
            }
            await (0, db_1.dbExecute)('UPDATE orders SET status = ?, status_history = ?, updated_at = NOW() WHERE id = ?', [orderStatus, JSON.stringify(history), orderId]);
            orderData = await getPaymentOrderDetails(orderId);
        }
    }
    if (!paymentRow && orderData?.orderRow) {
        const inserted = await (0, db_1.dbExecute)('INSERT INTO payments (order_id, customer_name, customer_email, method, amount, status, transaction_id) VALUES (?, ?, ?, ?, ?, ?, ?)', [
            orderId,
            orderData.orderRow.customer_name || '',
            orderData.orderRow.customer_email || '',
            current.method || orderData.orderRow.payment_method || 'Razorpay',
            Number(current.amount || orderData.orderRow.total || 0),
            params.status,
            transactionId,
        ]);
        const refreshedPayments = await (0, db_1.dbQuery)('SELECT * FROM payments WHERE id = ? LIMIT 1', [inserted.insertId]);
        paymentRow = refreshedPayments[0] || null;
    }
    try {
        const { min, max } = await (0, eta_1.getEtaConfig)();
        const etaText = (0, eta_1.getEtaText)(min, max);
        const details = orderData?.details || undefined;
        const customerEmail = paymentRow?.customer_email || orderData?.orderRow?.customer_email;
        const amount = Number(current.amount || paymentRow?.amount || orderData?.orderRow?.total || 0);
        if (customerEmail) {
            if (params.status === 'paid') {
                if (orderData?.orderRow) {
                    (0, email_1.sendOrderConfirmation)(customerEmail, {
                        orderId: String(orderId),
                        total: Number(orderData.orderRow.total || amount),
                        itemsCount: details?.items?.length || 0,
                        eta: etaText,
                        ...details,
                    }).catch(() => { });
                }
                (0, email_1.sendPaymentReceipt)(customerEmail, { orderId: String(orderId), amount, paymentId: transactionId, eta: etaText, details })
                    .catch((err) => console.error('Payment invoice email failed', { orderId: String(orderId), message: err?.message || err }));
            }
            else {
                (0, email_1.sendPaymentFailed)(customerEmail, { orderId: String(orderId), amount, paymentId: transactionId, eta: etaText, details }).catch(() => { });
            }
        }
        (0, email_1.sendAdminPaymentNotice)({
            status: params.status,
            orderId: orderId ? String(orderId) : 'N/A',
            amount,
            paymentId: transactionId,
            method: current.method || paymentRow?.method || 'Razorpay',
            customerEmail,
        }).catch(() => { });
        if (params.status === 'paid' && orderId) {
            if (orderData?.orderRow?.coupon_code) {
                (0, orderPricing_1.markCouponUsed)(orderData.orderRow.coupon_code).catch(() => { });
            }
            (0, purchaseTracking_1.sendVerifiedPurchaseForOrder)(orderId, transactionId, params.token).catch((err) => {
                console.error('Meta verified Purchase event failed:', err);
            });
        }
    }
    catch {
        // ignore email failures during reconciliation
    }
    const refreshed = await (0, db_1.dbQuery)('SELECT * FROM payment_status WHERE token = ? LIMIT 1', [params.token]);
    return refreshed[0] || current;
};
const reconcileRazorpayToken = async (token) => {
    if (!token || !(0, db_1.isDbConnected)())
        return null;
    const rows = await (0, db_1.dbQuery)('SELECT * FROM payment_status WHERE token = ? LIMIT 1', [token]);
    const current = rows[0];
    if (!current || String(current.status) === 'paid' || String(current.method || '') !== 'Razorpay')
        return current || null;
    let capturedPayment = null;
    let failedPayment = null;
    if (token.startsWith('order_')) {
        const orderPayments = await fetchRazorpayJson(`/orders/${encodeURIComponent(token)}/payments`);
        const items = Array.isArray(orderPayments?.items) ? orderPayments.items : [];
        capturedPayment = items.find((p) => (0, razorpayVerification_1.isCapturedRazorpayPayment)(p, { orderId: token, paymentId: String(p?.id || ''), amount: Number(current.amount) })) || null;
        failedPayment = items.find((p) => String(p?.status || '').toLowerCase() === 'failed') || null;
    }
    if (capturedPayment) {
        return applyRazorpayStatus({
            token,
            status: 'paid',
            paymentId: capturedPayment?.id ? String(capturedPayment.id) : undefined,
            note: 'Payment reconciled from Razorpay API',
        });
    }
    if (failedPayment) {
        return applyRazorpayStatus({
            token,
            status: 'failed',
            paymentId: failedPayment?.id ? String(failedPayment.id) : undefined,
            note: 'Payment failure reconciled from Razorpay API',
        });
    }
    return current;
};
exports.reconcileRazorpayToken = reconcileRazorpayToken;
const reconcilePayUToken = async (token) => {
    if (!token || !(0, db_1.isDbConnected)())
        return null;
    const rows = await (0, db_1.dbQuery)('SELECT * FROM payment_status WHERE token = ? LIMIT 1', [token]);
    const current = rows[0];
    if (!current || String(current.status) === 'paid' || String(current.method || '').toLowerCase() !== 'payu')
        return current || null;
    const verified = await (0, payu_1.verifyPayUTransaction)(token, Number(current.amount));
    if (!verified.captured)
        return current;
    return (0, paymentSettlement_1.updateOrderForPayment)({
        token,
        paymentId: verified.paymentId || String(current.payment_id || token),
        status: 'paid',
        note: 'Payment reconciled through PayU Verify Payment API',
        provider: 'PayU',
    });
};
exports.reconcilePayUToken = reconcilePayUToken;
const reconcileRecentGatewayPayments = async (limit = 50) => {
    if (!(0, db_1.isDbConnected)())
        return 0;
    let reconciled = 0;
    const safeLimit = Math.max(1, Math.min(100, Math.round(Number(limit) || 50)));
    const razorpayRows = await (0, db_1.dbQuery)(`SELECT token, status
       FROM payment_status
      WHERE status IN ('pending', 'failed')
        AND method = 'Razorpay'
      ORDER BY updated_at DESC
      LIMIT ${safeLimit}`);
    for (const row of razorpayRows) {
        const token = String(row?.token || '').trim();
        if (!token)
            continue;
        try {
            const beforeRows = await (0, db_1.dbQuery)('SELECT status FROM payment_status WHERE token = ? LIMIT 1', [token]);
            const before = String(beforeRows?.[0]?.status || '');
            const after = await (0, exports.reconcileRazorpayToken)(token);
            const afterStatus = String(after?.status || '');
            if (before !== afterStatus)
                reconciled += 1;
        }
        catch {
            // Keep admin pages responsive even if one gateway lookup fails.
        }
    }
    for (const [method, reconcile] of [
        ['PayU', exports.reconcilePayUToken],
        ['Cashfree', async (token) => (await (0, cashfreeSettlement_1.reconcileCashfreeToken)(token)).row],
    ]) {
        const statusFilter = method === 'Cashfree'
            ? "(status = 'pending' OR (status = 'failed' AND payment_id IS NULL))"
            : "status IN ('pending', 'failed')";
        const rows = await (0, db_1.dbQuery)(`SELECT token, status FROM payment_status
         WHERE method = ? AND ${statusFilter}
        ORDER BY updated_at DESC LIMIT ${safeLimit}`, [method]);
        for (const row of rows) {
            try {
                const after = await reconcile(String(row.token));
                if (after && row.status !== after.status)
                    reconciled += 1;
            }
            catch {
                // Leave the stored status unchanged if the gateway is unreachable.
            }
        }
    }
    return reconciled;
};
exports.reconcileRecentGatewayPayments = reconcileRecentGatewayPayments;
let backgroundReconcilePromise = null;
let lastBackgroundReconcileAt = 0;
const triggerRecentGatewayReconciliation = (limit = 50) => {
    const now = Date.now();
    if (backgroundReconcilePromise || now - lastBackgroundReconcileAt < 15000)
        return;
    lastBackgroundReconcileAt = now;
    backgroundReconcilePromise = (0, exports.reconcileRecentGatewayPayments)(limit)
        .catch(() => 0)
        .finally(() => {
        backgroundReconcilePromise = null;
    });
};
exports.triggerRecentGatewayReconciliation = triggerRecentGatewayReconciliation;
router.get('/', auth_1.auth, auth_1.adminOnly, async (_req, res) => {
    try {
        if (!(0, db_1.isDbConnected)())
            return res.status(503).json({ message: 'Database unavailable' });
        (0, exports.triggerRecentGatewayReconciliation)(50);
        res.json(await getAdminPaymentRows());
    }
    catch (err) {
        res.status(500).json({ message: err.message });
    }
});
router.post('/reconcile', auth_1.auth, auth_1.adminOnly, async (_req, res) => {
    try {
        if (!(0, db_1.isDbConnected)())
            return res.status(503).json({ message: 'Database unavailable' });
        const reconciled = await (0, exports.reconcileRecentGatewayPayments)();
        return res.json({ ok: true, reconciled });
    }
    catch (err) {
        return res.status(500).json({ message: err?.message || 'Failed to reconcile payments' });
    }
});
router.post('/admin/confirm-pending/:orderId', auth_1.auth, auth_1.adminOnly, async (req, res) => {
    try {
        if (!(0, db_1.isDbConnected)())
            return res.status(503).json({ message: 'Database unavailable' });
        const orderId = Number(req.params.orderId);
        if (!Number.isFinite(orderId) || orderId <= 0)
            return res.status(400).json({ message: 'Invalid order ID' });
        const orderData = await getPaymentOrderDetails(orderId);
        if (!orderData?.orderRow)
            return res.status(404).json({ message: 'Order not found' });
        const orderRow = orderData.orderRow;
        if (/^cod$|cash\s*on\s*delivery/i.test(String(orderRow.payment_method || ''))) {
            return res.status(400).json({ message: 'COD orders do not need manual payment confirmation' });
        }
        const statusRows = await (0, db_1.dbQuery)("SELECT * FROM payment_status WHERE order_id = ? ORDER BY updated_at DESC LIMIT 1", [orderId]);
        const statusRow = statusRows[0];
        if (['razorpay', 'payu', 'cashfree'].includes(String(orderRow.payment_method || '').toLowerCase())
            || ['razorpay', 'payu', 'cashfree'].includes(String(statusRow?.method || '').toLowerCase())) {
            return res.status(400).json({ message: 'Gateway orders can only be confirmed by verified payment.' });
        }
        if (statusRow && String(statusRow.status || '') === 'paid') {
            return res.json({ ok: true, orderId, status: 'paid', alreadyConfirmed: true });
        }
        const amount = Number(statusRow?.amount || orderRow.total || 0);
        const transactionId = String(req.body?.transactionId || '').trim()
            || `manual_qr_${orderId}_${Date.now()}`;
        const method = 'Manual QR';
        const note = String(req.body?.note || '').trim() || 'Payment manually confirmed by admin after QR payment';
        const history = (0, dbHelpers_1.parseJson)(orderRow.status_history, []);
        if (!history.some((entry) => String(entry.note || '') === note)) {
            history.push({ status: 'confirmed', date: new Date().toISOString(), note });
        }
        await (0, db_1.dbExecute)('UPDATE orders SET status = ?, payment_method = ?, status_history = ?, updated_at = NOW() WHERE id = ?', ['confirmed', method, JSON.stringify(history), orderId]);
        const paymentRows = await (0, db_1.dbQuery)('SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1', [orderId]);
        const paymentRow = paymentRows[0];
        if (paymentRow) {
            await (0, db_1.dbExecute)('UPDATE payments SET status = ?, method = ?, amount = ?, transaction_id = ?, updated_at = NOW() WHERE id = ?', ['paid', method, amount, transactionId, paymentRow.id]);
        }
        else {
            await (0, db_1.dbExecute)('INSERT INTO payments (order_id, customer_name, customer_email, method, amount, status, transaction_id) VALUES (?, ?, ?, ?, ?, ?, ?)', [orderId, orderRow.customer_name || '', orderRow.customer_email || '', method, amount, 'paid', transactionId]);
        }
        await (0, db_1.dbExecute)('INSERT INTO payment_status (token, status, order_id, amount, method, payment_id) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status), order_id = VALUES(order_id), amount = VALUES(amount), method = VALUES(method), payment_id = VALUES(payment_id), updated_at = NOW()', [statusRow?.token || transactionId, 'paid', orderId, amount, method, transactionId]);
        if (orderRow.coupon_code)
            await (0, orderPricing_1.markCouponUsed)(orderRow.coupon_code);
        const { min, max } = await (0, eta_1.getEtaConfig)();
        const etaText = (0, eta_1.getEtaText)(min, max);
        if (orderRow.customer_email) {
            (0, email_1.sendOrderConfirmation)(orderRow.customer_email, {
                ...orderData.details,
                orderId: String(orderId),
                total: Number(orderRow.total || amount),
                itemsCount: orderData.details.items?.length || 0,
                eta: etaText,
                paymentMethod: method,
            }).catch(() => { });
            (0, email_1.sendPaymentReceipt)(orderRow.customer_email, {
                orderId: String(orderId),
                amount,
                paymentId: transactionId,
                eta: etaText,
                details: { ...orderData.details, paymentMethod: method },
            }).catch((err) => console.error('Payment invoice email failed', { orderId: String(orderId), message: err?.message || err }));
        }
        (0, email_1.sendAdminPaymentNotice)({
            status: 'paid',
            orderId: String(orderId),
            amount,
            paymentId: transactionId,
            method,
            customerEmail: orderRow.customer_email,
        }).catch(() => { });
        return res.json({ ok: true, orderId, status: 'paid', paymentId: transactionId });
    }
    catch (err) {
        return res.status(500).json({ message: err?.message || 'Failed to confirm payment' });
    }
});
router.post('/admin/cod-paid/:orderId', auth_1.auth, auth_1.adminOnly, async (req, res) => {
    try {
        if (!(0, db_1.isDbConnected)())
            return res.status(503).json({ message: 'Database unavailable' });
        const orderId = Number(req.params.orderId);
        if (!Number.isFinite(orderId) || orderId <= 0)
            return res.status(400).json({ message: 'Invalid order ID' });
        const orderData = await getPaymentOrderDetails(orderId);
        if (!orderData?.orderRow)
            return res.status(404).json({ message: 'Order not found' });
        const orderRow = orderData.orderRow;
        if (!/^cod$|cash\s*on\s*delivery/i.test(String(orderRow.payment_method || ''))) {
            return res.status(400).json({ message: 'Only COD orders can be marked as collected here' });
        }
        const paidRows = await (0, db_1.dbQuery)("SELECT * FROM payments WHERE order_id = ? AND status = 'paid' AND LOWER(method) IN ('cod', 'cash on delivery') ORDER BY updated_at DESC LIMIT 1", [orderId]);
        if (paidRows[0]) {
            const paidTransactionId = String(paidRows[0].transaction_id || '');
            void (0, googlePurchases_1.sendVerifiedGooglePurchaseForOrder)(orderId, paidTransactionId, paidTransactionId).catch(() => { });
            return res.json({ ok: true, orderId, status: 'paid', alreadyPaid: true, payment: mapPaymentRow(paidRows[0]) });
        }
        const amount = Number(orderRow.total || 0);
        const transactionId = String(req.body?.transactionId || '').trim() || `cod_${orderId}_${Date.now()}`;
        const method = 'COD';
        const note = String(req.body?.note || '').trim() || 'COD amount collected by delivery partner';
        const history = (0, dbHelpers_1.parseJson)(orderRow.status_history, []);
        if (!history.some((entry) => String(entry.note || '') === note)) {
            history.push({ status: String(orderRow.status || 'confirmed'), date: new Date().toISOString(), note });
        }
        await (0, db_1.dbExecute)('UPDATE orders SET status_history = ?, updated_at = NOW() WHERE id = ?', [JSON.stringify(history), orderId]);
        const paymentRows = await (0, db_1.dbQuery)('SELECT * FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1', [orderId]);
        const paymentRow = paymentRows[0];
        let paymentId = paymentRow?.id;
        if (paymentRow) {
            await (0, db_1.dbExecute)('UPDATE payments SET status = ?, method = ?, amount = ?, transaction_id = ?, updated_at = NOW() WHERE id = ?', ['paid', method, amount, transactionId, paymentRow.id]);
        }
        else {
            const inserted = await (0, db_1.dbExecute)('INSERT INTO payments (order_id, customer_name, customer_email, method, amount, status, transaction_id) VALUES (?, ?, ?, ?, ?, ?, ?)', [orderId, orderRow.customer_name || '', orderRow.customer_email || '', method, amount, 'paid', transactionId]);
            paymentId = inserted.insertId;
        }
        await (0, db_1.dbExecute)('INSERT INTO payment_status (token, status, order_id, amount, method, payment_id) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status), order_id = VALUES(order_id), amount = VALUES(amount), method = VALUES(method), payment_id = VALUES(payment_id), updated_at = NOW()', [transactionId, 'paid', orderId, amount, method, transactionId]);
        const refreshedRows = await (0, db_1.dbQuery)('SELECT * FROM payments WHERE id = ? LIMIT 1', [paymentId]);
        (0, email_1.sendAdminPaymentNotice)({
            status: 'paid',
            orderId: String(orderId),
            amount,
            paymentId: transactionId,
            method,
            customerEmail: orderRow.customer_email,
        }).catch(() => { });
        void (0, googlePurchases_1.sendVerifiedGooglePurchaseForOrder)(orderId, transactionId, transactionId).catch(() => { });
        return res.json({ ok: true, orderId, status: 'paid', paymentId: transactionId, payment: refreshedRows[0] ? mapPaymentRow(refreshedRows[0]) : undefined });
    }
    catch (err) {
        return res.status(500).json({ message: err?.message || 'Failed to mark COD payment as paid' });
    }
});
router.get('/status/:token', async (req, res) => {
    try {
        res.setHeader('Cache-Control', 'private, no-store, max-age=0');
        const token = req.params.token;
        if (!(0, db_1.isDbConnected)())
            return res.status(503).json({ message: 'Database unavailable' });
        const rows = await (0, db_1.dbQuery)('SELECT * FROM payment_status WHERE token = ? LIMIT 1', [token]);
        if (!rows[0])
            return res.status(404).json({ message: 'Payment not found' });
        // Reconcile supported gateways while the customer views the payment status page.
        const current = rows[0];
        if (current.status === 'pending' && current.method === 'Cashfree') {
            try {
                const { row, session } = await (0, cashfreeSettlement_1.reconcileCashfreeToken)(token);
                return res.json({ ...await mapPaymentStatusForClient(row || current), canResume: Boolean(session) });
            }
            catch {
                return res.json(await mapPaymentStatusForClient(current));
            }
        }
        if ((String(current.status) === 'pending' || String(current.status) === 'failed') && String(current.method || '').toLowerCase() === 'payu') {
            try {
                const reconciled = await (0, exports.reconcilePayUToken)(token);
                if (reconciled && String(reconciled.status) !== String(current.status)) {
                    const reconciledRows = await (0, db_1.dbQuery)('SELECT * FROM payment_status WHERE token = ? LIMIT 1', [token]);
                    return res.json(await mapPaymentStatusForClient(reconciledRows[0] || current));
                }
            }
            catch {
                // Keep displaying the current status if PayU is temporarily unreachable.
            }
        }
        if ((String(current.status) === 'pending' || String(current.status) === 'failed') && String(current.method || '') === 'Razorpay') {
            try {
                const reconciled = await (0, exports.reconcileRazorpayToken)(token);
                if (reconciled && String(reconciled.status) !== String(current.status))
                    return res.json(await mapPaymentStatusForClient(reconciled));
            }
            catch {
                // ignore reconciliation errors; fall back to current stored status
            }
        }
        if (String(current.status) === 'paid' && String(current.method || '').toLowerCase() === 'cashfree') {
            void (0, purchaseTracking_1.sendVerifiedPurchaseForOrder)(current.order_id, current.payment_id || undefined, current.token);
        }
        res.json(await mapPaymentStatusForClient(current));
    }
    catch (err) {
        res.status(500).json({ message: err.message });
    }
});
router.post('/', auth_1.auth, async (_req, res) => {
    return res.status(403).json({ message: 'Payments are recorded only by verified gateway callbacks.' });
});
router.put('/:id', auth_1.auth, auth_1.adminOnly, async (req, res) => {
    try {
        if (!(0, db_1.isDbConnected)())
            return res.status(503).json({ message: 'Database unavailable' });
        if (String(req.body?.status || '').toLowerCase() === 'paid') {
            return res.status(400).json({ message: 'Paid status can only be set by verified gateway confirmation.' });
        }
        const { min, max } = await (0, eta_1.getEtaConfig)();
        const etaText = (0, eta_1.getEtaText)(min, max);
        await (0, db_1.dbExecute)("UPDATE payments SET status = ?, updated_at = NOW() WHERE id = ? AND LOWER(method) <> 'cashfree'", [req.body.status, req.params.id]);
        const rows = await (0, db_1.dbQuery)('SELECT * FROM payments WHERE id = ? LIMIT 1', [req.params.id]);
        if (String(rows[0]?.method || '').toLowerCase() === 'cashfree') {
            return res.status(400).json({ message: 'Cashfree payment status is updated by gateway verification.' });
        }
        const payment = rows[0] ? mapPaymentRow(rows[0]) : null;
        if (payment) {
            await (0, db_1.dbExecute)('INSERT INTO payment_status (token, status, order_id, amount, method, payment_id) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status), order_id = VALUES(order_id), amount = VALUES(amount), method = VALUES(method), payment_id = VALUES(payment_id), updated_at = NOW()', [payment.transactionId, payment.status, payment.orderId, payment.amount, payment.method, payment.transactionId]);
        }
        let orderDetails = null;
        if (payment?.orderId) {
            const orderRows = await (0, db_1.dbQuery)('SELECT * FROM orders WHERE id = ? LIMIT 1', [payment.orderId]);
            const orderRow = orderRows[0];
            if (orderRow) {
                orderDetails = {
                    items: (0, dbHelpers_1.parseJson)(orderRow.items, []),
                    total: Number(orderRow.total),
                    itemsSubtotal: orderRow.items_subtotal == null ? undefined : Number(orderRow.items_subtotal),
                    shippingAmount: orderRow.shipping_amount == null ? undefined : Number(orderRow.shipping_amount),
                    packagingAmount: orderRow.packaging_amount == null ? undefined : Number(orderRow.packaging_amount),
                    packagingRate: orderRow.packaging_rate == null ? undefined : Number(orderRow.packaging_rate),
                    codAmount: orderRow.cod_amount == null ? undefined : Number(orderRow.cod_amount),
                    codAvailable: orderRow.cod_available == null ? undefined : Boolean(Number(orderRow.cod_available)),
                    codPincode: orderRow.cod_pincode ?? undefined,
                    codMessage: orderRow.cod_message ?? undefined,
                    paymentMethod: orderRow.payment_method,
                    shippingAddress: (0, dbHelpers_1.parseJson)(orderRow.shipping_address, {}),
                    billingAddress: (0, dbHelpers_1.parseJson)(orderRow.billing_address, {}),
                };
            }
        }
        if (payment && (payment.status === 'paid' || payment.status === 'failed')) {
            if (payment.customerEmail) {
                if (payment.status === 'paid') {
                    (0, email_1.sendPaymentReceipt)(payment.customerEmail, { orderId: String(payment.orderId), amount: payment.amount, paymentId: payment.transactionId, eta: etaText, details: orderDetails })
                        .catch((err) => console.error('Payment invoice email failed', { orderId: String(payment.orderId), message: err?.message || err }));
                }
                else {
                    (0, email_1.sendPaymentFailed)(payment.customerEmail, { orderId: String(payment.orderId), amount: payment.amount, paymentId: payment.transactionId, eta: etaText, details: orderDetails }).catch(() => { });
                }
            }
            (0, email_1.sendAdminPaymentNotice)({
                status: payment.status,
                orderId: String(payment.orderId),
                amount: payment.amount,
                paymentId: payment.transactionId,
                method: payment.method,
                customerEmail: payment.customerEmail,
            }).catch(() => { });
        }
        res.json(payment);
    }
    catch (err) {
        res.status(500).json({ message: err.message });
    }
});
exports.default = router;
