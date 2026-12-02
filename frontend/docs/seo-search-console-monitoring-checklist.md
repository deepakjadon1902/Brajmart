# Google Search Console monitoring checklist

No Search Console account was accessed, no property ownership was verified, and no sitemap or indexing request was submitted during Phase 9.

## Owner setup and sitemap

1. Sign in to the BrajMart Google account that owns Search Console and add/select the verified Domain property for `brajmart.com` (or the approved URL-prefix property if Domain verification is unavailable).
2. In **Settings → Ownership verification**, confirm the property shows a verified owner. Record the property type and verification method in the internal operations record; do not store tokens in the repository.
3. Open **Indexing → Sitemaps**, submit the sitemap index `https://www.brajmart.com/sitemap-index.xml`. The generated index lists the product, category, page, and blog sitemaps. Confirm **Success**, record “Last read” and discovered URL counts, and inspect any fetch or parsing errors.
4. Check the public endpoints from a clean browser or HTTP monitor: `/robots.txt`, `/sitemap-index.xml`, and each child sitemap referenced by the index. Confirm successful status, XML content type, canonical HTTPS host, and that sitemap URLs are public canonical routes.

## Weekly monitoring

- **Indexing → Pages:** record indexed and not-indexed totals and counts by reason. Inspect new spikes in crawled-not-indexed, discovered-not-indexed, duplicate/canonical, redirect, blocked, soft-404, and server-error groups. Sample affected URLs before making changes.
- Inspect the URL Inspection result for the homepage, one category, one product, and one blog article. Compare user-declared canonical with Google's selected canonical; inspect crawl/index eligibility and rendered page. A live test is diagnostic and does not guarantee indexing.
- Check **Experience → Core Web Vitals** for mobile and desktop LCP, INP, and CLS groups. Record reporting period, affected URL groups, and “not enough data” status; do not substitute local Lighthouse results.
- Check **Experience → HTTPS** and any available mobile usability/security issue reports. Search Console may not expose a standalone mobile-usability report for every property; record the UI state instead of assuming a clean status.
- In **Performance → Search results**, select Web search and record clicks, impressions, CTR, and average position with the chosen period. Export query and page tables, then review country and device breakdowns. Compare only complete equal-length periods; keep branded, non-branded, and ambiguous queries separate using an approved brand list.
- Review product, category, and blog landing pages as separate page groups. Investigate impressions without clicks, click losses, and changes in query/page mix; average position alone is not a success metric.

## Suggested periods and freshness

Use last 7 days vs previous 7 days, last 28 days vs previous 28 days, and last 3 months vs previous 3 months. Exclude incomplete current days or mark them clearly. For year-over-year comparisons, require a complete comparable prior-year period and annotate site/catalog changes. Search Console data is delayed and may be revised; record export date and selected date range with every report.

## Manual export workflow

1. Use Performance report filters and export query, page, country, and device tables as separate CSVs when needed.
2. Keep the original export read-only. Store it only in an approved internal location, not in the public frontend or Git repository.
3. Record property, search type, filters, dimensions, date range, export timestamp, and source in the report. Do not combine tables with incompatible dimensions as if they were row-level equivalents.
4. Phase 9 has no CSV importer. Any future importer must validate headers, dates, numeric metrics, duplicates, source timestamp, and reject customer/PII columns before accepting data.

## API workflow (not configured)

An authorized Google Cloud project, Search Console API enablement, OAuth/service account access granted by the verified property owner, and secret storage outside the frontend are required before automation. Use Search Analytics API requests with explicit property, date range, dimensions, and row limits; preserve the request parameters and data freshness. No such connection is configured in this repository, so reports must remain manual until authorization and secure server-side integration are approved.

Official references: [Search Console Sitemaps report](https://support.google.com/webmasters/answer/7451001), [Search Analytics API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query), and [Search Console Performance report](https://support.google.com/webmasters/answer/7576553).
