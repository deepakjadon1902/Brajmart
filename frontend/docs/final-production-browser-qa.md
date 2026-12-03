# BrajMart Final Production Browser QA

**Date:** 3 December 2026  
**Production verdict: UNAVAILABLE**  
**Local browser verdict: PARTIAL PASS**

## Production access

The browser automation runtime could not reach `https://www.brajmart.com`. All production navigation attempts ended before an HTTP response with `net::ERR_NETWORK_ACCESS_DENIED`. The CUA browser runtime also failed during initialization because the expected kernel asset path was unavailable. No production DOM, console, network panel, responsive screenshot, image render, navigation interaction or accessibility check was observed in this run.

| Production URL attempted | HTTP result | Browser result |
|---|---:|---|
| `https://www.brajmart.com/` | No response | `net::ERR_NETWORK_ACCESS_DENIED` |
| `https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs` | No response | `net::ERR_NETWORK_ACCESS_DENIED` |
| `https://www.brajmart.com/category/books` | No response | `net::ERR_NETWORK_ACCESS_DENIED` |
| `https://www.brajmart.com/blog/daily-pooja-essentials-checklist` | No response | `net::ERR_NETWORK_ACCESS_DENIED` |
| `https://www.brajmart.com/about` | No response | `net::ERR_NETWORK_ACCESS_DENIED` |

This is an access limitation, not evidence that production returned an HTTP error. The previous read-only production audit (2 December 2026) reported 419/419 sitemap routes as HTTP 200, 355/355 product metadata and Product/Offer checks passing, and robots, sitemap and health endpoints as HTTP 200. Those results are historical and were not refreshed here.

## Local preview browser checks

Playwright exercised the latest local preview build at `http://127.0.0.1:4175`; requests were constrained to GET/HEAD, with trackers blocked. Six route families were checked at 375px mobile, 768px tablet and 1365px desktop (18 route/viewport combinations):

| Local route | 375px | 768px | 1365px |
|---|---:|---:|---:|
| `/` | 200 | 200 | 200 |
| `/product/original-tulsi-wood-stick-wicks-36-pcs` | 200 | 200 | 200 |
| `/category/books` | 200 | 200 | 200 |
| `/blog` | 200 | 200 | 200 |
| `/blog/daily-pooja-essentials-checklist` | 200 | 200 | 200 |
| `/about` | 200 | 200 | 200 |

All 18 local checks had no horizontal overflow, exactly one H1 and one main landmark, no missing image alt attributes in the DOM, and no unnamed buttons. The mobile menu opened and exposed All Products. Search worked at mobile and desktop widths and navigated to `/search?q=tulsi`. The representative product’s Add to Cart control was enabled and opened the cart drawer. No checkout or order was submitted.

The tablet hero text clipping observed at 768px was corrected and visually rechecked. The blog article title contrast was corrected and visually rechecked. These are local preview findings, not production results.

## Console and network observations

The static local preview produced 208 console errors, 233 failed requests and four React minified error #421 page errors. Many failed requests were caused by restricted external image/font access; local API GETs returned HTTP 500 because this Vite preview did not have an API proxy. The four #421 hydration errors remain unexplained. A local POST to `/api/recommendations/cart` was blocked before sending; it did not reach a backend. No real data mutation occurred.

No product/hero image pixels could be verified because external image hosts were blocked; local screenshots displayed unavailable-image placeholders. Production image loading, console cleanliness and API behavior remain unverified. The local preview’s 500 responses must not be interpreted as production backend failures.

## Owner-run manual production checklist

Run this in an authorized browser session and attach dated screenshots/console export to the release record:

1. Open the homepage, representative product, `/category/books`, `/blog`, the named blog article, and `/about`; record final URL and HTTP status for each.
2. At 375px, 768px and desktop width, check horizontal overflow, clipped content, stable image dimensions, heading contrast, keyboard focus, labels, landmarks and menu dismissal.
3. Open and close mobile navigation; use search and confirm the result route/content.
4. Confirm hero, category and product images load and correspond to their visible products; inspect alt text.
5. Open Add to Cart and verify the product/quantity in the cart drawer. Stop before checkout, payment or order submission.
6. Review browser console and Network for uncaught exceptions, failed first-party API calls, 4xx/5xx responses, blocked assets and mixed content.
7. Repeat product and category checks after their data has loaded. Confirm price, stock text and visible product image against the page’s Product/Offer JSON-LD.
8. Have the owner capture the live Vercel deployment ID and commit SHA from the authorized Vercel deployment screen.

**QA status:** Local interaction and basic layout checks passed. Production browser QA is unavailable; image rendering, production console/API health and hydration behavior are not claimed as passed.
