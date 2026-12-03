# BrajMart Business Owner Verification Queue

**Purpose:** Record facts that require catalog records, supplier evidence, policy authority or operational confirmation. SEO heuristics and public copy are not proof that a claim is false or true. No product facts or claims were invented, approved, rewritten or removed.

The public-copy observations below are transcribed from the read-only production claim review recorded on 2 December 2026. The pages were not freshly fetched in this run because production browser access was unavailable.

## Product claims: 142 items

- [ ] Review every row in [`seo-product-content-verification.csv`](./seo-product-content-verification.csv) (142 products). Confirm sourcing, origin, authenticity, material/composition, ingredients, health/benefit and other flagged claims against supplier or business records.
- [ ] For each row, record owner, evidence source/date, approved wording, correction/removal decision and catalog SKU. The queue flags review needs; it does not establish misinformation.
- [ ] Visually verify all product images against their product, rights, remote availability, dimensions and alt text. Local image URL/schema path consistency is not visual evidence.

## Identifier and variant cleanup

- [ ] Resolve duplicate SKU `25`: `girls-blue-floral-radha-rani-inspired-lehenga-choli-set` and `janmashtami-special-kanha-shringar`.
- [ ] Resolve duplicate SKU `BM-000384`: `radha-kund-dark-tilak` and `radha-kund-dark-tilak-brajmart`.
- [ ] Review distinct stable variant identifiers, item grouping and direct variant URLs for these 34 products:

`angarag-natural-bathing-soap`, `arhar-dal-pure-chemical-free-goshala-product`, `bilona-pure-ghee`, `boys-dhoti-and-kurta-bagalbandi-set`, `brass-laddu-gopal`, `brass-ladli-ju-idol`, `chaitanya-and-nityanand-mahaprabhu-idols`, `chicory-coffee-caffeine-free-coffee`, `cold-pressed-coconut-oil`, `cotton-plain-white-kurta-large-size`, `designer-laddu-gopal-mukut`, `distilled-cow-urine-go-ark`, `go-ark`, `gomata-honey`, `gomata-natural-honey`, `green-border-jute-dhoti`, `half-sleeve-white-kurta`, `handpainted-laddu-gopal`, `herbal-phenyl`, `iskcon-prasadam-chocolate-kaju-barfi-500g`, `janmashtami-dress-for-kids`, `krishna-dress-for-kids`, `laddu-gopal`, `laddu-gopal-stone-poshak`, `natural-attar-roll-on-perfume`, `pastel-frill-poshak`, `plain-white-cotton-kurta-full-sleeves`, `radha-krishna-poshak`, `red-thin-border-jute-dhoti`, `thick-blue-border-cotton-dhoti`, `thick-yellow-border-jute-dhoti`, `vedamrut-cow-a2-pure-ghee`, `white-dhoti-kurta-set-for-kids`, `wild-forest-honey-500g`.

- [ ] Verify product condition, brand source, and actual GTIN/UPC/EAN or manufacturer MPN where present for all products. Current feed audit found 0/355 eligible records because required identity/condition data is not owner-verified. Do not reuse BrajMart SKU as a manufacturer identifier or submit a feed until data and account diagnostics are resolved.

## Category and inventory decisions

- [ ] Decide whether each empty subcategory is active, seasonal, obsolete or awaiting assortment: Prasadam / Banke Bihari Prasadam (0); Clothing / Mataji Wear (0); Groceries / Ekadashi & Fasting (0).
- [ ] Review the ten subcategories with five or fewer products in the audited snapshot: Books / Other Author (1); Books / Big Books (2); Prasadam / Radha Raman Prasadam (1); Prasadam / Sapt Devalay Prasadam (2); Accessories / Key Chain (5); Accessories / Bangles (4); Accessories / Toys (3); Clothing / Kids Wear (3); Incense/Pooja Items / Pooja Samagri (4); Incense/Pooja Items / Pooja Vessels & Diya’s (5).
- [ ] Confirm current counts before making any merchandising, redirect, indexation or taxonomy decision. No category changes were made.

## Public business claims

| Claim requiring verification | Public page | Evidence available in audit | Owner evidence/action | Risk |
|---|---|---|---|---|
| “Vrindavan Authentic Temple-sourced products”; “100% Genuine No duplicate items” | [Homepage](https://www.brajmart.com/) | Public trust-strip wording; no supplier chain, sourcing documents or authenticity process reviewed. | Define coverage, meaning, SKU/supplier mapping and retained evidence. | High |
| “Born in Vrindavan, nurtured in Mathura”; founder/business origin | [About](https://www.brajmart.com/about) | Public narrative and founder attribution; no dated company history records reviewed. | Confirm history, identity and any implied dates. | Medium |
| 10,000+ devotees, 500+ products, 50,000+ orders, 100+ temple partners | [About](https://www.brajmart.com/about) | Public figures; no dated source-system counts or methodology reviewed. | Reconcile each figure, define counting method/as-of date, verify partner status/permission. | High |
| Handpicked from temples, artisans and Braj sources; verified provenance, purity, craftsmanship and authenticity | [About](https://www.brajmart.com/about) | Public claims; no source verification procedure or product-specific evidence reviewed. | Map each statement to suppliers/SKUs and quality checks. | High |
| “Original Tulsi Wood Stick Wicks”; Tulsi wood and cotton composition | [Product page](https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs) | Product copy only; no supplier specification or invoice reviewed. | Verify materials, origin meaning and product safety/use instructions. | Medium–high |
| 5–7 business day standard delivery; 2–3 day express in select metros for ₹99; 25,000+ pin codes; Prasadam dispatch within 24h; fees/free-shipping thresholds | [Shipping & Delivery](https://www.brajmart.com/shipping-delivery) | Public policy copy; no carrier coverage map, tracking sample, dispatch logs or checkout config reviewed. | Confirm coverage, actual service levels, capacity, fees and checkout consistency. | High |
| 7-day returns; 5–7 day refunds; 2-day inspection; damaged/wrong items within 48 hours receive immediate replacement/full refund/no return shipping | [Return Policy](https://www.brajmart.com/return-policy) | Public policy wording; no approved legal policy, refund records or support procedure reviewed. | Legal/policy owner to verify terms, exclusions, timing and operational capability. | High |
| “24/7 Support” | [Homepage](https://www.brajmart.com/) and [About](https://www.brajmart.com/about) | Public wording and self-service/contact links; no staffing rota or response SLA reviewed. | Specify staffed hours, monitoring vs self-service and expected response. | Medium–high |
| Certification or certification badges | About and sampled product page | No named certificate found in the sampled pages; this was not a full-site badge crawl. | Confirm if certification is claimed anywhere else and retain current SKU-applicable certificates. | High if claimed |

## Operational and account-owner actions

- [ ] Confirm `BUILD_API_BASE_URL` points to the approved non-production catalog source for local/release builds. No environment values are included in this report.
- [ ] Have the privacy/legal owner verify consent language, retention, jurisdiction and consent withdrawal behavior.
- [ ] Provide authorized GA4/Search Console/Merchant Center account review if those measurements are part of release sign-off. No access or account-side verification occurred here.
- [ ] Confirm whether verified purchase reporting should support Cashfree or COD; current verified server coverage is Razorpay-only. Any implementation requires separate approval and tests.
- [ ] Sign off on claims, product identifiers, category decisions, policies and release candidate before deployment. This work did not deploy.
