# BrajMart Final SEO Monitoring Guide

**Effective date:** 3 December 2026  
**Status:** Operating instructions prepared; no external account data connection or alert scheduler is active.

This guide consolidates [`seo-performance-monitoring-plan.md`](./seo-performance-monitoring-plan.md), [`seo-final-operating-guide.md`](./seo-final-operating-guide.md), and the owner account checks. No new monitoring dependency or account importer was added. Search Console, GA4, Merchant Center, CrUX reporting, and the optional third-party connectors are not connected.

## Owners and cadence

| Cadence | Check | Source | Record |
|---|---|---|---|
| Daily or 15-minute external monitor | GET homepage, `/robots.txt`, sitemap index, and public health endpoint; alert after two consecutive non-2xx or malformed XML results. | Uptime monitor or approved read-only HTTP checker. | URL, status, final URL, timestamp, duration, response content-type. |
| Weekly | GSC Performance: clicks, impressions, CTR, average position, query/page, device, country; compare equal completed periods. | Verified Search Console property. | Property, date range, search type, filters, export time. |
| Weekly | Indexing Pages, sitemap processing, selected canonical issues, and representative URL Inspection samples. | Search Console. | Reason group changes, sample routes, Google-selected canonical, last crawl. |
| Weekly | GA4 organic landing sessions and ecommerce funnel by organic source/medium; track current gaps for unmeasured Cashfree/COD purchases. | Verified GA4 property. | Attribution scope, session population, event receipt, key event status. |
| After every code/catalog release | Route, canonical, metadata, Product/Offer, sitemap, Vercel routing, and performance budget audit. | Prepared local production build plus approved non-production catalog input. | Commit/build ID, API environment alias, command, result, route count. |
| Monthly | Core Web Vitals grouped by device/page type; Merchant Center diagnostics if account is approved; public claim/data review progress. | Search Console/CrUX, Merchant Center, owner queue. | Source reporting window, “not enough data” states, disapproval reasons, owners. |
| Quarterly | Reassess category taxonomy, content coverage, redirects, internal links, consent and data retention. | Actual account and catalog evidence. | Decision log and approvals. |

Google Search Console’s Performance report provides clicks, impressions, CTR, and average position; it should be interpreted with date range and dimensions. Its Core Web Vitals report is based on real-user field data for eligible indexed URL groups. [Performance report](https://support.google.com/webmasters/answer/10268906), [Core Web Vitals report](https://support.google.com/webmasters/answer/9205520)

## Existing local checks

Run these against a clean local build made with an owner-confirmed **non-production** catalog source. `npm run build` uses configured build data; do not run it until the build API target is confirmed. Do not copy secret values into logs or reports.

From `frontend`:

```powershell
npm run verify:seo
npm run audit:phase10
npm run audit:structured-data
npm run verify:vercel-routing
npm run verify:performance-budgets
```

`audit:phase10` and `audit:structured-data` regenerate audit CSVs. Run them in a disposable worktree or save/restore existing generated CSVs before/after. `verify:seo`, route checks, and local bundle budgets validate repository artifacts; none reads Search Console or proves Google indexing. For browser lab snapshots, follow the preview procedure in [`seo-performance-monitoring-plan.md`](./seo-performance-monitoring-plan.md); label those values as lab data, never field CWV.

## Endpoint checks

Use GET-only requests. A simple owner-run PowerShell smoke check can be scheduled without adding a dependency:

```powershell
$urls = @(
  'https://www.brajmart.com/',
  'https://www.brajmart.com/robots.txt',
  'https://www.brajmart.com/sitemap-index.xml',
  'https://www.brajmart.com/api/health'
)
foreach ($url in $urls) {
  try {
    $started = Get-Date
    $response = Invoke-WebRequest -Method Get -Uri $url -MaximumRedirection 5 -TimeoutSec 20
    $xmlValid = $null
    if ($url -like '*.xml') {
      [xml]$document = $response.Content
      if ($document.DocumentElement.LocalName -notin @('sitemapindex', 'urlset')) { throw 'Unexpected sitemap XML root.' }
      $xmlValid = $true
    }
    [pscustomobject]@{
      Url = $url; Status = [int]$response.StatusCode
      FinalUrl = $response.BaseResponse.ResponseUri.AbsoluteUri
      ContentType = $response.Headers['Content-Type']; XmlValid = $xmlValid
      ElapsedMs = [math]::Round(((Get-Date) - $started).TotalMilliseconds)
    }
  } catch {
    [pscustomobject]@{ Url = $url; Status = 'ERROR'; FinalUrl = ''; ContentType = ''; XmlValid = $false; ElapsedMs = $null }
  }
}
```

Do not add response bodies, credentials, personal information, or POST requests to this monitor. Extend the check to each child sitemap URL parsed from the index. For a full 419-route HTTP crawl, use the authorized release smoke process with throttling and GET-only requests; the local route audit does not substitute for live responses.

## KPI definitions and cautions

- Search CTR = clicks ÷ impressions. Use complete equal-length periods; treat average position as descriptive, not a rank promise.
- Organic landing sessions and GA4 ecommerce events are consented, attributed analytics, not a raw all-visitor count.
- GA4 purchases currently represent verified Razorpay purchases only. Cashfree and COD are not covered. Keep GA4 revenue separate from the order ledger until coverage, refunds, cancellations, and fee definitions reconcile.
- GA4 `value` is merchandise revenue after discount in the current server event; the current `shipping` value may include non-shipping charges. Resolve the mapping before using shipping/revenue breakdowns.
- Core Web Vitals are field metrics; use mobile/desktop 75th percentile and mark insufficient data explicitly. Current “good” references are LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 at p75; thresholds may evolve. [web.dev Web Vitals](https://web.dev/articles/vitals)
- Merchant Center diagnostics are unavailable until the account/feed is reviewed and approved; current feed eligibility is 0/355.

## Escalation rules

Block release review for a non-2xx key route, invalid sitemap XML, missing/duplicate canonical, a product Price/Offer mismatch, or any unexplained route/schema regression. Alert engineering on repeated endpoint failures. Have the analytics owner investigate missing or duplicated transaction IDs; do not change payment/order verification to improve a metric. Have the business owner resolve claim, identifier, inventory, shipping, and return data issues before a feed or content change.

## Monitoring template

Record: date/time and timezone; source/account alias; property or build ID; date range; page group; metrics; data freshness; route/feed sample; result; owner; next action; approval/reference. Retain raw account exports in approved restricted storage, not in the frontend repository. No importer, alert schedule, or connected account dashboard is active today.
