# BrajMart Final Merchant Center Readiness

**Review date:** 3 December 2026  
**Merchant Center account access:** Not available  
**Feed submission:** None. Do not submit the current catalog.

## Account and feed status

No Merchant Center account was connected or inspected. The latest saved product-feed audit is dated 2 December 2026 and contains 355 product rows. The generated feed file was not present in the restored local `frontend/dist` output during this review; no new feed was generated. The CSV audit is a local data snapshot and does not demonstrate approval or current stock at Merchant Center.

**Eligible products in the audited snapshot: 0 of 355.** This is an explicit audit result, not a Merchant Center diagnostic count.

## Audit of all 355 audited products

| Attribute | Audited result | Limits / owner action |
|---|---|---|
| Title | 355/355 rows have a title; the Phase 10 route audit found 355 unique product titles and unique meta descriptions. | Owner should confirm names accurately identify sellable products. |
| Description | The Phase 10 catalog snapshot had 355 descriptions, 102-character minimum, 183 median, 1,298 maximum, with no duplicate listing descriptions. | Content length/uniqueness does not verify claims. 142 products have claim-review flags. |
| Price | 355/355 have a positive price in INR in the local snapshot. | Price can change; compare feed and landing page immediately before any authorized submission. |
| Availability | 355/355 have a nonblank value; snapshot shows 319 in stock and 36 out of stock. | Snapshot is not live inventory. Refresh through the approved catalog/build process before any feed. |
| Primary image | 355/355 rows report that the visible image, alt text, and Product schema image URL match. | Remote fetch, dimensions, rights, and visual product identity were not verified. |
| Product landing URL | 355/355 canonical product URLs are unique and match the product sitemap in the saved audit. | The current production pages were not freshly fetched during this review. |
| Condition | 0/355 verified; no product condition field is present in the saved catalog audit. | Required product data; owner must determine `new`, `used`, or `refurbished` from business records. Never assume “new.” |
| Brand | 0/355 supplied with a product-level brand in the audit. | Provide only a manufacturer/product brand supported by packaging or supplier records. |
| GTIN | 0/355 supplied with a GTIN. | Do not derive from product ID/SKU. Verify from packaging/manufacturer evidence. |
| MPN | 0/355 supplied with an MPN. | Do not copy a BrajMart SKU into MPN. Verify against manufacturer records. |
| `identifier_exists` | No explicit owner-verified declaration in the audit. | Set to `no` only when the owner confirms the product has no applicable unique identifiers under Google’s rules. |
| Google product category | 230/355 have a conservative candidate mapping. | Candidate categories still need owner review; 125 are intentionally blank. |
| Shipping/returns | 0 Merchant Center account settings verified; the feed generator does not define account-level shipping or returns. | Owner must confirm target countries, transit/handling, rates/thresholds, return window/method/refund timing, and consistency with published policies. |

Google requires accurate product data and valid identifiers; `identifier_exists=no` is only appropriate when the product truly lacks applicable identifiers. Account shipping and return settings need to match the actual service and website. [Product data specification](https://support.google.com/merchants/answer/7052112), [identifier_exists guidance](https://support.google.com/merchants/answer/6324478), [account shipping setup](https://support.google.com/merchants/answer/12577710), and [return policy setup](https://support.google.com/merchants/answer/14011730)

## Blocking findings

- **142 products** are flagged for business verification of claims such as origin, authenticity, ingredients, materials, natural/pure/handcrafted statements, health claims, or other descriptive assertions. This is a heuristic review queue, not a finding that statements are false.
- **34 products** have selectable variants without distinct stable variant identifiers and directly selectable landing URLs.
- Two duplicate SKU pairs remain: SKU `25` on `girls-blue-floral-radha-rani-inspired-lehenga-choli-set` and `janmashtami-special-kanha-shringar`; SKU `BM-000384` on `radha-kund-dark-tilak` and `radha-kund-dark-tilak-brajmart`.
- The feed generator excludes products with unresolved completeness issues. Flagged copy requires an owner review whose SHA-256 matches the current title and description. Changing either field requires a fresh review.
- Public shipping and returns promises have separate owner verification needs in [`final-business-owner-verification-queue.md`](./final-business-owner-verification-queue.md). The account does not yet have verified shipping/return settings.

The detailed per-product rows are in [`seo-product-feed-audit.csv`](./seo-product-feed-audit.csv); source-to-feed mapping is in [`seo-merchant-center-field-map.csv`](./seo-merchant-center-field-map.csv). Do not populate any missing field by inference.

## Generate a pilot feed

Run `npm run build` and then `npm run generate:merchant-feed` to refresh the
eligibility CSV and obtain the copy hash for each flagged product. Keep the
review JSON with your business records. Use real public product slugs as the keys
under `products`. Record verified `condition`, `brand`, `gtin`, `mpn` or
`identifierExists` values as applicable. Add a `reference` to the business
record used to verify those fields. Use strings for identifiers to preserve
leading zeroes.

For a product with flagged claims, add a `claimReview` object containing
`contentSha256` from the current CSV row and a `reference` to the approval or
supplier evidence for that copy. Start with a few in-stock products with simple
offers and complete evidence. Run `npm run generate:merchant-feed -- path/to/review.json`
and then `npm run validate:merchant-feed`. The feed uses the stable catalog
product IDs used by the storefront's ecommerce events. The generator creates a
feed when at least one product qualifies.

## Safe owner workflow after the data is ready

1. Have the business owner verify the Merchant Center account, business identity, canonical domain, country, contact details, and site checkout/policy compliance.
2. Reconcile product names, descriptions, current prices, availability, images, condition, product brand/GTIN/MPN, and variants against source records. Record the evidence and reviewer for each approved item.
3. Resolve the duplicate SKUs and 34 variant modeling gaps. Confirm every product URL, visible offer, and image matches its feed row.
4. Configure shipping and return policies using the owner-approved operational terms. Make the account settings consistent with checkout and the public shipping/return pages.
5. Generate and validate the pilot feed using the reviewed product data. Check landing pages, images, and offers against the current public catalog before submission.
6. Keep the file local for review. Upload or schedule a feed only after separate explicit authorization and a final review of the exact 355-row eligibility report and Merchant Center destination.
7. After an authorized submission, inspect Merchant Center product diagnostics for disapprovals, price/availability mismatches, shipping/return issues, image fetch failures, and account-level problems. No submission or diagnostic review happened here. [Google product disapproval guidance](https://support.google.com/merchants/answer/13693497)

**Readiness verdict: NOT READY TO SUBMIT.** Current eligibility is 0/355; account settings and product facts require owner review.
