# BrajMart SEO Implementation Report

**Date:** 1 December 2026  
**Scope:** Frontend SEO, public page copy, prerender output, sitemap generation, and customer-facing trust copy.  
**Deployment:** Local changes only. No production deploy, database write, payment change, or order-flow change was made.

## Summary

The frontend now builds prerendered HTML for 416 public routes from the live public catalog snapshot used by the build: 355 products, 36 category/subcategory routes, 6 blog posts, and 19 static pages. Metadata and structured data are more consistent, unsupported storefront claims were removed, category aliases now canonicalize to current category routes, and five new order-related FAQs are present in the homepage FAQ list.

The SEO and Vercel routing checks pass. TypeScript and the frontend test suite pass. The production bundle budget check still fails for main JavaScript and CSS size. No Core Web Vitals lab run or field-data review was performed, so this report makes no LCP, INP, CLS, ranking, traffic, or conversion claims.

## Initial findings and changes

| Area | Finding | Change |
| --- | --- | --- |
| Business identity and schemas | The homepage repeated Organization JSON-LD with copy and social/address details that were not consistently supported. | Centralized Organization JSON-LD with the public legal name, address, contact details, site URL, and stable `@id`; WebSite JSON-LD references that Organization. |
| Product metadata | Product metadata used broad authenticity, temple sourcing, and shipping statements that were not backed by each product record or current checkout settings. | Product titles and descriptions now use the product name and supplied listing/meta description, with a factual fallback. Removed invented authenticity, free-shipping, and delivery promises from product metadata and shipping schema. |
| Product structured data | Product records do not provide a brand field; shipping claims were hard-coded into Offer markup. | Product/Offer uses live product name, URL, image, SKU, price, currency, and availability; rating data is included only when available. Seller references the shared Organization. Brand and unsupported shipping details are omitted. |
| Category URLs | Legacy category slugs could resolve to a current category while retaining the legacy slug as canonical. | Category aliases resolve against current catalog names and emit canonical current category/subcategory URLs. |
| Homepage content | The homepage lacked a short, visible explanation of its catalog and repeated local Organization markup. | Added a concise catalog introduction and retained a single Organization entity plus WebSite and breadcrumb data. |
| Trust and policy copy | Several storefront elements stated unverified authenticity, inspection, fast delivery, support-hours, payment-security, packaging, or refund outcomes. | Replaced those statements with listing, checkout, PIN-code, payment, tracking, and policy details that the site can substantiate. The About page now uses the published business identity and contact details instead of unsupported founder or sales claims. |
| Reviews and statistics | Static testimonial statistics were not connected to genuine customer reviews. | The testimonial section now stays hidden when there are no review records; fabricated counts and average ratings are removed. |
| Machine-readable site summary | The generated `llms.txt` header described the whole catalog as “authentic.” | Updated the generator to use the public store identity and catalog categories without an unsupported authenticity claim. Individual product descriptions in this file still come from the catalog and need business review if they make sourcing or material claims. |

Existing public routes, product/order logic, payment integrations, and the ImageKit delivery pipeline were preserved. The About, payment, shipping, returns, product listing, help, and category pages were reviewed and copy was corrected where the implementation did not support the prior promise.

## Homepage, product, and category SEO

- The shared title and description identify BrajMart and its actual catalog. Product pages use product-specific titles and listing-provided descriptions; unavailable descriptions receive a neutral product/category fallback.
- The homepage has one clear H1 from its existing hero plus a visible catalog introduction. Existing category/product discovery sections remain in place.
- Product pages keep their product H1, breadcrumbs, current images/options/price/availability, and related-product experience. Unsupported product sourcing statements and hard-coded Offer shipping timing were removed.
- Category pages retain category-specific title, description, H1 and collection content. Current aliases such as `spiritual-books` and `incense-pooja` resolve to the real catalog categories, and canonical URLs use the current catalog slugs.
- No product database descriptions, materials, certifications, ingredients, prices, or source records were changed. Catalog copy remains a separate review item; some database descriptions and names may contain claims the site owner should verify.

### Qualitative keyword map

These are intent targets, not measured search volumes, difficulty scores, or ranking opportunities. No Search Console, Keyword Planner, or paid SEO dataset was available.

| Page group | Search intent and example phrases |
| --- | --- |
| Homepage | Brand and broad commercial intent: BrajMart; devotional products online; Vrindavan devotional products. |
| Prasadam category | Purchase intent: Vrindavan prasadam online; prasadam delivery; devotional sweets and offerings. Avoid implying a temple relationship unless a specific listing verifies it. |
| Accessories category | Purchase intent: Tulsi kanthi mala; Tulsi japa mala; devotional accessories. Product pages should distinguish the exact type and options listed. |
| Books category | Purchase intent: Bhagavad Gita books online; spiritual books; Hindi devotional books, matched to actual editions and languages in the catalog. |
| Idols and shringar | Purchase intent: Laddu Gopal poshak; deity idols; Laddu Gopal shringar, matched to the listed item and size options. |
| Puja and incense | Purchase intent: puja items online; puja samagri; incense and dhoop. |
| Product detail pages | Exact product name, selected variant/pack, and “buy online” intent. Use product-specific title, description, price and availability. |
| Blog | Informational questions that help shoppers compare products and link to relevant category/product pages. |

The current six-post blog includes prasadam, Tulsi mala, pooja, spiritual-books and sattvic-food topics. To avoid overlap, suggested next articles are: (1) **Tulsi Japa Mala vs Kanthi Mala: Uses and How to Choose** (`/blog/tulsi-japa-mala-vs-kanthi-mala`), linking to Japa Mala and Kanthi Mala; (2) **How to Check Laddu Gopal Poshak Sizes Before Ordering** (`/blog/laddu-gopal-poshak-size-guide`), linking to Deity Dresses and only using a verified size chart; (3) **Choosing a Bhagavad Gita Edition by Language and Format** (`/blog/choose-bhagavad-gita-edition`), linking to Bhagavad Gita books; (4) **What to Check in a Puja Kit or Poshak Combo Listing** (`/blog/check-puja-kit-combo-items`), linking to relevant listings; and (5) **What to Check Before Ordering Prasadam Online** (`/blog/ordering-prasadam-online-guide`), linking to Prasadam while sourcing any ingredients, preparation, affiliation, and shelf-life facts from the business. These are editorial proposals, not published content.

## Five new homepage FAQs

Five questions were appended to the existing 11-question FAQ list; existing questions remain. The answers are based on the current cart, product-option, and checkout behavior. The FAQ accordion is server-rendered in the generated homepage HTML.

1. **Can I add products from different categories to one BrajMart order?**
2. **How can I change an item’s quantity before checkout?**
3. **How do I select a size or pack option for a product?**
4. **Can a product option change the price?**
5. **Where can I review the final amount before placing an order?**

FAQPage JSON-LD was removed from the homepage and Help Center. Google currently limits FAQ rich results to well-known, authoritative government and health sites, so this retail FAQ is kept as visible customer help without markup that would imply a likely search enhancement. See [Google’s FAQ rich result update](https://developers.google.com/search/blog/2023/08/howto-faq-changes).

## Structured data, crawl, and sitemap status

- Shared **Organization** and homepage **WebSite** JSON-LD, page **BreadcrumbList**, product **Product/Offer**, category **CollectionPage/ItemList**, and existing blog **BlogPosting** markup are present in the rendered application.
- Product price, stock, URL, SKU, and ratings are drawn from product data; fake review or rating records were not added. Google may use valid product data for shopping/search features, but markup does not guarantee display or approval. Product pages should be checked in the Search Console Merchant listings report after deployment. See [Google’s Merchant listing requirements](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing).
- `robots.txt` allows public crawling, disallows query-driven search/filter paths and private/transactional/account/admin/API paths, and points to `https://www.brajmart.com/sitemap-index.xml`.
- The build regenerated the sitemap index, its aliases, and the split product/category/page/blog sitemaps. Current snapshot totals are 355 products, 36 category/subcategory URLs, 19 static pages, and 6 blog URLs. Sitemap inclusion is a discovery hint; it does not guarantee indexing. After deployment, submit the sitemap index in Search Console using [Google’s sitemap instructions](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
- Build validation covered rendered HTML, product content, schemas, canonicals, `llms.txt`, and sitemap exclusions. The project also has Vercel route checks for SPA routing and static assets.

## Conversion and performance review

Trust copy now points shoppers to actual listing details, checkout payment options, PIN-code delivery checks, tracking, and published policy pages. Unsupported static testimonial statistics and empty testimonial content are not shown. Product options and final-total review are covered in the new FAQs. Cart, checkout, payment integrations, and order logic were not changed or browser-tested in this pass.

The local production artifact budget check reported:

| Measurement | Actual | Budget | Result |
| --- | ---: | ---: | --- |
| Main JavaScript, raw | 342,899 bytes | 285,000 | Over budget |
| CSS total, raw | 178,887 bytes | 155,000 | Over budget |
| Cart drawer chunk, raw | 6,434 bytes | 8,000 | Within budget |
| Prerendered homepage HTML, gzip | 49,912 bytes | 60,000 | Within budget |
| Homepage product cards | 60 | 90 | Within budget |
| Estimated prerendered DOM | 3,336 elements | 4,500 | Within budget |

These are build-artifact measurements, not browser field data. No LCP, INP, CLS, FCP, or TTFB result was collected, and no image resizing/format change was made. The next performance task is to profile the main application bundle and CSS, then measure a deployed mobile page with Lighthouse and compare with CrUX field data when available. Existing scripts and code-splitting remain unchanged in this pass.

## External access and remaining work

- **Search Console and Analytics:** No authenticated Google property or connected account tools were available. Clicks, impressions, queries, average position, indexed/excluded URLs, organic sessions, ecommerce events, revenue, and conversion drop-off were not reviewed. Verify the `www` domain property and ensure the canonical host is covered; inspect indexing and enhancement reports after deployment.
- **Merchant Center:** No Merchant Center connection or product feed route was found in this project. Product structured data is present, but feed configuration, policy review, product diagnostics, shipping settings, and approval status remain unverified. Google documents product-page structured data and Merchant Center feeds as complementary product-data routes; account setup and feed acceptance require merchant access.
- **Live site:** The changes are local. Production will continue serving the previous release until the existing Vercel deployment publishes these files.
- **Catalog accuracy:** Product names and descriptions are read from the public catalog. The business should review sourcing, temple affiliation, materials, ingredients, purity, and preparation claims before treating them as verified facts or using them in Merchant Center.
- **Performance:** The JS/CSS budgets fail as listed above. Bundle optimization and real browser performance measurement remain.
- **Lint:** The repository-wide ESLint command exits with 225 errors, including existing `no-explicit-any` and related lint issues in files beyond this SEO work. This task did not expand into unrelated cleanup.

## Priority roadmap

| Phase / task | Priority | Implementation status | Verification status | Expected benefit | External action |
| --- | --- | --- | --- | --- | --- |
| 1. Publish the verified frontend and confirm canonical host, robots, and sitemap responses | Critical | Local changes ready; not deployed | Build, SEO, and Vercel routing checks pass locally | Makes the fixes available to shoppers and crawlers | Deploy through the existing Vercel project; no production publish was performed here |
| 2. Keep homepage, product, and category metadata aligned with real product/catalog data | High | Implemented | Prerender and SEO verification pass; catalog claim audit remains | Better page-to-query matching and clearer product snippets | Review catalog claims before updating product descriptions |
| 3. Maintain shared schema, canonical routes, five FAQs, and crawlable internal paths | High | Implemented | SEO verification checks rendered schemas/canonicals; sitemap exclusions pass | Clearer entity/page relationships and easier route discovery | Recheck Search Console enhancement reports after deployment |
| 4. Profile JavaScript/CSS and measure mobile performance | High | Pending | Budget script identifies JS and CSS overruns; no Core Web Vitals measured | Faster page rendering and more predictable mobile experience | Run Lighthouse on deployed pages and inspect CrUX/Search Console field data |
| 5. Publish a small set of fact-checked comparison/how-to guides; configure product feed | Medium | Editorial plan prepared; no new articles/feed added | Blog inventory inspected; Merchant Center/feed status not available | Capture useful informational queries and improve shopping data coverage | Business review of product facts; merchant account/feed access and diagnostics |
| 6. Measure organic acquisition and improve checkout conversion using real behavior | High | Pending | No GSC/GA4 account access; checkout was not browser-tested | Identify pages and steps that lose qualified shoppers | Grant Search Console and GA4 property access; validate ecommerce event tracking |

## Files changed

- **Shared SEO, routes, and content:** `src/App.tsx`, `src/ServerApp.tsx`, `src/lib/seo.ts`, `src/components/seo/RouteSEO.tsx`, `src/data/productTrustFaqs.ts`, `src/store/productStore.ts`, `src/store/settingsStore.ts`.
- **Public pages:** `src/pages/AboutPage.tsx`, `CategoryPage.tsx`, `HelpCenterPage.tsx`, `Home.tsx`, `PaymentMethodPage.tsx`, `ProductDetailPage.tsx`, `ProductsPage.tsx`, `ReturnPolicyPage.tsx`, `ShippingDeliveryPage.tsx`.
- **Storefront sections and admin copy:** `src/components/hero/HeroCarousel.tsx`, `src/components/sections/ExclusiveShop.tsx`, `HomeExperience.tsx`, `ProductTrustFAQ.tsx`, `Testimonials.tsx`, `TrustBar.tsx`, `src/pages/admin/AdminSettings.tsx`.
- **Generated resources and verification:** `scripts/generate-llms.mjs`, `scripts/verify-seo.mjs`, `public/llms.txt`, and `public/sitemap-blog.xml`, `sitemap-categories.xml`, `sitemap-index.xml`, `sitemap-pages.xml`, `sitemap-products.xml`, `sitemap.xml`, `sitemap_index.xml`.

## Verification results

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm test -- --reporter=dot` | 168 tests passed across 20 files |
| `npm run build` | Passed; 416 public routes prerendered |
| `npm run verify:seo` | Passed: rendered HTML, product content, schemas, canonicals, `llms.txt`, sitemap exclusions |
| `npm run verify:vercel-routing` | Passed: SPA, SEO, static assets, redirects |
| `npm run verify:performance-budgets` | Failed for main JavaScript and CSS size; detailed values above |
| `npm run lint` | Failed: 225 repository-wide lint errors; unrelated cleanup not included |
| `git diff --check` | Passed; Git printed line-ending conversion notices |

The existing frontend production pipeline can publish the change without changing architecture. After deployment, check homepage, representative product/category/blog pages, policy routes, `robots.txt`, and the sitemap index on `www.brajmart.com`; then submit the sitemap and inspect Search Console indexing and product enhancement reports. Google's sitemap guide notes submission is a crawl hint and not a guarantee of indexing.
