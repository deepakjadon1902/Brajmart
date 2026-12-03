# BrajMart Consent Revocation Release Decision

**Prepared:** 2026-12-03  
**Final verdict:** **PARTIALLY COMPLETE**

## Decision

The local consent-generation implementation is complete and the requested regression suites pass. The design rejects client-only consent booleans, stale order snapshots, revoked generations, duplicate sends, and retries after revocation. Same-browser actions serialize across supported tabs, and analytics failures remain isolated from order/payment processing.

**Production deployment is not safe to approve yet.** The code requires a schema change that has only been prepared, not applied or validated against the target database. The owner must also accept the documented consent scope and online/offline boundary before release.

## Security assessment

The server-issued random capability is stored in an HttpOnly cookie; only a SHA-256 digest is persisted. The generation row is locked for order binding, send, and revocation. The backend does not treat the client boolean as proof and does not expose a customer or payment identifier in the consent grant. Revocation invalidates the generation and retryable event state. An old order cannot be reassigned after re-consent.

The mechanism is browser-scoped, not customer-account-wide. Guest checkout has no authenticated customer identity suitable for finding grants on another device. An online withdrawal is acknowledged only after the server commits revocation. If the browser is offline, the storefront disables local marketing and saves a pending retry, but the backend cannot immediately observe that action; a grant can remain eligible until the request arrives or the grant expires. If the HttpOnly grant cookie is lost before withdrawal reaches the server, the old grant cannot be identified by that browser and its saved orders can remain eligible until expiry. A GA4 request already in flight cannot be recalled; withdrawal waits for it to finish or time out before acknowledging.

Thus the grant and transaction design is secure for an online, acknowledged browser grant while the capability is retained, with a clear in-flight boundary. It does not provide an absolute guarantee for an offline withdrawal, a lost capability, or a withdrawal made on another device. If policy requires any of those guarantees, additional product/identity architecture is required before launch.

## Required release blockers

1. Review [`migrate_google_consent_revocation.sql`](../../backend/sql/migrate_google_consent_revocation.sql) against the real schema, take a verified backup, and apply it through the approved database-change process. It was not executed in this task.
2. Apply and validate the migration in staging first. Confirm the grant, order-context, and event tables/columns/indexes and enum states match the deployed code. Confirm legacy unbound event records fail closed as intended.
3. Run end-to-end staging checks for first grant, same-browser re-consent, order-to-generation binding, withdrawal, retry cancellation, Razorpay/Cashfree/COD eligibility, and cookie/CORS behavior. Use mocked/test payments and a non-production GA4 property or DebugView; do not use live orders/payments.
4. Obtain an owner/privacy-policy decision on browser-only consent, pending offline withdrawal, and lost-cookie behavior. If revocation must survive capability loss or cover multiple devices, add authenticated consent state keyed to an account or a separately reviewed revocation-family mechanism and define behavior for anonymous orders before deploying.
5. Review the final diff and authorize a commit/deployment separately. Nothing was committed or deployed here.

## Verification completed

- Backend tracking and grant/route tests: **130/130 passed**.
- Cashfree/Razorpay provider tests: **17/17 passed**.
- Frontend consent/analytics tests: **29/29 passed**.
- Frontend mocked payment tests: **24/24 passed**.
- Backend type-test and full no-emit checks passed; frontend typecheck passed.
- `git diff --check` passed (only line-ending notices).

All results are local and mock-based. No production database, GA4 property, gateway, or browser domain was accessed. These results do not prove Google event receipt.

## Worktree and change handling

The consent implementation, tests, and prepared migration remain uncommitted. The earlier untracked production/analytics reports were left untouched. No destructive Git commands, staging, commit, production access, live orders/payments, migration, or deployment occurred.

## Recommended commit message

`feat(analytics): bind purchase events to revocable consent grants`

Stage only after the owner reviews the complete diff and explicitly selects which existing reports should accompany the implementation.
