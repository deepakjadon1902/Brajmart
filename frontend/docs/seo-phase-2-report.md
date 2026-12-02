# BrajMart SEO Phase 2 — Production Readiness Report

**Review date:** 1 December 2026  
**Scope:** Local frontend SEO, production build and route checks, performance, catalog audit, lint, and post-deployment guidance.  
**Deployment:** Not deployed. No Search Console or Analytics account was accessed.

## Summary

The production build prerenders 416 public routes, including 355 product pages, 36 category and subcategory pages, 6 blog pages, and 19 static pages. Product and public-route metadata, canonicals, schemas, and sitemap membership pass the local audits. Checkout, order, and payment code was not changed; 168 frontend tests and 24 mocked checkout/payment browser tests pass.

The main JavaScript entry is 80,728 bytes smaller than the Phase 1 measurement. Festival CSS is loaded on demand, reducing initial CSS by 23,425 bytes while keeping it available when the festival UI is used. The main-entry and initial-CSS budgets pass. Total CSS remains above the Phase 1 total-CSS ceiling; the budget script reports that separately.

Two items need attention before a production release: verify the Vercel project’s build settings and absolute catalog API build URL, and have the business owner review the catalog claims listed in [seo-product-content-verification.csv](seo-product-content-verification.csv). No deploy or Google account verification was performed.

## 1. Diff and functionality review

- Reviewed the working-tree diff. Changes are confined to frontend SEO/page copy, generated sitemaps and `llms.txt`, audit/budget scripts, route splitting, image hints, and removal of unused frontend packages. There are no backend, payment, order, or database changes. `vercel.json` was reviewed but not changed.
- Root template metadata was brought in line with the shared BrajMart SEO defaults, and duplicate static Organization JSON-LD was removed. Organization data now comes from the shared schema used by the app and SSR.
- Five blog routes that previously rendered fallback metadata now resolve the matching prerendered post. The six prerendered blog pages have a matching H1 and one `BlogPosting` schema each.
- Category matching and canonical generation use the resolved category/subcategory names. All generated public routes have one canonical URL on `https://www.brajmart.com`; no duplicate public titles/descriptions or unexpected public `noindex` directives were found.
- `git diff --check` passed. Git printed line-ending conversion notices for existing LF files; no whitespace errors were reported.

## 2. Performance

The Phase 1 baseline recorded the main JavaScript entry at 342,899 raw bytes and CSS at 178,887 raw bytes. The Phase 2 production artifact measurements are:

| Artifact | Phase 1 | Phase 2 | Change |
| --- | ---: | ---: | ---: |
| Main JavaScript entry, raw | 342,899 B | 262,171 B (86,193 B gzip) | −80,728 B (−23.5%) |
| Initial CSS, raw | 178,887 B | 155,462 B (27,015 B gzip) | −23,425 B (−13.1%) |
| Deferred festival CSS | Included initially | 23,426 B (5,415 B gzip) | Loaded when festival UI is used |
| Total CSS, raw | 178,887 B | 178,888 B (32,430 B gzip) | +1 B; CSS was deferred, not removed |
| Previous total-CSS ceiling | 155,000 B | 178,888 B | 23,888 B above that historical limit |
| Home route chunk, raw | In the shared entry | 30,731 B (9,530 B gzip) | Split into a route chunk |

The current CSS budget measures initial render-blocking CSS at 160,000 B and reports total CSS separately; the earlier 155,000 B total-CSS ceiling remains exceeded by 23,888 B. The Home chunk is preloaded for the prerendered homepage so hydration can use the Home component immediately. Other routes no longer include Home in the shared entry. The Cart Drawer chunk is 6,473 B raw (8,000 B budget). Prerendered homepage HTML is 49,910 B gzip, with 60 product cards and an estimated 3,336 DOM elements; those budgets also pass.

Other performance work:

- Festival CSS moved to a dynamic CSS import. Festival UI renders immediately; stylesheet loading does not gate component rendering.
- Product detail thumbnails use lazy loading, async decoding, and dimensions. The main product image and blog cover image have dimensions and high fetch priority. Existing product-card and hero image handling already used responsive image URLs/srcsets and below-the-fold lazy loading.
- Google Fonts were already preconnected and loaded non-blockingly with `display=swap`; no font behavior change was needed.
- Existing marketing scripts remain deferred until user interaction or post-load idle time. Legacy GTM remains disabled. The existing browser purchase guards and server-side verified purchase handling were left unchanged.
- Removed three direct dependencies with no source/build imports: `date-fns`, `sharp`, and `embla-carousel-autoplay`. Removed the stale Vite chunk hint and `sharp` install-script allowance. The local offline uninstall reported zero vulnerabilities.

These are build-artifact measurements. No Lighthouse run, deployed-page lab test, or CrUX/Search Console field-data review was performed, so there are no LCP, INP, CLS, ranking, traffic, or conversion claims.

## 3. Product and route audit

The audit scanned all 355 product prerenders and all 416 public routes. It found:

- **355/355 products** have one unique title, one unique meta description, one canonical matching the product route, one H1 matching the Product schema name, and one parseable `Product` JSON-LD object.
- Product offers have a positive numeric INR price and a supported availability value. Each schema has a product image; the visible main image URL matches the schema image path, and its alt text matches the product name.
- No duplicate product title/meta-description pairs, missing product schemas, invalid offers, incorrect product canonicals, or unexpected public `noindex` directives were found.
- All product listing descriptions exceed 80 characters (minimum 102; median 183; maximum 1,298). Two exact listing-description groups are shared across six pack-size routes: three Soan Papdi variants and three Peda variants. The owner should confirm those shared descriptions fit the variants.
- **142 products** are in the content-verification CSV. These are heuristic flags for authenticity, sourcing, materials/composition, or benefit/health language, not findings that a claim is false. The six duplicate-description variant routes are included in that review queue.
- The automated image check compares the visible image URL with the Product schema image and checks alt text. It does not fetch every remote image or visually confirm that each photo depicts the named item; those checks remain for the business owner/catalog team.

The generated product sitemap contains 355 URLs and matches the 355 prerendered product directories exactly. The split sitemap index also points to the category, static-page, and blog sitemaps. No sitemap URL is missing from its prerender set and no prerendered product is missing from the product sitemap.

## 4. Lint, accessibility, and rendering

Repository lint still exits nonzero with **225 errors and 31 warnings**, the same count recorded before Phase 2. The remaining errors are existing repository issues, mainly explicit `any` types in API/store/admin/test code and empty-interface lint errors in UI wrappers. No Phase 2 change introduced a lint error. Targeted ESLint on the Phase 2 files reports zero errors; existing React Hook dependency warnings in `ProductDetailPage.tsx` and a Fast Refresh warning in `App.tsx` remain.

No new critical accessibility issue was found in the reviewed changes. Product images have meaningful alt text, and the FAQ uses the existing accessible accordion component. A dedicated automated accessibility scan was not run, so this is not a full accessibility certification.

## 5. Production and Vercel readiness

### Locally verified

- `npm run build` completed and prerendered 416 public routes from the live catalog snapshot available to the local build.
- `npm run verify:vercel-routing` passed the repository checks for SPA/static-route rewrites, private-route noindex headers, static asset handling, and configured redirects.
- A local Vite preview returned HTTP 200 for `/`, `/robots.txt`, `/sitemap-index.xml`, `/sitemap_index.xml`, `/sitemap-products.xml`, one category, one product, and one blog route. Required prerender files existed for the tested category/product/blog routes.
- `robots.txt` allows public crawling, blocks account/transactional/admin/API paths and query-driven filters, and names `https://www.brajmart.com/sitemap-index.xml` as the sitemap index.
- The Vercel config contains the API rewrite to the Render API, generated-page rewrites, immutable asset caching, and permanent redirect mappings. The static config check passed.

### Must be confirmed in the Vercel project before deployment

- `vercel.json` does not declare an explicit build or output directory. Confirm the Vercel project Root Directory is `frontend`, the build command is `npm run build`, and the output directory is `dist`.
- The prerender build needs an **absolute** catalog API URL. The repository’s `frontend/.env.example` documents `BUILD_API_BASE_URL` (and `BUILD_API_READY_TIMEOUT_MS`). `VITE_API_BASE_URL=/api` is the browser runtime setting and is not enough for prerender data fetching. Confirm `BUILD_API_BASE_URL` is set in the Vercel build environment; strict SEO builds stop if the catalog API cannot supply valid data.
- Confirm production `VITE_GA4_MEASUREMENT_ID=G-CWTBY3XKNW` and keep `VITE_ENABLE_LEGACY_GTM=false` until the tag container/account is reviewed. Backend GA4 purchase delivery separately needs `GA4_MEASUREMENT_ID` and a private `GA4_API_SECRET`; the secret belongs only in the backend host environment.
- Vercel dashboard settings, production environment values, production HTTP status codes, and hosted redirect responses were not accessible. Local preview 200s and static config checks do not prove production deployment behavior.

## 6. Post-deployment Google validation plan

These are instructions for the authorized site owner after deployment. Search Console and GA4 access were not available in this review.

1. In Google Search Console, select or add the property that covers `https://www.brajmart.com`. Confirm it is the canonical host used by the sitemap.
2. Open **Sitemaps**, enter `sitemap-index.xml`, and submit it. Confirm the request is successful, then inspect the discovered product, category, static-page, and blog sitemap entries. Google documents the [Sitemaps report](https://support.google.com/webmasters/answer/7451001).
3. Use the top URL Inspection field for `https://www.brajmart.com/`. Select **Test live URL** and check crawl allowed, indexing allowed, fetch success, rendered content, and the user-declared/Google-selected canonical. Request indexing if the deployed page is new or materially changed. A request is not a guarantee of indexing; see [URL Inspection](https://support.google.com/webmasters/answer/9012289).
4. Repeat URL Inspection for a representative category such as `https://www.brajmart.com/category/prasadam` and a product such as `https://www.brajmart.com/product/vedamrut-cow-a2-pure-ghee`. Check the rendered H1, canonical, visible price/stock, product image, and structured data against the page.
5. Run the product URL through Google’s [Rich Results Test](https://search.google.com/test/rich-results). In Search Console, review the **Merchant listings** enhancement report and correct required errors or mismatches between markup and visible product data. Valid markup makes pages eligible for features; it does not guarantee a rich result. See Google’s [merchant listing requirements](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing).
6. Review **Page indexing** weekly during the first month, then monthly. Look for fetch/server errors, unexpected `noindex`, duplicate/canonical selections, and important URLs in “crawled, currently not indexed.” Compare canonical URLs and sitemap discovery; expected private pages and duplicate/filtered URLs should remain excluded. See the [Page indexing report guide](https://support.google.com/webmasters/answer/7440203).
7. In **Performance → Search results**, compare the first 28 days after deployment with the preceding 28 days. Review clicks, impressions, CTR, and average position by query and page; segment by country and device. Track homepage, category, and product pages separately. Search Console’s [Performance report](https://support.google.com/webmasters/answer/10268906) is the source for those Search metrics.
8. In GA4, select the web stream with measurement ID `G-CWTBY3XKNW`. Confirm the frontend tag is sending consented browsing/funnel events. The app’s code uses server-side verified purchase delivery; confirm the backend has `GA4_MEASUREMENT_ID=G-CWTBY3XKNW` and a private `GA4_API_SECRET`, then mark `purchase` as a key event in GA4. Confirm one paid online order produces one `purchase` with the expected transaction ID and item/value fields; COD does not represent a paid purchase. Use GA4 DebugView and a staging/validation flow rather than a fake success URL. Google’s [ecommerce event setup](https://support.google.com/analytics/answer/12200568), [key event guide](https://support.google.com/analytics/answer/9267568), and [Measurement Protocol instructions](https://developers.google.com/analytics/devguides/collection/protocol/ga4/sending-events?client_type=gtag) describe the account-side checks. Keep the API secret server-side.

## 7. Remaining risks and release gate

- The 142 product-content flags require business verification. The script is a review aid, not a fact-checker. Image URL/schema correspondence passed, but all remote images have not been visually checked.
- Vercel project Root Directory/build settings and `BUILD_API_BASE_URL` still require confirmation. No production host status or redirect response was tested.
- Search Console indexing, structured-data enhancement status, GA4 event receipt, and conversion reporting remain unverified until an authorized owner checks the accounts after release.
- Repository lint remains at 225 errors / 31 warnings. No repository-wide cleanup was performed. The build also prints the existing stale Browserslist data warning.
- No deployment was performed. Wait for explicit deployment authorization after Vercel settings and product claims are reviewed.

## Verification run

| Check | Result |
| --- | --- |
| `npm run build` | Passed; 416 public routes prerendered |
| `npm run typecheck` | Passed |
| `npm test -- --reporter=dot` | 168 tests passed across 20 files |
| `PLAYWRIGHT_CHANNEL=msedge npm run test:payments` | 24 mocked checkout/payment tests passed; no real payment was started |
| `npm run verify:seo` | Passed |
| `npm run verify:vercel-routing` | Passed |
| `npm run verify:performance-budgets` | Main entry and initial CSS pass; reports the prior total-CSS ceiling as a warning |
| `node scripts/audit-prerendered-products.mjs` | 355 products audited; zero product technical issues; 142 content review rows |
| Targeted ESLint for Phase 2 files | 0 errors; existing warnings remain |
| `npm run lint` | 225 existing errors and 31 warnings |
| Local HTTP preview | 200 for eight sampled public/static endpoints |
| `git diff --check` | Passed |

The Phase 1 implementation details and initial SEO record remain in [seo-implementation-report.md](seo-implementation-report.md).
