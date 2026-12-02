# BrajMart SEO Phase 7 — Structured Data and Merchant Center Readiness

**Verdict: PARTIALLY COMPLETE.** Local schema, catalog audit, feed-generation, and regression work is complete. The feed is deliberately empty because the current catalog lacks owner-verified condition and product-identifier information. No Merchant Center account or live Google property was accessed, and no deployment or production data change was made.

## Scope and source of evidence

This report describes the local repository and the catalog snapshot used for its current prerendered build. The build snapshot identifies a public, read-only catalog GET; production data can change and was not independently compared against the database or live website during this phase. Nothing here establishes Merchant Center approval, Google indexing, rich-result display, or Shopping visibility.

The audited prerender baseline is **419 routes**: 355 products, 36 category routes, 9 blog articles, and 19 static routes. Local schema analysis covered all 419 rendered routes and all 355 product pages.

## Initial audit and changes

The audit found both markup consistency problems and catalog data gaps. Ten implementation issue classes were corrected or handled by suppressing unsupported markup. This is a count of issue classes, not affected product rows:

1. Removed Organization JSON-LD repeated on every route; the Organization entity is now emitted on the homepage.
2. Stopped using an internal database ID as a fallback product SKU. Non-unique catalog SKUs are omitted from Product schema.
3. Emit Brand only when an explicit catalog brand exists.
4. Omit invalid or non-positive schema prices rather than presenting a synthetic zero price.
5. Removed the blanket `NewCondition` assertion because condition is absent from the catalog.
6. Removed the unverified `MerchantReturnUnspecified` return-policy assertion.
7. Emit AggregateRating only when the backend marks the rating as based on approved reviews. None qualified in this snapshot.
8. Initialize SSR variant selections consistently with the hydrated product state so the first rendered offer reflects the default selection.
9. Normalize product names and image alt text used in schema to match cleaned visible content.
10. Omit CollectionPage/ItemList markup for empty category pages while retaining their breadcrumbs and visible empty state.

Product Offer markup now identifies the seller as the BrajMart Organization, carries the public canonical product URL, and uses the catalog’s INR price and stock-derived availability. Backend changes only add an approved-review provenance flag to read responses; there were no database writes or migrations. The build data marks catalog SKUs unique across the current snapshot so schema can omit duplicate identifiers.

Other page types retain schema where supported by rendered content: Organization and WebSite on the homepage, BreadcrumbList on public routes, BlogPosting on articles, and CollectionPage/ItemList on non-empty product collections. SearchAction was not emitted. Google retired its search box visual feature; the site’s own search remains an application feature, not a reason to add redundant markup. The BlogPosting entries validate locally, but three editorial pages still need an owner/editor to supply publication dates and author attribution before those facts can be represented.

## Product and structured-data audit

| Check | Result |
|---|---:|
| Product pages rendered and audited | 355 |
| Unique product SEO titles / descriptions | 355 / 355 |
| Missing or duplicate product title/description/H1 | 0 |
| Product JSON-LD entities / Offer entities | 355 / 355 |
| Positive INR offers | 355 |
| Schema availability | 319 InStock; 36 OutOfStock |
| Unique catalog SKUs emitted in schema | 351 |
| Products with duplicate catalog SKUs | 4 products, in 2 duplicate pairs |
| AggregateRating entities with approved-review provenance | 0 |
| Explicit product brands / condition claims / return-policy claims | 0 / 0 / 0 |
| Schema audit failures / visible-content mismatches | 0 / 0 |

Across all 419 routes, the structured-data audit found 826 schema rows: 419 BreadcrumbList, 355 Product, 34 CollectionPage, 9 BlogPosting, 6 TouristDestination, 1 AboutPage, 1 Organization, and 1 WebSite. The 34 collections comprise the products listing plus non-empty category pages. Three empty category routes omit collection markup and retain breadcrumb markup.

All local product image references were present, and the visible image, alt text, and Product schema image URL agreed for all 355 products. The audit checked URL syntax/extensions and rendered consistency; it did **not** fetch remote images, inspect actual image pixels, or verify image dimensions. No duplicate primary-image groups were found in the catalog snapshot.

The detailed per-route records are in [seo-structured-data-audit.csv](seo-structured-data-audit.csv). The product-by-product Merchant Center data review is in [seo-product-feed-audit.csv](seo-product-feed-audit.csv). Existing content-verification queue [seo-product-content-verification.csv](seo-product-content-verification.csv) identifies 142 products whose descriptions contain claims that need business-owner substantiation. Do not treat words such as “natural,” “pure,” “authentic,” “handmade,” “certified,” health-related claims, or stated origin as verified merely because they appear in current copy.

### Catalog facts that still need human review

- **Condition:** missing for all 355 products. No condition was inferred.
- **Brand, GTIN, and MPN:** no explicit product-level brands and no GTIN/MPN values in this snapshot. Verify from packaging or manufacturer records. Do not reuse a SKU or database key as a manufacturer identifier.
- **Identifier existence:** 351 catalog SKUs are unique and 4 products share two duplicate SKU values. A unique BrajMart SKU does not prove that a manufacturer identifier exists or does not exist. Verify `identifier_exists` product by product.
- **Duplicate SKU pairs:** `girls-blue-floral-radha-rani-inspired-lehenga-choli-set` and `janmashtami-special-kanha-shringar` share SKU `25`; `radha-kund-dark-tilak` and `radha-kund-dark-tilak-brajmart` share SKU `BM-000384`. These values are not emitted as unique Product schema SKUs.
- **Variants:** 34 products have selectable variants without separate stable variant IDs and directly selectable variant URLs. The generator does not invent item groups or variant identifiers.
- **Descriptions and claims:** 142 products are queued for claim verification. There were no descriptions under 80 characters and no duplicate Product schema descriptions in this snapshot.
- **Taxonomy:** the generator assigned a conservative Google product category candidate to 230 products and left 125 blank where a defensible match was not established. Review every proposed category before feed use. BrajMart’s own category path remains the separate `product_type` value.
- **Blog authorship:** three editorial BlogPosting pages lack sourced author/publication-date information; no values were invented.
- **Organization facts:** local Organization details come from repository settings and have not been matched against legal/business records.

## Merchant Center feed status

A deterministic, read-only XML generator is implemented at `frontend/scripts/generate-merchant-feed.mjs`; its validator is `frontend/scripts/validate-merchant-feed.mjs`. The generator uses the public prerender catalog snapshot and canonical public slugs/URLs, not internal database IDs. It does not read customer, order, or payment data, and accepts only an owner-supplied JSON override for verified missing attributes. It does not override price, stock, link, or image from the page.

Run from `frontend` after building the site:

```text
npm run build
npm run generate:merchant-feed
npm run validate:merchant-feed
```

The output path is `frontend/dist/merchant-center-feed.xml`. Optional owner-verified attribute overrides can be supplied with `npm run generate:merchant-feed -- <path-to-json>`. The JSON format is documented by the script; use it only for evidence-backed condition, brand, GTIN, MPN, or `identifierExists` values. Do not fill it with assumptions.

**Current output: 0 items.** All 355 routes were audited; 355 were excluded from the feed pending verification. The XML is well-formed, has no duplicate IDs or links, and the validator passes, but it is not a feed ready for submission. The decisive catalog gaps are absent condition and unverified product identity/identifier data. This is safer than publishing fabricated data. It must not be submitted to Google in its current state.

The field mapping is in [seo-merchant-center-field-map.csv](seo-merchant-center-field-map.csv), and the owner checklist is [google-merchant-center-readiness-checklist.md](google-merchant-center-readiness-checklist.md). The checklist covers business identity, website claim, catalog facts, variant modeling, image fetch/quality, policy review, shipping/returns, checkout, feed upload, and ongoing diagnostics. These are manual business/account checks; no compliance determination was made.

The generator currently writes a local build artifact only; no live feed endpoint or scheduled production feed was added. In a separately authorized deployment phase, regenerate from an approved current catalog snapshot, review all CSV exceptions, run the validator, and intentionally publish the validated XML at a stable public URL. Then verify that the public URL serves the same file and that the feed matches live landing-page price, availability, variant selection, and images before connecting it in Merchant Center.

## Validation and regression checks

Completed local checks:

- Production Vite build and prerender succeeded: 355 product, 36 category, 9 blog, 19 static routes (419 total).
- `npm run typecheck` passed for the frontend.
- Backend TypeScript typecheck passed.
- Frontend unit tests passed: 168/168 across 20 files.
- Checkout/payment browser tests passed: 24/24. No checkout/payment/cart/order/authentication/shipping/admin behavior was changed.
- `npm run verify:seo` passed, including route, canonical, metadata, sitemap, rendered product, and schema checks.
- `npm run verify:vercel-routing` passed for SPA, SEO, static asset, and redirect routing configuration.
- `npm run audit:structured-data` passed across 419 prerendered routes and 355 product pages; 0 validation failures and 0 visible-content mismatches.
- `npm run generate:merchant-feed` and `npm run validate:merchant-feed` passed; output contains 0 eligible items as described above.
- Targeted ESLint on changed frontend files and Phase 7 scripts reported 0 errors and 16 warnings. Warnings were one existing Fast Refresh warning and 15 existing React hook warnings in ProductDetailPage; no repository-wide lint result is claimed.
- Local sitemap/prerender validation passed. The build emitted existing Browserslist-data and Zustand SSR-storage warnings; they did not fail the build.

No live HTTP status, remote image fetch, production redirect, or hosting environment-variable check was performed. Local Vercel routing configuration passed, but this does not establish current production-host behavior.

## Deployment and Google follow-up

There are no deployment actions in this phase. The local Vercel configuration check passed, and generated sitemap/robots assets are present in the frontend build. Before any later deployment, verify the chosen Vercel output/build settings include the intended feed artifact, ensure all public host redirects converge on the canonical HTTPS hostname, and perform live HTTP checks for the sitemap index, `robots.txt`, representative product/category pages, and feed URL. The current zero-item XML should not be connected as a product feed.

After an owner-approved Merchant Center setup, follow the manual checklist and resolve every catalog and account issue before enabling a feed. Google distinguishes valid markup from eligibility, actual rich-result display, feed acceptance, and Shopping impressions. Valid local JSON-LD does not promise any of those outcomes.

## Official references

- [Google Merchant Center product data specification](https://support.google.com/merchants/answer/7052112?hl=en)
- [Google product category taxonomy](https://support.google.com/merchants/answer/6324436?hl=en) and [official taxonomy text](https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt)
- [Google merchant listing structured data](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing)
- [Google Product snippets](https://developers.google.com/search/docs/appearance/structured-data/product-snippet)
- [Google product variants structured data](https://developers.google.com/search/docs/appearance/structured-data/product-variants)
- [Google Organization structured data](https://developers.google.com/search/docs/appearance/structured-data/organization)
- [Merchant Center website functionality requirements](https://support.google.com/merchants/answer/12056511?hl=en)
- [Merchant Center policy issues](https://support.google.com/merchants/answer/13693195?hl=en)
- [Merchant Center shipping and return configuration](https://support.google.com/merchants/answer/15254380?hl=en)
- [Google’s announcement that the sitelinks search box was retired](https://developers.google.com/search/blog/2024/10/sitelinks-search-box?hl=en)
