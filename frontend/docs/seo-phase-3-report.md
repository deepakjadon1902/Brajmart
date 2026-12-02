# BrajMart SEO Phase 3 Report

**Audit date:** 1 December 2026  
**Scope:** Local prerendered routes, sitemaps, crawl directives, route links, product metadata/schema, Search Console preparation, and monitoring workflow.  
**Deployment:** Not deployed. Search Console ownership, indexing, and production responses remain unverified.

## Executive summary

The rebuilt local site contains 416 unique public prerendered routes: 355 product pages, 36 category/subcategory pages, 19 static pages, and 6 blog articles. The four child sitemaps contain exactly those 416 canonical routes. All product and public-route metadata checks pass, and every public route returned HTTP 200 with its expected canonical through the local Vite preview.

The audit found and fixed three internal route issues: blog cards linked using title text instead of the normalized sitemap slug; the Books promotion linked through a legacy category alias instead of the canonical category; and Braj Darshan breadcrumbs linked to a parent route that is not implemented. The sitemap generator also stopped assigning the current build time as `lastmod` to static pages that have no per-page content timestamp.

No Search Console property or API credentials were available. A DNS TXT record using Google's site-verification format is present at the domain apex, but its value is not reproduced here and its verification state cannot be confirmed without the owner's Search Console account. Production deployment, production HTTP/HTTPS behavior, indexing, and ranking are unverified.

## Audit findings

| Check | Result |
| --- | --- |
| Unique prerendered public routes | 416 |
| Product routes | 355 |
| Main category and subcategory routes | 8 + 28 |
| Static routes and blog articles | 19 + 6 |
| Product and public title/description duplicates | 0 |
| Product technical metadata/schema issues | 0 |
| Product pages linked to existing crawlable public routes | 355/355; no broken product/category/blog route targets found |
| Public-route `noindex` directives | 0 |
| Sitemaps: missing, extra, duplicate, query, or noncanonical URLs | 0 |
| Local HTTP preview | 416/416 routes returned 200 and the expected canonical |
| Production HTTP/redirect/TLS status | Pending; not established by local preview |

The product build snapshot has 319 Product Offers marked `InStock` and 36 marked `OutOfStock`. The audit confirms that price, currency, availability, Product JSON-LD, canonical URL, H1, image URL, and meaningful product-name alt text are present and internally consistent in the generated HTML. Stock and prices were not independently checked against the live catalog after the build snapshot was created.

### Robots and canonicals

- Public page canonicals use `https://www.brajmart.com` and match their route path.
- `robots.txt` points at `https://www.brajmart.com/sitemap-index.xml`. Its rules do not block any of the 416 sitemap routes.
- No public prerendered route has an accidental `noindex` directive.
- Private and transactional route families are excluded from sitemaps and have robots/noindex rules in the local configuration. They are listed in the exclusions section below.
- The configured legacy redirect sources do not appear in the sitemap. Redirect responses themselves still need to be checked on the deployed host.
- The `www` DNS name currently resolves through a Vercel CNAME. DNS presence does not verify the Vercel project configuration, TLS certificate, or HTTP redirect behavior.

### Sitemap audit

| Sitemap | Entries | Validation |
| --- | ---: | --- |
| `sitemap-products.xml` | 355 | XML parsed; exact product-route set; source timestamps match product records |
| `sitemap-categories.xml` | 36 | XML parsed; exact category-route set; source timestamps match category records |
| `sitemap-pages.xml` | 19 | XML parsed; exact static-route set; no `lastmod` supplied because reliable per-page modification dates are unavailable |
| `sitemap-blog.xml` | 6 | XML parsed; exact article-route set; source timestamps match blog records |
| `sitemap-index.xml` | 4 child references | XML parsed; references the four child sitemaps |

`sitemap.xml` and `sitemap_index.xml` are identical aliases of `sitemap-index.xml`. All sitemap URLs are absolute HTTPS canonical URLs on the `www` host. There are no private routes, query parameters, duplicate entries, URLs missing from prerender output, or prerendered routes missing from the child sitemaps.

The URL-level `<lastmod>` values for products, categories, and blog articles match the timestamps available in the corresponding build data. Static pages previously inherited `generatedAt` for every route even when their content had no individual edit timestamp. The generator now omits those 19 URL-level values. The sitemap index retains its generation timestamp. The source catalog timestamps were not compared with an independent database change history.

### Product indexing audit

- All 355 product routes have one unique title, one unique meta description, one self-canonical, one valid Product JSON-LD entity, a single H1 matching the Product name, a valid INR Offer price and supported availability value, and a product image with meaningful alt text matching the schema image.
- Product listing descriptions range from 102 to 1,298 characters (median 183); none are under the audit's 80-character review threshold. This is a length screen, not a complete judgment of useful or original content.
- Two exact listing-description groups are shared across six pack-size URLs: three Soan Papdi routes and three Peda routes. Their meta descriptions and titles remain unique. These six routes are marked low priority until the owner confirms that each pack-size route provides independent customer/search value.
- The existing `seo-product-content-verification.csv` contains 142 heuristic business-owner review rows. These include possible authenticity, sourcing, material/composition, ingredient, benefit/health, and duplicate-variant statements. They are review suggestions, not findings that a statement is false. Do not change these facts without the business owner or catalog team.
- Remote product images were checked for URL/schema correspondence and meaningful alt text, not fetched and visually confirmed one by one.
- 22 catalog records carry a bestseller tag. That tag is used only as a route-priority signal; it is not independently verified sales data.

## Route indexing priorities

The generated [route audit CSV](seo-indexing-audit.csv) has one row for each of the 416 public routes and includes local HTTP status, page type, canonical, robots status, sitemap, priority, recommendation, issue, action, and verification status.

| Priority | Routes | Approach |
| --- | ---: | --- |
| High | 30 | Homepage, important main commercial routes, and catalog-tagged products; inspect these first after deployment. |
| Medium | 378 | Relevant products, subcategories, blog articles, and customer-help/business information; prioritize by usefulness and owner review. |
| Low | 8 | Six pack-size variants with duplicate listing text plus the Terms and Privacy pages; keep customer utility, but do not spend early manual indexing requests here. |

The category and product pages remain technically indexable. A low priority label is a monitoring and manual inspection order, not a `noindex` instruction. The audit does not automatically request indexing for any URL.

### Excluded route families

The following families are not public search landing pages and should stay out of the sitemap: `/admin/*`, `/account`, `/login`, `/register`, `/profile/*`, `/cart/*`, `/checkout`, `/orders`, `/my-orders`, `/wishlist`, `/compare`, `/payment-status/*`, `/track-order`, `/track-orders`, `/verify-email`, `/verify-otp`, `/forgot-password`, `/oauth-callback`, `/search`, and `/api/*`. Local `robots.txt` and Vercel noindex rules cover these route groups to varying extents. A robots block prevents Google from reading a page's `noindex`; if an exposed URL must be removed from search, the page must be crawlable long enough for Google to see `noindex` or another removal mechanism. Confirm live route behavior before changing these rules. Google's [noindex guide](https://developers.google.com/search/docs/crawling-indexing/block-indexing) documents this distinction.

## Verified local fixes

- Blog-card links now use the normalized article slug used in prerender output and the blog sitemap. The blog page uses the normalized canonical path, and API requests encode existing catalog slugs before putting them in a URL path segment.
- The homepage Books promotion now links directly to `/category/books`, the canonical generated route.
- Braj Darshan breadcrumbs show the section name without linking to the absent `/braj-darshan` hub route.
- Static-page URL entries no longer claim that every page's content changed on each build. Their `<lastmod>` is omitted until per-page modification dates are available.
- Added `scripts/audit-seo-indexing.mjs` to regenerate the route CSV and check sitemap/prerender consistency. Pass `--http-base=http://127.0.0.1:4175` while a local preview is running to probe every public route.

No checkout, payment, order-management, customer-record, database, or production configuration changes were made.

## Search Console ownership and API readiness

- A DNS TXT record in Google's verification format exists at the root domain. Its value was not copied into the report and no DNS record was changed. Record presence alone does not establish that a particular Google account has verified the property.
- No local Search Console HTML verification meta tag or Google verification file was found.
- The canonical URL/sitemap host is `https://www.brajmart.com`. Prefer a Domain property for `brajmart.com` (DNS verification covers protocol and subdomain variants) and use the URL-prefix property `https://www.brajmart.com/` only if a focused view is useful.
- The Search Console API is technically usable from an authorized backend or analyst tool, but no API integration is needed for this phase. Google requires OAuth 2.0 and an account with access to the property. The read-only scope is `https://www.googleapis.com/auth/webmasters.readonly`; the `webmasters` scope can write, including sitemap submission.
- The URL Inspection API returns the indexed version only; it cannot run the UI's live test or request indexing. Current documented URL Inspection limits are 2,000 calls per day and 600 per minute per site. Search Analytics results are bounded and do not guarantee every row; each query supports a maximum requested row limit of 25,000.
- Never place OAuth refresh tokens, client secrets, or access tokens in frontend code. If an API report is later justified, use a server-side or controlled analyst environment with only the required scope.

Official API references: [API overview](https://developers.google.com/webmaster-tools/v1/api_reference_index), [OAuth authorization](https://developers.google.com/webmaster-tools/v1/how-tos/authorizing), [URL Inspection API](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect), [Search Analytics API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query), [Sitemaps API](https://developers.google.com/webmaster-tools/v1/sitemaps/submit), and [API quotas](https://developers.google.com/webmaster-tools/limits).

## Organic performance baseline template

No Search Console or GA4 historical data was accessed. Baseline values remain pending; no clicks, impressions, CTR, position, traffic, revenue, or conversion values have been invented.

| Segment | Clicks | Impressions | CTR | Average position | Period/status |
| --- | ---: | ---: | ---: | ---: | --- |
| Site total, Web search | Pending | Pending | Pending | Pending | First post-verification 28-day window |
| Branded queries | Pending | Pending | Pending | Pending | Query contains BrajMart/brand variants |
| Non-branded queries | Pending | Pending | Pending | Pending | Excludes branded queries |
| Homepage | Pending | Pending | Pending | Pending | Page filter `/` |
| Category pages | Pending | Pending | Pending | Pending | Page filter `/category/` |
| Product pages | Pending | Pending | Pending | Pending | Page filter `/product/` |
| Blog articles | Pending | Pending | Pending | Pending | Page filter `/blog/` |
| Mobile / desktop / tablet | Pending | Pending | Pending | Pending | Device dimension |
| Country | Pending | Pending | Pending | Pending | Country dimension |
| Organic landing and product conversions | Pending | N/A | N/A | N/A | GA4 after stream/event receipt is confirmed |

Use identical date windows for the Search Console comparison, start with the first 28 complete days after launch, and compare with the immediately preceding 28 days. Add a year-over-year comparison only once enough data exists. Search Console clicks and GA4 sessions are different measures and should not be forced to match.

## Google indexing issue diagnosis

| Search Console status | Meaning / common cause | How to verify | Corrective action | Index? |
| --- | --- | --- | --- | --- |
| Discovered – currently not indexed | Google knows the URL but has not crawled it; low discovery priority, weak internal linking, or crawl capacity may contribute. | Inspect URL and sitemap; check internal links and crawl stats/logs. | Link important pages from relevant categories/products; keep server stable; wait for crawl. | Only if useful and canonical. Do not repeatedly request it. |
| Crawled – currently not indexed | Google fetched the page but did not select it for indexing; duplicate, thin, low-value, or soft-404-like content may contribute. | Compare rendered Google content, canonical, title/H1, unique value, and related URLs. | Improve useful original content or consolidate duplicates; correct the response if it is a real missing page. | Only if the page adds independent value. |
| Duplicate without user-selected canonical | Similar pages exist and the site has not clearly identified a preferred URL. | Compare exact content, `rel=canonical`, internal links, sitemap entries, and redirects. | Select a preferred canonical; align links/sitemap; redirect only when pages are true replacements. | Canonical version only. |
| Duplicate, Google chose different canonical | Google selected another URL based on its signals. | Inspect Google's selected canonical and compare signals with the declared canonical. | Align content, canonical, internal links, sitemap, and redirects around the intended URL. | Selected canonical only unless evidence supports the intended URL. |
| Alternate page with proper canonical | The inspected URL points to another canonical and is being excluded as a duplicate. | Inspect the canonical target and confirm it is live, useful, and self-canonical. | No fix if the alternate is intentional; correct the canonical if it is not. | Index the canonical target, not the alternate. |
| Excluded by `noindex` | Google crawled the page and found an indexing exclusion directive. | URL Inspection: inspect rendered HTML and response headers; check Vercel rules. | Remove `noindex` only for a public page that should rank; preserve it for transactional/private pages. | Depends on purpose. |
| Blocked by robots.txt | Google's crawler cannot fetch the URL because a robots rule blocks it. | Test the deployed robots file and inspect the URL; check the matching rule. | Allow crawling for pages Google must inspect (including `noindex`); retain crawl blocks only where intentional. | Only if public and valuable. |
| Not found (404) | The URL returns not found. It can be a real removal or a broken internal/sitemap link. | Test live status; inspect links and sitemaps referring to it. | Fix the route if it should exist; remove stale links/sitemap entries; use a 301 only for a genuinely equivalent replacement. | No for a removed URL; index a valid replacement. |
| Soft 404 | The URL returns 200 but appears empty, missing, or too insubstantial to be a real page. | Inspect Google-rendered HTML, visible content, product state, and response code. | Return a real 404/410 if gone, or make the live page useful and consistent if it should remain. | Only if useful content exists. |
| Server error (5xx) | Google could not fetch the page because the host/API/CDN returned a server error. | Inspect deploy and server logs, API dependencies, CDN events, and repeated live tests. | Restore stable 200 delivery; reduce build/runtime dependency failures; retry after recovery. | After stable successful fetch. |
| Redirect error | A chain, loop, invalid destination, or unreachable target stopped Google from reaching the final URL. | Test each live redirect hop and compare it with the canonical and sitemap. | Use a direct permanent redirect to the final live canonical URL; remove redirect sources from sitemaps. | Final destination only. |

Submitting a sitemap or an individual indexing request does not guarantee that Google will crawl, index, or rank a URL. See Google's [crawling/indexing FAQ](https://developers.google.com/search/help/crawling-index-faq) and [URL Inspection guidance](https://support.google.com/webmasters/answer/9012289/).

## Production blockers and remaining risks

1. No production deployment was authorized or performed. In Vercel, confirm **Root Directory** is `frontend`, **Build Command** is `npm run build`, and **Output Directory** is `dist`. Set `BUILD_API_BASE_URL` to the approved absolute catalog API URL; the current local Vercel rewrite targets `https://brajmart-1.onrender.com/api`, while browser runtime uses `VITE_API_BASE_URL=/api`. The actual Vercel dashboard/environment values were not accessible. Verify production rewrites/redirects, HTTPS, response status, and sitemap/robots accessibility after deployment.
2. Search Console property access and verification were not available. The existing DNS TXT record must be checked from the authorized owner's GSC account before adding or changing any verification record.
3. The production sitemap index has not been fetched or submitted. Do not submit the local development URL.
4. The 142 product copy flags need business-owner review. The six pack-size variants in two duplicate-description groups need a decision on unique value; no product facts were invented.
5. Remote images were not visually checked. Availability and prices represent the prerender build snapshot.
6. The local HTML/XML audit cannot establish Google's index state, selected canonicals, Merchant listing eligibility, Search traffic, or ranking.
7. The existing full-repository lint baseline remains 225 errors and 31 warnings according to Phase 2. Targeted lint has to be interpreted separately because `src/lib/api.ts` contains pre-existing `any` errors outside the changed lines.

## Verification run

| Check | Result |
| --- | --- |
| `npm.cmd run build` | Passed; 416 routes, including 355 products, prerendered |
| TypeScript | Passed |
| Frontend tests | 168/168 passed across 20 files |
| SEO verification | Passed |
| Vercel routing checks | Passed |
| Performance budgets | Passed; 262,211 raw main JS bytes, 86,188 gzip; initial CSS 155,462 bytes; total CSS 178,888 bytes (deferred festival CSS; historical total-CSS threshold remains a warning) |
| Product audit | 355 checked; zero technical issues; 142 content review rows |
| Sitemap/route audit | 416/416; no missing/extra/duplicate URLs or mismatches; all XML parsed |
| Local Vite HTTP preview | 416/416 public routes returned 200 and matched the expected canonical |
| Checkout/payment browser tests | 24/24 mocked browser tests passed; no live payment was started |
| Targeted ESLint | Changed components and audit/generator scripts passed; `src/lib/api.ts` retains 8 existing `no-explicit-any` errors on unrelated lines |
| Production HTTP / Search Console / indexing | Pending deployment and authorized access |
