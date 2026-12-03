# BrajMart 90-Day Organic Growth Plan

**Plan window:** 3 December 2026–2 March 2027  
**Purpose:** Build a measured, owner-approved growth routine. This plan does not promise rankings, organic sessions, or orders.

## Readiness gates

Before evaluating outcomes, the owner should establish the Search Console property and GA4 stream, confirm consent behavior, and document source-date baselines. The current catalog feed audit has 0 eligible items; no Merchant Center feed should be submitted until the product and account queue is resolved. GA4 verified `purchase` tracking currently covers Razorpay only, so all-method organic revenue/conversion is not yet reliable.

## Days 1–14: establish trusted measurement and ownership

- Verify a Domain Search Console property for `brajmart.com` or the canonical `https://www.brajmart.com/` URL-prefix property. When authorized, add the sitemap index and record status; do not request indexing for individual URLs without explicit authorization.
- Verify the GA4 production stream, consent accepted/denied behavior, client ecommerce events in DebugView, and purchase receipt in an approved sandbox/test stream. Resolve GA4 key-event and transaction-ID behavior. Do not use live orders/payments for testing.
- Set the baseline from complete equal periods: organic clicks/impressions/CTR by product, category, and article page groups; GA4 organic landing sessions and funnel events by `google / organic`; field CWV availability by device.
- Assign owners and evidence locations for the 142 flagged product claims, two duplicate SKU pairs, 34 incomplete variant models, three empty categories, ten low-inventory categories, and public shipping/return/support/sourcing claims.
- Record gaps plainly as unavailable; do not backfill missing account data from local audit results.

**Deliverables:** verified account/property aliases, first dated scorecard, data-access owners, product/claims review tracker, event QA record.

## Days 15–30: remove discovery and trust blockers

- Review GSC indexing/page reasons, Google-selected canonicals, sitemap processing, and sample routes for homepage, category, product, and blog. Fix only issues supported by evidence.
- Review Search Console query/page data for category demand and product discovery. Identify pages with impressions but weak click-through or mismatched queries; do not treat average position as a promise.
- Complete the first batch of owner-supported product facts and duplicate SKU decisions. Update only through the authorized catalog process, not by inference in SEO copy.
- Confirm that shipping, returns, delivery, support, sourcing and authenticity claims match current operating evidence. Record decisions; avoid unsupported trust labels.
- If Merchant Center account exists, inspect account/data-source diagnostics read-only. Do not upload the current feed.

**Deliverables:** prioritized technical issue list, approved product facts, policy/copy decision log, GSC page-group baseline.

## Days 31–60: strengthen high-intent product and category paths

- Select a small set of product/category pages using actual impressions, clicks, inventory, margin/business priority and customer usefulness. Improve only verified titles, descriptions, images/alt text, variant clarity and internal links.
- Resolve remaining empty/low-inventory category decisions with merchandising. Keep or alter indexability only after the owner decides whether each collection serves customers.
- Publish up to two fact-checked how-to or buyer guides based on real query/page evidence and subject-matter review. Link them contextually to available products/categories and ensure every claim is supported.
- Fix GA4 purchase fee mapping and consent-withdrawal flow under separate privacy/payment review. Add Cashfree/COD measurement only after engineering design, sandbox tests and privacy approval. Keep live payment/order flows unchanged until approved.
- Re-audit the Merchant Center fields. If verified products remain incomplete, keep feed submission blocked; if any become eligible, independently review a local feed artifact before asking for explicit submission authorization.

**Deliverables:** approved page updates, category decision record, first content pieces, reviewed tracking plan, updated local feed audit if catalog data changes.

## Days 61–90: measure, refine, and approve the next cycle

- Compare complete 28-day periods and same-period year-over-year data only when available. Review clicks, impressions, CTR, landing sessions, product views, add-to-cart and checkout progression by page type and device.
- Treat organic purchase conversion and revenue as incomplete until Razorpay, Cashfree and COD measurement coverage and consent are verified; reconcile attributed purchases against the order ledger with an approved privacy-safe method.
- Review CWV field data at p75 for mobile/desktop; fix repeatable LCP/INP/CLS problems by route group. Do not use local lab CLS as production proof.
- Publish up to two more fact-checked guides if early content is useful and source data supports them. Refresh category copy/internal links where measured query intent and assortment justify changes.
- If product data reaches readiness, review feed eligibility, shipping and return settings, image availability, and policy diagnostics. Obtain explicit authorization before any feed upload.
- Close the quarter with decisions for the next 90 days based on measured search visibility, qualified sessions, merchandising priorities and customer feedback.

**Deliverables:** 90-day scorecard, experiment/maintenance backlog, next-quarter content brief, owner sign-off for any feed or external change.

## Scorecard

| Outcome | Measure | Source and guardrail |
|---|---|---|
| Qualified visibility | Organic impressions and clicks by non-brand query/page type | Search Console; retain ambiguous/branded grouping as unknown until approved. |
| Search result fit | CTR and query-to-landing-page fit | Search Console; compare same property, search type, period and filters. |
| Product discovery | Product/category landing sessions, `view_item`, list selection, add-to-cart | GA4 after consent/event QA; do not infer from sitemap counts. |
| Checkout progression | `begin_checkout`, `add_shipping_info`, `add_payment_info` | GA4 by consented session; inspect event receipt before interpreting drop-off. |
| Organic orders | Verified purchases and organic conversion rate | Report only after all payment methods and attribution are verified; separate order ledger from GA4. |
| Product quality | Verified claims, unique identifiers/variants, current price/stock/image consistency | Catalog and owner queue; keep unresolved products out of feed. |
| Customer trust | Policy accuracy, support promise accuracy, image correctness, complaint themes | Business records/customer-service review; no unsubstantiated claims. |
| Field usability | p75 LCP, INP, CLS by device and URL group | Search Console/CrUX field data; label insufficient samples as unavailable. |

## Operating principles

Use real account data for prioritization, preserve source/date/filter context, review product facts with business owners, protect customer privacy, and avoid changing payment, shipping, inventory, or order behavior as an SEO experiment. Search visibility and conversion results remain uncertain until measured; no ranking or order outcome is guaranteed.
