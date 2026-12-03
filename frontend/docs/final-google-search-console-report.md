# BrajMart Final Google Search Console Report

**Review date:** 3 December 2026  
**Access status:** No authorized Search Console account access was available in this session.  
**Submission status:** No sitemap, URL, or indexing request was submitted.

## What could be verified

No connected Search Console data source or Google account session was available. Plugin discovery returned third-party connectors that are not installed or connected; none was used. Therefore property ownership, sitemap processing, indexed-page counts, crawl errors, selected canonicals, Search performance, and Core Web Vitals reports are **unverified**.

The last documented production HTTP audit reported 419/419 sitemap URLs returning HTTP 200 and public robots/sitemap endpoints returning 200. That only verifies endpoint/route responses in that audit; it does not show that Search Console accepted the sitemap or indexed those URLs. The audit found 419 public routes in the site snapshot: 355 products, 36 categories/subcategories, 9 articles, and 19 static/home routes.

## Property and sitemap to use

- Recommended Search Console property: **Domain `brajmart.com`**. It covers protocol and subdomain variants. Domain verification requires a DNS record. If the owner cannot use DNS verification, use the URL-prefix property **`https://www.brajmart.com/`** and verify that canonical `www` property.
- Sitemap index: **`https://www.brajmart.com/sitemap-index.xml`**.
- Public robots file: `https://www.brajmart.com/robots.txt`.

The sitemap index is the intended entry point for the product, category, static-page, and blog sitemap files. The 419 count above is an expected count from the earlier production/local audit snapshot, not an expected indexed count.

## Exact owner verification steps

1. Sign in to the Google account that should own the BrajMart property and open [Google Search Console](https://search.google.com/search-console).
2. Select the Domain property `brajmart.com`. If it is absent, add it and use the DNS TXT/CNAME verification value supplied by Search Console through the authoritative DNS provider. Keep the verification record after ownership is confirmed. If DNS access is unavailable, add the URL-prefix property `https://www.brajmart.com/` and complete one of the methods Search Console offers. Only an owner can confirm this state. [Google ownership verification instructions](https://support.google.com/webmasters/answer/9008080)
3. Open **Indexing → Sitemaps** for the verified property. When the owner authorizes the setup, submit `https://www.brajmart.com/sitemap-index.xml` (or the `sitemap-index.xml` path if the form has already selected the correct property). Record the submission date, status, last read, discovered URL count, and any fetch/parse errors. This task did not submit it. [Google Sitemaps report instructions](https://support.google.com/webmasters/answer/7451001)
4. Open **Indexing → Pages**. Record indexed/not-indexed totals and trends by reason. Sample affected URLs before changing `noindex`, canonicals, redirects, or sitemap inclusion.
5. Use the top Search Console inspection bar to inspect these representative URLs:
   - `https://www.brajmart.com/`
   - `https://www.brajmart.com/category/books`
   - `https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs`
   - `https://www.brajmart.com/blog/daily-pooja-essentials-checklist`

   For each, record the indexed result, Google-selected canonical, last crawl, page fetch, indexing eligibility, and any enhancements. A live test is diagnostic; it does not prove indexing. **Do not click “Request indexing”** without separate explicit authorization. [Google URL Inspection instructions](https://support.google.com/webmasters/answer/9012289)
6. Open **Performance → Search results**. Use Web search, compare complete equal-length periods (for example, the last 28 complete days against the preceding 28 complete days), and record clicks, impressions, CTR, and average position by page, query, device, and country where useful. Keep branded and non-branded groups separate using an owner-approved brand list; leave ambiguous queries unclassified. Interpret average position as an aggregate metric, not a fixed ranking. [Google Search performance guidance](https://support.google.com/webmasters/answer/10268906)
7. Open **Experience → Core Web Vitals** for mobile and desktop. Record LCP, INP, and CLS groups, reporting window, and “not enough data” states. This is field data for eligible indexed URL groups; it is not interchangeable with local browser lab results. [Google Core Web Vitals report](https://support.google.com/webmasters/answer/9205520)

## Monitoring record

For each review, save the property, date range, report/export date, device/country/page filters, source, and reviewer in an access-controlled business location. Do not put OAuth tokens, exported customer information, or account credentials in the repository. GSC reporting can be delayed and its tables are not a complete URL inventory; use URL Inspection for a specific page. [How Search Console data is represented](https://support.google.com/webmasters/answer/96568)

## Final status

**Not externally verified.** Account access is required to verify ownership, sitemap status, indexing coverage, canonical selection, performance, and field page experience. No indexing request or sitemap submission was made in this work.
