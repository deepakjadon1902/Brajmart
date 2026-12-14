const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { afterEach, beforeEach, test } = require('node:test');
const gateway = require('../src/lib/cashfree');
const db = require('../src/lib/db');

const token = 'cf_b4bc5b0d-287c-4ab9-9e78-ae0c4e91f801';
const secret = 'cashfree-test-fixture';
const env = { APP_ENV: 'staging', CASHFREE_ENV: 'sandbox', CASHFREE_APP_ID: 'fixture-app', CASHFREE_SECRET_KEY: secret };
const restore = { ...process.env };
const originalFetch = global.fetch;
const order = { order_id: token, order_amount: 199.99, order_currency: 'INR', order_status: 'PAID', payment_session_id: 'session_fixture' };
const payment = { order_id: token, cf_payment_id: '1876534', payment_amount: 199.99, payment_currency: 'INR', payment_status: 'SUCCESS', is_captured: true };
const webhookBody = JSON.stringify({ type: 'PAYMENT_SUCCESS_WEBHOOK', data: { order: { order_id: token } } });
const timestamp = '1723333333333';
const sign = (body) => crypto.createHmac('sha256', secret).update(timestamp + body).digest('base64');

beforeEach(() => {
  Object.assign(process.env, env);
  delete process.env.BACKEND_URL;
  delete process.env.PUBLIC_BASE_URL;
});
afterEach(() => {
  global.fetch = originalFetch;
  for (const variable of Object.keys(env)) {
    if (restore[variable] === undefined) delete process.env[variable];
    else process.env[variable] = restore[variable];
  }
  if (restore.BACKEND_URL !== undefined) process.env.BACKEND_URL = restore.BACKEND_URL;
  if (restore.PUBLIC_BASE_URL !== undefined) process.env.PUBLIC_BASE_URL = restore.PUBLIC_BASE_URL;
});

test('Cashfree requires matching deployment mode and a public HTTPS production webhook', () => {
  assert.equal(gateway.resolveCashfreeConfig(env).apiUrl, 'https://sandbox.cashfree.com/pg');
  assert.throws(() => gateway.resolveCashfreeConfig({ ...env, APP_ENV: 'production' }), gateway.CashfreeConfigurationError);
  assert.throws(() => gateway.resolveCashfreeConfig({ ...env, APP_ENV: 'production', CASHFREE_ENV: 'production' }), gateway.CashfreeConfigurationError);
  assert.equal(gateway.resolveCashfreeConfig({
    ...env, APP_ENV: 'production', CASHFREE_ENV: 'production', BACKEND_URL: 'https://api.example.invalid',
  }).notifyUrl, 'https://api.example.invalid/api/cashfree/webhook');
});

test('Cashfree sends amount, merchant order ID and a stable idempotency key from the server', async () => {
  global.fetch = async (url, options) => {
    assert.equal(url, 'https://sandbox.cashfree.com/pg/orders');
    assert.equal(options.headers['x-idempotency-key'], token.slice(3));
    assert.equal(options.headers['x-client-secret'], secret);
    const data = JSON.parse(options.body);
    assert.equal(data.order_id, token);
    assert.equal(data.order_amount, 199.99);
    assert.equal(data.order_currency, 'INR');
    assert.ok(data.order_meta.return_url.endsWith('/payment-status/' + token));
    return Response.json({ ...order, order_status: 'ACTIVE' });
  };
  const session = await gateway.createCashfreeSession(gateway.resolveCashfreeConfig(), {
    token, amount: 199.99, expiresAt: Date.now() + 100_000, alreadyPaid: false, created: true,
    customerName: 'Fixture Customer', customerEmail: 'fixture@example.invalid', customerPhone: '9876543210',
  });
  assert.deepEqual(session, { mode: 'sandbox', paymentSessionId: 'session_fixture' });
});

test('Cashfree verifies the exact raw body and rejects malformed signatures', () => {
  assert.equal(gateway.verifyCashfreeSignature(webhookBody, timestamp, sign(webhookBody), secret), true);
  assert.equal(gateway.verifyCashfreeSignature(webhookBody + ' ', timestamp, sign(webhookBody), secret), false);
  assert.equal(gateway.verifyCashfreeSignature(webhookBody, timestamp, 'broken', secret), false);
});

const mockGatewayPayment = (remoteOrder, payments) => {
  global.fetch = async (url) => Response.json(url.endsWith('/payments') ? payments : remoteOrder);
};

test('Cashfree confirms only a captured payment matching the order, currency, and total', async () => {
  mockGatewayPayment(order, [payment]);
  assert.deepEqual(await gateway.checkCashfreePayment(token, 199.99), { status: 'paid', paymentId: '1876534' });
  for (const incorrect of [{ payment_amount: 200 }, { order_id: 'other' }, { payment_currency: 'USD' }, { is_captured: false }]) {
    mockGatewayPayment(order, [{ ...payment, ...incorrect }]);
    assert.equal((await gateway.checkCashfreePayment(token, 199.99)).status, 'pending');
  }
});

test('Cashfree keeps an unsettled attempt pending but expires an inactive unpaid order', async () => {
  const expired = { ...order, order_status: 'EXPIRED' };
  mockGatewayPayment(expired, []);
  assert.deepEqual(await gateway.checkCashfreePayment(token, 199.99), { status: 'failed', expiredWithoutAttempt: true });
  mockGatewayPayment({ ...order, order_status: 'TERMINATED' }, []);
  assert.deepEqual(await gateway.checkCashfreePayment(token, 199.99), { status: 'failed' });
  mockGatewayPayment(expired, [{ ...payment, payment_status: 'PENDING' }]);
  assert.equal((await gateway.checkCashfreePayment(token, 199.99)).status, 'pending');
  mockGatewayPayment(expired, [{ ...payment, payment_status: 'FAILED' }]);
  assert.deepEqual(await gateway.checkCashfreePayment(token, 199.99), { status: 'failed', paymentId: '1876534', providerStatus: 'FAILED' });
  mockGatewayPayment({ ...order, order_status: 'ACTIVE' }, [{ ...payment, payment_status: 'USER_DROPPED' }]);
  assert.equal((await gateway.checkCashfreePayment(token, 199.99)).session.paymentSessionId, 'session_fixture');
});

test('an unattempted Cashfree expiry releases stock once and sends an expiry notice without a payment ID', async (t) => {
  const inventory = require('../src/lib/inventory');
  const notices = require('../src/lib/paymentNotices');
  const settlement = require('../src/lib/cashfreeSettlement');
  const attempt = { token, method: 'Cashfree', order_id: 42, amount: 199.99, status: 'pending' };
  const savedOrder = { id: 42, status: 'pending_payment', payment_method: 'Cashfree', total: 199.99, items: '[]', status_history: '[]' };
  const sent = [];
  let releases = 0;
  t.mock.method(notices, 'sendPaymentOutcomeNotices', async (...args) => { sent.push(args); });
  t.mock.method(inventory, 'releaseInventoryForOrder', async () => { releases++; });
  t.mock.method(db, 'dbQuery', async () => [{ ...attempt }]);
  t.mock.method(db, 'withDbTransaction', async execute => execute({
    query: async sql => [sql.includes('FROM orders') ? [savedOrder] : [attempt]],
    execute: async (sql, values) => {
      if (sql.startsWith('UPDATE payment_status')) [attempt.status, attempt.payment_id] = values;
      if (sql.startsWith('UPDATE orders')) [savedOrder.status, savedOrder.status_history] = values;
    },
  }));
  mockGatewayPayment({ ...order, order_status: 'EXPIRED' }, []);
  await settlement.reconcileCashfreeToken(token);
  await settlement.reconcileCashfreeToken(token);
  assert.equal(attempt.status, 'failed');
  assert.equal(attempt.payment_id, null);
  assert.equal(savedOrder.status, 'cancelled');
  assert.match(savedOrder.status_history, /no payment attempts/);
  assert.equal(releases, 1);
  assert.deepEqual(sent, [[savedOrder, 'expired', '', 'Cashfree', 199.99]]);
});

test('reconciliation backfills a provider ID for an older failed Cashfree attempt', async (t) => {
  const settlement = require('../src/lib/cashfreeSettlement');
  const attempt = { token, method: 'Cashfree', order_id: 42, amount: 199.99, status: 'failed', payment_id: null };
  let transactionId = token;
  t.mock.method(db, 'dbQuery', async () => [{ ...attempt }]);
  t.mock.method(db, 'withDbTransaction', async execute => execute({
    query: async () => [[attempt]],
    execute: async (sql, values) => {
      if (sql.startsWith('UPDATE payment_status')) attempt.payment_id = values[0];
      if (sql.startsWith('UPDATE payments')) transactionId = values[0];
    },
  }));
  mockGatewayPayment({ ...order, order_status: 'EXPIRED' }, [{ ...payment, payment_status: 'FAILED' }]);

  const result = await settlement.reconcileCashfreeToken(token);
  assert.equal(result.row.payment_id, payment.cf_payment_id);
  assert.equal(attempt.payment_id, payment.cf_payment_id);
  assert.equal(transactionId, payment.cf_payment_id);
});

test('checkout expiry emails distinguish no attempt from a decline and omit the private token and delivery ETA', async (t) => {
  const notices = require('../src/lib/paymentNotices');
  const previous = { ...process.env };
  t.after(() => {
    for (const key of ['ADMIN_EMAIL', 'RESEND_API_KEY', 'FRONTEND_URL']) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
  Object.assign(process.env, { ADMIN_EMAIL: 'admin@example.invalid', RESEND_API_KEY: 'fixture', FRONTEND_URL: 'https://shop.example.invalid' });
  const messages = [];
  global.fetch = async (_url, options) => {
    messages.push(JSON.parse(options.body));
    return Response.json({});
  };
  t.mock.method(db, 'isDbConnected', () => false);
  await notices.sendPaymentOutcomeNotices({ id: 42, customer_email: 'guest@example.invalid' }, 'expired', token, 'Cashfree', 199.99);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(messages.length, 2);
  for (const message of messages) {
    assert.match(message.subject, /checkout expired/i);
    assert.match(message.html, /no payment attempt/i);
    assert.doesNotMatch(message.html, /Payment Failed|Payment ID|Estimated delivery|cf_b4bc5b0d/);
  }
  assert.match(messages.find(m => m.to === 'guest@example.invalid').html, /https:\/\/shop.example.invalid\/checkout/);
});

test('a signed Cashfree success settles, queues shared purchase tracking and sends notices once across duplicate callbacks', async (t) => {
  const notices = require('../src/lib/paymentNotices');
  const reminders = require('../src/lib/cartFollowups');
  const inventory = require('../src/lib/inventory');
  const purchaseTracking = require('../src/lib/purchaseTracking');
  const router = require('../src/routes/cashfree').default;
  const callback = router.stack.find(({ route }) => route?.path === '/webhook').route.stack[0].handle;
  const attempt = { token, method: 'Cashfree', order_id: 42, amount: 199.99, status: 'pending' };
  const orderRow = { id: 42, payment_method: 'Cashfree', status: 'pending_payment', total: 199.99, items: '[]', status_history: '[]' };
  let notified = 0;
  let converted = 0;
  const tracked = [];
  t.mock.method(purchaseTracking, 'sendVerifiedPurchaseForOrder', async (...args) => { tracked.push(args); });
  t.mock.method(notices, 'sendPaymentOutcomeNotices', async () => { notified++; });
  t.mock.method(reminders, 'cancelCartRemindersForOrder', async () => {});
  t.mock.method(inventory, 'convertReservationToSale', async () => { converted++; });
  t.mock.method(db, 'isDbConnected', () => true);
  t.mock.method(db, 'dbQuery', async () => [{ ...attempt }]);
  t.mock.method(db, 'withDbTransaction', async (execute) => execute({
    query: async (sql) => [sql.includes('FROM orders') ? [orderRow] : [attempt]],
    execute: async (sql, values) => {
      if (sql.startsWith('UPDATE payment_status')) [attempt.status, attempt.payment_id] = values;
    },
  }));
  mockGatewayPayment(order, [payment]);
  const header = { 'x-webhook-timestamp': timestamp, 'x-webhook-signature': sign(webhookBody) };
  const req = { rawBody: webhookBody, body: JSON.parse(webhookBody), get: (name) => header[name] };
  const response = { sendStatus: (code) => code };
  assert.equal(await callback(req, response), 200);
  assert.equal(await callback(req, response), 200);
  assert.equal(attempt.payment_id, payment.cf_payment_id);
  assert.equal(converted, 1);
  assert.equal(notified, 1);
  assert.deepEqual(tracked, [[orderRow.id, payment.cf_payment_id, token]]);
});

test('a fast payment can claim tracking after its optional checkout context finishes saving', { timeout: 5000 }, async (t) => {
  const { createOnlineCheckout } = require('../src/lib/onlineCheckout');
  const pricing = require('../src/lib/orderPricing');
  const contact = require('../src/lib/checkoutValidation');
  const delivery = require('../src/lib/cod');
  const eta = require('../src/lib/eta');
  const inventory = require('../src/lib/inventory');
  const tracking = require('../src/lib/purchaseTracking');
  let completeCapture;
  let resolveSent;
  let capturedCartHash;
  const sent = new Promise((resolve) => { resolveSent = resolve; });
  const address = { mobile: '1234567890' };
  const context = { marketingConsent: true };

  t.mock.method(db, 'isDbConnected', () => true);
  t.mock.method(db, 'withDbTransaction', async (execute) => execute({
    query: async (_sql, [key]) => {
      const cartHash = capturedCartHash;
      assert.equal(key, 'cashfree:fixture');
      return [[{ id: 10, cart_hash: cartHash, user_id: null }]];
    },
    execute: async (sql, values) => {
      if (sql.startsWith('INSERT INTO checkout_sessions')) capturedCartHash = values[3];
      return [{ insertId: 42 }];
    },
  }));
  t.mock.method(contact, 'validateCheckoutOrderContact', () => ({ ok: true, billingAddress: address, shippingAddress: address }));
  t.mock.method(pricing, 'priceAndValidateOrderItems', async () => ({ ok: true, items: [{ productId: 9 }], itemsSubtotal: 199 }));
  t.mock.method(pricing, 'getCheckoutSettings', async () => ({}));
  t.mock.method(pricing, 'computeTotals', () => ({ total: 199, shipping: 0, packaging: 0 }));
  t.mock.method(delivery, 'resolveCodHandleFee', async () => ({ amount: 0 }));
  t.mock.method(eta, 'getEtaConfig', async () => ({ max: 5 }));
  t.mock.method(inventory, 'reserveInventoryForOrder', async () => {});
  t.mock.method(tracking, 'capturePurchaseOrderContext', (orderId, value) => {
    assert.equal(orderId, 42);
    assert.deepEqual(value, context);
    return new Promise((resolve) => { completeCapture = resolve; });
  });
  t.mock.method(db, 'dbQuery', async (sql, values) => {
    assert.match(sql, /status = 'paid'/);
    assert.deepEqual(values, [token, 'Cashfree']);
    return [{ payment_id: payment.cf_payment_id }];
  });
  t.mock.method(tracking, 'sendVerifiedPurchaseForOrder', async (...args) => { resolveSent(args); });

  const handler = createOnlineCheckout({
    method: 'Cashfree', createToken: () => token,
    prepare: () => async () => ({ paymentSessionId: 'fixture' }),
    respondToFailure: () => false,
  });
  const res = {
    setHeader: () => {},
    json: (body) => body,
    status: (code) => { throw new Error(`Unexpected checkout HTTP ${code}`); },
  };
  const response = await handler({
    body: { order: { items: [] }, customer: { name: 'Fixture', email: 'fixture@example.invalid' }, idempotencyKey: 'fixture', metaContext: context },
    headers: {},
  }, res);
  assert.equal(response.paymentSessionId, 'fixture');
  assert.equal(db.dbQuery.mock.callCount(), 0);
  completeCapture();
  assert.deepEqual(await sent, [42, payment.cf_payment_id, token]);
});
