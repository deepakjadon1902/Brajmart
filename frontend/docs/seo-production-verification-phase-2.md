# BrajMart Production Verification — Phase 2

**Verification date:** 2026-12-02  
**Scope:** Outstanding deployment identity, browser QA, and public business-claim checks only. Production checks were read-only. No source code, production data, orders, payments, Google properties, or deployment settings were changed.

## Final verdict: PARTIALLY PASS

The prior production audit found that all 419 sitemap routes returned HTTP 200, including all 355 product pages, and that the robots, sitemap, and public backend health endpoints responded successfully. This follow-up confirms three of five comparable live JS/CSS assets match the local Phase 10 artifact byte-for-byte. The main and query chunks differ, and no authoritative production commit/deployment ID was available to explain the difference. Browser QA could not run because the browser automation runtime failed during initialization. Public site claims were recorded for owner verification; their supporting business records were not available in this read-only review.

This verdict does not establish Google indexing, rankings, traffic, conversion, or order results.

## 1. Deployment identity

### Git and release evidence

| Item | Finding |
|---|---|
| Current branch | `main` |
| Current `HEAD` | `6729402ce74e6261851be86f39d0e6746419fc78` |
| Current commit | `feat: add CatalogLoadError component for handling catalog loading errors` |
| Commit time | `2026-12-02T17:05:02+05:30` |
| Phase 10 report in repository | `frontend/docs/seo-phase-10-final-report.md` is tracked at the current `HEAD`; it records the Phase 10 local readiness snapshot. |
| Latest approved Phase 10 release commit | Not identifiable. No explicit approval marker or Git tag was found. The current `HEAD` is a repository candidate, not proof of what is serving production. |
| Vercel production deployment ID / commit SHA | Not available from the public responses or local deployment metadata inspected. No Vercel CLI was installed. A request trace header is not a deployment identifier. |
| Local Vercel project link | A `.vercel` project link exists locally, but it only establishes local project association. Its IDs are omitted and do not identify the live deployment. `.vercel/output/config.json` contains only `version: 3`. |

### Build and environment comparison

The local frontend production build command runs Vite client build, SSR build, prerendering, and sitemap/LLM generation. The local `frontend/vercel.json` contains prerendered-route rewrites, SPA fallbacks, redirects, cache/robots headers, and an `/api/:path*` rewrite to the public Render backend. The previous public audit observed the expected routes and redirects responding, but that behavior does not expose the active Vercel build configuration or the commit that produced it.

Production environment values could not be compared with local values through public GET requests. No local production environment file or secret value was read or reported. Consequently, build-time environment differences and the exact Vercel project/deployment settings remain unverified.

### Live versus local Phase 10 assets

The live URLs below returned HTTP 200. Local sizes and SHA-256 hashes are from the Phase 10 frontend build artifacts; they are local build observations, not production measurements.

| Asset role | Local Phase 10 artifact | Local bytes | Local SHA-256 | Live artifact | Live bytes | Live SHA-256 | Comparison |
|---|---|---:|---|---|---:|---|---|
| Main application JS | `index-w4ru714s.js` | 263,774 | `a93d208b34377fa6186bf038f258768a5aa1ce95dcce479000b4d79ddd365d18` | `index-DtRg5wub.js` | 265,522 | `8a4cd8029bdd076f848b4ab4f94c037102c3d87ea1aa115b2ee5fdd7a31383b9` | Different name, size, and hash |
| React JS | `react-RcVqU4ve.js` | 162,966 | `52f5a72b6b0c0e42c7f8bca6217fc30eb3d7f3946dd15120d98edc8701068e9c` | `react-RcVqU4ve.js` | 162,966 | `52f5a72b6b0c0e42c7f8bca6217fc30eb3d7f3946dd15120d98edc8701068e9c` | Exact match |
| Query JS | `query-CG5gh36i.js` | 31,677 | `8e50978df70a2675feac75bb1be2056d1081af72a333661db1d1de4a36123129` | `query-BAWr_EfC.js` | 35,111 | `00c18de7084d2449e182b3c102169b58fe6de3e8fbae7a349c8f4caff7efa1d9` | Different name, size, and hash |
| Icons JS | `icons-CTof5EQj.js` | 42,787 | `9132eb69680aebf2ff628ba4ca4e2b39cbfb33677e07c5041e78d18c27fb1857` | `icons-CTof5EQj.js` | 42,787 | `9132eb69680aebf2ff628ba4ca4e2b39cbfb33677e07c5041e78d18c27fb1857` | Exact match |
| Initial CSS | `index-DTkUChm4.css` | 156,330 | `24c59574e24898a2568072f4625f98ffa626fed2e7650e1ce2801be886af505b` | `index-DTkUChm4.css` | 156,330 | `24c59574e24898a2568072f4625f98ffa626fed2e7650e1ce2801be886af505b` | Exact match |

Three of five compared assets match exactly. The differences in the main and query chunks are real fingerprint differences, but they do not by themselves prove a wrong deployment. No local Vite `manifest.json` was found under the current `frontend/dist`; the local comparison used the Phase 10 build output filenames and recorded artifact hashes. The reason for the two differing chunks is not established.

**Deployment identity classification: UNCONFIRMED.** The local `main` revision is a candidate because it contains the Phase 10 final report, but production commit metadata and a release approval marker are unavailable. The asset evidence is mixed and cannot establish a match or mismatch.

## 2. Browser QA

Browser automation was attempted, but the available browser runtime failed to initialize with `failed to write kernel assets: The system cannot find the path specified (os error 3)`. The failure occurred in the local automation runtime. No production page was visually inspected through an interactive browser in this phase.

| Check | Result |
|---|---|
| Desktop homepage visual rendering | Not performed; browser runtime unavailable |
| Mobile homepage visual rendering | Not performed; browser runtime unavailable |
| Product, category, blog, and About visual rendering | Not performed interactively. Earlier read-only HTTP checks returned 200 for the representative routes listed below. |
| Navigation menu and search interaction | Not performed |
| Product image rendering and broken-image check | Not performed visually |
| Add-to-cart UI | Not performed; no cart/order flow was initiated |
| Mobile, tablet, desktop responsive layouts | Not performed |
| JavaScript console errors | Not available; no browser console session |
| Browser network failures / failed asset requests | Not available; no browser network session |
| Horizontal overflow, layout shifts, missing content | Not assessed visually |
| Keyboard/focus and basic accessibility | Not assessed interactively |

The preceding HTTP audit is evidence for route availability only. It does not substitute for browser QA. It recorded 419/419 sitemap routes as HTTP 200, 355/355 product pages with passing technical Product/Offer and metadata checks, and public robots, sitemap, and backend health endpoints as HTTP 200. An intentionally unknown test path returned 404 as expected. See [the first post-deployment verification report](./seo-post-deployment-production-verification.md) for its full route-level results.

Representative HTTP status evidence carried forward from that audit:

| URL | HTTP status | Notes |
|---|---:|---|
| `https://www.brajmart.com/` | 200 | Homepage |
| `https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs` | 200 | Representative product |
| `https://www.brajmart.com/category/books` | 200 | Representative category |
| `https://www.brajmart.com/blog/daily-pooja-essentials-checklist` | 200 | Representative blog article |
| `https://www.brajmart.com/about` | 200 | About page |
| `https://www.brajmart.com/shipping-delivery` | 200 | Shipping policy |
| `https://www.brajmart.com/return-policy` | 200 | Return policy |
| `https://www.brajmart.com/robots.txt` | 200 | Robots file |
| `https://www.brajmart.com/sitemap.xml` | 200 | Sitemap endpoint |
| `https://www.brajmart.com/sitemap-index.xml` | 200 | Sitemap index |
| `https://www.brajmart.com/api/health` | 200 | Public backend health endpoint |

### Manual browser checklist for the owner

Run this checklist in a normal desktop browser against production without logging in, submitting forms, or proceeding to checkout:

1. Open the homepage at desktop `1365 × 768`, tablet `768 × 1024`, and mobile `375 × 812`; confirm no horizontal overflow, clipped text, or missing sections.
2. Open the navigation menu and use search with a non-sensitive product term. Confirm menu open/close, keyboard focus, and search result navigation.
3. Visit `/product/original-tulsi-wood-stick-wicks-36-pcs`; confirm the hero/gallery images load, price/stock text is visible, image alt text is appropriate, and the **Add to Cart** control is visible and usable by keyboard. Do not click it on production unless the owner has verified that the action cannot create or update a production record. Exercise the click behavior in approved staging with disposable test data; do not enter checkout or submit an order.
4. Visit `/category/books`, `/blog/daily-pooja-essentials-checklist`, and `/about`; confirm content and links render at all three viewport sizes.
5. In browser DevTools, inspect Console and Network for JavaScript exceptions, failed first-party assets/API requests, image errors, and unexpected redirects. Do not export or share requests containing private data or credentials.
6. Check visible focus indicators and keyboard access for navigation, search, product image controls, and add-to-cart. Check text zoom and layout at 200% browser zoom.
7. If a visual performance recording is made, check for large shifts while images/fonts load. Do not treat a single local lab result as production field performance.

## 3. Public business claims requiring owner verification

The evidence column records what is publicly stated and whether supporting records were available in this review. Public copy is not independent evidence that the claim is substantiated. No supplier records, certificates, order ledger, carrier SLA, support rota, or approved policy records were provided or accessed.

| Claim | Page URL | Evidence currently available | Owner verification required | Risk |
|---|---|---|---|---|
| “Vrindavan Authentic Temple-sourced products”; “100% Genuine No duplicate items” | [Homepage](https://www.brajmart.com/) | Wording is visible in the homepage trust strip. No temple sourcing documents, supplier chain, authenticity standard, or anti-counterfeit process was available. | Confirm what “temple-sourced” and “genuine” mean for the full catalog, identify covered SKUs/suppliers, and retain source/quality-control evidence. | High — broad authenticity and origin claims can mislead if not substantiated. |
| Born in Vrindavan, nurtured in Mathura; business journey and founder story | [About BrajMart](https://www.brajmart.com/about) | The About page describes the origin and names a founder. No corporate history or dated supporting records were reviewed. | Verify the origin/history narrative and founder attribution against company records; confirm any dates or implied operating history before reuse elsewhere. | Medium — factual corporate identity/history claim. |
| 10,000+ happy devotees; 500+ products; 50,000+ orders delivered; 100+ temple partners | [About BrajMart](https://www.brajmart.com/about) | The four figures are public statements. No dated order/customer/catalog/partner records or counting methodology were available. | Confirm each figure from the applicable source system, define counting rules and an “as of” date, and verify partner status/permission where needed. | High — quantified scale and partnership claims. |
| Handpicked from temples, artisans, and trusted sources in Braj; “verified sources and sacred provenance”; purity, craftsmanship, and cultural authenticity | [About BrajMart](https://www.brajmart.com/about) | These are public statements. No source verification procedure, purchase documents, quality specifications, or provenance evidence was supplied. | Map claims to SKUs and suppliers; document how sources are verified and which material, purity, or craft attributes are checked. Remove no copy during this audit; owner should decide after verification. | High — provenance, authenticity, and purity/quality claims. |
| Product is “Original Tulsi Wood Stick Wicks”; natural Tulsi wooden sticks with cotton wrapping | [Representative product](https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs) | Product copy names materials and use. The page itself is not material/origin evidence; no supplier specification or invoice was reviewed. | Verify product composition and any Tulsi/origin meaning with supplier specifications and SKU-level records. Check any safety/use instructions against the product supplied. | Medium–high — specific composition and “original” claim. |
| Standard delivery 5–7 business days across India; express delivery 2–3 business days in select metros for ₹99; 25,000+ pin codes; all Prasadam orders dispatched within 24 hours; shipping fee/free-shipping thresholds | [Shipping & Delivery](https://www.brajmart.com/shipping-delivery) | Policy page publishes the stated times, coverage, fees, and Prasadam dispatch promise. No carrier coverage map, recent tracking data, dispatch logs, or checkout configuration was inspected for this claim review. | Confirm carrier coverage and delivery estimates by region, dispatch capacity for the 24-hour promise, current fees, and consistency with checkout and actual service. | High — specific logistics and price promises affect purchase decisions. |
| Returns within 7 days; refunds in 5–7 business days; inspection within 2 days; damaged/wrong items reported within 48 hours receive “immediate replacement or full refund” with no return shipping | [Return Policy](https://www.brajmart.com/return-policy) | Policy page publishes eligibility, timing, exclusions, and remedy wording. No approved legal policy, courier process, refund records, or support procedure was available. | Have the policy owner/legal reviewer confirm terms, exclusions, timelines, fees, and that operational systems can meet the stated remedy/refund promises. Check consistency with checkout and customer-service handling. | High — consumer-facing remedy, eligibility, and refund commitments. |
| “24/7 Support” and warm/personal customer support | [Homepage](https://www.brajmart.com/) and [About BrajMart](https://www.brajmart.com/about) | Homepage says WhatsApp, email, order tracking, and customer-service routes are available; About page describes warm support. No support rota, response-time SLA, or service records were reviewed. | Confirm what is monitored 24/7 versus self-service access, staffed hours, channels, and response expectations. | Medium–high — implies continuous support availability. |
| Certification | [About BrajMart](https://www.brajmart.com/about) and [representative product](https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs) | No named certification or certification evidence was found in these sampled pages. General purity, authenticity, and sourcing claims are present. This is not a full-site certification crawl. | Confirm whether any sitewide or product-level certification claim/badge is used elsewhere; substantiate each named certification with current, SKU-applicable evidence. | High if a certification is claimed; otherwise no specific certification claim was verified in this sample. |

**Scope note:** Public claim review covered the homepage, About, Shipping & Delivery, Return Policy, and one representative product page, plus existing Phase 10 documentation of a 142-row product content/claims owner-review queue. This is not a full crawl and review of every text block or all 355 product descriptions. The previous Phase 10 product audit specifically states that technical metadata/schema validation does not verify product claims.

## 4. Failed checks and remaining production risks

- **Deployment identity:** unresolved because no Vercel deployment record or production commit SHA was available. The differing main/query hashes are unexplained, but are not proof of a mismatch.
- **Browser QA:** unresolved. Visual rendering, menu/search behavior, add-to-cart UI, console errors, failed browser requests, image rendering, responsiveness, layout shifts, and basic accessibility remain untested.
- **Business claims:** owner evidence is outstanding for sourcing/provenance, authenticity, purity/quality, company scale/partner counts, delivery coverage/timings, returns/refunds, and support availability.
- **Environment/configuration:** production build settings and environment values cannot be inferred from local config or public routes. No credentials or environment values were read.
- **Prior audit scope:** the first audit establishes public HTTP responses and technical metadata/schema results at that audit time; it does not establish rendered browser behavior or Google-selected canonical/indexing state.

No production endpoint failure was recorded in the preceding sitemap audit. Browser-level failed requests and JavaScript console errors are **unknown**, not passed. The browser tool startup error above is an automation-environment failure, not evidence of a production site failure.

## 5. Owner actions required

1. In Vercel, identify the current Production deployment and record its deployment ID, Git commit SHA, project/target, build time, and status. Compare that SHA with the intended approved release commit. Do not rely on the asset hashes alone.
2. Confirm the approved Phase 10 release commit from the release record or approver; the local repository has no explicit approval tag/marker.
3. Run the manual browser checklist above in production, recording viewport, page URL, console errors, failed requests, and any screenshots without exposing personal data.
4. Provide the relevant supplier/provenance records, certification documentation where applicable, verified order/product/partner counts, carrier service evidence, support hours, and owner-approved returns/refund policy. Resolve the public-claims table before asserting those claims as verified.
5. If the production deployment record confirms the intended commit and the manual browser QA passes, append the deployment identity and browser evidence to this report. No Google submission or production change is part of this verification.

## Evidence references

- [First post-deployment production audit](./seo-post-deployment-production-verification.md) — public endpoint, sitemap, route, metadata, schema, and prior browser-tool limitation results.
- [Phase 10 final operating readiness report](./seo-phase-10-final-report.md) — local build evidence and existing product-claim owner-review queue.
- [Homepage](https://www.brajmart.com/), [About BrajMart](https://www.brajmart.com/about), [Shipping & Delivery](https://www.brajmart.com/shipping-delivery), [Return Policy](https://www.brajmart.com/return-policy), and [representative product](https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs) — public claim sources reviewed.
