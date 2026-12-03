# BrajMart Final GA4 Verification Report

**Review date:** 3 December 2026  
**Repository review:** Completed  
**GA4 account verification:** Not available; no property, DebugView, Realtime, or GA4 diagnostics access was connected.

## Findings at a glance

The repository contains a consent-gated GA4 web-tag path, ecommerce events, a backend Measurement Protocol purchase path, and tests. That establishes implementation presence, not live tag delivery or GA4 reporting. Search Console/GA4 data-source connectors found through plugin discovery are not installed or connected.

The local review and scoped tests found:

- Five frontend tracking/consent test files passed: **26/26 tests**.
- Backend tracking tests passed: **110/110 tests**; the Google purchase tests use mocked database and network responses, not a Google property or live payment.
- Backend TypeScript typecheck passed.
- A small local correction removed `validation_behavior: ENFORCE_RECOMMENDATIONS` from the production `/mp/collect` body. Google documents that strict recommendation enforcement is for validation and advises omitting it in production to minimize rejected data. A regression assertion now verifies the production payload omits the flag. **This local code change has not been deployed or verified against a production property.** [Google validation guidance](https://developers.google.com/analytics/devguides/collection/protocol/ga4/validating-events?client_type=gtag)

## Event coverage in source

| Event | Implementation observed | Account delivery status |
|---|---|---|
| `page_view` | `RouteSEO` sends a manual route page view; the GA4 config disables automatic page views. Search and sensitive/admin paths are omitted. | Not verified in GA4. |
| `view_item_list` | Consent-gated product list/carousel impressions. | Not verified in GA4. |
| `select_item` | Product-card selection. Component click assertion is not present in the existing audit. | Not verified in GA4. |
| `view_item` | Consent-gated product view. | Not verified in GA4. |
| `add_to_cart` | Cart store action. | Not verified in GA4. |
| `remove_from_cart` | Cart removal/quantity reduction. | Not verified in GA4. |
| `view_cart` | Cart page after server cart validation. | Not verified in GA4. |
| `begin_checkout` | Non-empty payable cart intent; duplicate intents are suppressed per session/cart signature. | Not verified in GA4. |
| `add_shipping_info` | Address/delivery validation event. Address/postcode fields are not included in the GA payload. | Not verified in GA4. |
| `add_payment_info` | Checkout payment-intent event with a non-sensitive payment type. | Not verified in GA4. |
| `purchase` | Browser purchase is blocked. The backend sends a purchase only after Razorpay payment verification, consented client context, and idempotency reservation. | Not verified in GA4. |

Payload construction uses INR and GA4 `items` fields. The client sanitizes item fields and omits free-text search queries, customer contact details, addresses, and payment credentials. The event inventory, trigger notes, and duplicate controls are also in [`seo-analytics-event-audit.csv`](./seo-analytics-event-audit.csv).

Google recommends its ecommerce event names and item-level `items` payloads; DebugView is the appropriate place to inspect client event and item parameters during a consented test. [GA4 recommended events](https://developers.google.com/analytics/devguides/collection/ga4/reference/events), [ecommerce validation](https://developers.google.com/analytics/devguides/collection/ga4/validate-ecommerce), and [DebugView](https://support.google.com/analytics/answer/7201382?hl=en)

## Consent behavior

The initial Google consent state is denied for analytics and advertising storage. The tag loader waits for the current optional consent decision; acceptance enables the configured Google path, and refusal/withdrawal revokes browser marketing consent. Ecommerce publishers also check the consent record before emitting. Legacy GTM is disabled by default. The HTML loader currently configures a Google Ads destination as well as GA4 when configured; the destination’s ownership and account setup were not verified.

Consent is currently represented by a single optional acceptance state for analytics and marketing tags. A privacy/legal owner must verify that the notice wording, destinations, jurisdiction, retention, and consent scope are appropriate. The earlier Phase 9 review found that browser withdrawal is not propagated to server-side order context already saved before a later payment verification. The backend can remove context when it receives an explicit declined context, but no account-side or legal sufficiency conclusion is available here.

## Purchase flow coverage and data quality

| Checkout method | GA4 verified purchase in code | Local evidence | Production status |
|---|---|---|---|
| Razorpay | Yes, after gateway verification of captured, unrefunded payment, order, amount, and INR currency. Uses order ID as `transaction_id`; unique event reservation prevents repeat sends and retries reuse the saved payload. | Mocked verified-purchase tests pass. Browser purchase is filtered. | No property delivery or report verified. |
| Cashfree | No GA4 purchase sender is called by the Cashfree settlement path; the current Google sender also explicitly accepts only `payment_method=Razorpay`. | Code inspection only. | No GA4 purchase coverage verified. |
| COD | No GA4 purchase sender; backend Google sender rejects non-Razorpay methods. | A mocked COD rejection test passes. | No GA4 purchase coverage verified. |

Until Cashfree/COD are separately reviewed and instrumented, GA4 purchase count and revenue are not a complete representation of all fulfilled BrajMart orders. Do not use GA4 purchase revenue as a full-store sales ledger. The admin/order system and GA4 have different counting/attribution rules.

Two purchase-mapping issues need review before an owner relies on revenue reporting:

1. The code sets GA4 `value` to post-coupon merchandise value, then calculates `shipping` from the residual between order total and merchandise value. That residual can include packaging/COD/other fees, not necessarily shipping alone. Reconcile actual saved order fee fields before reporting shipping or total revenue from this parameter.
2. The payload includes custom `order_total` alongside GA4 `value`; confirm whether the owner needs this as a registered custom metric and document its definition. Do not assume it is a built-in GA4 revenue measure.

The server stores a stable transaction ID and dedupe key, but a successful Measurement Protocol HTTP 2xx only confirms request receipt; it does not prove that GA4 processed the event into reports. The 72-hour server event guard is not an account-side processing check. Validate timings and diagnostics with the authorized property. [Measurement Protocol reference](https://developers.google.com/analytics/devguides/collection/protocol/ga4/reference), [purchase transaction ID guidance](https://support.google.com/analytics/answer/12313109)

## Owner verification procedure

1. In GA4, confirm the production Web stream and measurement ID correspond to the approved BrajMart property. Do not place the API secret in frontend code or this repository.
2. In an authorized test browser, first keep optional consent denied and confirm the Google tag and analytics events do not send. Then accept optional consent and use Tag Assistant plus **Admin → Data display → DebugView** to verify one page view, product list/view, cart, checkout, shipping, and payment events with expected `currency`, `value`, `items`, and `payment_type`. Use a test product and do not send customer or search-query data.
3. Confirm exactly one event per action/navigation. Inspect the GA4 event and item parameters; test consent refusal/withdrawal and tag initialization in a fresh profile.
4. Test a purchase only in an approved non-production property and payment sandbox. Do not initiate a real payment or create a production order. Compare a verified sandbox order’s transaction ID, item values, discounts, shipping/fees, and event count. Confirm GA4 event receipt/diagnostics; a server 2xx is insufficient.
5. Test Cashfree and COD only after separately approved non-production implementations exist. Until then, report their GA4 purchases as uncovered.
6. In **Admin → Data display → Key events**, confirm `purchase` is the intended key event after receipt is proven. Do not create a second purchase event from the thank-you URL.
7. Record property/stream alias, test date, event names, consent state, environment, and result without customer identifiers, tokens, or API secrets.

## Status

**Implemented locally; not externally verified.** Purchase coverage is incomplete for Cashfree and COD; server consent withdrawal, fee mapping, production payload acceptance, tag destination ownership, and GA4 report receipt require owner/account review. The local strict-validation correction is not live until separately reviewed and deployed.
