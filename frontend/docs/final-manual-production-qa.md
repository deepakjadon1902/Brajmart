# BrajMart Manual Production QA Checklist

**Status:** Browser QA not completed.  
**Reason:** Headless Playwright could not reach the production host from the sandbox (`net::ERR_NETWORK_ACCESS_DENIED`), and the CUA browser runtime failed to initialize. No visual or console pass is claimed.

Use an authorized browser session. Record the date/time, browser/version, device, viewport, consent state, tested URLs, and findings. Use public pages and synthetic data only. Do not sign in, submit an order, initiate payment, or interact with admin/customer records.

## Read-only page and layout checks

Check each route at desktop (1365 x 900), tablet (768 x 1024), and mobile (375 x 812):

- [ ] Homepage: https://www.brajmart.com/
- [ ] Product: https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs
- [ ] Category: https://www.brajmart.com/category/books
- [ ] Blog: https://www.brajmart.com/blog/daily-pooja-essentials-checklist
- [ ] About: https://www.brajmart.com/about

For every route:

- [ ] Page renders without a blank screen or missing primary content.
- [ ] Header, footer, headings, product/category text, and key controls fit the viewport.
- [ ] No horizontal overflow, clipped content, overlapping text, or unexpected layout jumps.
- [ ] Images load and show the expected subject; no broken-image indicators.
- [ ] Keyboard focus is visible; links and buttons have understandable labels and can be reached by keyboard.
- [ ] DevTools Console has no uncaught JavaScript errors.
- [ ] DevTools Network has no failed first-party document, script, stylesheet, API, or image request. Classify blocked analytics requests separately by consent state.

## Navigation and analytics consent

- [ ] Open and close the main navigation; follow a category link and return home.
- [ ] Use product search with a harmless generic term; verify results render and the URL remains usable. Do not submit personal data.
- [ ] In a fresh test profile, choose consent refusal and confirm no Google Analytics collection request is sent.
- [ ] In an approved test profile, grant optional analytics consent and confirm only the expected client-side page/product/cart/checkout-intent events in Tag Assistant or GA4 DebugView/Realtime. Stop before order submission.
- [ ] Confirm navigation does not send duplicate page views for the same route/title.

## Cart and checkout boundary

- [ ] On production, inspect that Add to Cart and checkout controls are visible and enabled, but do not click them if the cart may persist to the production backend.
- [ ] If interaction testing is needed, use staging or an isolated test environment with a test database and no live payment credentials. Verify add-to-cart and begin-checkout events, then stop before submitting an order.
- [ ] Do not mark COD as collected in production for testing. Do not create a Razorpay or Cashfree payment.

## Record results

| Route / viewport | Console or network issue | Visual/accessibility issue | Result / evidence |
|---|---|---|---|
| Homepage - desktop/tablet/mobile |  |  |  |
| Product - desktop/tablet/mobile |  |  |  |
| Category - desktop/tablet/mobile |  |  |  |
| Blog - desktop/tablet/mobile |  |  |  |
| About - desktop/tablet/mobile |  |  |  |

Do not mark the browser checklist passed until the checks above are performed in a working browser. Keep screenshots free of account details, customer data, order IDs, tokens, and secrets.
