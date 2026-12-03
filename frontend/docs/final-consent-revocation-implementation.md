# BrajMart Consent Revocation Implementation

**Prepared:** 2026-12-03  
**Scope:** Local source, migration, and mocked regression tests. No production account, database, order, payment, or GA4 endpoint was used.

## Result

The local implementation now binds server-side purchase events to a revocable, server-issued consent generation. A client boolean by itself never authorizes an event. The change covers Razorpay, Cashfree, and admin-confirmed COD through the shared purchase sender.

The design is suitable for an online, browser-scoped consent grant after the backend has acknowledged withdrawal. It cannot communicate a withdrawal while the browser is offline, and an already-started GA4 request cannot be recalled. These boundaries and the unexecuted database migration keep the change from being production-ready at this time.

## Consent and grant lifecycle

1. The visitor accepts analytics consent in the existing banner/preferences UI. Local consent is saved and the browser requests `POST /api/consent/analytics/grant` with same-site credentials. The request contains no consent boolean, analytics ID, or grant token in its body.
2. Same-origin browser tabs serialize accept/withdraw actions with the Web Locks API. Grant creation fails closed when that coordination API is unavailable; withdrawal still attempts to reach the server.
3. The backend requires the configured exact origin, JSON content type, action-specific header, acceptable Fetch Metadata, and rate-limit allowance. It issues a cryptographically random 256-bit capability in an `HttpOnly; SameSite=Lax` cookie. The cookie is `Secure` in production and is scoped to `.brajmart.com` only for BrajMart hosts.
4. Only the SHA-256 digest of the capability is stored in `google_analytics_consent_grants`. Its auto-increment `grant_id` is the generation. A grant expires after 180 days. Re-consent rotates the generation and revokes the previous one; a stale revoked cookie cannot fork another generation.
5. The storefront includes the HttpOnly cookie only on order-creation requests. The backend accepts an order context only when the grant is active, unexpired, and the supplied measurement/client identifiers pass validation. The client consent boolean is only an additional negative veto, never proof. First eligible context insertion wins, so an order cannot be rebound to a later generation.
6. Each purchase event stores that same `grant_id`. Before a send or retry, the sender locks and checks the active generation. Events under a revoked generation are cancelled or rejected. Re-consent does not revive old orders.
7. Withdrawal immediately disables browser-side marketing scripts and writes a local pending-revocation marker. `POST /api/consent/analytics/revoke` identifies only the grant represented by the HttpOnly capability. The backend revokes it and cancels retryable events in one transaction; it clears the cookie only after the revocation transaction succeeds. Failed/offline calls remain pending and retry on reconnection or a later consent check.

## Payment paths and race handling

- **Razorpay:** Existing captured-payment verification remains required. The shared sender also checks the bound grant before each event attempt.
- **Cashfree:** Existing settlement and gateway verification remain required. The shared sender accepts only verified paid rows and checks the bound grant before delivery.
- **COD:** The shared sender accepts only the existing admin-confirmed paid collection state and checks the same grant before delivery.
- All methods use the order ID as the stable GA4 transaction ID and event-deduplication key. Saved event payloads are not reassigned to a later grant.
- Grant capture, withdrawal, and sender claims use database transactions and `SELECT ... FOR UPDATE` on the grant row. Payment settlement queues consent-context capture and event sending after payment state changes; settlement responses do not wait for analytics capture or GA4 delivery. GA4 requests have a 10-second timeout, and concurrent sends are capped at two to limit shared database-pool use.
- If a send holds the grant lock first, withdrawal waits for that bounded request to finish before acknowledging. If withdrawal commits first, the sender/retry sees a revoked grant and does not start. A request already sent to Google is outside the system's ability to recall; a successful withdrawal response guarantees no subsequent send can start under that generation.

The event payload contains only the GA4 client/session identifiers and order/product event data needed for measurement. It does not include customer contact details, addresses, or payment credentials. The order context and event payload still contain pseudonymous analytics identifiers and order/product data and should receive the application's normal database access controls and retention treatment.

## Scope and limitations

- This capability represents consent in one browser cookie jar. BrajMart's anonymous checkout has no authenticated customer identity that safely links grants across devices or separate browsers. Account-wide withdrawal would require an authenticated customer preference mechanism and a reviewed account-to-order association; this implementation does not invent that identity.
- When the visitor withdraws while offline, the storefront stops browser analytics immediately and records a pending retry, but the backend cannot know until a request arrives. Until then, an active grant can remain eligible for a server-side purchase event, up to its 180-day expiry. The current UI does not make this an atomic remote revocation. If policy requires zero post-click server sends while offline, the architecture needs an online acknowledgement gate or a different product decision before release.
- If the HttpOnly grant cookie is removed or lost before a withdrawal reaches the server, the browser can no longer identify that grant for revocation. Its saved orders can remain eligible until that grant expires. Cross-device or lost-capability revocation requires a separately reviewed authenticated identity or stable revocation-family design.
- `navigator.locks` serializes current same-origin tabs. Browsers without it cannot create new server grants through this client; this is fail-closed for server-side purchases, with reduced analytics coverage. Withdrawal requests remain available.
- GA4 Measurement Protocol 2xx indicates transport acceptance only. It does not establish that Google processed the event or that the property received it.

## Database migration

Prepared but not run: [`migrate_google_consent_revocation.sql`](../../backend/sql/migrate_google_consent_revocation.sql).

It creates `google_analytics_consent_grants`, adds grant links/indexes to order contexts and purchase events, extends event states for sending/cancellation, and cancels legacy unbound retry records. Legacy order contexts have no grant and therefore fail closed after rollout. The backend no longer attempts runtime schema DDL for these tables.

The migration must be reviewed against the target schema and applied through the approved database change process before deploying this code. No production or local database migration was executed for this task.

## Files changed for this architecture

- Backend grant service and consent routes: `backend/src/lib/googleConsent.ts`, `backend/src/routes/consent.ts`, `backend/src/server.ts`.
- Purchase sender, context capture, non-blocking settlement tracking, and payment request cookie support: `backend/src/lib/googlePurchases.ts`, `backend/src/lib/purchaseTracking.ts`, `backend/src/lib/paymentSettlement.ts`, `frontend/src/lib/api.ts`, plus existing payment settlement hooks.
- Browser consent lifecycle and cross-tab serialization: `frontend/src/lib/analyticsConsentGrant.ts`, `frontend/src/lib/cookieConsent.ts`, `frontend/src/lib/googleAttribution.ts`.
- Prepared schema and focused tests are listed in the accompanying security-test report.

## Release position

Local implementation and regression checks are complete. Do not deploy yet: first review/apply the migration in the authorized release process, settle the offline and browser-scoped consent limitations with the owner/privacy policy, then verify the consent endpoints and order-generation binding in an approved non-production environment.
