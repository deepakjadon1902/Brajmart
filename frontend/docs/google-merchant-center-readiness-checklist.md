# Google Merchant Center readiness checklist

This checklist is for the BrajMart business owner. Phase 7 has not created a Merchant Center account, verified the site, submitted a feed, or confirmed policy compliance.

## Account and website

- [ ] Create or select the correct Merchant Center account and complete account-level business verification.
- [ ] Verify ownership of `https://www.brajmart.com` and claim the same canonical domain in Merchant Center.
- [ ] Confirm the account's business name, legal name, physical address, support phone, and support email against current business records and the website's contact/about pages.
- [ ] Confirm the public contact details and legal identity in the Organization schema are current. The local schema values are sourced from repository settings and were not independently verified against legal records.
- [ ] Check that the website is accessible to customers and Google's crawlers, uses HTTPS throughout, and has working product detail, cart, and secure checkout flows.
- [ ] Test checkout using the site's normal supported methods and confirm the checkout price and order total are clear before payment. No payment credentials or transactions were accessed during Phase 7.

## Catalog and feed data

- [ ] Verify the product's condition for every item. The current product model does not provide a condition value, so the local generator currently excludes all items rather than assuming products are new.
- [ ] Verify brand, GTIN/UPC/EAN, and MPN from product packaging or manufacturer records. Do not copy internal product IDs or SKUs into identifier fields.
- [ ] For products without applicable unique identifiers, set `identifier_exists=no` only after confirming that absence. Do not set it to `no` simply because identifiers are missing from the catalog.
- [ ] Review duplicate catalog SKUs flagged in the feed audit and decide whether they are valid or need catalog-owner correction.
- [ ] Review every product description flagged for short text, duplicate copy, or claims such as natural, pure, handcrafted, authentic, certified, health-related, or sourced from a specific place. Retain only statements the business can substantiate.
- [ ] Verify each assigned Google Product Category against the actual product. The local taxonomy mapping is intentionally conservative and leaves ambiguous products blank.
- [ ] Model size, color, pack, and other purchasable variants with unique identifiers and directly selectable landing URLs before using `item_group_id` or submitting them as grouped variants. Thirty-four current products have selectable variants without that complete feed mapping.
- [ ] Confirm every product landing page has the same current price, currency, availability, and image as its feed item. Rebuild the feed after catalog or stock changes.
- [ ] Verify image URLs are publicly fetchable, point to the correct product, use an accepted format, and meet Google's image requirements. The local audit checked HTTPS syntax, rendered image/alt/schema consistency, and URL extensions only; it did not fetch or visually inspect the images.

## Shipping, returns, and customer support

- [ ] Configure Merchant Center shipping services for the locations BrajMart actually serves, and make shipping rates, thresholds, handling times, and delivery expectations agree with checkout and the public shipping page.
- [ ] Review the return/refund policy in Merchant Center and confirm it matches the publicly accessible BrajMart policy. The product Offer schema no longer asserts a return category that was not present in product-level data.
- [ ] Confirm that support contact details are easy to find and that the contact, about, shipping, and return-policy pages contain current information.
- [ ] Review Google's policy requirements and applicable product restrictions for all catalog categories before submitting products.

## Feed onboarding and ongoing review

- [ ] Generate a fresh local build and run `npm run generate:merchant-feed`, then `npm run validate:merchant-feed`.
- [ ] Do not submit the current generated XML: it is well-formed but contains zero items because all 355 products lack explicit verified condition data and product identifier completeness. Complete the owner checks above, then regenerate and review the CSV audit.
- [ ] Upload or connect the feed only after business review, then resolve all Merchant Center diagnostics and landing-page mismatches.
- [ ] Monitor item disapprovals, price/availability mismatches, shipping and return-policy issues, and crawl/image fetch errors after onboarding.
- [ ] Use Search Console and Merchant Center reports to distinguish valid markup from actual eligibility, approval, indexing, impressions, and clicks.

## Official Google references

- [Merchant Center product data specification](https://support.google.com/merchants/answer/7052112?hl=en)
- [Google product category taxonomy](https://support.google.com/merchants/answer/6324436?hl=en)
- [Merchant listing structured data](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing)
- [Product variants structured data](https://developers.google.com/search/docs/appearance/structured-data/product-variants)
- [Merchant Center website functionality requirements](https://support.google.com/merchants/answer/12056511?hl=en)
- [Merchant Center misrepresentation and policy requirements](https://support.google.com/merchants/answer/13693195?hl=en)
- [Shipping and return policy configuration](https://support.google.com/merchants/answer/15254380?hl=en)
