const assert = require('node:assert/strict');
const { test, beforeEach, after } = require('node:test');
const db = require('../src/lib/db');
const { issueGoogleConsentGrant, revokeGoogleConsentGrant, hashGoogleConsentToken } = require('../src/lib/googleConsent');
const originalFetch = global.fetch;
const originalEnv = { ...process.env };
let state;
let transactionQueue;
const grantToken = 'A'.repeat(43);
const transactionConnection = {
  async execute(sql, params = []) {
    if (sql.includes('FROM google_analytics_consent_grants')) {
      const grant = sql.includes('token_hash')
        ? state.grants.find((row) => row.token_hash === params[0])
        : state.grants.find((row) => String(row.grant_id) === String(params[0]));
      const requiresActive = sql.includes("status = 'active'");
      const allowed = grant && (!requiresActive || (grant.status === 'active' && grant.expires_at > Date.now()));
      return [[allowed ? { grant_id: grant.grant_id, status: grant.status } : undefined].filter(Boolean), []];
    }
    if (sql.includes('FROM google_purchase_events')) return [[state.event ? { ...state.event } : undefined].filter(Boolean), []];
    if (sql.startsWith('INSERT INTO google_purchase_events')) {
      if (!state.event) state.event = { event_key: params[0], order_id: params[1], grant_id: params[2], status: 'sending', payload: params[3], attempts: 1, updated_epoch: Math.floor(Date.now() / 1000) };
      return [{ affectedRows: state.event?.event_key === params[0] ? 1 : 0 }, []];
    }
    if (sql.includes("SET status = 'sending'")) {
      state.event.status = 'sending'; state.event.attempts += 1; state.event.updated_epoch = Math.floor(Date.now() / 1000);
      return [{ affectedRows: 1 }, []];
    }
    if (sql.includes("SET status = 'submitted'")) state.event.status = 'submitted';
    else if (sql.includes("SET status = 'failed'")) state.event.status = 'failed';
    else if (sql.includes("SET status = 'cancelled'")) {
      if (state.event && String(state.event.grant_id) === String(params[0]) && ['pending', 'failed'].includes(state.event.status)) state.event.status = 'cancelled';
    } else if (sql.includes("SET status = 'revoked'")) {
      const grant = state.grants.find((row) => String(row.grant_id) === String(params[0]));
      if (grant) grant.status = 'revoked';
    } else if (sql.startsWith('INSERT INTO google_analytics_consent_grants')) {
      state.grants.push({ grant_id: String(state.grants.length + 1), token_hash: params[0], status: 'active', expires_at: Date.now() + 180 * 24 * 60 * 60 * 1000 });
    } else if (sql.startsWith('INSERT IGNORE INTO google_order_contexts')) {
      if (!state.context) state.context = { order_id: params[0], measurement_id: params[1], client_id: params[2], session_id: params[3], grant_id: params[4] };
    }
    if (state.event && /updated_at\s*=\s*NOW\(\)/i.test(sql)) state.event.updated_epoch = Math.floor(Date.now() / 1000);
    return [{ affectedRows: 1 }, []];
  },
};
db.isDbConnected = () => state.connected;
db.dbQuery = async (sql, params = []) => {
  if (sql.includes('FROM google_purchase_events AS delivery')) {
    assert.deepEqual(params, ['G-ISOLATED']);
    assert.match(sql, /consent\.status = 'active'/);
    assert.match(sql, /LIMIT 8/);
    return state.retryCandidates || [];
  }
  if (sql.includes('FROM orders')) return state.order ? [state.order] : [];
  if (sql.includes('FROM payment_status ps')) return state.paidRows;
  if (sql.includes('FROM payments')) return state.paidRows;
  if (sql.includes('FROM google_order_contexts')) return state.context ? [state.context] : [];
  if (sql.includes('FROM google_analytics_consent_grants')) return state.grants.filter((grant) => String(grant.grant_id) === String(params[0]) && grant.status === 'active' && grant.expires_at > Date.now());
  if (sql.includes('FROM google_purchase_events')) return state.event ? [state.event] : [];
  throw new Error(`Unexpected query ${sql}`);
};
db.withDbTransaction = async (operation) => {
  const previous = transactionQueue;
  let release;
  transactionQueue = new Promise((resolve) => { release = resolve; });
  await previous;
  try { return await operation(transactionConnection); }
  finally { release(); }
};
const { sendVerifiedGooglePurchaseForOrder, captureGoogleOrderContext, buildGooglePurchaseParams, retryGooglePurchaseDeliveries } = require('../src/lib/googlePurchases');
const cashfreeToken = 'cf_12345678-1234-1234-1234-1234567890ab';
beforeEach(() => {
  transactionQueue = Promise.resolve();
  process.env.GA4_MEASUREMENT_ID = 'G-ISOLATED'; process.env.GA4_API_SECRET = 'isolated-secret';
  process.env.RAZORPAY_PLATFORM_KEY_ID = 'rzp_live_Isolated'; process.env.RAZORPAY_PLATFORM_KEY_SECRET = 'isolated-secret';
  process.env.APP_ENV = 'production'; process.env.NODE_ENV = 'production'; process.env.RAZORPAY_MODE = 'live';
  process.env.CASHFREE_ENV = 'production'; process.env.CASHFREE_APP_ID = 'cashfree_isolated';
  process.env.CASHFREE_SECRET_KEY = 'isolated-secret'; process.env.BACKEND_URL = 'https://api.brajmart.com';
  process.env.FRONTEND_URL = 'https://www.brajmart.com';
  delete process.env.RAZORPAY_TEST_KEY_ID; delete process.env.RAZORPAY_TEST_KEY_SECRET; delete process.env.RAZORPAY_TEST_WEBHOOK_SECRET;
  state = {
    connected: true,
    order: { id: 42, total: 159, status: 'confirmed', payment_method: 'Razorpay', items: [{ id: '101', name: 'Tulsi Mala', quantity: 1, price: 100 }] },
    paidRows: [{ token: 'order_Real42', payment_id: 'pay_Real42', transaction_id: 'pay_Real42', amount: 159, payment_amount: 159 }],
    payment: { id: 'pay_Real42', order_id: 'order_Real42', amount: 15900, currency: 'INR', status: 'captured', captured: true, amount_refunded: 0, created_at: Math.floor(Date.now() / 1000) },
    context: { measurement_id: 'G-ISOLATED', client_id: '111.222', session_id: String(Math.floor(Date.now() / 1000)), grant_id: '1' },
    event: null, calls: [], gatewayCalls: 0,
    grants: [{ grant_id: '1', token_hash: hashGoogleConsentToken(grantToken), status: 'active', expires_at: Date.now() + 180 * 24 * 60 * 60 * 1000 }],
    cashfreeOrder: { order_id: cashfreeToken, order_status: 'PAID', order_currency: 'INR', order_amount: 159, payment_session_id: 'isolated_session' },
    cashfreePayments: [{ cf_payment_id: '90001', order_id: cashfreeToken, payment_status: 'SUCCESS', payment_currency: 'INR', payment_amount: 159, is_captured: true }],
  };
  global.fetch = async (url, options) => {
    const target = new URL(url);
    if (target.hostname === 'api.razorpay.com') { state.gatewayCalls += 1; return { ok: true, json: async () => state.payment }; }
    if (target.hostname === 'api.cashfree.com') {
      state.gatewayCalls += 1;
      if (state.cashfreeNetworkError) throw new Error('Simulated gateway verification failure');
      return { ok: true, json: async () => target.pathname.endsWith('/payments') ? state.cashfreePayments : state.cashfreeOrder };
    }
    assert.equal(target.hostname, 'www.google-analytics.com');
    assert.equal(target.pathname, '/mp/collect');
    assert.equal(target.searchParams.get('api_secret'), 'isolated-secret');
    state.calls.push(JSON.parse(options.body));
    if (state.delayAnalytics) {
      state.analyticsStarted?.();
      return new Promise((resolve) => { state.releaseAnalytics = () => resolve({ ok: true }); });
    }
    if (state.networkError) throw new Error('Simulated network failure');
    return { ok: !state.httpError };
  };
});
after(() => {
  global.fetch = originalFetch;
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
});
const send = () => sendVerifiedGooglePurchaseForOrder(42, 'pay_Real42', 'order_Real42');
const prepareCashfree = () => {
  state.order.payment_method = 'Cashfree';
  state.paidRows = [{ token: cashfreeToken, payment_id: '90001', transaction_id: '90001', amount: 159, payment_amount: 159, payment_updated_at: new Date().toISOString() }];
  state.cashfreeOrder.order_id = cashfreeToken;
  state.cashfreePayments[0].order_id = cashfreeToken;
};
const prepareCod = () => {
  const transactionId = 'cod_42_1700000000000';
  state.order.payment_method = 'COD';
  state.paidRows = [{ token: transactionId, payment_id: transactionId, transaction_id: transactionId, amount: 159, payment_amount: 159, payment_updated_at: new Date().toISOString() }];
  return transactionId;
};
const beforeEachResetForConsentTest = () => {
  state = {
    connected: true,
    order: { id: 42, total: 159, status: 'confirmed', payment_method: 'Razorpay', items: [{ id: '101', name: 'Tulsi Mala', quantity: 1, price: 100 }] },
    paidRows: [{ token: 'order_Real42', payment_id: 'pay_Real42', transaction_id: 'pay_Real42', amount: 159, payment_amount: 159 }],
    payment: { id: 'pay_Real42', order_id: 'order_Real42', amount: 15900, currency: 'INR', status: 'captured', captured: true, amount_refunded: 0, created_at: Math.floor(Date.now() / 1000) },
    context: { measurement_id: 'G-ISOLATED', client_id: '111.222', session_id: String(Math.floor(Date.now() / 1000)), grant_id: '1' },
    event: null, calls: [], gatewayCalls: 0,
    grants: [{ grant_id: '1', token_hash: hashGoogleConsentToken(grantToken), status: 'active', expires_at: Date.now() + 180 * 24 * 60 * 60 * 1000 }],
    cashfreeOrder: { order_id: cashfreeToken, order_status: 'PAID', order_currency: 'INR', order_amount: 159, payment_session_id: 'isolated_session' },
    cashfreePayments: [{ cf_payment_id: '90001', order_id: cashfreeToken, payment_status: 'SUCCESS', payment_currency: 'INR', payment_amount: 159, is_captured: true }],
  };
};

test('malformed saved items are rejected without throwing or submitting a purchase', async () => {
  for (const items of [[null], [false], [123], ['invalid'], [[]]]) {
    state.order.items = items;
    assert.equal(buildGooglePurchaseParams(state.order), null);
    assert.equal((await send()).reason, 'invalid_purchase_items');
  }
  assert.equal(state.calls.length, 0);
});
test('only a captured live payment sends the server-owned order and stable transaction ID', async () => {
  assert.equal((await send()).ok, true);
  assert.equal(state.calls.length, 1);
  const payload = state.calls[0];
  assert.equal(payload.client_id, '111.222');
  assert.equal(payload.events[0].name, 'purchase');
  assert.equal(payload.events[0].params.transaction_id, '42');
  assert.equal(payload.events[0].params.value, 100);
  assert.equal(payload.events[0].params.shipping, 59);
  assert.equal(payload.events[0].params.order_total, 159);
  assert.deepEqual(payload.consent, { ad_user_data: 'GRANTED', ad_personalization: 'GRANTED' });
  assert.equal(payload.validation_behavior, undefined, 'strict validation belongs on the validation endpoint, not production collection');
  assert.equal(state.event.status, 'submitted');
  assert.ok(!JSON.stringify(payload).includes('isolated-secret'));
});
for (const [label, change] of [
  ['authorized', { status: 'authorized', captured: false }], ['failed', { status: 'failed' }],
  ['wrong order', { order_id: 'order_Other' }], ['wrong amount', { amount: 15899 }],
  ['wrong currency', { currency: 'USD' }], ['refunded', { amount_refunded: 1 }],
]) test(`blocks ${label} payments despite paid database rows`, async () => {
  Object.assign(state.payment, change);
  assert.equal((await send()).ok, false);
  assert.equal(state.calls.length, 0);
});
test('test mode, absent configuration, missing consent and absent orders cannot create Google purchases', async () => {
  process.env.RAZORPAY_PLATFORM_KEY_ID = 'rzp_test_Isolated';
  assert.equal((await send()).ok, false);
  process.env.RAZORPAY_PLATFORM_KEY_ID = 'rzp_live_Isolated';
  state.context = null; assert.equal((await send()).ok, false);
  state.order = null; assert.equal((await send()).ok, false);
  delete process.env.GA4_API_SECRET; assert.equal((await send()).reason, 'google_not_configured');
  assert.equal(state.calls.length, 0);
});
test('COD cannot create a paid online purchase event', async () => {
  state.order.payment_method = 'COD';
  assert.equal((await send()).ok, false);
  assert.equal(state.calls.length, 0);
});
test('verified Cashfree capture sends one purchase with the stable order ID and no customer data', async () => {
  prepareCashfree();
  const result = await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken);
  assert.equal(result.ok, true);
  assert.equal(state.gatewayCalls, 2);
  assert.equal(state.calls.length, 1);
  assert.equal(state.calls[0].events[0].params.transaction_id, '42');
  assert.equal(state.event.status, 'submitted');
  assert.doesNotMatch(JSON.stringify(state.calls[0]), /email|phone|address|isolated-secret/i);
});
test('Cashfree pending, failed, mismatched and cancelled payments are never purchases', async () => {
  prepareCashfree();
  state.cashfreeOrder.order_status = 'ACTIVE';
  state.cashfreePayments[0].payment_status = 'PENDING';
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)).ok, false);
  assert.equal(state.calls.length, 0);

  state.cashfreeOrder.order_status = 'EXPIRED';
  state.cashfreePayments[0].payment_status = 'USER_DROPPED';
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)).ok, false);
  assert.equal(state.calls.length, 0);

  state.cashfreeOrder.order_status = 'PAID';
  state.cashfreePayments[0].payment_status = 'SUCCESS';
  state.cashfreePayments[0].payment_amount = 158;
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)).ok, false);
  assert.equal(state.calls.length, 0);

  state.cashfreePayments[0].payment_amount = 159;
  state.order.status = 'cancelled';
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)).ok, false);
  assert.equal(state.calls.length, 0);
});
test('Cashfree gateway verification outages fail closed without sending a purchase', async () => {
  prepareCashfree();
  state.cashfreeNetworkError = true;
  const result = await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken);
  assert.equal(result.reason, 'cashfree_verification_failed');
  assert.equal(state.calls.length, 0);
  assert.equal(state.event, null);
});
test('Cashfree retries failed analytics delivery and skips a successfully submitted duplicate', async () => {
  prepareCashfree();
  state.networkError = true;
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)).ok, false);
  assert.equal(state.event.status, 'failed');
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)).reason, 'purchase_retry_backoff');
  state.event.updated_epoch -= 20;
  state.networkError = false;
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)).ok, true);
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)).reason, 'duplicate_purchase_event');
  assert.equal(state.calls.length, 2);
  assert.equal(state.gatewayCalls, 4);
});

test('the background retry preserves transaction identity and rechecks consent after selecting the order', async () => {
  prepareCashfree();
  state.httpError = true;
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)).ok, false);
  assert.equal(state.event.status, 'failed');
  state.httpError = false;
  state.event.updated_epoch -= 60;
  state.retryCandidates = [{ order_id: 42 }];
  state.grants[0].status = 'revoked';
  await retryGooglePurchaseDeliveries();
  assert.equal(state.calls.length, 1);

  state.grants[0].status = 'active';
  await retryGooglePurchaseDeliveries();
  assert.equal(state.event.status, 'submitted');
  assert.equal(state.calls.length, 2);
  assert.deepEqual(state.calls[1], state.calls[0]);
  await retryGooglePurchaseDeliveries();
  assert.equal(state.calls.length, 2);
});
test('COD is sent only after an administrator-confirmed collected payment is stored as paid', async () => {
  const transactionId = prepareCod();
  const result = await sendVerifiedGooglePurchaseForOrder(42, transactionId, transactionId);
  assert.equal(result.ok, true);
  assert.equal(state.calls.length, 1);
  assert.equal(state.calls[0].events[0].params.transaction_id, '42');
  assert.equal(state.gatewayCalls, 0);

  assert.equal((await sendVerifiedGooglePurchaseForOrder(42, transactionId, transactionId)).reason, 'duplicate_purchase_event');
  assert.equal(state.calls.length, 1);
});
test('COD without a paid collection row or with a cancelled order cannot create a purchase', async () => {
  prepareCod();
  state.paidRows = [];
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42)).ok, false);
  assert.equal(state.calls.length, 0);

  state.order.status = 'cancelled';
  assert.equal((await sendVerifiedGooglePurchaseForOrder(42)).ok, false);
  assert.equal(state.calls.length, 0);
});
test('server revocation blocks further Razorpay, Cashfree, and COD purchase sends', async () => {
  const cases = [
    [() => {}, () => send()],
    [prepareCashfree, () => sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)],
    [prepareCod, () => sendVerifiedGooglePurchaseForOrder(42)],
  ];
  for (const [prepare, attempt] of cases) {
    beforeEachResetForConsentTest();
    prepare();
    await revokeGoogleConsentGrant(grantToken);
    assert.equal((await attempt()).reason, 'google_consent_or_client_id_missing');
    assert.equal(state.calls.length, 0);
    assert.equal(state.gatewayCalls, 0);
  }
});
test('revocation cancels failed retries for Razorpay, Cashfree, and COD', async () => {
  const cases = [
    [() => {}, () => send()],
    [prepareCashfree, () => sendVerifiedGooglePurchaseForOrder(42, '90001', cashfreeToken)],
    [prepareCod, () => sendVerifiedGooglePurchaseForOrder(42)],
  ];
  for (const [prepare, attempt] of cases) {
    beforeEachResetForConsentTest();
    prepare();
    state.networkError = true;
    assert.equal((await attempt()).reason, 'google_delivery_failed');
    assert.equal(state.event.status, 'failed');
    await revokeGoogleConsentGrant(grantToken);
    assert.equal(state.event.status, 'cancelled');
    const priorSends = state.calls.length;
    state.networkError = false;
    assert.equal((await attempt()).reason, 'google_consent_or_client_id_missing');
    assert.equal(state.calls.length, priorSends);
  }
});
test('withdrawal waits for an in-flight purchase transaction before acknowledging revocation', async () => {
  let signalStarted;
  const started = new Promise((resolve) => { signalStarted = resolve; });
  beforeEachResetForConsentTest();
  state.delayAnalytics = true;
  state.analyticsStarted = signalStarted;
  const sending = send();
  await started;

  let revokeResolved = false;
  const revoking = revokeGoogleConsentGrant(grantToken).then(() => { revokeResolved = true; });
  await Promise.resolve();
  assert.equal(revokeResolved, false);
  assert.equal(state.grants[0].status, 'active');

  state.releaseAnalytics();
  assert.equal((await sending).ok, true);
  await revoking;
  assert.equal(revokeResolved, true);
  assert.equal(state.grants[0].status, 'revoked');
  assert.equal(state.event.status, 'submitted');
  assert.equal((await send()).reason, 'google_consent_or_client_id_missing');
  assert.equal(state.calls.length, 1);
});
test('simultaneous callbacks and later reloads submit one purchase', async () => {
  await Promise.all([send(), send(), send()]);
  await send();
  assert.equal(state.calls.length, 1);
});
test('failed delivery retries with the original transaction and client ID', async () => {
  state.networkError = true;
  assert.equal((await send()).ok, false);
  assert.equal(state.event.status, 'failed');
  assert.equal((await send()).reason, 'purchase_retry_backoff');
  state.event.updated_epoch -= 20;
  state.networkError = false; state.context.client_id = '999.888';
  assert.equal((await send()).ok, true);
  assert.equal(state.calls.length, 2);
  assert.deepEqual(state.calls[1], state.calls[0]);
});
test('GA4 delivery failure leaves the verified order and payment state unchanged', async () => {
  state.networkError = true;
  const paymentBefore = { ...state.payment };
  const orderBefore = { ...state.order };
  assert.equal((await send()).reason, 'google_delivery_failed');
  assert.deepEqual(state.order, orderBefore);
  assert.deepEqual(state.payment, paymentBefore);
  assert.equal(state.event.status, 'failed');
});
test('HTTP errors remain retryable and purchases older than 72 hours are not re-dated as new', async () => {
  state.httpError = true; await send();
  assert.equal(state.event.status, 'failed');
  state.event.updated_epoch -= 20;
  state.payment.created_at -= 73 * 60 * 60;
  assert.equal((await send()).reason, 'google_event_time_out_of_range');
  assert.equal(state.calls.length, 1);
});
test('a client consent boolean without a valid server grant cannot save order context', async () => {
  state.context = null;
  assert.equal(state.context, null);
  await captureGoogleOrderContext(42, { googleAnalytics: { measurementId: 'G-ISOLATED', analyticsConsent: true, clientId: '123.456' } }, { headers: { cookie: '' } });
  assert.equal(state.context, null);
});
test('an order remains bound to its original generation after browser re-consent', async () => {
  const nextToken = await issueGoogleConsentGrant(grantToken);
  assert.equal(state.grants[0].status, 'revoked');
  assert.equal(state.grants[1].status, 'active');

  await captureGoogleOrderContext(42, {
    googleAnalytics: { measurementId: 'G-ISOLATED', analyticsConsent: true, clientId: '999.888' },
  }, { headers: { cookie: `brajmart_ga_consent_grant=${nextToken}` } });

  assert.equal(state.context.grant_id, '1');
  assert.equal((await send()).reason, 'google_consent_or_client_id_missing');
  assert.equal(state.calls.length, 0);
});
test('a negative client consent signal is a fail-closed veto even with an active grant cookie', async () => {
  state.context = null;
  await captureGoogleOrderContext(42, { googleAnalytics: { measurementId: 'G-ISOLATED', analyticsConsent: false, clientId: '123.456' } }, {
    headers: { cookie: `brajmart_ga_consent_grant=${grantToken}` },
  });
  assert.equal(state.context, null);
});
test('invalid analytics identities are ignored and valid IDs are saved without customer PII', async () => {
  state.context = null;
  const req = { headers: { cookie: `brajmart_ga_consent_grant=${grantToken}` } };
  await captureGoogleOrderContext(42, { googleAnalytics: { measurementId: 'G-ISOLATED', analyticsConsent: true, clientId: 'email@example.com' } }, req);
  assert.equal(state.context, null);
  await captureGoogleOrderContext(42, { googleAnalytics: { measurementId: 'G-ISOLATED', analyticsConsent: true, clientId: '123.456', sessionId: '1790000000' } }, req);
  assert.equal(state.context.client_id, '123.456');
  assert.equal(state.context.grant_id, '1');
});
test('saved coupons reduce item revenue without negative prices on free items', () => {
  const params = buildGooglePurchaseParams({ id: 42, total: 2.99, coupon_discount: 0.01, items: [{ id: '1', quantity: 3, price: 1 }, { id: '2', quantity: 1, price: 0 }] });
  assert.equal(params.value, 2.99);
  assert.equal(params.items[1].price, 0);
  assert.equal(Math.round(params.items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100), 299);
});
test('purchase item payload includes only the available product category and selected size/piece variants', () => {
  const params = buildGooglePurchaseParams({ id: 42, total: 159, items: [{
    id: '101', name: 'Tulsi Mala', category: 'Mala', quantity: 1, price: 100,
    selectedSize: '8 mm', selectedPieces: 5,
  }] });
  assert.deepEqual(params.items[0], {
    item_id: '101', item_name: 'Tulsi Mala', item_category: 'Mala', item_variant: '8 mm / 5 pieces', quantity: 1, price: 100,
  });
  assert.doesNotMatch(JSON.stringify(params), /email|phone|address/i);
});
