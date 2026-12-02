# BrajMart SEO Phase 9 report

**Verdict: PARTIALLY COMPLETE — local measurement readiness implemented; external accounts and production verification remain unavailable.** No deployment, production database write, migration, payment change, or Search Console submission occurred.

## Architecture audit

| Integration | Local configuration / implementation | Consent and events | Account verification |
|---|---|---|---|
| GA4 | Frontend `VITE_GA4_MEASUREMENT_ID`; backend `GA4_MEASUREMENT_ID` and `GA4_API_SECRET` are locally configured. Frontend direct `gtag` and backend Measurement Protocol purchase paths are present. Values/secrets are intentionally not reproduced. | Browser ecommerce and page events require optional cookie consent. Purchase remains server-side and verified against payment/order state. Current purchase sender verifies Razorpay only; Cashfree and COD coverage is not established. | No GA4 property access, DebugView check, report export, or production send was available. Presence of configuration is not proof of active reporting. |
| Google Tag Manager | `VITE_ENABLE_LEGACY_GTM` controls the legacy container path and defaults disabled. | If enabled, ecommerce events use `dataLayer`; do not enable until tags, triggers, purchase guards, and consent settings are reviewed. | Not verified in a GTM account. |
| Google Search Console | SEO readiness/sitemaps are in repository. No authorized Search Console API integration or account connection was found. | Manual monitoring checklist created; no submission or indexing request made. | Property ownership and indexing reports not verified. |
| Merchant Center | Product feed/readiness generation and owner-check documents exist. Earlier readiness report states zero eligible products pending owner verification. | No live feed/account integration checked. | Product eligibility and diagnostics require owner review. |
| Meta Pixel | Public Pixel ID is wired in `index.html`; backend `META_PIXEL_ID` also exists in local configuration. | Optional consent is required; withdrawal sends browser revoke and stops app events. Client-side Purchase is blocked. | Pixel Events Manager access unavailable. |
| Meta Conversions API | Backend `META_CONVERSIONS_API_TOKEN` and API version are locally configured; backend purchase event path validates order/payment and stable event IDs before sending. | Stored order marketing consent context is required; existing idempotency reservation prevents duplicate verified purchase sends. | No production Events Manager verification. |
| Custom endpoints | Existing Meta conversion endpoint and backend GA4 Measurement Protocol purchase path are present. No client-side GA4 reporting endpoint/import API was found. | Purchase only is server-side; client sends no Measurement Protocol secret. | Runtime production behavior is not known. |

## Changes completed locally

- Fixed the consent startup gap in `index.html`: delayed/interaction-triggered marketing initialization now requires a version-matched accept decision. Existing declined or absent consent leaves tags unloaded. Consent updates are sent on reaccept even when libraries were previously initialized.
- Aligned inline consent parsing with the React consent record so a stored refusal supersedes a stale accepted cookie. The banner continues to support preference reopening and consent withdrawal.
- Added consent-aware GA4 route `page_view`, `view_item`, list impressions, cart views, begin checkout, shipping information, and payment information events. Existing add/remove cart and item selection tracking remains. Events omit query text, customer fields, addresses, and payment details.
- Cart views wait for successful current cart validation. Checkout event retries occur after consent when the corresponding validated action has already happened. Product/list/page events can retry if the visitor accepts while still on the page.
- Browser `purchase` remains blocked; no client-side purchase event was added. The existing backend verified purchase pipeline remains authoritative and includes item category/size/piece variants only when those values are present in the saved order snapshot; existing stable transaction IDs and dedupe reservations remain in place.
- Added a static, empty-state `/admin/growth` readiness page under the existing authenticated admin layout. It calls no APIs, displays no fabricated counts, and introduces no data importer.
- Added `scripts/audit-phase9-performance.mjs` for route-level lab snapshots on homepage/category/product/blog routes.
- Added authenticated-dashboard access tests and passed the existing checkout/payment browser scenarios.

### Production bundle measurements

The prior user-reported baseline was 342,899 bytes for the main JavaScript bundle and 178,887 bytes for CSS. The successful Phase 9 production build produced:

| Artifact | Previous reported | Current measured | Change |
|---|---:|---:|---:|
| Main Vite entry JS | 342,899 B | 263,774 B raw / 86,686 B gzip | −79,125 B (−23.1%) raw |
| Total CSS artifacts | 178,887 B | 179,756 B raw / 32,620 B gzip | +869 B (+0.5%) raw |
| Initial CSS referenced by homepage | Not separately measured | 156,330 B raw / 27,205 B gzip | 23,426 B of emitted CSS is deferred |
| Home route chunk | Not separately measured | 31,906 B raw / 9,913 B gzip | Route-split chunk |
| Cart drawer chunk | Not separately measured | 6,473 B raw | Under the existing 8,000 B budget |

Other build-budget checks passed: homepage HTML gzip 50,598 B (60,000 B limit), prerendered product cards 60 (90 limit), and DOM estimate 3,339 (4,500 limit). Main entry JS is under the 285,000 B limit; initial CSS is under 160,000 B. Total CSS remains above the previous 155,000 B reference and is reported as a warning; festival CSS is split/deferred. These build numbers do not establish field speed.

## Ecommerce event status

The event-by-event trigger, payload, consent, dedupe, and account verification status is in [`seo-analytics-event-audit.csv`](./seo-analytics-event-audit.csv). The recommended payload uses GA4 ecommerce `items` fields and INR merchandise value. Shipping/packaging fees are excluded from client merchandise value; backend verified purchase value remains authoritative. No user-level identifiers or search queries are sent as event parameters.

Google recommends ecommerce `items` data and event-specific parameters; see [GA4 ecommerce measurement](https://developers.google.com/analytics/devguides/collection/ga4/ecommerce). Consent Mode communicates consent state to Google tags, but code review alone does not establish legal compliance or consent adequacy; see [Google Consent Mode](https://support.google.com/analytics/answer/10000067?hl=en). Privacy notice and retention wording still require owner/legal review.

## GA4 post-deployment verification plan

1. In the production GA4 property, verify the Web data stream corresponds to the deployed site and that the locally configured measurement ID is the intended stream. Do not copy secrets into frontend configuration.
2. After accepting optional cookies in a controlled test browser, use GA4 **Admin → Data display → DebugView** and **Reports → Realtime** to confirm `page_view`, `view_item_list`, `select_item`, `view_item`, `add_to_cart`, `remove_from_cart`, `view_cart`, `begin_checkout`, `add_shipping_info`, and `add_payment_info` arrive with `INR` and correctly shaped `items`. Check a denied-consent browser first to confirm no marketing tag request starts.
3. Validate purchase only with a genuine verified test payment in an approved test property/account. Confirm one server-side `purchase`, a stable `transaction_id`, correct authoritative order amount/items, and no second browser purchase. A Measurement Protocol HTTP 2xx is transport acceptance, not proof that the event appeared in reports.
4. In GA4 **Admin → Data display → Events**, verify `purchase` is marked as a key event (Google marks `purchase` by default). Do not create a second purchase event from a thank-you URL. Keep the funnel events for analysis; mark other events as key events only after the business owner chooses a specific optimization outcome. If Google Ads use is later authorized, import the approved GA4 key event into Ads only after account linking and attribution review.
5. Save a dated verification record containing property/stream alias, tested event names, consent state, reporting delay, and outcome. Do not include customer identifiers in the record.

References: [GA4 Events report](https://support.google.com/analytics/answer/12926615), [mark events as key events](https://support.google.com/analytics/answer/13128484), [GA4 ecommerce validation](https://developers.google.com/analytics/devguides/collection/ga4/validate-ecommerce).

## Consent and privacy findings

The Phase 9 audit found that an inline timer and ordinary pointer/key/touch interaction could initialize Meta/Google tags without optional consent. This is fixed locally and regression-tested. Optional tags now load only after accept; a later refusal revokes Meta and updates Google consent to denied. The already downloaded library cannot be removed from the page, but app events stop when consent is absent. User-provided checkout consent for follow-up messaging remains separate from analytics consent.

No legal-compliance claim is made. Owner/legal review should confirm applicable jurisdiction, consent wording, retention, tag destinations, and whether Google advanced/basic consent behavior matches company policy. Backend CAPI/GA4 purchase behavior is consent-gated in inspected code; production behavior was not observed.

**Remaining consent gap:** the frontend withdrawal revokes browser tags and blocks subsequent browser events, but does not notify the backend when an order's analytics/marketing context was already saved at order creation. If payment is verified later, the server-side sender may still use that saved context. Closing this needs a secure backend withdrawal path or final consent recheck tied to the verified order context; design and test it without changing payment verification. Phase 9 does not claim complete server-side withdrawal propagation.

## Search Console and organic reporting readiness

No authorized Google account or Search Console API connection was available. The manual ownership, sitemap, indexing, canonical, CWV, query/page, and comparison-period checklist is [`seo-search-console-monitoring-checklist.md`](./seo-search-console-monitoring-checklist.md). No sitemap was submitted and no URL inspection/indexing request was made. Branded query classification and imported Search Console reporting are not implemented.

## Core Web Vitals and monitoring

The lab script captures route HTTP status, TTFB, FCP, LCP, and CLS from a local or approved preview. It does not measure standard INP or RUM/CrUX data. Field status must come from Search Console/CrUX or approved consented RUM. Google's current “good” targets at the 75th percentile are LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 ([web.dev thresholds](https://web.dev/articles/defining-core-web-vitals-thresholds)). Monitoring cadence, data windows, and actionable alerts are defined in [`seo-performance-monitoring-plan.md`](./seo-performance-monitoring-plan.md); no scheduler or external alert is active.

## Dashboard and data import

`/admin/growth` is implemented as a protected readiness/empty-state page. It distinguishes code present from account data connected, and links its semantics to the spec [`seo-phase-9-dashboard-spec.md`](./seo-phase-9-dashboard-spec.md). There is no Search Console, GA4, or Merchant Center CSV importer, no connected-account data, and no new storage/API. The existing `/admin/analytics` reports store order data and should not be interpreted as GA4 acquisition reporting.

## Phase 8 build investigation

`frontend/scripts/build-data.mjs` performs strict backend health and catalog checks before prerendering; it does not silently substitute fake catalog data. The configured public Render endpoint resolved and accepted TCP/HTTPS. A read-only PowerShell request returned HTTP 200; Node `fetch` in the default sandbox failed with `EACCES`, indicating the sandbox network boundary rather than a DNS or endpoint outage. With explicitly approved read-only network access, the strict production build completed: **419 public routes**, including **355 products**, **36 category/subcategory routes**, **9 blogs**, and **19 static routes**. The essential health check was not disabled, and no database write was performed. The API URL precedence is `BUILD_API_BASE_URL`, `API_BASE_URL`, `BACKEND_URL`, `VITE_API_URL`, then `VITE_API_BASE_URL`; the selected value must be an absolute URL reachable from the Vercel build environment, and the strict health/catalog checks and retries must remain enabled.

## Validation

Validation status is recorded after the Phase 9 implementation checks below. Test counts refer only to executed local test runs and do not verify vendor accounts or production sends.

| Check | Result |
|---|---|
| Frontend typecheck | Passed (`tsc` app and node projects) |
| Backend typecheck | Passed (`tsc -p tsconfig.type-tests.json`) |
| Backend build | Passed (`tsc -p tsconfig.json`) |
| Frontend unit suite | Passed: 183 tests across 23 files |
| Backend tracking tests | Passed: 110 tests across verified-purchase and GA4 purchase tracking suites |
| Checkout/payment browser tests | Passed: 24 tests across checkout-safe and purchase-confirmation specs; payment flows are mocked |
| Strict frontend production build/prerender | Passed with approved read-only catalog access; 419 routes |
| SEO validation | Passed: 36 category routes, metadata/canonicals/schema/internal links, product content, query canonical policy, llms.txt, and sitemap exclusions |
| Vercel routing and performance budget checks | Passed; total CSS warning remains; artifact sizes above |
| Targeted lint | Passed with 0 errors; 15 existing warnings remain (1 Fast Refresh warning in `App.tsx`, 14 React Hook dependency warnings in `ProductDetailPage.tsx`) |
| `git diff --check` | Passed; Git printed expected LF/CRLF normalization warnings on existing working files |
| Local browser performance audit | Four representative prerender routes returned HTTP 200 in two snapshots. Preview had no local API backend, so hydration API calls to the local proxy were refused; values are partial lab data, not production performance. Category CLS was 0.1236 in both snapshots and needs layout/field follow-up. |

## Account-owner and production tasks

1. Verify the GA4 property and configured stream, then use DebugView/Realtime and a consented test transaction to verify ecommerce payloads. Confirm server-side purchase event count and transaction ID against verified orders without exposing PII.
2. Review GTM disabled/enabled policy and audit each container tag/trigger/consent setting before changing the build flag.
3. Verify the Search Console property as owner and follow the manual checklist; confirm sitemap index success and inspect canonical/index status for representative routes.
4. Review Merchant Center feed eligibility and resolve owner verification items.
5. Confirm Vercel environment API base URL and production build reachability. Do not deploy from this phase.
6. Approve privacy/consent text, retention, jurisdictions, tag destinations, and the required level of consent mode with the privacy owner.
7. Connect an authorized reporting source or approve a safe import architecture before the dashboard presents metrics.
8. Approve a secure server-side consent-withdrawal propagation design for analytics/marketing contexts saved before payment verification.

## Unresolved risks

- External account settings and event delivery are unverified; local environment values can be stale or point at non-production accounts.
- A consent decision is browser-local and versioned; withdrawal is not propagated to backend contexts saved before payment verification. Legal sufficiency, cross-device consent, and vendor-side retention are outside this code review.
- GA4 and backend order revenue can differ by attribution, refunds, payment status, time zone, and event freshness; reconcile before business decisions.
- Verified server purchase coverage is Razorpay-only in the inspected implementation; no Cashfree or COD purchase measurement was verified.
- Search Console and field Core Web Vitals data remain unavailable until owner access is provided.
- The lab performance audit requires Chromium and a complete built preview and is not a substitute for production field data.
- An existing third-party banner/pixel configuration may have independent tracking behavior; vendor-side settings must be checked in the connected accounts.
