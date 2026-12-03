# BrajMart Purchase Tracking Regression Report

**Verification date:** 2026-12-03  
**Environment:** Local repository and mocked test fixtures only. No real gateway, GA4, production order, or customer data was used.

## Payment path audit

| Payment method | Trigger and verification | Failure/abandonment handling | Consent status |
|---|---|---|---|
| Razorpay | The existing shared post-settlement path calls `sendVerifiedGooglePurchaseForOrder`; the sender requires the saved consent context and calls the verified Razorpay purchase check, which validates the captured payment against order, amount, currency, and refund state. | Uncaptured, failed, mismatched, refunded, test-mode, stale, or unverified payments are rejected. Analytics delivery is asynchronous and failure does not roll back settlement. | A later withdrawal is not propagated to an already-saved order context. |
| Cashfree | After the verified Cashfree settlement transaction succeeds, the sender is invoked asynchronously. The sender cross-checks paid `payment_status` and `payments` rows, token, payment ID, and amount, then rechecks the Cashfree API for a successful captured payment. Paid status requests can retry a failed analytics delivery. | Pending, failed, expired, cancelled, mismatched, or gateway-unavailable states fail closed. Analytics retry uses backoff and the same order transaction ID. | Same stale-context limitation. |
| COD | The sender is invoked after an administrator confirms collection, including the already-paid idempotent path. It requires a confirmed order and matching paid COD records, transaction ID, and amount. | No event for an uncollected, pending, failed, or cancelled order. The already-paid admin path allows retry without creating another purchase. | Same stale-context limitation. |

## Shared event safeguards

- GA4 `transaction_id` is the order ID string for all three methods; the event key is scoped to measurement ID plus order ID.
- The database event record prevents repeat submissions. A submitted event is skipped; a recent pending claim is not duplicated; failed delivery uses exponential backoff from 15 seconds to a one-hour cap; abandoned pending claims can be retried after two minutes.
- The sender checks the saved consent/client context before provider verification and before submitting. An explicit false received by `captureGoogleOrderContext` deletes that order's saved context.
- Event values and items are assembled from server-side order data. The implementation does not put customer contact details or payment credentials in the GA4 payload.
- All newly added settlement and admin route calls are fire-and-forget with rejection handling. The Cashfree settlement, COD status, inventory, and order result are not awaited on GA4 delivery.
- GA4 Measurement Protocol HTTP success represents transport acceptance only. No actual GA4 processing or account receipt is established by these tests.

## Consent limitation

The test named `consent withdrawal removes attribution and blocks further Razorpay, Cashfree, and COD sends` directly calls the backend capture helper with `analyticsConsent: false`. It confirms backend deletion behavior when an explicit false arrives. The browser's later cookie-preference withdrawal does not currently call that helper or another revocation endpoint, so it does not cover the outstanding propagation issue. See [final-consent-safety-report.md](final-consent-safety-report.md).

## Regression checks

| Check | Result |
|---|---|
| Backend tracking suite (`npm.cmd run test:tracking`) | **117 passed, 0 failed**. Includes Google purchase and Razorpay verified-purchase paths; provider/network calls were mocked. |
| Cashfree and Razorpay environment/payment tests (`node -r ts-node/register/transpile-only --test tests/cashfree.test.cjs tests/razorpay-environment.test.cjs`) | **17 passed, 0 failed**. Cashfree settlement and provider calls used test fixtures/mocks. |
| Frontend payment browser suite (`npm.cmd run test:payments`) | **24 passed, 0 failed**. Local Vite server, mocked APIs, and mocked Cashfree UI; tests stop before live payment. |
| Frontend analytics tests (Google commerce, attribution, purchase guards, Meta Pixel) | **41 passed, 0 failed** across 4 files. |
| Backend type-test check (`npm.cmd run typecheck`) | Passed. |
| Backend full TypeScript no-emit check (`npx.cmd tsc -p tsconfig.json --noEmit`) | Passed. |
| Frontend typecheck (`npm.cmd run typecheck`) | Passed. |
| `git diff --check` | Passed; Git printed only its LF-to-CRLF working-copy notices for the four modified backend files. |

The payment browser suite verified the local checkout path, Cashfree pending/verified status UI, COD confirmation display, and mobile checkout widths. It does not verify production browser behavior or Google event receipt. No checkout/payment logic was intentionally changed in this review; the pre-existing analytics hooks run asynchronously after confirmation. The new consent propagation path remains unimplemented and untested because no safe endpoint or persistent revocation model exists.

## Regression verdict

Payment-method purchase gating and non-blocking analytics delivery passed the listed local checks. **Consent safety is not closed; do not describe purchase tracking as withdrawal-safe until the architecture change and tests in the consent report are complete.**
