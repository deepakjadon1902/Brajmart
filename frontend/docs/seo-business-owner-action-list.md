# BrajMart SEO Business-Owner Action List

This queue contains decisions that require business records, content authority, account access, or release approval. Local audit flags are prompts for review, not proof that an existing statement is false. Do not fill missing product data by inference.

## Product catalog and Merchant Center

- [ ] Review the 142 rows in [`seo-product-content-verification.csv`](./seo-product-content-verification.csv). Confirm each sourcing, authenticity, material/composition, ingredient, health/benefit, spiritual, or other factual claim against supplier/business evidence. Approve, correct, or remove copy in the authorized catalog workflow.
- [ ] Resolve the duplicate SKU value `25` shared by `girls-blue-floral-radha-rani-inspired-lehenga-choli-set` and `janmashtami-special-kanha-shringar`.
- [ ] Resolve the duplicate SKU `BM-000384` shared by `radha-kund-dark-tilak` and `radha-kund-dark-tilak-brajmart`.
- [ ] For all 355 products, verify product condition, brand source, and whether a real GTIN/UPC/EAN or manufacturer MPN exists. Verify `identifier_exists` case by case. Do not copy a BrajMart SKU into MPN or invent an identifier.
- [ ] Review the 34 products with selectable variants. Decide which options need distinct stable variant identifiers, item-group relationships, and directly selectable URLs; supply verified data through the approved catalog process.
- [ ] Visually review all primary/secondary product images against the product listing. Confirm rights, actual remote availability, dimensions, and descriptive alt text. Local path matching is not a visual CDN check.
- [ ] Confirm Google product taxonomy mapping where available. Current hierarchy supports proposed mappings for 230 products; review rather than force the remaining mappings.
- [ ] Keep Merchant Center feed submission blocked until required product attributes and account diagnostics are verified. The current generator produces 0 items; it is not currently eligible for submission.

## Category and taxonomy decisions

- [ ] Confirm whether each current empty category is active, seasonal, obsolete, or awaiting assortment: Prasadam / Banke Bihari Prasadam; Clothing / Mataji Wear; Groceries / Ekadashi & Fasting.
- [ ] Review the ten current categories with five or fewer items listed in the Phase 10 report. Confirm current inventory and customer value. Choose any retention, assortment, consolidation, redirect, or indexing policy explicitly; no automatic category changes were made.
- [ ] Verify temple/organization labels, affiliation, sourcing language, and Health & Wellness claims against business records.
- [ ] Review purpose/tag query collections. If a filter warrants a distinct organic landing, approve a stable page concept, canonical target, product set, inventory rules, and unique copy before development.

## Content and policy review

- [ ] Review six existing CMS articles for factual claims, overlap, time-sensitive prasadam menu/price/timing/fulfillment details, author/date accuracy, image relevance/licensing, and suitable alt text. Add contextual internal links only after approving the article facts. No CMS content was edited.
- [ ] Review and sign off on the three repository-managed articles before their next authorized production deployment. Supply author/editor and publication/modification dates only if accurate, and verify every linked product/category still exists.
- [ ] Confirm customer-facing business facts: legal/store identity, address/contact, delivery expectations, shipping fees, packaging, return/refund policy, payment methods, and privacy/retention wording.
- [ ] Have the privacy/legal owner review analytics consent language, jurisdictions, retention, destinations, withdrawal handling, and Consent Mode policy. Code review is not a legal-compliance determination.

## Analytics and external account verification

- [ ] Provide an authorized GA4 property/stream and DebugView/Realtime reviewer. Confirm consent behavior and ecommerce event receipt using controlled test traffic; verify dedupe and `transaction_id` with a sandbox/approved flow.
- [ ] Confirm the Search Console property as an owner and review sitemap/indexing/query/page/Core Web Vitals data. Do not report rankings or organic performance until the authorized account’s data is observed.
- [ ] Confirm Merchant Center account and diagnostic access after the product data queue is resolved. Do not submit the current empty feed.
- [ ] Decide whether verified purchase reporting should support Cashfree or COD. Current verified server purchase coverage is Razorpay-only. Do not authorize a change to payment, webhook, order, or reconciliation logic as part of this decision.
- [ ] Approve a secure design for consent withdrawal to reach server-side order contexts captured before payment verification. This requires separate backend/privacy review and dedicated tests.

## Staging and release ownership

- [ ] Confirm the configured `BUILD_API_BASE_URL` target is the approved staging/non-production API. The current strict build successfully read the configured catalog, but its environment identity must be confirmed by the owner. Do not disable strict health/catalog checks.
- [ ] Approve any staging credentials/access through the normal secret manager. Never paste secrets into reports or commit environment values.
- [ ] Complete the release checklist in approved staging, including checkout, real order-state behavior in sandbox, accessibility, redirects, robots, sitemaps, and account-side analytics validation.
- [ ] Give explicit deployment authorization only after the reviewable release candidate and blockers are resolved. Phase 10 did not deploy or request indexing.

## CRO and growth priorities

- [ ] For each of the eight CRO backlog items, approve the problem statement, event availability, primary metric, privacy/consent approach, risk, baseline window, and rollback owner before implementation.
- [ ] Do not start an A/B test until suitable traffic, analytics, consent, and experiment assignment infrastructure are verified. Record outcomes only from actual data.
