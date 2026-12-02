# BrajMart SEO Final Operating Guide

## 1. Build and prepare the local audit

From `frontend/`, install the project’s locked dependencies, then run `npm.cmd run build`. The release build uses the configured absolute `BUILD_API_BASE_URL`/approved API setting and fails on unhealthy or incomplete catalog data. Keep strict mode enabled. Do not replace the health check with fallback catalog data. Confirm the API is the approved non-production source before using it for release validation.

The production command builds Vite assets and SSR, prerenders pages, writes `llms.txt`, and generates split sitemaps. It logs route counts and catalog counts. The current verified split is 355 product, 36 category, 9 article, and 19 static/home routes.

To test local HTTP responses, start `npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort` and keep it running. In another terminal run `npm.cmd run audit:phase10 -- --http-base=http://127.0.0.1:4173`. Stop the local preview after the audit. This checks local artifacts, not the production host.

## 2. Run recurring SEO and routing audits

From `frontend/`:

```powershell
npm.cmd run verify:seo
npm.cmd run verify:vercel-routing
npm.cmd run audit:structured-data
node scripts/audit-seo-indexing.mjs --http-base=http://127.0.0.1:4173
npm.cmd run audit:phase10 -- --http-base=http://127.0.0.1:4173
npm.cmd run verify:performance-budgets
```

The Phase 10 script regenerates `docs/seo-final-route-audit.csv` and `docs/seo-unified-keyword-url-map.csv` from current prerendered HTML, split sitemaps, product/category/article source maps, and the current claim queue. It returns a nonzero exit code for technical failures and prints business review counts separately. Review the CSVs rather than relying only on the exit code.

## 3. Validate route metadata and sitemaps

Check that the sitemap index references the four expected child files, each child sitemap uses canonical HTTPS URLs without query/hash variants or duplicates, and `robots.txt` points to the canonical index. Compare child sitemap URLs to generated `index.html` route files. The current route audit includes one row per canonical route; extra flat `.html` aliases are not counted as additional routes.

For every public route, check one title, one description, one H1, one matching self-canonical, no unexpected `noindex`, and sitemap membership. Check actual hosted 200/301/404 responses and redirect chains only from an authorized deployed/staging environment. A local Vite 200 does not validate Vercel production routing.

For filter/search query URLs, follow the current canonical policy. Purpose/tag collections are not distinct sitemap pages. Do not create or index query variants without an approved stable landing, useful nonduplicate content, and validated canonical.

## 4. Validate product and article schema

Run `node scripts/audit-prerendered-products.mjs` and `npm.cmd run audit:structured-data`. Confirm product schema name/H1, image, unique SKU policy, positive INR price, availability, canonical, and visible content. Compare price/stock only to the current build source and never edit catalog facts to make a validator pass.

For articles, check BlogPosting headline versus H1, canonical/mainEntityOfPage, visible full body, internal links and factual author/date/image fields. Omit author/date claims when no verified value exists. Check CMS content in the approved CMS; do not overwrite it via a local script.

For external structured data review after deployment, use the authorized Search Console enhancement reports or Google’s Rich Results Test. A local JSON-LD pass does not guarantee Google eligibility or a rich-result display.

## 5. Review product/category/content queues

Use `seo-product-content-verification.csv`, `seo-product-feed-audit.csv`, `seo-category-optimization-audit.csv`, `seo-content-inventory.csv`, and the Phase 10 unified map. Treat rule-generated claim flags as business-review tasks, not proven falsehoods. Verify each content fact against business records. Confirm empty/low-inventory category purpose with the category owner before redirects, merges, or indexing changes.

Update source keyword maps with intended page and qualitative intent. Add real GSC query data only from an authorized export/API and record property, date range, filters, and extraction date. The current map contains no search-volume/ranking estimates. Keep filter/hub rows clearly marked as non-indexable supporting concepts where they share a canonical.

## 6. Validate Merchant feed

After an owner has filled verified catalog attributes through the approved process, run:

```powershell
npm.cmd run generate:merchant-feed
npm.cmd run validate:merchant-feed
```

Review `seo-product-feed-audit.csv` and the generated `dist/merchant-center-feed.xml`. Current output is valid XML with zero items and is not submission-ready. Do not fabricate condition, brand, identifier, variant, or taxonomy values. Only an authorized account owner may submit a feed after approval.

## 7. Monitor analytics and organic performance

GA4/GSC/Merchant Center reports are unavailable locally without authorized account data. In an authorized account, verify consent-denied behavior first, then verify consented events in GA4 DebugView/Realtime. Check event name, currency, item data, dedupe/transaction ID, and approved purchase source. Confirm that server-side purchase measurement matches verified orders without sending PII. The code audit found Razorpay-only verified purchases and a backend consent-withdrawal propagation gap; both require an approved separate plan.

In Search Console, review sitemap processing, page indexing reasons, Google-selected canonical, queries/pages, device/country, clicks/impressions/CTR/position, and Core Web Vitals. Treat average position as an aggregate indicator, not a guarantee of rank. Mark account/field data unavailable until actually inspected.

## 8. Run a performance snapshot

With a local preview running, set `$env:PREVIEW_BASE_URL='http://127.0.0.1:4173'` and run `node scripts/audit-phase9-performance.mjs`. It reports four representative browser lab snapshots for TTFB, FCP, LCP, and CLS; it sets `inp_ms` to unavailable. Do not call these field metrics. Check build budgets separately for JS/CSS and review the page’s LCP resource, image sizing, fonts, and layout stability. Use authorized Search Console/CrUX or consented RUM for field CWV.

## 9. Maintain editorial content

Review CMS articles at least quarterly and sooner for time-sensitive claims. A refresh needs a named editor, sources/business evidence, fact-check date, accurate images/alt, useful internal links, and verified author/date fields. Preserve the existing article unless an owner approves a correction/removal. Avoid high-volume templated article production.

## 10. Review CRO experiments

For every backlog idea: document the issue, hypothesis, primary metric, secondary guardrail, required event availability, consent/data handling, traffic/baseline, risk, owner, approval, implementation, measurement window, result, and keep/revise/revert decision. Do not call a proposal an experiment or an outcome without deployment and measured data. Do not alter prices, order totals, inventory, payment, shipping, or checkout status logic under a presentation-only test.

## 11. Competitor research template

Select genuine comparators only after the owner defines market, geography, assortment and customer segment. Record observation date and source URL for every public claim. Compare evidence across product assortment, category architecture, product detail completeness, educational content, internal links, search/shopping visibility, pricing/delivery presentation, trust signals, mobile usability, and conversion path. Use “not observed” where no public evidence exists. Do not copy text, images, design, trademarks, rankings, or inferred sales.

## 12. Troubleshooting

- **Strict build health/API failure:** confirm approved API identity, absolute URL, health/catalog availability, and network allowance. Preserve strict validation; never flip to fallback for a release build.
- **Route count mismatch:** compare `dist` route inventory, prerender summary, product/category/blog data, and child sitemaps; do not edit a hard-coded expected count.
- **Metadata/schema failure:** inspect prerendered HTML and source data, correct only deterministic rendering bugs, rebuild, then rerun all route audits.
- **Feed contains zero items:** inspect owner-verified condition, identifiers/brand, variants, claims, and the feed audit. Zero is the safe current result, not a reason to invent data.
- **Google reports differ from local audit:** record GSC’s observed canonical/indexing state and investigate host response, rendered content, robots, sitemap, and canonical consistency. Do not repeatedly request indexing.
- **CSS warning:** current total CSS exceeds the historical 155,000-byte reference while initial CSS is within the current 160,000-byte limit. Track route transfer and field impact before broad CSS changes.
- **High lab CLS:** identify the shifting element and remeasure with consistent route/device conditions; confirm user impact using field data before labeling a field regression.
