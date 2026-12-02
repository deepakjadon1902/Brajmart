# BrajMart SEO Phase 8 — CRO and Shopping Experience

**Verdict: PARTIALLY COMPLETE**

Local implementation and automated checks are complete. Production catalog interaction, business-policy verification, live provider configuration, and production analytics cannot be confirmed from this workspace. No deployment, production database write, schema migration, or real payment occurred.

## Scope and audit coverage

The main shopping journey was audited across **9 steps**: homepage → category → product listing → product detail → add to cart → cart → checkout → payment → order confirmation. Four alternate journeys were also reviewed: direct product landing, mobile navigation, site search, and contact/support.

The audit records **15 confirmed issues observed** in local code or UI, with **15 usability improvements implemented** across error recovery, clear trust language, contact behavior, privacy, and accessibility. The audit also separates hypotheses and owner decisions from those observed issues. The experiment backlog contains **8 hypotheses**; no experiment or conversion-rate claim was made.

**8 mobile improvements** were implemented: visible mobile hero heading and CTA; larger menu and category navigation targets; accessible mobile search and larger controls; 44px product/cart actions; 44px cookie-choice actions; and scroll clearance below the fixed mobile navigation so it cannot cover the last product actions.

See [cro-audit.csv](cro-audit.csv), [cro-experiment-backlog.csv](cro-experiment-backlog.csv), [ecommerce-event-tracking-audit.md](ecommerce-event-tracking-audit.md), and [cro-manual-testing-checklist.md](cro-manual-testing-checklist.md).

## Confirmed issues and implementation

- The mobile hero previously hid its H1 and primary shopping action. The H1 and CTA now appear in the mobile content area, with the empty hero-media block hidden when there is no configured image.
- Homepage copy implied verified sales/popularity. It now uses neutral featured-catalog language.
- Catalog failures could appear as empty listings or a missing product. A reusable alert with retry now distinguishes request failures from successful empty results and genuinely missing slugs across the homepage, category/listing/search, and product detail views.
- Search error states now distinguish API failure from zero results. Search controls have accessible names, no forced autofocus, and free-text terms are excluded from tracking and marketing page-view loading.
- The contact form claimed a message was sent even though there was no send endpoint. It now offers the existing phone and email actions and explains that email opens a draft for the visitor to send.
- Unsubstantiated “secure” and “verified” purchase language was replaced with factual payment/catalog wording.
- The cookie notice now distinguishes essential browser storage from optional analytics and advertising, offers “Accept optional cookies” and “Not now,” and links to the privacy policy.
- Mobile navigation now leaves bottom scroll clearance; menu, category, product, cart, search, and consent controls use larger tap targets. The product sort control has an accessible name.
- Meta tracking is gated by optional consent. Server-side Meta purchase events require a saved consent marker and verified live Razorpay payment. Meta CAPI sends only the consented client user agent as browser metadata alongside allowed ecommerce event data; contact data, browser cookies/IDs, IP address, payment IDs/methods, and free-text search values are excluded. Meta documents the user agent as a website-event parameter ([Conversions API parameters](https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/v25.0/)). These changes affect analytics only; payment verification and order processing were not changed.

## Complete journey findings

1. **Homepage:** Main action and heading are visible on mobile; the unsupported sales wording was removed. Category and product discovery render from the catalog when data is available.
2. **Category:** Category links remain in the existing route structure; category and catalog load failures provide retry feedback. Filters and category assignment logic were not changed.
3. **Product listing:** Sort remains labeled and accessible; list and category fetch errors are distinct from no matches. Product prices, stock, ranking inputs, and catalog data were not changed.
4. **Product detail:** A request error is no longer represented as a permanent 404. Existing variant, availability, price, and purchase logic were preserved. A live catalog was unavailable to inspect variant records.
5. **Add to cart:** Existing cart-store updates, drawer, and toast remain. The mocked browser flow reached checkout without starting payment. Repeated adds remain intentional quantity changes.
6. **Cart:** Unsupported trust claims were removed, and mobile remove/clear controls have larger targets. Authoritative calculations and backend validation remain unchanged.
7. **Checkout:** Only analytics payload fields were narrowed. Checkout validation, order creation, gateway selection, amounts, and payment integration were not changed.
8. **Payment:** The UI no longer makes an unsubstantiated security headline. The checkout test suite used mocks and stopped before payment; sandbox gateway behavior still needs owner verification.
9. **Order confirmation:** Copy no longer claims order details were “saved securely.” Existing server-confirmed order status handling remains unchanged.

## Mobile and accessibility checks

Headless browser probes at **390px and 1440px** returned HTTP 200 route shells for `/`, `/products`, `/search?q=Bhagavad%20Gita`, a representative product, and `/cart`; document width matched viewport width, visible H1s were present, and no page exceptions were recorded. Product/category/search API requests failed because the local API was not started; therefore the UI showed the new retry states and contained no live product cards to inspect.

The 24-test checkout/payment Playwright suite includes mobile overflow checks at **320px, 375px, 390px, and 414px**. All passed. The initial run exposed a fixed-bottom overlap at 320px; the new navigation spacer and a realistic consent-decline step in the test setup resolved it.

This was a focused DOM/viewport and keyboard-oriented audit, not a WCAG conformance certification. Screen-reader testing and a full accessibility scanner remain manual checks in the checklist.

## Analytics and CRO measurement readiness

The event audit covers all **10 recommended GA4 ecommerce events**. Current code emits consented `add_to_cart`, `begin_checkout`, and `add_payment_info` dataLayer intents. Product detail has Meta `ViewContent`, but GA4 `view_item` is absent. `view_item_list`, `select_item`, `remove_from_cart`, `view_cart`, and `add_shipping_info` are not implemented. Purchase events are server-owned and provider/consent-specific; the current server paths are Razorpay-specific, so Cashfree purchase measurement is not verified.

`VITE_ENABLE_LEGACY_GTM`, a GA measurement ID, or backend configuration does not prove an active production tag. No GA4, GTM, Meta, or Search Console account was accessed. Validate consent behavior, duplicate events, event parameters, and provider acceptance in authorized production tools after deployment.

## Build, routes, and performance

An earlier completed strict local build generated **419 prerendered routes**: 355 product routes, 36 category/subcategory routes, 9 blog routes, and 19 static routes. Its SEO verifier passed category-route, metadata/canonical/schema/internal-link, rendered-product, query-canonical, `llms.txt`, and sitemap-exclusion checks. The final Phase 8 rebuild compiled the Vite production assets and SSR bundle, then stopped at catalog prerendering because the configured `BUILD_API_BASE_URL` health check could not connect within 90 seconds. The strict build guard prevented a release artifact with missing catalog HTML. The latest CAPI change only carries consented browser metadata; it does not change route generation, but the 419 route count was not regenerated against the latest source. Vercel SPA, static asset, and redirect routing checks passed independently.

| Artifact | Previous recorded figure | Current build | Notes |
|---|---:|---:|---|
| Main JavaScript | 342,899 bytes | 258,161 bytes raw / 85,131 gzip | Entry chunk is 24.7% smaller than the prior reported main bundle; current output is split, so this is not a like-for-like total-page transfer comparison. |
| Initial CSS | 178,887 bytes total in the prior report | 156,330 bytes raw / 27,205 gzip | Initial stylesheet is below the current 160,000-byte budget. |
| Deferred CSS | Not separately reported | 23,426 bytes raw / 5,415 gzip | Festival styles remain deferred. |
| Total CSS | 178,887 bytes | 179,756 bytes raw / 32,620 gzip | 869 bytes (0.5%) above the Phase 2 total-CSS reference; the Phase 7 budget script reports a warning against its 155,000-byte reference. |
| Cart route chunk | Not separately reported | 6,473 bytes raw | Below the 8,000-byte route budget. |
| All JavaScript artifacts | Not separately reported | 1,322,011 bytes raw across chunks | Includes shared libraries and lazy routes; only route-required chunks load on a given route. |

The latest performance-budget check reported **no byte-budget failures** and one warning for complete CSS artifact size. Home chunk was 31,847 bytes raw; product-detail 44.10 kB; checkout 39.68 kB. Because the latest strict build stopped before prerendering, its homepage shell measurement (4,491 gzip bytes, zero product cards) is not a representative homepage result. The earlier completed local build recorded 50,055 gzip bytes, 60 prerendered product cards, and DOM estimate 3,337. No real-user LCP/CLS or production network waterfall was measured. The build also logs an outdated Browserslist dataset notice.

## Validation results

- Frontend TypeScript check: **passed**.
- Backend TypeScript check: **passed**.
- Frontend unit tests: **171/171 passed** (20 files).
- Checkout/payment Playwright tests: **24/24 passed**. The suite uses mocks and never starts a live payment.
- Backend purchase/tracking tests: **109/109 passed** using isolated DB and gateway doubles.
- SEO route/canonical/schema/sitemap verifier: **passed on the earlier completed 419-route local build**; the latest strict rebuild could not reach prerender validation because the configured catalog health check failed.
- Vercel routing verifier: **passed**.
- Performance budgets: **no byte-budget failures; one total-CSS warning** as described above.
- Latest full frontend build: **blocked during prerender data collection** after the configured backend health endpoint returned fetch failures for 90 seconds. Vite assets and SSR compilation succeeded. The `dist` produced by that run is incomplete and is not release-ready.
- Targeted ESLint on changed implementation files: **0 errors, 19 React hook dependency warnings**. They remain in existing effect/memo dependency patterns; no broad hook refactor was made. The checkout browser test file separately has 3 existing `no-explicit-any` lint errors at its unrelated mock lines.
- `git diff --check`: **passed**; Git reported only existing LF-to-CRLF normalization warnings.

No checkout, payment, order, pricing, inventory, coupon, shipping, authentication, or admin business logic regression was found in the mocked tests. Live payment behavior was not attempted.

## Remaining manual and production work

- Re-run the strict build and SEO verifier with an approved reachable staging catalog API. The latest build attempted only the configured health endpoint and made no application or database writes; no local backend was started.
- Have the business owner verify contact details, delivery expectations, return/refund terms, privacy disclosures, security wording, and product claims against current business records.
- Test Cashfree and COD only in the authorized sandbox; confirm whether server-side purchase measurement should support the configured live provider. Do not use production credentials for this check.
- Validate consent accept/decline, GA4/GTM and Meta event delivery, duplicate behavior, event payload privacy, and the purchase pipeline in the corresponding authorized debug tools. No analytics account was available here.
- Review retention and cleanup requirements for legacy Meta order-context records in the production data store. No production data was read or changed.
- Complete the manual accessibility review, including screen reader, Escape/focus restoration, and real device tests.
- Decide whether to add the six missing GA4 funnel events before using analytics for CRO experiments; do not treat missing events as zero activity.

No A/B test, conversion uplift, order growth, Search Console verification, or Google ranking change is claimed. No deployment, production database write, migration, or real payment attempt occurred.
