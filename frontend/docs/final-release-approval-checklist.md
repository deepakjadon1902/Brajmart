# BrajMart Final Release Approval Checklist

**Prepared:** 2026-12-03  
**Current branch/base:** `main` at `fed49bcc81efb04d748921aa19df94f72a0239cc`. This is the reviewed local base, not a newly created release commit or a verified production deployment SHA.

## Worktree inventory reviewed

The four tracked modifications were already present when this task began. They are the intended, uncommitted analytics implementation from the preceding task; this task did not edit application source or tests.

| File | Classification |
|---|---|
| `backend/src/lib/googlePurchases.ts` | Intended analytics change: verified Razorpay/Cashfree/COD purchase gates, shared event identity, event dedupe and retry handling. |
| `backend/src/lib/cashfreeSettlement.ts` | Intended analytics change: fire-and-forget Google sender after verified successful Cashfree settlement. |
| `backend/src/routes/payments.ts` | Intended analytics change: fire-and-forget Google sender after admin-confirmed COD and eligible Cashfree status retry. |
| `backend/tests/google-purchases.test.cjs` | Intended regression coverage for Cashfree, COD, transaction ID, retries, failures, and explicit backend consent deletion. |

Existing untracked user reports preserved without modification:

- `frontend/docs/final-post-deployment-verification.md`
- `frontend/docs/final-analytics-closure-report.md`
- `frontend/docs/final-deployment-identity-report.md`
- `frontend/docs/final-manual-production-qa.md`

This task adds the three requested Markdown reports. No unrelated tracked changes were identified. No generated files appeared in `git status`; browser test artifacts are ignored by the repository. All source/test changes remain uncommitted. No files were deleted, restored, staged, or overwritten.

## Checks completed

- Backend tracking: 117/117 passed.
- Cashfree and Razorpay environment/payment tests: 17/17 passed.
- Frontend mocked payment browser suite: 24/24 passed.
- Frontend analytics: 41/41 passed.
- Backend type-test and full TypeScript no-emit checks: passed.
- Frontend typecheck: passed.
- `git diff --check`: passed; only line-ending normalization notices were printed.

Full details and the unresolved consent limitation are in [final-purchase-tracking-regression-report.md](final-purchase-tracking-regression-report.md) and [final-consent-safety-report.md](final-consent-safety-report.md).

## Release blocker

**Do not approve this as consent-withdrawal-safe yet.** A browser withdrawal after order creation does not revoke the backend's saved consent context, and retries/asynchronous settlement can still use it. Complete and review the consent-generation/revocation design, schema migration, race handling, and tests before this work is released. No production migration was run.

## Recommended commit message

`feat(analytics): track verified purchases across payment methods`

Commit only after the consent blocker is closed and the final diff is approved. Keep the existing untracked audit reports intact; decide explicitly which reports belong in the release commit. No commit was created here.

## Deployment checklist (for a separately authorized release)

- [ ] Implement and review durable consent-generation revocation, including retries and concurrent send/revoke semantics.
- [ ] Add migration and tests; run the migration only through the separately approved production change process.
- [ ] Re-run the backend tracking, Cashfree/Razorpay, frontend analytics, frontend payment, and TypeScript checks; review the final diff and `git diff --check`.
- [ ] Stage only the approved source, tests, and reports; inspect staged paths and content before the owner creates the commit.
- [ ] Obtain explicit deployment authorization. No deployment is authorized by this task.
- [ ] In Vercel, verify the production deployment is Ready and capture its deployment ID and commit SHA; compare it to the approved commit. Do not infer identity from asset hashes alone.
- [ ] With authorized GA4 property access, use a test/staging flow or approved DebugView setup to verify `page_view`, `view_item`, `add_to_cart`, `begin_checkout`, and each method's eligible `purchase`. Do not create a live order or payment for verification.
- [ ] Confirm revocation behavior in the deployed UI and server logs without exposing user data. Confirm no event starts for a revoked grant and that existing in-flight requests follow the documented boundary.
- [ ] Record actual deployment and GA4 receipt evidence separately; do not claim a Google receipt based on local tests or HTTP transport response.

## Final status

**PARTIALLY COMPLETE.** Local payment-path audit, regression checks, and release documentation are complete. Consent withdrawal propagation remains a code/schema architecture blocker. No commit, deployment, production database change, real order, or live payment occurred.
