# BrajMart Final Post-Deployment Verification

**Verification date:** 2026-12-03 (Asia/Kolkata)  
**Method:** Read-only HTTPS `GET` requests and local source inspection. No production data, code, deployment, Google settings, orders, or payments were changed.  
**Final verdict: PARTIALLY PASS**

Public route, sitemap, representative metadata, and product Offer checks passed. The production Vercel commit and GA4 account receipt could not be verified. The current local source also shows that Cashfree purchases are not connected to the GA4 purchase sender, so purchase coverage is incomplete if this code revision is live.

## Deployment identity

| Check | Result |
|---|---|
| Production site reachability | Passed for the tested routes below; responses identify Vercel as the server. |
| Latest Vercel deployment status | Unavailable. No authenticated Vercel deployment record was accessible. The local Vercel CLI is not installed. |
| Production Git commit SHA | Unavailable from public responses or local Vercel metadata. A Vercel request trace header was present, but it is not a deployment identifier. |
| Local Git revision | Branch `main`, HEAD `fed49bcc81efb04d748921aa19df94f72a0239cc`. The worktree was clean before this report was added. |
| GA4 payload correction in local source | Present in commit `6729402ce74e6261851be86f39d0e6746419fc78`; it removes `validation_behavior` from the production Measurement Protocol payload and adds a regression assertion that the field is absent. |
| Correction in production | **Unconfirmed.** The production commit SHA is unavailable, and the backend payload cannot be inspected safely through a public read-only endpoint. No purchase was generated. |

**Deployment identity classification: UNCONFIRMED.** The current live asset fingerprints differ from the existing local `frontend/dist` artifacts and from the previous production audit. This demonstrates artifact drift, but it does not prove a bad deployment: the local dist was not rebuilt during this read-only verification and may not represent the latest approved source revision.

| Asset | Production response | Existing local `frontend/dist` artifact |
|---|---|---|
| JavaScript entry | `/assets/index-CP50OqFQ.js` — HTTP 200, 265,118 bytes, SHA-256 `b36f6d3ae7e5345116deb3e40cfc08da26404173b3fb8158201e831ca0668ee3` | `/assets/index-w4ru714s.js` — 263,774 bytes, SHA-256 `a93d208b34377fa6186bf038f258768a5aa1ce95dcce479000b4d79ddd365d18` |
| CSS entry | `/assets/index-BeJrINUP.css` — HTTP 200, 156,396 bytes, SHA-256 `e45fd97036c90b5195c1df3cee611c2c8062275f9a153c160c077c064648d9b5` | `/assets/index-DTkUChm4.css` — 156,330 bytes, SHA-256 `24c59574e24898a2568072f4625f98ffa626fed2e7650e1ce2801be886af505b` |

The local `.vercel/output/builds.json` is a local build artifact, not a deployment record; it records a failed local build (`BUILD_UTILS_SPAWN_3221226505`). It does not establish the status of the live production deployment. No environment-variable values or secrets were read.

## Production routes

All statuses below were observed during this verification with read-only GET requests.

| URL | HTTP | Result |
|---|---:|---|
| https://www.brajmart.com/ | 200 | HTML served by Vercel |
| https://www.brajmart.com/robots.txt | 200 | `text/plain`; declares `https://www.brajmart.com/sitemap-index.xml` |
| https://www.brajmart.com/sitemap.xml | 200 | XML sitemap index with 4 child sitemap URLs |
| https://www.brajmart.com/sitemap-index.xml | 200 | XML sitemap index; robots-declared endpoint is accessible |
| https://www.brajmart.com/sitemap-products.xml | 200 | 355 URL entries |
| https://www.brajmart.com/sitemap-categories.xml | 200 | 36 URL entries |
| https://www.brajmart.com/sitemap-pages.xml | 200 | 19 URL entries |
| https://www.brajmart.com/sitemap-blog.xml | 200 | 9 URL entries |
| https://www.brajmart.com/api/health | 200 | JSON health response; `status: ok` |
| https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs | 200 | Product page returned at the requested URL |
| https://www.brajmart.com/category/books | 200 | Category page returned at the requested URL |
| https://www.brajmart.com/blog/daily-pooja-essentials-checklist | 200 | Blog page returned at the requested URL |
| https://www.brajmart.com/about | 200 | Static page returned at the requested URL |

The four child sitemaps contain **419 URL entries total**, **419 globally unique URLs**, **0 duplicate entries**, and **0 malformed URL values**. This verification checked the sitemap documents and representative route responses; it did not repeat individual HTTP GETs for all 419 listed routes. The prior production audit recorded 419/419 route responses as HTTP 200 on 2026-12-02.

## SEO metadata and structured data

The homepage, representative product, Books category, blog article, and About page each had one `<title>`, one description meta tag, one robots meta tag, and one canonical link. Each canonical pointed to the tested `https://www.brajmart.com` URL. The observed robots directive was `index,follow`; no accidental `noindex` was found on these samples.

| Page | Title | H1 | Structured data |
|---|---|---|---|
| Homepage | BrajMart \| Vrindavan Prasadam, Tulsi Mala & Devotional Products | Seva Vigrahas | Organization, WebSite, BreadcrumbList |
| Product | Tulsi Wood Stick Wicks 36 Pcs \| Kartik Maas \| BrajMart | Original Tulsi Wood Stick Wicks – 36 Pcs \| Special for Kartik Maas, Deep Daan & Daily Puja | Product, BreadcrumbList |
| Books category | Spiritual Books Online \| Bhagavad Gita, Bhajan Books & Devotional Reading | Spiritual Books | CollectionPage, BreadcrumbList |
| Blog article | Daily Pooja Essentials: A Practical Shopping Checklist \| BrajMart | Daily Pooja Essentials: A Practical Shopping Checklist | BlogPosting, BreadcrumbList |
| About | About BrajMart \| Devotional Products from Vrindavan | Devotional products and everyday essentials | AboutPage, BreadcrumbList |

The representative product's JSON-LD contains one Product with an Offer price of **INR 349.00**, availability `https://schema.org/InStock`, and 5 image URLs. Its rendered HTML contains one H1, a visible ₹349 price, and “In stock”; those visible offer values agree with the schema. This is a representative page check, not a new 355-product audit or Google Rich Results Test.

## GA4 implementation and receipt

Local source inspection confirms the consent-gated frontend implementation includes `page_view`, `view_item`, `add_to_cart`, and `begin_checkout` handling. Browser purchase events are blocked; the backend owns verified purchase submission. See `frontend/src/lib/googleCommerce.ts` and `backend/src/lib/googlePurchases.ts`.

| Event | Local implementation observed | Production GA4 receipt |
|---|---|---|
| `page_view` | RouteSEO publishes a route/title page view after consent; the route/title key suppresses repeats. | Not verified |
| `view_item` | Product `ViewContent` intent maps to a consent-gated ecommerce item event. | Not verified |
| `add_to_cart` | Cart `AddToCart` intent maps to a consent-gated ecommerce item event. | Not verified |
| `begin_checkout` | Checkout publishes an `InitiateCheckout` intent and tracks a per-cart signature to suppress duplicates. | Not verified |
| `purchase` | Backend only; current GA4 sender requires Razorpay verification and deduplicates by order event key. It does not accept Cashfree or COD orders. | Not verified |

The local GA4 purchase payload correction is present in the repository, and its test asserts that production collection does not send `validation_behavior`. This source evidence does not confirm that the deployed backend contains the correction. No GA4 property, Realtime, or DebugView access was available, so **none of the requested events has an externally verified receipt status**. No event was fired through a real checkout, and no purchase was generated.

### Cashfree purchase coverage gap

The current local source creates online checkouts with `method: 'Cashfree'` (`backend/src/lib/onlineCheckout.ts`), and the orders route states online orders must use Cashfree checkout. Cashfree settlement is implemented in `backend/src/lib/cashfreeSettlement.ts`; that settlement path does not call the shared purchase-tracking sender. The GA4 sender in `backend/src/lib/googlePurchases.ts` accepts only orders whose `payment_method` is `razorpay` and requires Razorpay verification. COD is also not accepted by that sender.

Therefore the local implementation does **not** cover GA4 `purchase` for the current Cashfree online-checkout path or COD. If this revision is deployed, successful Cashfree purchases will not be sent by this GA4 sender. Because the production commit could not be confirmed, this is a confirmed local code-path gap and a production risk, not a direct observation of live account data.

## Browser, assets, and API observations

- Read-only GETs for the JavaScript and CSS entry assets both returned HTTP 200; byte counts and hashes are above.
- Headless Playwright could not reach the live host inside the sandbox (`net::ERR_NETWORK_ACCESS_DENIED`). The CUA browser runtime also failed to initialize because its kernel assets were unavailable.
- The direct GET checks succeeded after using the permitted network escalation, but no browser JavaScript ran. Console errors, runtime errors, failed browser subrequests, image rendering, layout shift, horizontal overflow, and desktop/tablet/mobile layouts are **not verified**. No browser-console errors can be reported as absent.
- No navigation, search, add-to-cart, checkout, authenticated, or form interaction was performed.
- The public API health route returned HTTP 200 with `status: ok`; no authenticated API routes were accessed.

## Remaining blockers and next actions

1. An authorized Vercel project user should provide or inspect the latest Production deployment record and confirm its commit SHA, deployment status, and the approved GA4 correction commit. Do not infer identity from asset hashes or the `x-vercel-id` request trace.
2. Resolve the local Cashfree-to-GA4 purchase coverage gap in an approved engineering change, retaining server-side payment verification, consent checks, stable transaction IDs, and deduplication. Do not test by creating a production order.
3. An authorized GA4 user should verify the production property/stream and inspect Realtime or DebugView for consented non-purchase events. Purchase receipt should be validated only in an approved non-production environment with sandbox payment credentials.
4. Run browser QA with an authorized network-enabled browser at mobile, tablet, and desktop sizes. Check console/network logs, image rendering, navigation, search, and add-to-cart UI. Stop before order submission or payment.
5. After confirming the production source revision and correcting purchase coverage, recheck GA4 event receipt and the deployed release identity. Do not claim purchase tracking as verified until event receipt is observed in the authorized GA4 property.

## Scope statement

This report records production facts observed during read-only GET checks, local repository findings, and unavailable checks separately. It does not claim Google indexing, rankings, organic traffic, conversion, or order outcomes improved. No production changes were made.
