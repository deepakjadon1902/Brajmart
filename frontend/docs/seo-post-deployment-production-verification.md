# BrajMart Post-Deployment Production Verification

**Verification date:** 2026-12-02T12:20:43.931Z (UTC). **Method:** read-only public HTTP GET requests; no forms, authenticated areas, order/payment flows, or Google submissions were used.

**Final verdict: PARTIALLY PASS.** The sitemap routes, representative SEO checks, and Product/Offer consistency checks passed, but live JavaScript fingerprints differ from the local build and the deployed release identity is unconfirmed. Browser console and visual mobile checks were unavailable because computer-use initialization failed. This report does not claim indexing, ranking, traffic, or order improvements.

## Deployment and scope

- No public response header exposed a deployment identifier. A Vercel request trace header was present but is omitted here; it is not a deployment ID.
- Live homepage asset paths: /assets/index-DtRg5wub.js, /assets/react-RcVqU4ve.js, /assets/query-BAWr_EfC.js, /assets/icons-CTof5EQj.js, /assets/index-DTkUChm4.css.
- Live assets match the local Phase 10 build asset paths: **no/unavailable**. Referenced JS/CSS GETs returned 200: 5/5.
- Asset path differences: live-only /assets/index-DtRg5wub.js, /assets/query-BAWr_EfC.js; local-only /assets/index-w4ru714s.js, /assets/query-CG5gh36i.js.
- No source code, production data, inventory, customer/admin records, orders, or payments were changed.

- Server-rendered homepage links to a product, the Books category, the blog, and About resolve to routes that returned HTTP 200. Browser-driven click behavior and mobile layout were not exercised.

## Core URL checks

| URL | HTTP | Final URL / note |
|---|---:|---|
| https://www.brajmart.com/ | 200 | same URL |
| https://www.brajmart.com/robots.txt | 200 | same URL |
| https://www.brajmart.com/sitemap.xml | 200 | same URL |
| https://www.brajmart.com/sitemap_index.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-index.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-products.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-categories.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-pages.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-blog.xml | 200 | same URL |
| https://www.brajmart.com/api/health | 200 | same URL |
| https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs | 200 | same URL |
| https://www.brajmart.com/category/books | 200 | same URL |
| https://www.brajmart.com/blog/daily-pooja-essentials-checklist | 200 | same URL |
| https://www.brajmart.com/about | 200 | same URL |
| https://www.brajmart.com/shipping-delivery | 200 | same URL |
| https://www.brajmart.com/__post-deployment-verification-not-found-20261202 | 404 | same URL |

## Representative SEO and structured-data checks

| URL | HTTP | Title | Description | Canonical | Robots | H1 | Schema types | Result |
|---|---:|---|---|---|---|---|---|---|
| https://www.brajmart.com/ | 200 | BrajMart \| Vrindavan Prasadam, Tulsi Mala & Devotional Products | 126 chars | self | index,follow | Seva Vigrahas | BreadcrumbList, Organization, WebSite | PASS |
| https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs | 200 | Tulsi Wood Stick Wicks 36 Pcs \| Kartik Maas \| BrajMart | 144 chars | self | index,follow | Original Tulsi Wood Stick Wicks – 36 Pcs \| Special for Kartik Maas, Deep Daan & Daily Puja | BreadcrumbList, Product | PASS |
| https://www.brajmart.com/category/books | 200 | Spiritual Books Online \| Bhagavad Gita, Bhajan Books & Devotional Reading | 112 chars | self | index,follow | Spiritual Books | BreadcrumbList, CollectionPage | PASS |
| https://www.brajmart.com/blog/daily-pooja-essentials-checklist | 200 | Daily Pooja Essentials: A Practical Shopping Checklist \| BrajMart | 135 chars | self | index,follow | Daily Pooja Essentials: A Practical Shopping Checklist | BlogPosting, BreadcrumbList | PASS |
| https://www.brajmart.com/about | 200 | About BrajMart \| Devotional Products from Vrindavan | 163 chars | self | index,follow | Devotional products and everyday essentials | AboutPage, BreadcrumbList | PASS |
| https://www.brajmart.com/shipping-delivery | 200 | Shipping and Delivery Policy \| BrajMart | 99 chars | self | index,follow | Shipping & Delivery | BreadcrumbList | PASS |

Product URL audit from sitemap: **355** product pages. Product JSON-LD present on 355; positive Offer price on 355; Product name matches H1 on 355; Offer price found in visible page text on 355; visible stock text matches schema availability on 355; schema image appears in HTML image references on 355; matching product image has nonempty alt on 355.
Unique product title/description counts: 355/355 titles; 355/355 descriptions.
Product technical consistency rows flagged: 0.
Product flag breakdown (categories can overlap): {"metadata":0,"canonicalOrIndexability":0,"h1OrName":0,"productOfferPrice":0,"visiblePrice":0,"visibleAvailability":0,"productImageOrAlt":0}.

## Robots and sitemap

- robots.txt: HTTP 200; content type text/plain; charset=utf-8; Sitemap declarations: https://www.brajmart.com/sitemap-index.xml.
- Sitemap endpoints probed: 7; unique parseable XML documents: 5; URL entries: 419; unique normalized routes: 419; duplicate entries: 0; malformed/required endpoint issues: 0.
  XML validation used root/loc structure and URL parsing; it was not an XSD or Google Rich Results validation.
  - https://www.brajmart.com/sitemap.xml - HTTP 200.
  - https://www.brajmart.com/sitemap_index.xml - HTTP 200.
  - https://www.brajmart.com/sitemap-index.xml - HTTP 200.
  - https://www.brajmart.com/sitemap-products.xml - HTTP 200.
  - https://www.brajmart.com/sitemap-categories.xml - HTTP 200.
  - https://www.brajmart.com/sitemap-pages.xml - HTTP 200.
  - https://www.brajmart.com/sitemap-blog.xml - HTTP 200.

## Routing, backend, and browser observations

- Unique unknown-route GET: HTTP 404; title: Page Not Found | Brajmart; H1: 404. The observed 404 is correct; no soft-404 fallback was detected.
- Public /api/health: HTTP 200; content type application/json; charset=utf-8; safe response summary: {"status":"ok","ok":null,"keys":["status","timestamp"]}.
- Apex/http redirect probes: https://brajmart.com/ -> 308 https://www.brajmart.com/; http://www.brajmart.com/ -> 308 https://www.brajmart.com/; http://brajmart.com/ -> 308 https://brajmart.com/. The HTTP apex route makes two permanent hops before reaching the HTTPS www host.
- Homepage safe response headers: {"content-type":"text/html; charset=utf-8","server":"Vercel","x-vercel-cache":"HIT","cache-control":"no-cache, max-age=0, must-revalidate"}.
- Browser console and visual mobile checks: unavailable; the computer-use runtime failed to initialize with a missing kernel-assets path. No login/authentication was attempted.
- Product pages returned visible descriptions, specifications, prices, availability text, and images. Technical consistency does not validate sourcing, authenticity, or other business claims.
- Public factual claims need owner substantiation: the homepage labels items “Vrindavan Authentic Temple-sourced” and “100% Genuine No duplicate items”; About claims 10,000+ devotees, 50,000+ orders, 100+ temple partners, verified sources, and sacred provenance. These statements were observed but not independently verified.
- Product JSON-LD checks were parsed from server-rendered HTML and reconciled with the extracted primary product content; Google Rich Results Test validation was not available.

## Failed checks and unresolved risks

- Sitemap duplicates: 0; malformed/required sitemap issues: 0; sitemap page HTTP failures: 0; product consistency rows flagged: 0.
- Matching live/local asset paths are evidence of artifact correspondence only. Without the Vercel deployment record, deployment identity is unverified.
- Search Console indexing, Google-selected canonical selection, rankings, organic impressions/clicks, Merchant Center status, and business/order outcomes remain unverified.

## Every tested URL and HTTP status

This table lists 438 unique requested URLs, including all 419 sitemap routes, supporting endpoints/assets, redirect probes, and the one exploratory wrong-path probe.

| Requested URL | HTTP | Final URL / error |
|---|---:|---|
| http://brajmart.com/ | 308 | https://brajmart.com/ |
| http://www.brajmart.com/ | 308 | https://www.brajmart.com/ |
| https://brajmart.com/ | 308 | https://www.brajmart.com/ |
| https://www.brajmart.com/ | 200 | same URL |
| https://www.brajmart.com/__post-deployment-verification-not-found-20261202 | 404 | same URL |
| https://www.brajmart.com/about | 200 | same URL |
| https://www.brajmart.com/api/health | 200 | same URL |
| https://www.brajmart.com/assets/icons-CTof5EQj.js | 200 | same URL |
| https://www.brajmart.com/assets/index-DTkUChm4.css | 200 | same URL |
| https://www.brajmart.com/assets/index-DtRg5wub.js | 200 | same URL |
| https://www.brajmart.com/assets/query-BAWr_EfC.js | 200 | same URL |
| https://www.brajmart.com/assets/react-RcVqU4ve.js | 200 | same URL |
| https://www.brajmart.com/blog | 200 | same URL |
| https://www.brajmart.com/blog/5-simple-pooja-niyams-to-bring-positive-energy-into-your-home | 200 | same URL |
| https://www.brajmart.com/blog/7-real-benefits-of-eating-sattvic-food-for-a-healthy-mind-and-body | 200 | same URL |
| https://www.brajmart.com/blog/daily-habits-that-can-bring-peace-and-positivity-in-life | 200 | same URL |
| https://www.brajmart.com/blog/daily-pooja-essentials-checklist | 200 | same URL |
| https://www.brajmart.com/blog/feeling-lost-in-life-these-ancient-spiritual-books-have-all-the-answers | 200 | same URL |
| https://www.brajmart.com/blog/how-to-choose-a-bhagavad-gita-edition | 200 | same URL |
| https://www.brajmart.com/blog/how-to-choose-and-care-for-a-tulsi-kanthi-mala | 200 | same URL |
| https://www.brajmart.com/blog/how-tulsi-mala-strengthens-your-bond-with-lord-krishna | 200 | same URL |
| https://www.brajmart.com/blog/iskcon-vrindavan-prasadam-online-order-menu-price | 200 | same URL |
| https://www.brajmart.com/braj-darshan/barsana | 200 | same URL |
| https://www.brajmart.com/braj-darshan/gokul | 200 | same URL |
| https://www.brajmart.com/braj-darshan/govardhan | 200 | same URL |
| https://www.brajmart.com/braj-darshan/mathura | 200 | same URL |
| https://www.brajmart.com/braj-darshan/nandgaon | 200 | same URL |
| https://www.brajmart.com/braj-darshan/vrindavan | 200 | same URL |
| https://www.brajmart.com/categories | 200 | same URL |
| https://www.brajmart.com/category/accessories | 200 | same URL |
| https://www.brajmart.com/category/accessories/bangles | 200 | same URL |
| https://www.brajmart.com/category/accessories/bead-bag | 200 | same URL |
| https://www.brajmart.com/category/accessories/japa-mala | 200 | same URL |
| https://www.brajmart.com/category/accessories/kanthi-mala | 200 | same URL |
| https://www.brajmart.com/category/accessories/key-chain | 200 | same URL |
| https://www.brajmart.com/category/accessories/tilak | 200 | same URL |
| https://www.brajmart.com/category/accessories/toys | 200 | same URL |
| https://www.brajmart.com/category/books | 200 | same URL |
| https://www.brajmart.com/category/books/bhagavad-gita | 200 | same URL |
| https://www.brajmart.com/category/books/big-books | 200 | same URL |
| https://www.brajmart.com/category/books/other-author | 200 | same URL |
| https://www.brajmart.com/category/books/prabhupada-books-english | 200 | same URL |
| https://www.brajmart.com/category/books/prabhupada-books-hindi | 200 | same URL |
| https://www.brajmart.com/category/brajmart-special | 200 | same URL |
| https://www.brajmart.com/category/clothing | 200 | same URL |
| https://www.brajmart.com/category/clothing/kids-wear | 200 | same URL |
| https://www.brajmart.com/category/clothing/mataji-wear | 200 | same URL |
| https://www.brajmart.com/category/clothing/prabhuji-wear | 200 | same URL |
| https://www.brajmart.com/category/groceries | 200 | same URL |
| https://www.brajmart.com/category/groceries/ekadashi-fasting | 200 | same URL |
| https://www.brajmart.com/category/groceries/health-wellness | 200 | same URL |
| https://www.brajmart.com/category/groceries/satvik-staples | 200 | same URL |
| https://www.brajmart.com/category/idols-shringar | 200 | same URL |
| https://www.brajmart.com/category/idols-shringar/deity-dresses | 200 | same URL |
| https://www.brajmart.com/category/idols-shringar/deity-idols | 200 | same URL |
| https://www.brajmart.com/category/idols-shringar/ornaments-jewelry | 200 | same URL |
| https://www.brajmart.com/category/incense-pooja-items | 200 | same URL |
| https://www.brajmart.com/category/incense-pooja-items/incense-dhoop | 200 | same URL |
| https://www.brajmart.com/category/incense-pooja-items/pooja-samagri | 200 | same URL |
| https://www.brajmart.com/category/incense-pooja-items/pooja-vessels-diya-s | 200 | same URL |
| https://www.brajmart.com/category/prasadam | 200 | same URL |
| https://www.brajmart.com/category/prasadam/banke-bihari-prasadam | 200 | same URL |
| https://www.brajmart.com/category/prasadam/iskcon-prasadam | 200 | same URL |
| https://www.brajmart.com/category/prasadam/radha-raman-prasadam | 200 | same URL |
| https://www.brajmart.com/category/prasadam/sapt-devalay-prasadam | 200 | same URL |
| https://www.brajmart.com/contact | 200 | same URL |
| https://www.brajmart.com/customer-service | 200 | same URL |
| https://www.brajmart.com/help-center | 200 | same URL |
| https://www.brajmart.com/payment-method | 200 | same URL |
| https://www.brajmart.com/privacy-policy | 200 | same URL |
| https://www.brajmart.com/product/2-round-tulsi-kanthi-mala-natural-tulsi-beads | 200 | same URL |
| https://www.brajmart.com/product/2-yellow-gopi-chandan-with-2-stamp-tilak-chhape | 200 | same URL |
| https://www.brajmart.com/product/21 | 200 | same URL |
| https://www.brajmart.com/product/ac-bhaktivedanta-swami-prabhupada-deity | 200 | same URL |
| https://www.brajmart.com/product/anga-mardanam-tailam-pain-oil | 200 | same URL |
| https://www.brajmart.com/product/angarag-natural-bathing-soap | 200 | same URL |
| https://www.brajmart.com/product/anya-grahon-ki-sugam-yatra-easy-journey-to-other-planets-hindi | 200 | same URL |
| https://www.brajmart.com/product/aqua-stone-mukut-size-0-1 | 200 | same URL |
| https://www.brajmart.com/product/arhar-dal-pure-chemical-free-goshala-product | 200 | same URL |
| https://www.brajmart.com/product/arjun-tea | 200 | same URL |
| https://www.brajmart.com/product/astagandha-natural-aroma | 200 | same URL |
| https://www.brajmart.com/product/ayurvedic-hair-cleanser | 200 | same URL |
| https://www.brajmart.com/product/ayurvedic-herbal-tea | 200 | same URL |
| https://www.brajmart.com/product/baynavarti-shankh-for-pooja | 200 | same URL |
| https://www.brajmart.com/product/beginner-s-guide-to-krishna-consciousness-book | 200 | same URL |
| https://www.brajmart.com/product/bela-natural-ittra | 200 | same URL |
| https://www.brajmart.com/product/besan-chickpea-flour-500g | 200 | same URL |
| https://www.brajmart.com/product/beyond-birth-and-death | 200 | same URL |
| https://www.brajmart.com/product/beyond-illusion-doubt | 200 | same URL |
| https://www.brajmart.com/product/bhagavad-gita-as-it-is | 200 | same URL |
| https://www.brajmart.com/product/bhagavad-gita-as-it-is-hindi-by-a-c-bhaktivedanta-swami-prabhupada | 200 | same URL |
| https://www.brajmart.com/product/bhagavad-gita-as-it-is-marathi | 200 | same URL |
| https://www.brajmart.com/product/bhagavad-gita-as-it-is-odia | 200 | same URL |
| https://www.brajmart.com/product/bhagavad-gita-as-it-is-tamil | 200 | same URL |
| https://www.brajmart.com/product/bhagavad-gita-as-it-is-telugu | 200 | same URL |
| https://www.brajmart.com/product/bhagavad-gita-kannada-book | 200 | same URL |
| https://www.brajmart.com/product/bhagavad-gita-punjabi | 200 | same URL |
| https://www.brajmart.com/product/bhagavad-gita-urdu-book | 200 | same URL |
| https://www.brajmart.com/product/bhakti-the-art-of-eternal-love-book | 200 | same URL |
| https://www.brajmart.com/product/bilona-pure-ghee | 200 | same URL |
| https://www.brajmart.com/product/black-color-radha-rani-hair-wig-12-inch-idol | 200 | same URL |
| https://www.brajmart.com/product/blue-floral-poshak-set | 200 | same URL |
| https://www.brajmart.com/product/blue-pink-laddu-gopal-poshak | 200 | same URL |
| https://www.brajmart.com/product/blue-printed-chadar | 200 | same URL |
| https://www.brajmart.com/product/blue-white-poshak | 200 | same URL |
| https://www.brajmart.com/product/boys-dhoti-and-kurta-bagalbandi-set | 200 | same URL |
| https://www.brajmart.com/product/braided-radha-rani-hair-wig | 200 | same URL |
| https://www.brajmart.com/product/braj-kadamb-dhoop | 200 | same URL |
| https://www.brajmart.com/product/braj-parijat-dhoop | 200 | same URL |
| https://www.brajmart.com/product/braj-raj-vrindavan-ki-pavitra-raj | 200 | same URL |
| https://www.brajmart.com/product/brajmart-ekadashi-fasting-special-namkeen | 200 | same URL |
| https://www.brajmart.com/product/brajmart-radha-krishna-soft-plush-doll-set-of-2-7-5-inch-radha-rani-krishna-dolls-for-mandir-pooja-home-decor-gifting | 200 | same URL |
| https://www.brajmart.com/product/brajmart-special-devotional-kit | 200 | same URL |
| https://www.brajmart.com/product/brass-five-face-aarti-pancharti-diya | 200 | same URL |
| https://www.brajmart.com/product/brass-laddu-gopal | 200 | same URL |
| https://www.brajmart.com/product/brass-laddu-gopal-pooja-bhog-set-5-pieces | 200 | same URL |
| https://www.brajmart.com/product/brass-ladli-ju-idol | 200 | same URL |
| https://www.brajmart.com/product/brass-pooja-thali | 200 | same URL |
| https://www.brajmart.com/product/brass-pooja-thali-set-gifting | 200 | same URL |
| https://www.brajmart.com/product/brijwasi-herbal-tea-chai-masala-250g | 200 | same URL |
| https://www.brajmart.com/product/chaitanya-and-nityanand-mahaprabhu-idols | 200 | same URL |
| https://www.brajmart.com/product/chandan-natural-ittra | 200 | same URL |
| https://www.brajmart.com/product/chicory-coffee-caffeine-free-coffee | 200 | same URL |
| https://www.brajmart.com/product/civilization-and-transcendence | 200 | same URL |
| https://www.brajmart.com/product/cold-pressed-coconut-oil | 200 | same URL |
| https://www.brajmart.com/product/colorful-decorative-pooja-thali-set | 200 | same URL |
| https://www.brajmart.com/product/consciousness-the-missing-link | 200 | same URL |
| https://www.brajmart.com/product/coral-pink-mukut | 200 | same URL |
| https://www.brajmart.com/product/cotton-dhoti-various-colours | 200 | same URL |
| https://www.brajmart.com/product/cotton-plain-white-kurta-large-size | 200 | same URL |
| https://www.brajmart.com/product/crystal-floral-mukut | 200 | same URL |
| https://www.brajmart.com/product/cylindrical-pure-tulsi-japa-mala | 200 | same URL |
| https://www.brajmart.com/product/danta-manjanam | 200 | same URL |
| https://www.brajmart.com/product/decorative-pooja-thali-set | 200 | same URL |
| https://www.brajmart.com/product/designer-laddu-gopal-dress | 200 | same URL |
| https://www.brajmart.com/product/designer-laddu-gopal-mukut | 200 | same URL |
| https://www.brajmart.com/product/designer-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/designer-pearl-poshak-combo | 200 | same URL |
| https://www.brajmart.com/product/designer-poshak-combo | 200 | same URL |
| https://www.brajmart.com/product/designer-poshak-combo-pack-of-6 | 200 | same URL |
| https://www.brajmart.com/product/diamond-shringar-mala | 200 | same URL |
| https://www.brajmart.com/product/digital-tally-counter-finger-ring | 200 | same URL |
| https://www.brajmart.com/product/digital-tasbih-counter-with-compass | 200 | same URL |
| https://www.brajmart.com/product/distilled-cow-urine-go-ark | 200 | same URL |
| https://www.brajmart.com/product/divine-jagannath-devotional-gift-combo-kit | 200 | same URL |
| https://www.brajmart.com/product/easy-journey-to-other-planets | 200 | same URL |
| https://www.brajmart.com/product/ekadashi-banana-chips-fasting-snack | 200 | same URL |
| https://www.brajmart.com/product/elevation-to-krishna-consciousness-book | 200 | same URL |
| https://www.brajmart.com/product/elevation-to-krsna-consciousness-hindi | 200 | same URL |
| https://www.brajmart.com/product/festive-frill-poshak-combo | 200 | same URL |
| https://www.brajmart.com/product/floral-laddu-gopal-dress | 200 | same URL |
| https://www.brajmart.com/product/floral-mukut-poshak | 200 | same URL |
| https://www.brajmart.com/product/floral-poshak-combo | 200 | same URL |
| https://www.brajmart.com/product/floral-poshak-combo-set | 200 | same URL |
| https://www.brajmart.com/product/floral-print-poshak-combo | 200 | same URL |
| https://www.brajmart.com/product/floral-stone-poshak-combo | 200 | same URL |
| https://www.brajmart.com/product/floral-summer-poshak-set | 200 | same URL |
| https://www.brajmart.com/product/garam-masala | 200 | same URL |
| https://www.brajmart.com/product/garuda-sheshanag-brass-pooja-ghanti | 200 | same URL |
| https://www.brajmart.com/product/gaur-nitai-idols | 200 | same URL |
| https://www.brajmart.com/product/girls-blue-floral-radha-rani-inspired-lehenga-choli-set | 200 | same URL |
| https://www.brajmart.com/product/gita-saar-bhagavad-gita-summary-book | 200 | same URL |
| https://www.brajmart.com/product/go-ark | 200 | same URL |
| https://www.brajmart.com/product/gold-multicolor-bansuri-set-size-2-inch | 200 | same URL |
| https://www.brajmart.com/product/gold-multicolor-bansuri-with-ghungroo-combo-for-4-inch-idol | 200 | same URL |
| https://www.brajmart.com/product/golden-silver-side-pillow | 200 | same URL |
| https://www.brajmart.com/product/goloka-vrindavan-daily-meditation-book-by-srila-prabhupada | 200 | same URL |
| https://www.brajmart.com/product/gomata-hand-wash | 200 | same URL |
| https://www.brajmart.com/product/gomata-herbal-toothpaste | 200 | same URL |
| https://www.brajmart.com/product/gomata-hing-powder | 200 | same URL |
| https://www.brajmart.com/product/gomata-honey | 200 | same URL |
| https://www.brajmart.com/product/gomata-jeera-seeds | 200 | same URL |
| https://www.brajmart.com/product/gomata-kesh-nikhar | 200 | same URL |
| https://www.brajmart.com/product/gomata-lemon-soap | 200 | same URL |
| https://www.brajmart.com/product/gomata-natural-honey | 200 | same URL |
| https://www.brajmart.com/product/gomata-neem-oil | 200 | same URL |
| https://www.brajmart.com/product/gomata-shudh-dhoop | 200 | same URL |
| https://www.brajmart.com/product/goratn-body-soap | 200 | same URL |
| https://www.brajmart.com/product/green-border-jute-dhoti | 200 | same URL |
| https://www.brajmart.com/product/green-designer-side-pillow | 200 | same URL |
| https://www.brajmart.com/product/green-pink-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/green-pink-mukut-combo-pack-of-2 | 200 | same URL |
| https://www.brajmart.com/product/green-pink-mukut-combo-size-0 | 200 | same URL |
| https://www.brajmart.com/product/green-pink-side-pillows | 200 | same URL |
| https://www.brajmart.com/product/green-velvet-pillows | 200 | same URL |
| https://www.brajmart.com/product/grey-printed-chadar | 200 | same URL |
| https://www.brajmart.com/product/guggal-natural-incense | 200 | same URL |
| https://www.brajmart.com/product/gulab-jal | 200 | same URL |
| https://www.brajmart.com/product/hair-wig-for-krishna-8-inch-idols | 200 | same URL |
| https://www.brajmart.com/product/half-sleeve-white-kurta | 200 | same URL |
| https://www.brajmart.com/product/handpainted-laddu-gopal | 200 | same URL |
| https://www.brajmart.com/product/harinam-japa-ki-mahima-hindi | 200 | same URL |
| https://www.brajmart.com/product/harinam-kirtan-guide-book | 200 | same URL |
| https://www.brajmart.com/product/heart-print-winter-poshak | 200 | same URL |
| https://www.brajmart.com/product/herbal-phenyl | 200 | same URL |
| https://www.brajmart.com/product/hindi | 200 | same URL |
| https://www.brajmart.com/product/in-hindi | 200 | same URL |
| https://www.brajmart.com/product/introduction-to-bhagavad-gita-book | 200 | same URL |
| https://www.brajmart.com/product/iskcon-prasadam-besan-laddu-500g | 200 | same URL |
| https://www.brajmart.com/product/iskcon-prasadam-chocolate-kaju-barfi-500g | 200 | same URL |
| https://www.brajmart.com/product/iskcon-prasadam-coconut-laddu-500g | 200 | same URL |
| https://www.brajmart.com/product/iskcon-prasadam-soan-papdi-1kg | 200 | same URL |
| https://www.brajmart.com/product/iskcon-prasadam-soan-papdi-250g | 200 | same URL |
| https://www.brajmart.com/product/iskcon-prasadam-soan-papdi-500grams | 200 | same URL |
| https://www.brajmart.com/product/iskcon-prasadam-vrindavan-peda | 200 | same URL |
| https://www.brajmart.com/product/iskcon-prasadam-vrindavan-peda-1kg | 200 | same URL |
| https://www.brajmart.com/product/iskcon-prasadam-vrindavan-peda-500gram | 200 | same URL |
| https://www.brajmart.com/product/iskcon-vrindavan-maha-prasadam-divine-gift-hamper | 200 | same URL |
| https://www.brajmart.com/product/iskcon-vrindavan-navratan-mixture-namkeen | 200 | same URL |
| https://www.brajmart.com/product/iskcon-vrindavan-navratan-sada-mixture-namkeen | 200 | same URL |
| https://www.brajmart.com/product/iskcon-vrindavan-plain-sev-namkeen | 200 | same URL |
| https://www.brajmart.com/product/iskcon-vrindavan-wall-calendar-2027 | 200 | same URL |
| https://www.brajmart.com/product/iskcon-vrindavan-wall-calendar-2027-17x12-inch | 200 | same URL |
| https://www.brajmart.com/product/janm-aur-mrityu-se-p-re-beyond-birth-death-hindi | 200 | same URL |
| https://www.brajmart.com/product/janmashtami-dress-for-kids | 200 | same URL |
| https://www.brajmart.com/product/janmashtami-special-kanha-shringar | 200 | same URL |
| https://www.brajmart.com/product/jasmine-pooja-perfume-itra | 200 | same URL |
| https://www.brajmart.com/product/jugal-murti-digital-print-bead-bag | 200 | same URL |
| https://www.brajmart.com/product/karma-yoga-message-of-godhead-hindi | 200 | same URL |
| https://www.brajmart.com/product/kesar-chandan | 200 | same URL |
| https://www.brajmart.com/product/kesar-chandan-incense-250g | 200 | same URL |
| https://www.brajmart.com/product/khand-vedic-unrefined-sugarcane-sugar | 200 | same URL |
| https://www.brajmart.com/product/kharad-tulsi-kanthi-mala-three-round | 200 | same URL |
| https://www.brajmart.com/product/khas-summer-special-itra | 200 | same URL |
| https://www.brajmart.com/product/kitchen-king-masala | 200 | same URL |
| https://www.brajmart.com/product/krishna-dress-for-kids | 200 | same URL |
| https://www.brajmart.com/product/kuttu-atta-buckwheat-flour | 200 | same URL |
| https://www.brajmart.com/product/kuttu-buckwheat | 200 | same URL |
| https://www.brajmart.com/product/laddu-gopal | 200 | same URL |
| https://www.brajmart.com/product/laddu-gopal-dress-combo | 200 | same URL |
| https://www.brajmart.com/product/laddu-gopal-stone-poshak | 200 | same URL |
| https://www.brajmart.com/product/light-green-mukut | 200 | same URL |
| https://www.brajmart.com/product/light-green-side-pillow | 200 | same URL |
| https://www.brajmart.com/product/loban-dhoop | 200 | same URL |
| https://www.brajmart.com/product/lord-chaitanya-his-life-teachings-book | 200 | same URL |
| https://www.brajmart.com/product/lord-chaitanya-mahaprabhu-life-teachings-book | 200 | same URL |
| https://www.brajmart.com/product/lord-jagannath-keychain-set | 200 | same URL |
| https://www.brajmart.com/product/magenta-designer-poshak | 200 | same URL |
| https://www.brajmart.com/product/mala-combo-pack | 200 | same URL |
| https://www.brajmart.com/product/mantra-box | 200 | same URL |
| https://www.brajmart.com/product/maroon-velvet-pillows | 200 | same URL |
| https://www.brajmart.com/product/masala-chana | 200 | same URL |
| https://www.brajmart.com/product/matchless-gift-hindi | 200 | same URL |
| https://www.brajmart.com/product/meditation-finding-the-supersoul-within-book | 200 | same URL |
| https://www.brajmart.com/product/message-of-godhead | 200 | same URL |
| https://www.brajmart.com/product/mint-floral-poshak | 200 | same URL |
| https://www.brajmart.com/product/mint-green-poshak | 200 | same URL |
| https://www.brajmart.com/product/mishri-rock-sugar | 200 | same URL |
| https://www.brajmart.com/product/mogra-body-cleanser-soap | 200 | same URL |
| https://www.brajmart.com/product/mogra-natural-incense-sticks | 200 | same URL |
| https://www.brajmart.com/product/mogra-natural-ittra | 200 | same URL |
| https://www.brajmart.com/product/multicolor-cowrie-shell-beaded-bracelet | 200 | same URL |
| https://www.brajmart.com/product/multicolor-crystal-mukut | 200 | same URL |
| https://www.brajmart.com/product/multicolor-pagdi-mukut-combo-pack-of-6 | 200 | same URL |
| https://www.brajmart.com/product/multicolor-poshak-combo | 200 | same URL |
| https://www.brajmart.com/product/multicolor-poshak-combo-pack-of-5 | 200 | same URL |
| https://www.brajmart.com/product/multicolor-side-pillow-set | 200 | same URL |
| https://www.brajmart.com/product/multicolor-stone-mala | 200 | same URL |
| https://www.brajmart.com/product/multicolor-stone-mukut | 200 | same URL |
| https://www.brajmart.com/product/multicolor-stone-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/natural-attar-roll-on-perfume | 200 | same URL |
| https://www.brajmart.com/product/natural-mosquito-repellent-liquid | 200 | same URL |
| https://www.brajmart.com/product/natural-stone-scented-gopi-chandan | 200 | same URL |
| https://www.brajmart.com/product/natural-tulsi-radha-naam-elastic-bracelet | 200 | same URL |
| https://www.brajmart.com/product/natural-tulsi-wood-bead-bracelet | 200 | same URL |
| https://www.brajmart.com/product/neem-japa-mala | 200 | same URL |
| https://www.brajmart.com/product/new-bhakti-combo-pack | 200 | same URL |
| https://www.brajmart.com/product/nilachal-sandal-dhoop | 200 | same URL |
| https://www.brajmart.com/product/on-the-way-to-k-a-hindi | 200 | same URL |
| https://www.brajmart.com/product/on-the-way-to-krsna | 200 | same URL |
| https://www.brajmart.com/product/orange-yellow-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/original-tulsi-japa-mala | 200 | same URL |
| https://www.brajmart.com/product/original-tulsi-japa-mala-10mm | 200 | same URL |
| https://www.brajmart.com/product/original-tulsi-kanthi-mala | 200 | same URL |
| https://www.brajmart.com/product/original-tulsi-kanthi-mala-2-round | 200 | same URL |
| https://www.brajmart.com/product/original-tulsi-kanthi-mala-silver-beads-strung | 200 | same URL |
| https://www.brajmart.com/product/original-tulsi-sumarni-mala | 200 | same URL |
| https://www.brajmart.com/product/original-tulsi-wood-stick-wicks-36-pcs | 200 | same URL |
| https://www.brajmart.com/product/pastel-designer-poshak | 200 | same URL |
| https://www.brajmart.com/product/pastel-frill-poshak | 200 | same URL |
| https://www.brajmart.com/product/pavitra-loban-dhoop | 200 | same URL |
| https://www.brajmart.com/product/peach-gold-side-pillow | 200 | same URL |
| https://www.brajmart.com/product/peach-pearl-mukut | 200 | same URL |
| https://www.brajmart.com/product/peach-pink-laddu-gopal-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/peach-stone-mukut | 200 | same URL |
| https://www.brajmart.com/product/peacock-feather-poshak | 200 | same URL |
| https://www.brajmart.com/product/peacock-feather-shringar-combo-size-0 | 200 | same URL |
| https://www.brajmart.com/product/peacock-mukut-shringar-combo-size-0 | 200 | same URL |
| https://www.brajmart.com/product/peacock-pearl-mukut | 200 | same URL |
| https://www.brajmart.com/product/perfect-question-perfect-answer-english | 200 | same URL |
| https://www.brajmart.com/product/pink-blue-pillow | 200 | same URL |
| https://www.brajmart.com/product/pink-blue-shringar-combo-size-0 | 200 | same URL |
| https://www.brajmart.com/product/pink-crystal-mukut | 200 | same URL |
| https://www.brajmart.com/product/pink-crystal-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/pink-designer-poshak | 200 | same URL |
| https://www.brajmart.com/product/pink-gold-side-pillow | 200 | same URL |
| https://www.brajmart.com/product/pink-orange-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/pink-pearl-mukut | 200 | same URL |
| https://www.brajmart.com/product/pink-royal-poshak | 200 | same URL |
| https://www.brajmart.com/product/pink-striped-poshak | 200 | same URL |
| https://www.brajmart.com/product/pink-velvet-pillows | 200 | same URL |
| https://www.brajmart.com/product/pink-yellow-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/plain-white-cotton-kurta-full-sleeves | 200 | same URL |
| https://www.brajmart.com/product/pooja-perfume-itra-set | 200 | same URL |
| https://www.brajmart.com/product/printed-cotton-bead-bag | 200 | same URL |
| https://www.brajmart.com/product/printed-spiritual-chadar | 200 | same URL |
| https://www.brajmart.com/product/printed-summer-poshak-set | 200 | same URL |
| https://www.brajmart.com/product/pujya-premanand-maharaj-spiritual-desktop-calendar | 200 | same URL |
| https://www.brajmart.com/product/punaragaman-book | 200 | same URL |
| https://www.brajmart.com/product/pure-magic-masala | 200 | same URL |
| https://www.brajmart.com/product/pure-mustard-oil | 200 | same URL |
| https://www.brajmart.com/product/pure-sambhar-masala-in-groceries | 200 | same URL |
| https://www.brajmart.com/product/pure-tulsi-tilak-stick-vrindavan | 200 | same URL |
| https://www.brajmart.com/product/purna-prashna-purna-uttar-perfect-questions-perfect-answers-hindi | 200 | same URL |
| https://www.brajmart.com/product/purple-velvet-pillow | 200 | same URL |
| https://www.brajmart.com/product/purple-velvet-pillows | 200 | same URL |
| https://www.brajmart.com/product/purple-white-poshak | 200 | same URL |
| https://www.brajmart.com/product/radha-ashtami-special-radha-rani-gift-set-for-kids | 200 | same URL |
| https://www.brajmart.com/product/radha-krishna-dress | 200 | same URL |
| https://www.brajmart.com/product/radha-krishna-idol | 200 | same URL |
| https://www.brajmart.com/product/radha-krishna-murti | 200 | same URL |
| https://www.brajmart.com/product/radha-krishna-poshak | 200 | same URL |
| https://www.brajmart.com/product/radha-krishna-poshak-green | 200 | same URL |
| https://www.brajmart.com/product/radha-krishna-poshak-white | 200 | same URL |
| https://www.brajmart.com/product/radha-krishna-poshak-yellow | 200 | same URL |
| https://www.brajmart.com/product/radha-kund-dark-tilak | 200 | same URL |
| https://www.brajmart.com/product/radha-kund-dark-tilak-brajmart | 200 | same URL |
| https://www.brajmart.com/product/radha-naam-tulsi-kanthi-mala-16-leaf-design | 200 | same URL |
| https://www.brajmart.com/product/radha-raman-vrindavan-temple-kuliya-prasad | 200 | same URL |
| https://www.brajmart.com/product/radha-rani-hair-wig-12-inch-idol | 200 | same URL |
| https://www.brajmart.com/product/radha-rani-kesh-10-inch-idol | 200 | same URL |
| https://www.brajmart.com/product/radha-shyam-sundar-photo-frame | 200 | same URL |
| https://www.brajmart.com/product/radhe-gold-bansuri-combo | 200 | same URL |
| https://www.brajmart.com/product/radhe-naam-bansuri-combo-size-3-5-inch | 200 | same URL |
| https://www.brajmart.com/product/radhe-name-metal-keychain-combo | 200 | same URL |
| https://www.brajmart.com/product/radhey-neem-japa-mala | 200 | same URL |
| https://www.brajmart.com/product/raja-vidya-the-king-of-knowledge-book | 200 | same URL |
| https://www.brajmart.com/product/rajvidya-spiritual-wisdom-book | 200 | same URL |
| https://www.brajmart.com/product/rasraj-shri-krishna-hindi-spiritual-book | 200 | same URL |
| https://www.brajmart.com/product/red-blue-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/red-chandan-japa-mala | 200 | same URL |
| https://www.brajmart.com/product/red-green-bansuri | 200 | same URL |
| https://www.brajmart.com/product/red-green-peacock-shringar-combo-size-0 | 200 | same URL |
| https://www.brajmart.com/product/red-pink-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/red-thin-border-jute-dhoti | 200 | same URL |
| https://www.brajmart.com/product/red-velvet-pillows | 200 | same URL |
| https://www.brajmart.com/product/rose-natural-incense-sticks | 200 | same URL |
| https://www.brajmart.com/product/royal-blue-poshak | 200 | same URL |
| https://www.brajmart.com/product/royal-floral-mukut-combo | 200 | same URL |
| https://www.brajmart.com/product/royal-pearl-poshak-combo | 200 | same URL |
| https://www.brajmart.com/product/sacred-tulsi-mala-with-lotus-pendant | 200 | same URL |
| https://www.brajmart.com/product/sakshi-mala-for-naam-japa | 200 | same URL |
| https://www.brajmart.com/product/sandal-natural-incense-sticks | 200 | same URL |
| https://www.brajmart.com/product/sandal-pooja-perfume-itra | 200 | same URL |
| https://www.brajmart.com/product/shanaya-premium-ittra | 200 | same URL |
| https://www.brajmart.com/product/shree-krishna-printed-japa-beads-bag | 200 | same URL |
| https://www.brajmart.com/product/shree-radha-digital-print-bead-bag | 200 | same URL |
| https://www.brajmart.com/product/shree-radha-keychain-set | 200 | same URL |
| https://www.brajmart.com/product/shri-radha-krishna-hanging-ornament | 200 | same URL |
| https://www.brajmart.com/product/shri-radha-naam-pin-badge-combo-pack-of-2 | 200 | same URL |
| https://www.brajmart.com/product/shri-radha-name-tulsi-locket | 200 | same URL |
| https://www.brajmart.com/product/shringar-mala-combo | 200 | same URL |
| https://www.brajmart.com/product/shyam-darbar-pooja-perfume-itra | 200 | same URL |
| https://www.brajmart.com/product/shyam-kesh-oil | 200 | same URL |
| https://www.brajmart.com/product/side-pillow-combo | 200 | same URL |
| https://www.brajmart.com/product/silver-oxidised-ghungroo-bracelet-set | 200 | same URL |
| https://www.brajmart.com/product/simple-tulsi-kanthi-one-round | 200 | same URL |
| https://www.brajmart.com/product/sky-blue-daimond-mukut | 200 | same URL |
| https://www.brajmart.com/product/sky-blue-mukut | 200 | same URL |
| https://www.brajmart.com/product/sky-blue-poshak | 200 | same URL |
| https://www.brajmart.com/product/soft-and-plush-cow-calf-toy | 200 | same URL |
| https://www.brajmart.com/product/sri-brahma-samhita | 200 | same URL |
| https://www.brajmart.com/product/sri-brahma-samhita-hindi | 200 | same URL |
| https://www.brajmart.com/product/sri-isopanisad-spiritual-wisdom-book | 200 | same URL |
| https://www.brajmart.com/product/sri-sri-radha-shyam-sunder-temple-prasadam-big-box | 200 | same URL |
| https://www.brajmart.com/product/sri-sri-radha-shyam-sunder-temple-prasadam-small | 200 | same URL |
| https://www.brajmart.com/product/srimad-bhagavad-gita-as-it-is-bengali | 200 | same URL |
| https://www.brajmart.com/product/srimad-bhagavatam-complete-english-set-18-volumes | 200 | same URL |
| https://www.brajmart.com/product/srimad-bhagavatam-complete-hindi-set-18-volumes | 200 | same URL |
| https://www.brajmart.com/product/stone-necklace-for-deities | 200 | same URL |
| https://www.brajmart.com/product/stone-necklace-for-goddess-idol | 200 | same URL |
| https://www.brajmart.com/product/stone-work-dress-combo | 200 | same URL |
| https://www.brajmart.com/product/subh-mas-kartik-hindi | 200 | same URL |
| https://www.brajmart.com/product/summer-dress-combo | 200 | same URL |
| https://www.brajmart.com/product/summer-dress-combo-pack | 200 | same URL |
| https://www.brajmart.com/product/summer-poshak-combo-pack | 200 | same URL |
| https://www.brajmart.com/product/teal-floral-laddu-gopal-poshak | 200 | same URL |
| https://www.brajmart.com/product/teal-velvet-pillows | 200 | same URL |
| https://www.brajmart.com/product/the-adventures-of-a-travelling-monk | 200 | same URL |
| https://www.brajmart.com/product/the-hare-krishna-challenge-book | 200 | same URL |
| https://www.brajmart.com/product/the-nectar-of-instruction-book | 200 | same URL |
| https://www.brajmart.com/product/the-perfection-of-yoga-spiritual-book | 200 | same URL |
| https://www.brajmart.com/product/the-topmost-yoga-system | 200 | same URL |
| https://www.brajmart.com/product/thick-blue-border-cotton-dhoti | 200 | same URL |
| https://www.brajmart.com/product/thick-yellow-border-jute-dhoti | 200 | same URL |
| https://www.brajmart.com/product/tilak-box-with-gopichandan | 200 | same URL |
| https://www.brajmart.com/product/traditional-dhoti-kurta-set | 200 | same URL |
| https://www.brajmart.com/product/traditionally-wood-pressed-peanut-oil | 200 | same URL |
| https://www.brajmart.com/product/tulsi-ark | 200 | same URL |
| https://www.brajmart.com/product/tulsi-japa-mala | 200 | same URL |
| https://www.brajmart.com/product/tulsi-kanthi-barik-2mm | 200 | same URL |
| https://www.brajmart.com/product/tulsi-kanthi-mala-3-round | 200 | same URL |
| https://www.brajmart.com/product/tulsi-kanthi-mala-one-round | 200 | same URL |
| https://www.brajmart.com/product/tulsi-kanthi-mala-three-round | 200 | same URL |
| https://www.brajmart.com/product/tulsi-kanthi-mala-two-round | 200 | same URL |
| https://www.brajmart.com/product/tulsi-kanthi-mala-with-hare-ram-hare-krishna-charms | 200 | same URL |
| https://www.brajmart.com/product/tulsi-kanthi-mala-with-shri-khatushyam-ji-locket | 200 | same URL |
| https://www.brajmart.com/product/tulsi-kanthi-oval-shape | 200 | same URL |
| https://www.brajmart.com/product/tulsi-tilak-stick-with-gopi-chandan | 200 | same URL |
| https://www.brajmart.com/product/turquoise-pink-shringar-combo | 200 | same URL |
| https://www.brajmart.com/product/turquoise-velvet-pillows | 200 | same URL |
| https://www.brajmart.com/product/vedamrut-cow-a2-pure-ghee | 200 | same URL |
| https://www.brajmart.com/product/vedic-sugar | 200 | same URL |
| https://www.brajmart.com/product/velvet-side-pillow | 200 | same URL |
| https://www.brajmart.com/product/white-blue-floral-print-poshak | 200 | same URL |
| https://www.brajmart.com/product/white-dhoti-kurta-set | 200 | same URL |
| https://www.brajmart.com/product/white-dhoti-kurta-set-for-kids | 200 | same URL |
| https://www.brajmart.com/product/white-til-oil-white-sesame-oil | 200 | same URL |
| https://www.brajmart.com/product/wild-forest-honey-500g | 200 | same URL |
| https://www.brajmart.com/product/yellow-cotton-bead-bag-japa-mala-gomukhi | 200 | same URL |
| https://www.brajmart.com/product/yellow-devotional-chadar | 200 | same URL |
| https://www.brajmart.com/product/yellow-pearl-mukut | 200 | same URL |
| https://www.brajmart.com/product/yellow-pink-pillows | 200 | same URL |
| https://www.brajmart.com/product/yellow-velvet-pillows | 200 | same URL |
| https://www.brajmart.com/product/yoga-ki-purnata-hindi | 200 | same URL |
| https://www.brajmart.com/products | 200 | same URL |
| https://www.brajmart.com/return-policy | 200 | same URL |
| https://www.brajmart.com/robots.txt | 200 | same URL |
| https://www.brajmart.com/shipping-delivery | 200 | same URL |
| https://www.brajmart.com/shipping | 404 | same URL; exploratory wrong-path probe, correct route is /shipping-delivery |
| https://www.brajmart.com/sitemap_index.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-blog.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-categories.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-index.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-pages.xml | 200 | same URL |
| https://www.brajmart.com/sitemap-products.xml | 200 | same URL |
| https://www.brajmart.com/sitemap.xml | 200 | same URL |
| https://www.brajmart.com/terms | 200 | same URL |

## Recommended next actions

1. Compare live asset fingerprints with the Vercel deployment record and record its deployment identifier.
2. Repeat browser console, visual mobile, and navigation checks in an approved browser environment without submitting forms or starting checkout.
3. Investigate any failed route, malformed sitemap item, or flagged Product/Offer mismatch listed above.
4. Check Search Console and GA4 separately when authorized; this report does not establish indexing or performance changes.

