# BrajMart SEO Phase 5 Report

**Audit date:** 2 December 2026  
**Scope:** Category and supporting collection SEO using the current local build snapshot.  
**Production status:** Not deployed. No production database was read or changed. Search Console and GA4 accounts were not accessed.

## Summary

The category audit covers **36 category URLs**: 8 main categories and 28 subcategories. The local catalog snapshot contains 355 products. Category metadata and hierarchy content were made more specific, query collection canonicals were corrected, and category-to-parent navigation was improved.

The final local check found unique titles, meta descriptions, and H1s on all 36 category routes, self-canonicals and `index,follow` on all 36 routes, valid category sitemap coverage, and the expected `BreadcrumbList` and `CollectionPage`/`ItemList` schema. Three subcategories have no products in the build snapshot and ten more have five or fewer. They remain available and indexable pending a business-owner decision; none was hidden, deleted, redirected, or automatically noindexed.

## Work completed

### Category metadata and copy

- Replaced the repeated subcategory title, description, and H1 pattern with category-specific wording for all 28 subcategory routes.
- Refined the eight main category headings and descriptions. Metadata no longer appends a build-time product count, which could become stale as the catalog changes; live product counts remain visible on category pages.
- Used existing category names and taxonomy only. Copy does not claim product authenticity, temple sourcing, health benefits, or other unverified product facts.
- Made the category hub introduction describe browsing and catalog listings rather than the site's SEO implementation.
- All 36 category titles and all 36 meta descriptions are unique in the generated build. The titles were already unique before this phase, but all 28 subcategory descriptions used the same base template with the subcategory name substituted and a count appended when nonempty. The new copy is distinct by category and avoids count-dependent metadata.

### Canonicals, filters, and internal links

- Canonicals now preserve query strings for intended query collection URLs. `/shop` resolves its canonical to `/products`; a single category filter canonicalizes to the dedicated `/category/...` route; combined collection filters and sort/price/availability/rating variants are `noindex,follow` and canonicalize to their stable collection.
- This policy limits duplicate parameter combinations while keeping the stable collection URL available. Google describes faceted URL crawl management and canonical consolidation in its [faceted navigation guidance](https://developers.google.com/search/blog/2024/12/crawling-december-faceted-nav).
- Category breadcrumbs now link to their parent category. The parent page links to child categories; the global category menu exposes parents and children. Product cards link directly to product pages.
- Category product-grid behavior and add-to-cart interactions were not changed. The two first product-card images now load eagerly with high fetch priority; remaining card images retain lazy loading. Category image icons have fixed dimensions and asynchronous decoding. Product images use the product name as alt text in rendered category pages.
- Category pages do not currently have their own sort, filter, or pagination controls. The `/products` catalog has filters; filtered/sorted variations are excluded from indexing. Category lists currently show the full category assortment. For very large groups, any future pagination should have distinct crawlable page URLs and preserve product discovery.
- Existing blog content was not given generic category links. Add editorial links only when an article directly supports the linked category.

### Structured data and sitemap

- Category pages have `BreadcrumbList` and `CollectionPage` schema with an `ItemList` of up to 24 listed products. Product JSON-LD is intentionally reserved for individual product pages; Google recommends focusing product markup on product pages rather than category lists. [Google product snippet guidance](https://developers.google.com/search/docs/appearance/structured-data/product-snippet)
- Breadcrumb schema follows the visible page hierarchy: Home, parent category (on subcategory pages), current category or subcategory. Google recommends breadcrumbs that reflect a typical user path. [Google breadcrumb guidance](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb)
- All 36 category URLs in the category sitemap map to a local category or subcategory. The sitemap index lists product, category, static-page, and blog sitemaps. `robots.txt` points to `https://www.brajmart.com/sitemap-index.xml` and does not block category routes.
- Query-based purpose and tag collections are not individual prerendered pages and are not in the sitemap. They remain supporting client-rendered collections; do not add them to a sitemap until they have stable nonempty content and validated prerendered URLs.

## Local audit results

| Check | Result |
| --- | ---: |
| Main category routes | 8 |
| Subcategory routes | 28 |
| Total category routes / mapped / prerendered | 36 / 36 / 36 |
| Unique category titles | 36 / 36 |
| Unique category meta descriptions | 36 / 36 |
| Unique category H1s | 36 / 36 |
| Duplicate title, description, H1, canonical, or robots elements | 0 |
| Self-canonical category pages | 36 / 36 |
| Category pages with `index,follow` | 36 / 36 |
| Category sitemap entries mapped to catalog taxonomy | 36 / 36 |
| Category pages with BreadcrumbList and CollectionPage/ItemList schema | 36 / 36 |
| Broken category or product targets found in category HTML | 0 |
| Product records missing an image reference in the category build snapshot | 0 |
| Product-name image alts matched in rendered category HTML | All category-listed product cards |
| Exact category primary-keyword matches with Phase 4 product primary keywords | 0 |
| Search volume / competition values | Not measured |

Image URL availability and whether each remote image visually matches the product were not tested. Category schema was validated locally; live Rich Results Test results were not obtained.

### Assortment and business-owner review

Empty in the local build snapshot:

- Prasadam / Banke Bihari Prasadam — 0 products
- Clothing / Mataji Wear — 0 products
- Groceries / Ekadashi & Fasting — 0 products

Small assortments that need a distinct-value review:

- Books / Other Author — 1
- Books / Big Books — 2
- Prasadam / Radha Raman Prasadam — 1
- Prasadam / Sapt Devalay Prasadam — 2
- Accessories / Key Chain — 5
- Accessories / Bangles — 4
- Accessories / Toys — 3
- Clothing / Kids Wear — 3
- Incense/Pooja Items / Pooja Samagri — 4
- Incense/Pooja Items / Pooja Vessels & Diya’s — 5

The build snapshot can change. The owner should confirm whether the three empty categories are active, seasonal, or obsolete before choosing to retain, populate, redirect, or noindex them. The four named prasadam subcategories (ISKCON, Banke Bihari, Radha Raman, Sapt Devalay) need a business-owner check that their labels and any product-level sourcing language are supported. Review Health & Wellness product statements for unsupported benefits. These checks are recorded in [the category optimization audit](seo-category-optimization-audit.csv).

## Keyword strategy

The intent map covers 46 landings: 36 category routes, `/categories`, `/products`, seven purpose collections, and the internally linked accessories tag collection. Primary and secondary phrases are hypotheses inferred from the visible catalog names, taxonomy, and storefront function. The comparison against all 355 Phase 4 product primary keywords found no exact phrase collision. Shared category words in product secondary keywords are expected and do not by themselves establish cannibalization.

No keyword-volume, competition, Search Console query, ranking, click, or conversion data was available. Do not treat the map as measured demand. Use Search Console query data after deployment to revise priorities. Google may choose title links and snippets from page content and other signals; metadata is not a guarantee of the text Google will display. [Google title-link guidance](https://developers.google.com/search/docs/appearance/title-link) and [snippet guidance](https://developers.google.com/search/docs/appearance/snippet)

## Deployment readiness

- **Build:** Passed; 416 public routes prerendered, including 355 product routes, 36 category routes, 6 blog routes, and 19 static routes.
- **TypeScript:** Passed.
- **Frontend unit tests:** 168 / 168 passed.
- **Checkout/payment browser tests:** 24 / 24 passed.
- **SEO verification:** Passed for category metadata, canonicals, schema, internal category/product links, robots and sitemap consistency, and collection query canonical behavior.
- **Vercel routing verification:** Passed for prerender rewrites, `/shop`, legacy redirects, static assets, and SPA routes.
- **Targeted ESLint:** 0 errors in the Phase 5 page, metadata, and audit-script files. Repository-wide lint was not rerun for this category-only phase.
- **Build warnings:** Vite reported stale Browserslist data; prerender also logged the existing unavailable-local-storage warning from persisted settings. Both builds and prerender completed successfully.

This verifies the local build and configuration only. Production HTTP status codes, deployed redirect responses, production environment variables, image CDN responses, Search Console indexing, selected canonicals, and live structured data remain unverified. Google notes that submitted sitemap URLs are hints and that URL Inspection reports Google's observed indexing and canonical state. [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) and [URL Inspection guide](https://support.google.com/webmasters/answer/9012289/)

No deployment or production database write was performed.

## Post-deployment Google Search Console plan

Complete these checks after an authorized production deployment.

1. Open the verified Search Console property for `https://www.brajmart.com/` (or the verified Domain property for `brajmart.com`). Confirm that the canonical `www` host resolves successfully.
2. In **Indexing → Sitemaps**, submit the exact index URL: `https://www.brajmart.com/sitemap-index.xml`. Confirm that the status is successful and review the child sitemaps and discovered URL counts. Do not submit a local or preview URL. Google supports submitting one sitemap index for its child sitemap files. [Google sitemap submission guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
3. Use **URL Inspection** on these representative production URLs:
   - Homepage: `https://www.brajmart.com/`
   - Category hub: `https://www.brajmart.com/categories`
   - Main category: `https://www.brajmart.com/category/books`
   - Populated subcategory: `https://www.brajmart.com/category/books/prabhupada-books-hindi`
   - Product: `https://www.brajmart.com/product/bhagavad-gita-as-it-is-hindi-by-a-c-bhaktivedanta-swami-prabhupada`
4. For each URL, run **Test Live URL**. Check fetch status, indexing allowed, rendered page, declared canonical, and (for indexed results) Google-selected canonical. If a page should be indexable and the live test passes, request indexing for the homepage and a small representative set. A request is not an indexing guarantee. [URL Inspection guide](https://support.google.com/webmasters/answer/9012289/)
5. In **Page indexing**, review excluded/not-indexed reasons and compare submitted URLs with indexed URLs. Pay particular attention to the three currently empty category pages and unexpected alternate canonicals. Do not ask Google to index the empty pages until the owner confirms their business purpose and the product set is current.
6. In **Performance → Search results**, select Web search and compare the first 28 days after deployment with the preceding 28 days. Filter Pages for `/category/` and `/product/`; export queries, clicks, impressions, CTR, and average position. Also review device and country segments. Record trends; do not interpret short-term changes as guaranteed ranking outcomes. [Search Console Performance report](https://support.google.com/webmasters/answer/10268906)
7. Run Google’s **Rich Results Test** on the representative product URL and review Product/Offer errors. Check Breadcrumb enhancements in Search Console when Google has crawled the deployed pages. Category `CollectionPage` markup is for page understanding; do not expect it to qualify a category URL for a product rich result. [Rich Results Test](https://support.google.com/webmasters/answer/7445569?hl=en)

## GA4 conversion validation plan

- Verify that the GA4 web data stream is the intended production property. The frontend reads `VITE_GA4_MEASUREMENT_ID` and has a code fallback of `G-CWTBY3XKNW`; use the correct stream ID consistently in the frontend and backend.
- Set `GA4_MEASUREMENT_ID` and `GA4_API_SECRET` only in the backend production environment. Never put the API secret in a `VITE_` variable or browser code. Confirm the frontend and backend IDs match without exposing the secret.
- In GA4 DebugView, verify consent-permitted funnel events such as `add_to_cart`, `begin_checkout`, and `add_payment_info`, with INR and accurate item identifiers/values.
- BrajMart blocks browser-originated `purchase` events. The backend sends a GA4 Measurement Protocol purchase only after a verified Razorpay order and when the required consent/client context exists. Verify the confirmed event in GA4 with a controlled authorized flow; check unique `transaction_id`, `currency`, `value`, `items`, and duplicate suppression. The current backend path does not emit a COD purchase event; the business owner must decide how to measure COD conversions without counting unverified orders.
- Mark `purchase` as a key event in GA4 after validating the event. DebugView and the ecommerce purchase report are the recommended checks. [GA4 purchase event setup](https://developers.google.com/analytics/devguides/collection/ga4/set-up-ecommerce) and [ecommerce validation](https://developers.google.com/analytics/devguides/collection/ga4/validate-ecommerce)

## Remaining risks and decisions

1. Business owner confirmation is needed for the three empty categories, the ten low-count categories, the temple/organization category labels, and Health & Wellness product claims.
2. Dynamic `?purpose=` and `?tag=` landings are client-rendered and not in the sitemap. If any should be a major organic landing, create a stable prerendered route and verify its distinct product set before indexing it.
3. Product image paths and alt labels are present in the local build, but remote availability and visual product matching need a live image audit.
4. Production HTTP responses, redirects, environment settings, Search Console, and GA4 credentials/events still require post-deployment access and validation.
5. Category pages have no pagination or in-category filters. The long Idols & Shringar list (124 products in this snapshot) may merit a separately planned UX review; do not add URL variants without canonical/indexing tests.
6. This report makes no claim about rankings, traffic, revenue, Search Console verification, or production readiness beyond locally verified configuration.

## Generated artifacts

- [Category keyword map](seo-category-keyword-map.csv)
- [Category optimization audit](seo-category-optimization-audit.csv)
- The audit generator is [generate-category-seo-phase5.mjs](../scripts/generate-category-seo-phase5.mjs); SEO validation is [verify-seo.mjs](../scripts/verify-seo.mjs).
