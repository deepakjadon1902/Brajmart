# BrajMart Consent Security and Regression Tests

**Prepared:** 2026-12-03  
**Environment:** Local code and mocked database/provider/network fixtures. No production database, gateway, order, payment, or GA4 request was used.

## Consent grant and revocation coverage

| Scenario | Coverage and result |
|---|---|
| Grant creation | A new cryptographically random grant is created; only its digest is stored. **Passed.** |
| Valid, malformed, unknown, and expired grants | Cookie parsing and active/unexpired grant checks resolve only a valid generation. Invalid cases fail closed. **Passed.** |
| Revocation and replay | Revocation is idempotent; a revoked token cannot authorize context capture or future purchase sends. **Passed.** |
| New consent generation | Re-consent creates a new generation and does not reactivate the old one. A stale revoked cookie cannot fork a new generation. **Passed.** |
| Old order after re-consent | The original order remains bound to its original generation and is not rebound to the new one. **Passed.** |
| Consent endpoint CSRF protections | Exact configured origin, JSON content type, action header, and Fetch Metadata are exercised; cross-site, opaque-origin, and headerless requests are rejected. **Passed.** |
| Cross-tab consent action serialization | Browser consent actions use one Web Lock. Grant creation fails closed when the API is unavailable. **Passed.** |
| Withdrawal during grant/settlement races | Same-page accept/withdraw ordering, late revocation responses, withdrawal during a locked send, and latest-withdrawal retry are exercised. **Passed.** |

## Purchase event coverage

| Scenario | Coverage and result |
|---|---|
| Razorpay | Captured payment verification remains required; revoked grant prevents a send and retry. **Passed.** |
| Cashfree | Paid database rows and gateway verification must agree; pending, failed, mismatched, cancelled, or gateway-unavailable states fail closed. Revocation prevents send/retry. **Passed.** |
| COD | Admin-confirmed paid collection state is required; uncollected/cancelled orders fail closed. Revocation prevents send/retry. **Passed.** |
| Duplicate callbacks | Stable order transaction ID and event key permit one accepted submission; later duplicate sends are skipped. **Passed.** |
| Retry after revocation | Failed retryable event is cancelled; subsequent attempt sees the revoked grant and does not call GA4. **Passed.** |
| Concurrent send and withdrawal | Revocation waits for an already-locked request; after revocation commits, further sends are blocked. **Passed in mocked transaction harness.** |
| Analytics failure isolation | A simulated network/HTTP failure leaves order and payment state unchanged. **Passed.** |
| Data minimization | Test payloads exclude customer contact/address and payment credentials. **Passed.** |

The backend concurrency tests use an in-memory transaction/row-lock simulation; they do not substitute for testing `SELECT ... FOR UPDATE` and migration behavior on the actual MySQL engine. No GA4 event receipt was asserted.

## Regression command results

| Command | Result |
|---|---|
| Backend `npm.cmd run test:tracking` | **130 passed, 0 failed.** Includes grant service, route protections, all provider paths, duplicate/retry behavior, and concurrency cases. Mock-only. |
| Backend Cashfree/Razorpay tests: `node -r ts-node/register/transpile-only --test tests/cashfree.test.cjs tests/razorpay-environment.test.cjs` | **17 passed, 0 failed.** Gateway requests were mocked. |
| Frontend consent/analytics tests: `npm.cmd test -- analyticsConsentGrant.test.ts cookieConsent.test.ts googleAttribution.test.ts googleCommerce.test.ts googlePurchaseGuards.test.ts` | **29 passed, 0 failed** across 5 files. |
| Frontend payment suite: `npm.cmd run test:payments` | **24 passed, 0 failed.** Local browser tests use mocked APIs/providers and stop before live payment. |
| Backend `npm.cmd run typecheck` | Passed. |
| Backend `npx.cmd tsc -p tsconfig.json --noEmit` | Passed. |
| Frontend `npm.cmd run typecheck` | Passed. |
| `git diff --check` | Passed. Git emitted only LF-to-CRLF working-copy notices. |

The tracking test runner prints a few simulated provider error diagnostics from negative-path tests; the process completed successfully with zero failed tests.

## What these tests do not prove

- They do not verify the prepared SQL migration against a production or staging schema. It has not been executed.
- They do not establish real browser Web Locks behavior across browser engines or production domains; the frontend unit suite uses a mocked lock manager.
- They do not prove immediate backend revocation while a browser is offline. The browser stores a pending withdrawal and retries when possible.
- They do not establish Google Analytics event processing/receipt, customer identity across devices, or production deployment behavior.
