# CRO Manual Testing Checklist

Use a staging environment with a non-production catalog and provider sandbox. Do not use production customer records, production payment credentials, or real payment methods. Do not submit a real order. The current local probe had no catalog API, so product-specific checks below still need an approved staging/sandbox pass.

## Desktop browsing

- [ ] Load the homepage at 1280px and 1440px. Confirm one visible H1, the primary shopping CTA, and reachable category links.
- [ ] Choose “Not now” on the cookie notice. Confirm browsing and cart use still work and optional marketing tags do not load.
- [ ] Choose “Accept optional cookies” in a clean test profile. Confirm the consent notice closes and consent-gated tags can load.
- [ ] Open a category, use sorting and filters, clear filters, and open several product cards. Confirm links resolve to the intended canonical product routes.
- [ ] Search for a known catalog item, a category term, and a term with no results. Confirm successful empty results differ from API failure.
- [ ] Open the contact page. Verify phone/email actions and the explanation about sending the email draft.

## Mobile browsing

- [ ] Test at 320px, 375px, 390px, and 414px widths. Confirm no horizontal scrolling on home, category, listing, product, search, and cart routes.
- [ ] Open and close the mobile menu. Confirm its accessible name and expanded state match the visible menu.
- [ ] Use the mobile search keyboard to submit a query. Confirm the query remains out of analytics and marketing page-view requests.
- [ ] Scroll the last product card and page footer above the fixed bottom navigation. Confirm the cookie notice can be dismissed without accepting optional tags.
- [ ] Confirm category links, Add to Cart, cart remove/clear, consent actions, and menu controls are easy to tap and have visible focus.
- [ ] Rotate the device and check that no sticky element covers the product CTA, cart actions, or checkout controls.

## Product selection

- [ ] Select each available size, pack, and attribute combination on representative products. Check that the selected option and displayed price match the approved catalog record.
- [ ] Confirm unavailable variants cannot be added and out-of-stock products show an accurate status.
- [ ] Inspect the primary image and gallery images. Confirm they match the product and have meaningful alt text.
- [ ] Add one item, then add another quantity intentionally. Confirm the cart count, cart drawer, toast, selected variant, and quantity agree.
- [ ] Use Buy Now and normal Add to Cart separately. Confirm each starts the expected route and does not create duplicate items beyond the requested quantity.

## Cart

- [ ] Check product, image, selected variant, quantity, unit price, subtotal, shipping, discount, and total against the staging backend response.
- [ ] Change quantity, remove one item, clear the cart, and continue shopping. Confirm each action updates state and is reversible where the current interface supports it.
- [ ] Force a catalog validation error and a network error. Confirm the cart distinguishes stale or unavailable catalog data and provides recovery.
- [ ] Confirm the checkout total remains authoritative from the backend; do not use a test to alter tax, shipping, coupon, or order calculations.

## Checkout

- [ ] Verify required and optional fields, labels, input types, mobile keyboard hints, and inline validation.
- [ ] Enter incomplete and malformed addresses in staging. Confirm errors identify the field and allow correction without losing cart state.
- [ ] Confirm pincode/serviceability, shipping choices, coupon eligibility, order summary, and payable amount against approved business rules.
- [ ] Submit twice rapidly in the sandbox and confirm the existing in-flight guard prevents unintended duplicate submission.
- [ ] Confirm provider return/cancel, pending, and failed states remain clearly distinguishable from a verified order confirmation.

## Payment testing in a safe environment

- [ ] Use only provider-issued sandbox credentials and provider-documented test instruments in the authorized sandbox.
- [ ] Confirm sandbox mode is visibly/configurably distinct from live mode and no production gateway credentials are loaded.
- [ ] Test success, cancellation, timeout, and failure callbacks with the provider’s test tools. Confirm only server-verified sandbox status reaches the expected test confirmation state.
- [ ] Never initiate a real charge, use a customer’s card/bank/UPI details, or send an unverified purchase event.
- [ ] Check that payment IDs, card/bank/UPI details, customer contact fields, IP address, browser cookies/IDs, and addresses are absent from analytics network payloads. With marketing consent, Meta CAPI may contain only the client user agent as browser metadata.

## Error recovery

- [ ] Simulate product API timeout, category API failure, empty catalog, and a genuinely missing product slug. Confirm each state has accurate wording and retry/navigation where appropriate.
- [ ] Retry after restoring the API. Confirm catalog data replaces the error state without a hard refresh.
- [ ] Simulate checkout validation and provider failures. Confirm cart state is retained and payment success is never inferred from a URL alone.
- [ ] Confirm error announcements are exposed to screen readers and do not rely on color alone.

## Accessibility and analytics

- [ ] Navigate without a mouse. Check tab order, visible focus, Escape behavior for menus/drawers, and focus return after closing.
- [ ] Check labels for search, sort, address, variant, and quantity controls; confirm headings are logical and product images have useful alt text.
- [ ] With consent declined, confirm no GA4/GTM/Meta marketing request or server-side purchase context is created. With consent accepted, confirm events contain only allowed ecommerce fields and Meta CAPI includes no user data beyond the client user agent.
- [ ] Validate `view_item_list`, `select_item`, `view_item`, `remove_from_cart`, `view_cart`, and `add_shipping_info` only after they are implemented; do not treat missing events as zero activity.
- [ ] Check `add_to_cart`, `begin_checkout`, `add_payment_info`, and a sandbox-only verified `purchase` in the provider’s authorized debug tools. Inspect duplicate behavior and payload privacy.
- [ ] Do not claim production GA4, Meta, Search Console, or conversion performance validation until account-level tools confirm it.
