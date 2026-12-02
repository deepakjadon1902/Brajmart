# BrajMart SEO Production Release Checklist

**Status:** Not approved or deployed by Phase 10. Mark each item with owner, date, environment, evidence link, and result. Stop at any failed release gate.

## Before staging

- [ ] Confirm code review and exact source revision; review the full diff and check no unrelated/generated artifact is accidentally included.
- [ ] Owner confirms `BUILD_API_BASE_URL` is the approved staging/non-production catalog API. Confirm health and complete product/category/article records; keep the strict health check enabled.
- [ ] Confirm Vercel build/output/rewrites/redirect configuration against current repository and intended project settings.
- [ ] Confirm required runtime env variable names are present in the appropriate environment without exposing values. Ensure no secrets enter the frontend bundle.
- [ ] Owner completes product claim, condition/identifier, duplicate SKU, variant, image, category inventory/label, CMS content, business policy, and consent reviews in their authorized systems.
- [ ] Confirm the Merchant Center feed is not submitted while it is empty or product data is incomplete.
- [ ] Confirm GA4, Search Console, and Merchant Center account access reviewers and privacy approval. No local build can substitute for those checks.

## Build and artifact gate

- [ ] Run `npm.cmd run build` from `frontend/` in approved staging/CI with strict mode. Confirm health/catalog validation completes.
- [ ] Confirm generated route counts match current catalog: expected counts must be derived from the build, not a fixed historical constant.
- [ ] Run `npm.cmd run verify:seo`, `npm.cmd run audit:phase10`, `npm.cmd run audit:structured-data`, and `node scripts/audit-prerendered-products.mjs`.
- [ ] Run `node scripts/audit-seo-indexing.mjs --http-base=<staging-preview>` and verify no failed routes, duplicate metadata, unexpected `noindex`, canonical, sitemap, schema, or internal target issues.
- [ ] Verify `/robots.txt`, sitemap index, and all child sitemap endpoints return 200 with correct content type. Confirm the index points to the expected children and each sitemap contains only canonical public URLs.
- [ ] Run `npm.cmd run verify:vercel-routing` and `npm.cmd run verify:performance-budgets`; review total CSS warning and any JS/CSS regression.
- [ ] Generate and validate the Merchant Center feed only to review local data. Do not submit until every item and account diagnostic is owner-approved.
- [ ] Run frontend typecheck and tests; backend typecheck/build/tests; mocked checkout/payment browser tests; targeted ESLint; `git diff --check`.
- [ ] Review warnings and known risks, including stale Browserslist data, SSR storage warnings, full-repository lint baseline, category CWV lab concern, and pending owner content queues.

## Staging functional and accessibility gate

- [ ] Validate homepage, category, product, article, policy, search/filter, unknown route/404, trailing slash, and legacy redirect behavior with actual staging HTTP status/canonical.
- [ ] Verify actual product page visible name/image/price/availability/options against the approved staging catalog. Do not change source data to pass SEO checks.
- [ ] Test add-to-cart, cart updates, checkout validation, Razorpay/Cashfree approved sandbox flows, COD behavior, order status, shipping, and confirmation using test data. Never use a real payment as a test.
- [ ] Confirm admin authentication/permissions and private routes; no public dashboard access.
- [ ] Test consent denied, accept, preference reopen, and withdrawal. Confirm browser tag requests/events follow policy. Verify the server-side prior-context withdrawal limitation has an approved remediation or explicit privacy signoff before enabling account sends.
- [ ] Complete keyboard, screen-reader, focus, mobile viewport, tap-target, and error-state review. A passing Playwright suite is not full WCAG certification.
- [ ] Confirm page performance with lab snapshots and field-data plan. Do not call lab values CrUX/field CWV.

## External account verification (authorized owner only)

- [ ] In Search Console, verify property ownership; submit the canonical sitemap index only after deployment approval; check processing, indexing, representative URLs, and Google-selected canonical. Do not make indexing claims before this check.
- [ ] In GA4, verify the correct property/stream, consent states, ecommerce event payloads, event deduplication, transaction IDs, and server purchase matching through an approved test flow. Confirm events before using CRO metrics.
- [ ] In Merchant Center, validate product eligibility/diagnostics only after the owner data queue is resolved. Do not submit the current empty feed.
- [ ] Record account alias, verification date, evidence, issue, and reviewer; do not include credentials or customer PII.

## Deployment authorization and post-deploy

- [ ] The owner explicitly authorizes deployment after reviewing the completed staging evidence and any unresolved blockers.
- [ ] Release owner deploys through the approved Vercel/Render process. This checklist does not authorize deployment.
- [ ] After deployment, probe actual HTTP status/redirects, robots, sitemap, canonicals, structured data, core route rendering, checkout/payment/order flows, and account-side tracking.
- [ ] Record release ID, route sample, status, environment, event checks, rollback decision, and unresolved issues.
- [ ] Monitor Search Console indexing, organic impressions/clicks, Merchant diagnostics, GA4 funnel/revenue, and field CWV according to the continuous growth calendar. Treat unavailable data as unavailable.

## Hard stop conditions

Stop and do not release if strict catalog health/prerender fails; public route/canonical/sitemap/schema checks fail; a checkout/payment/order regression appears; security/privacy/consent requirements are unknown; a critical claim or policy is unsupported; the feed is submitted with fabricated data; or deployment approval is absent.
