# BrajMart Final Consent Safety Report

**Verification date:** 2026-12-03  
**Scope:** Local source and test review only. No production access, database writes, migrations, orders, payments, commits, or deployment were performed.

## Result

**PARTIALLY COMPLETE - consent withdrawal after order creation is not propagated to the backend.** The current code gates a purchase on the consent context saved for that order, but a later browser preference change does not revoke that saved context. A safe fix needs a persistent, revocable consent-grant mechanism spanning the browser and backend.

## Consent lifecycle reviewed

1. The storefront stores cookie preference in local storage and a browser cookie. Accepting enables marketing scripts; dismissing/rejecting revokes the browser marketing scripts and dispatches `brajmart:consent-updated`.
2. At order creation, the storefront sends a Google Analytics consent boolean and, when consent is accepted, a validated GA4 client ID and optional session ID.
3. The backend stores an accepted context by order ID. An explicit `analyticsConsent: false` received while capturing that order deletes its context.
4. The purchase sender checks that a saved context exists before verifying/sending a purchase. It does not read browser state, and there is no browser-to-backend revocation endpoint for an already-created order.

Therefore, a browser withdrawal after order creation can disable browser-side scripts while leaving the backend's saved order context eligible for a later Razorpay, Cashfree, or COD purchase send. Repeated settlement callbacks and retries can use that stale context.

## Safe change decision

No source change was made for this issue. Deleting context using an order ID supplied by a browser would permit unauthenticated order targeting and would not safely cover asynchronous settlement, retries, or a withdrawal/settlement race. Treating a stale context as authorized also fails the stated requirement. The existing tables are created by runtime schema setup; changing that behavior or adding an unreviewed production schema mutation would be an unsafe substitute for an explicit migration.

Existing tests prove only that a direct backend call with `analyticsConsent: false` removes the context and blocks all three methods. They do **not** prove that the actual cookie-preference withdrawal reaches the backend.

## Smallest safe architecture change

Implement a consent-generation capability end to end before release:

1. On explicit analytics acceptance, create a fresh, cryptographically random, opaque grant generation. Re-acceptance creates a new generation; it never reactivates a revoked one.
2. Send that generation with the consented order context. Persist a one-way digest and active/revoked state server-side, and bind the order context and any queued purchase attempt to that generation. Keep only the minimum IDs needed for GA4 delivery; do not add customer contact or payment data.
3. On withdrawal, immediately disable browser analytics and send an idempotent, same-origin revocation request using the high-entropy capability. Protect it with origin/CSRF checks and rate limiting. Persist revocation so it survives reloads and backend restarts.
4. Before each new event attempt, atomically check/claim against the generation's current state. Revocation must invalidate queued and retryable events, and it must serialize with a send claim so a stale retry cannot escape after revocation is acknowledged. Re-consent under a new generation must not restore eligibility for orders linked to the old generation.
5. Define the in-flight boundary: an already-started external GA4 request cannot be recalled. The revocation operation should coordinate with send claims and acknowledge only once no additional send for that generation can begin. Record this behavior in the preference flow.
6. Add a reviewed local schema migration for grant state and event-to-generation linkage. Do not run it against production without a separate authorized release/migration step.

Add automated tests for accepted then withdrawn before each method settles; withdrawal during a failed-delivery retry; duplicate callbacks after revocation; concurrent withdrawal/send claim; idempotent revocation; re-consent under a new generation; and proof that old orders remain revoked. Include a browser test that changes the real cookie preference and verifies the revocation request is sent.

## Owner/release action

Do not release the current sender as withdrawal-safe. If policy requires honoring withdrawals before the revocation architecture is ready, temporarily disable server-side purchase sends through a separately approved code change; this task did not apply that mitigation. Approve the migration and consent semantics before any production rollout. No Google event receipt or production consent behavior was verified in this work.
