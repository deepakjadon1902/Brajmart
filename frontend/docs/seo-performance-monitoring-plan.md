# BrajMart SEO and performance monitoring plan

## Data sources and reporting windows

| Area | Metrics | Source | Freshness / comparison |
|---|---|---|---|
| Organic search | Clicks, impressions, CTR, average position, query/page, country, device | Google Search Console Search results export or authorized API | Daily snapshots; compare complete last 7 vs previous 7 days, last 28 vs previous 28 days, and last 3 months vs prior 3 months. Exclude incomplete current days from equal-period comparisons. |
| GA4 acquisition | Organic sessions, landing pages, engaged sessions, conversions | GA4 reports or authorized Data API | Daily; attribution definitions and reporting identity must be recorded with the import. |
| Ecommerce funnel | `view_item`, `add_to_cart`, `view_cart`, `begin_checkout`, `add_shipping_info`, `add_payment_info`, verified `purchase`; users/sessions and step rates | GA4 reports; reconcile purchases and gross revenue against verified backend orders | Daily/weekly; mark GA4 attribution and backend payment/order counting separately. Never infer revenue from client-side events. |
| Product/category/content | Product views/add-to-cart/purchases, category engagement, blog landing performance, search-result selection | GA4 + Search Console | Weekly; classify page type from canonical path rules and keep Search Console page and query metrics separate. |
| Indexing and technical SEO | Submitted/discovered/indexed URLs, exclusion reasons, selected canonical, crawl errors, sitemap response, prerender route count, structured-data validation | Search Console, build artifacts, scheduled URL checks, structured-data tests | After each release for build artifacts; weekly for Search Console and route checks. |
| Core Web Vitals | LCP, INP, CLS | Search Console/CrUX field data; optional consented RUM | Use the field reporting period and device cohort shown by the source. Do not treat Lighthouse/local measurements as field data. |
| Lab performance | FCP, TTFB, LCP, CLS and HTTP status on representative routes | `scripts/audit-phase9-performance.mjs` against local/approved preview | Run before releases and after material frontend changes; keep environment, route, timestamp, browser and build identifier with results. |

## KPI definitions

- Search CTR = clicks / impressions. Average position is descriptive and must be paired with clicks, impressions, query/page mix, and period context.
- Funnel step rate = distinct eligible users or sessions reaching the next step / eligible distinct users or sessions at the prior step. Use the same GA4 scope, identity, date range, and consent population for both steps.
- Cart abandonment = eligible sessions with `view_cart` or `begin_checkout` and no attributed verified purchase under a documented session window. Checkout abandonment uses `begin_checkout` as the denominator. Label these GA4-attributed estimates; reconcile with order records before business decisions.
- Average order value = verified merchandise/order revenue divided by verified paid orders. State treatment of shipping, taxes, COD, refunds, cancellations, and currency.
- Branded/non-branded query grouping should use an owner-approved brand/variant list and retain ambiguous queries as unknown.
- Product rankings must be described as measured views, add-to-cart activity, and verified sales. Do not label products as bestsellers from impressions or clicks.

## Alert rules

| Alert | Threshold | Action / owner |
|---|---|---|
| Sitemap unavailable | Sitemap index returns non-2xx or invalid XML in two checks 5 minutes apart | Engineering: inspect Vercel rewrite/static output and sitemap generation. |
| Important route failure | Homepage, key category, representative product, or blog route returns 4xx/5xx in a release smoke check | Engineering: block release and inspect route/prerender output. |
| Prerender route count | Route count differs from expected generated manifest count (currently 419 at the Phase 9 baseline) | SEO/engineering: inspect catalog input and generation report before publishing. |
| Canonical/schema validation | Any generated public route has an invalid or missing canonical, or product JSON-LD fails required-field validation | Engineering/SEO: inspect the source route and rerun validation. |
| Performance budget | Existing `verify:performance-budgets` fails, or a repeatable route lab metric regresses by >20% against the same environment baseline | Engineering: reproduce with identical build/device/network settings before triage. Do not claim field impact from lab results. |
| Analytics initialization | Consent-accepted smoke test does not initialize configured GA4/GTM path, or denied-consent test loads a marketing tag | Engineering/privacy owner: inspect consent and tag configuration. |
| Purchase duplication | Same verified transaction has more than one server purchase event reservation/send | Engineering: inspect idempotency logs and vendor diagnostics; do not alter payment verification. |
| Import freshness | Connected report is older than 3 days or import failed twice | Analytics owner: reconnect/export and record source date. No automated import is active today. |

## Core Web Vitals interpretation

Use field data at the 75th percentile. Google's current “good” targets are LCP ≤ 2.5 seconds, INP ≤ 200 milliseconds, and CLS ≤ 0.1. CrUX and Search Console coverage may be insufficient for some routes or devices; show “not enough data” instead of zero. The local Playwright audit records lab LCP/FCP/TTFB/CLS only and does not measure standard INP or establish field compliance. See [web.dev Core Web Vitals thresholds](https://web.dev/articles/defining-core-web-vitals-thresholds).

## Run the local route audit

From `frontend`, start `npm run preview -- --host 127.0.0.1 --port 4173` after a complete production build. In PowerShell run `$env:PREVIEW_BASE_URL='http://127.0.0.1:4173'; npm run audit:phase9-performance`. The script reads representative routes from generated sitemaps, checks HTTP status, and emits JSON snapshots. It is a lab tool; results are not stored or uploaded.

### Phase 9 local preview snapshot

One Chromium snapshot against the local built preview returned HTTP 200 for all four routes:

| Route | TTFB | FCP | LCP | CLS |
|---|---:|---:|---:|---:|
| `/` | 51 ms | 220 ms | 404 ms | 0.0226 |
| `/category/books` | 24 ms | 436 ms | 1,052 ms | 0.1236 |
| `/product/21` | 12 ms | 292 ms | 1,044 ms | 0.0000 |
| `/blog/daily-pooja-essentials-checklist` | 19 ms | 200 ms | 292 ms | 0.0000 |

These are local lab observations on this machine and are not production CrUX results. Vite preview had no local backend service, so browser hydration requests to its local `/api` proxy were refused; route HTTP responses were still served from prerendered HTML, but these values are partial snapshots. Category CLS was 0.1236 in both snapshots; inspect layout shifts with a working approved preview and compare with field data. INP was not measured.

## Current state

No Search Console, GA4 reporting API, Merchant Center, CrUX API, alert scheduler, or durable analytics import is connected. This plan defines the reporting rules; it does not imply that reports or alerts are active.
