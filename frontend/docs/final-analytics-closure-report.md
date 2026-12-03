# BrajMart Final Analytics Closure

**Review date:** 2026-12-03  
**Final verdict: PARTIALLY COMPLETE**

The local GA4 purchase sender now supports verified Razorpay, Cashfree, and COD collection states. Changes are local and uncommitted; nothing was deployed, and no real payment or production event was initiated. Production GA4 receipt and Vercel deployment identity remain unverified.

## Purchase event strategy and local changes

| Method | Verification required before a purchase event | Trigger and retry path |
|---|---|---|
| Razorpay | Existing server check still requires a captured, unrefunded payment matching the order, amount, currency, and saved paid payment rows. | Existing verified settlement/callback path. Repeated paid callbacks can retry a failed analytics send. |
| Cashfree | The order and payment rows must both be paid and match the order amount, stored gateway payment ID, and Cashfree order token. A fresh read-only Cashfree verification must report a captured successful INR payment with the matching amount and ID. Pending, failed, abandoned, cancelled, and mismatched records are rejected. | The sender runs asynchronously after Cashfree settlement commits. Paid status polling retries failed delivery; successful events are skipped. |
| COD | The order must have matching paid rows in both payment records, the COD method, transaction token, and amount. Those records are written by the authenticated admin collection-confirmation flow. A placed or pending COD order alone is insufficient. | The sender runs asynchronously after collection is confirmed. A repeat admin confirmation retries a failed send and skips an already submitted event. |

All three methods use the order ID as GA4 `transaction_id` and share the unique event key `measurement_id:order_id`, preventing a second purchase event for the same order. Failed sends remain retryable with the original frozen payload; a 15-second exponential retry delay is applied and capped at one hour, and abandoned `pending` reservations can be reclaimed after two minutes. Purchases older than 72 hours are rejected rather than re-dated. Payment and gateway verification failures fail closed.

Analytics work is started after the verified payment/collection state is saved and is not awaited by order processing. A Google or Cashfree verification/network error cannot cancel or change a paid order. The payload is built from saved order items and omits customer contact details and payment credentials. No checkout, payment, inventory, or shipping behavior was changed.

## Consent boundary and unresolved limitation

The sender requires a stored consented Google client context. An explicit declined context deletes the saved context, and the sender checks for a context before provider verification or event submission. Tests now cover this withdrawal behavior for Razorpay, Cashfree, and COD.

The current browser consent preference is local to the browser. A withdrawal made **after** an order context has already been captured is not automatically sent to the backend for that order. This work does not add an unauthenticated revocation endpoint because the current architecture has no secure per-order revocation credential for every guest and COD path. End-to-end revocation after order creation remains a blocker for a strict `withdrawal stops all future server events` guarantee. Add a secure, owner-reviewed revocation flow before relying on that guarantee.

## Verification completed

| Check | Result |
|---|---|
| Backend `npm.cmd run test:tracking` | **117 passed, 0 failed** (117 total); Razorpay, Cashfree, COD, duplicate, retry/backoff, gateway/transport failure, age limit, PII exclusion, and explicit consent withdrawal paths included. Network calls were mocked. |
| Backend `npm.cmd run typecheck` | Passed (exit 0). |
| Backend `npx.cmd tsc -p tsconfig.json --noEmit` | Passed (exit 0). |
| Frontend analytics tests | **41 passed across 4 files**: `googleCommerce`, `googleAttribution`, `googlePurchaseGuards`, and `metaPixel`. |
| GA4 Realtime/DebugView | Not available; no authorized GA4 property access was connected. No event receipt is claimed. |
| Production purchase test | Not performed; no production order or payment was created. |

The unit tests use fake DB state and mocked gateway/Google fetches. They verify local implementation only; they do not prove Google accepted or processed a production event. A Measurement Protocol HTTP 2xx, if later observed, would establish transport acceptance only.

## Local implementation evidence

- `backend/src/lib/googlePurchases.ts`: provider-specific payment verification, shared order event ID, consent gate, duplicate reservation, retry backoff, and minimal payload.
- `backend/src/lib/cashfreeSettlement.ts`: asynchronous analytics send after verified Cashfree settlement.
- `backend/src/routes/payments.ts`: asynchronous COD send after admin-confirmed collection, and retry trigger for an already-paid Cashfree status read.
- `backend/tests/google-purchases.test.cjs`: mocked provider, retry, duplicate, failure, and consent tests.
- `frontend/src/lib/googleCommerce.ts` and existing frontend tests: consent-gated `page_view`, `view_item`, `add_to_cart`, and `begin_checkout` source behavior.

These source changes remain uncommitted. Production still has the previously reported coverage status until an approved release is deployed and verified.

## Owner instructions for GA4 verification

1. In an authorized GA4 session, confirm the production property and Web stream correspond to BrajMart. Keep the Measurement Protocol API secret server-side; never place it in a browser, report, or shared screenshot.
2. For client events, use Tag Assistant Preview or a dedicated test browser/device. With consent denied, confirm no GA request is sent. Accept consent, then visit the homepage and a product page, add a product to cart only in a safe test/staging environment, and enter checkout without submitting. Confirm one `page_view`, `view_item`, `add_to_cart`, and `begin_checkout` in DebugView/Realtime with expected item IDs, INR currency, values, and item arrays.
3. Confirm event behavior with consent refused and after a consent change. Do not use customer accounts or real customer information. Filter DevTools Network for Google collection requests and verify the denial case sends none.
4. Test `purchase` only in an approved non-production environment with a GA4 test property and sandbox payments. Exercise captured Razorpay, successful Cashfree, and admin-confirmed COD collection separately. Confirm exactly one `purchase` per order, `transaction_id` equal to the order ID, and expected `currency`, `value`, and `items`. Also test failed, abandoned, duplicate, retry, and declined-consent cases; none should create a purchase.
5. The current server Measurement Protocol payload does not set `debug_mode`. Do not add it globally to production. If DebugView is required for server purchases, use an owner-approved, environment-gated staging-only debug configuration; otherwise inspect the test property's Realtime report and event diagnostics.
6. Record event name, environment, consent state, timestamp, and result without order identifiers, client identifiers, email, phone, tokens, or secrets. Treat a server 2xx as transport evidence, not proof that GA4 processed the event.

## Remaining actions

- Resolve secure propagation of post-checkout consent withdrawal before claiming withdrawal is enforced end to end.
- Obtain the production Vercel deployment SHA and compare it with the approved commit using the steps in `final-deployment-identity-report.md`.
- Verify events in an authorized GA4 property using the procedure above. Do not submit or generate a production purchase for validation.
- Keep the Cashfree/COD purchase changes local until reviewed and explicitly released; deployment is outside this task.
