# BrajMart SEO Phase 4 Report

**Audit date:** 2 December 2026  
**Scope:** Product metadata and content review for the 355 product URLs in the local prerendered build.  
**Deployment:** Not deployed. No production database writes were made.

## Executive summary

The Phase 4 build retains all 355 product routes and improves the generated page titles and descriptions without changing catalog records. Product titles now use the saved product SEO title when it is complete, or a readable product-name prefix when the saved field ends in a truncation ellipsis. The generic “Buy Online at BrajMart” tail was removed. Product meta descriptions now use the catalog summary directly; repeated catalog summaries receive a product-specific label derived from the listed name.

The local audit found unique titles and meta descriptions on all 355 pages, valid self-canonicals, one matching H1 and Product JSON-LD entity per page, valid positive INR offers, and no broken product or category links. Four groups (10 products) still share identical source descriptions. Eight products now show a name-derived pack or box option at the start of the visible description and schema. The “3 Round” and “Three Round” pair remains unchanged because those labels do not establish a real product difference.

The existing 142-row owner verification queue is preserved. All 142 flagged items remain in the audit. No product facts, search volumes, rankings, clicks, or sales were invented. Remote image availability and visual accuracy are not verified.

## Product data source and boundaries

- Product records are fetched by `scripts/build-data.mjs` from the product API detail view and embedded in each prerendered route. The backend mapping in `backend/src/routes/products.ts` exposes the product name, description, meta title and description, category, images, variants, price, and stock fields used here.
- The audit used that build snapshot. It did not read the production database independently or modify database records.
- Page-rendered stock and price values reflect the build snapshot only. They need a live-catalog check before a production deployment.
- The browser can display a Google title link or snippet from other page content; Google does not promise to use the supplied title or meta description. Its title guidance favors distinct, descriptive titles without repeated boilerplate, and it documents no fixed title character limit. See [Google title link guidance](https://developers.google.com/search/docs/appearance/title-link) and [snippet guidance](https://developers.google.com/search/docs/appearance/snippet).

## Product audit results

| Check | Result |
| --- | ---: |
| Prerendered product routes | 355 |
| Unique product titles | 355 / 355 |
| Unique product meta descriptions | 355 / 355 |
| Product pages with a matching H1 | 355 / 355 |
| Valid Product JSON-LD and INR Offer checks | 355 / 355 |
| Self-canonical product URLs | 355 / 355 |
| Main image URL, schema path, and product-name alt correspondence | 355 / 355 |
| Broken product/category internal link targets | 0 |
| Product pages with category links and six related product links in prerendered HTML | 355 / 355 |
| Exact duplicate source-description groups | 4 groups / 10 products |
| Additional high-similarity pairs at the automated 0.85 threshold | 0 |
| Products in the preserved business verification queue | 142 |

The repeated descriptions are:

1. Soan Papdi: `iskcon-prasadam-soan-papdi-1kg`, `iskcon-prasadam-soan-papdi-250g`, `iskcon-prasadam-soan-papdi-500grams`.
2. Vrindavan Peda: `iskcon-prasadam-vrindavan-peda`, `iskcon-prasadam-vrindavan-peda-1kg`, `iskcon-prasadam-vrindavan-peda-500gram`.
3. Temple prasadam: `sri-sri-radha-shyam-sunder-temple-prasadam-big-box`, `sri-sri-radha-shyam-sunder-temple-prasadam-small`.
4. Tulsi Kanthi Mala: `tulsi-kanthi-mala-3-round`, `tulsi-kanthi-mala-three-round`.

The first two groups have pack-size text in their catalog names; the third has “Big Box” and “Small” in the listed names. These labels are shown at the start of the visible copy and Product description for those eight pages. The Tulsi names normalize to the same “3 Round” label, so no product distinction was added. Their owner should decide whether these are separate listings or one duplicate listing before changing the descriptions or routes.

The near-duplicate screen compares three-word description shingles using Jaccard similarity, excluding exact duplicates. It found no other pair at or above 0.85. This automated screen can miss paraphrases and is not a substitute for owner review.

### Metadata before and after

| Measure | Previous generated metadata | Phase 4 metadata |
| --- | ---: | ---: |
| Title length, minimum | 31 | 29 |
| Title length, median | 52 | 53 |
| Title length, maximum | 115 | 70 |
| Titles over 70 characters | 40 | 0 |
| Meta description length, minimum | 158 | 102 |
| Meta description length, median | 175 | 160 |
| Meta description length, maximum | 178 | 188 |

Lengths are character counts from local prerendered HTML. Google may truncate or generate result titles and snippets differently. The decrease in boilerplate does not establish a ranking or conversion improvement.

## Keyword map

`seo-product-keyword-map.csv` contains one row for each product. It assigns:

- The exact catalog product name as the primary keyword.
- Product-name queries combined with “online” and the product’s catalog category/subcategory as secondary intent estimates.
- Product-name queries with purchase, shopping, price, and availability modifiers as long-tail intent estimates.

This is a catalog-based intent map, not verified keyword research. No Search Console query data, external keyword tool, search-volume figures, or competition metrics were available. Use Search Console query data after deployment to revise the map based on observed searches.

## Product description and business verification

The source descriptions range from 102 to 1,298 characters (median 183); none are under 80 characters. Length alone does not establish usefulness, accuracy, or originality. Descriptions outside the duplicate groups were not rewritten. No unverified ingredients, material, sourcing, authenticity, religious, health, or spiritual claims were added.

The Phase 4 audit CSV retains the existing queue reason and claim-evidence terms by product route. The original `seo-product-content-verification.csv` was not regenerated or edited. The queue is heuristic: a flagged phrase requires review, not a finding that the claim is false.

Owner review workflow:

1. Match each queued route to the product ID/SKU in the catalog.
2. Confirm the flagged claim against the product label, supplier documentation, composition/ingredient record, sourcing record, or other appropriate primary evidence.
3. Confirm variant differences from the actual product or packaging, including the Tulsi round-count pair and the Big Box/Small descriptions.
4. Record the approved wording and evidence owner/date in the business content process.
5. Update catalog copy only after approval, then rebuild and rerun the product audit.

No new product-specific FAQs were added. The catalog does not provide enough verified per-product answers to create useful, distinct FAQs without repeating generic copy or introducing unsupported details. The product page already includes product details, options, delivery and return information.

## Image SEO and page review

- The main product image in local HTML has product-name alt text and matches the image path in Product JSON-LD for all 355 pages.
- Main images declare 640×640 intrinsic dimensions, load eagerly, and receive high fetch priority. Thumbnail images declare 160×160 dimensions and load lazily. Image URLs use the existing ImageKit transformation helper; no width-specific `srcset` was found in the product detail markup.
- URL syntax and rendered HTML were checked. Image CDN requests were not made, and the image content was not visually inspected. Therefore, actual HTTP availability, dimensions of the returned files, image/product correspondence, and image quality remain unverified.
- Product pages already show the H1, current displayed price, stock state, selectable options when available, add-to-cart and buy-now controls, delivery estimate, payment/return links, product details, reviews, and related products. No layout or cart/checkout/payment/order behavior was changed.
- Breadcrumbs link to the category and subcategory. Each prerendered product page includes six related product links; all product and category targets checked against the local routes exist.

## Structured data and variants

Each local product page has one Product entity and an Offer with a positive price, INR currency, and supported availability value. The local snapshot contains 319 Offers marked `InStock` and 36 marked `OutOfStock`; these counts are not a live stock verification. Product schema description uses the same visible name-derived variant line added for the eight pack/box entries.

No `ProductGroup` markup was added. The current catalog snapshot does not establish a reliable parent-product/group ID for each possible variation. Google’s variant guidance requires variant-specific identifiers and product-group relationships, so those should only be added after the catalog can supply the required relationships accurately. See [Google product variant structured data](https://developers.google.com/search/docs/appearance/structured-data/product-variants).

## Completion categories

| Category | Products | Meaning |
| --- | ---: | --- |
| Fully optimized | 0 | None can be called fully verified while remote image availability/visual accuracy and catalog claims remain unverified. |
| Partially optimized | 213 | Local metadata, routes, links, image references, and schema checks pass; remote image and primary-source fact confirmation remain. |
| Owner verification required | 142 | Preserved rows from the existing business content verification queue. |
| Blocked by insufficient information or technical issue | 0 | No local title, description, canonical, schema, offer, image correspondence, or product/category target blocker was found. |

The categories are mutually exclusive in the audit CSV; queued products are counted as owner-review required even if their local technical checks pass.

## Verification and deployment status

| Check | Result |
| --- | --- |
| Production build and prerender | Passed; 416 public routes, including 355 products |
| TypeScript | Passed |
| Frontend unit tests | 168 / 168 passed across 20 files |
| Mocked checkout/payment browser tests | 24 / 24 passed |
| SEO verification | Passed |
| Vercel routing verification | Passed |
| Targeted ESLint on modified page and generator | 0 errors; 15 existing hook warnings in other `ProductDetailPage` regions |
| Performance budget verification | No failures; total CSS historical warning remains |
| Search Console or GA4 data | Not accessed |
| Production deployment | Not authorized or performed |

Latest local build measurements: main JavaScript **262,211 raw bytes / 86,182 gzip bytes**; initial CSS **155,462 raw bytes**; total CSS **178,888 raw bytes**. The performance-budget check has no failures and retains its warning that total CSS exceeds the historical 155,000-byte reference; deferred festival CSS accounts for 23,426 raw bytes. Phase 4 did not target performance, and no performance improvement is claimed.

## Remaining risks and next actions

1. Obtain business-owner approval for the 142 queued copy records and resolve the four exact-duplicate groups, especially whether the two Tulsi Kanthi Mala listings are truly separate products.
2. Fetch the 355 production image URLs and inspect a representative set visually; confirm returned image dimensions and product-to-image correspondence before treating image availability as verified.
3. Compare the local build’s price and stock snapshot with the live catalog immediately before any authorized deployment.
4. Use Google Search Console after deployment to review real queries, indexing, selected canonicals, impressions, clicks, and CTR. The intent keyword map is a starting hypothesis only.
5. Do not infer rankings, revenue, traffic, or conversion changes from these local content and metadata checks.

## Generated artifacts

- [Product keyword map](seo-product-keyword-map.csv)
- [Product optimization audit](seo-product-optimization-audit.csv)
- [Existing content verification queue](seo-product-content-verification.csv) — preserved, not regenerated

