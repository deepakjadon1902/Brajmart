# BrajMart SEO Phase 6 Report

**Scope:** Content marketing, blog SEO, and topical linking. Local implementation and validation only.  
**Build snapshot:** 2 December 2026.  
**Production status:** Not deployed. No database write or migration was performed. Google Search Console was not accessed.

## Verdict

**Phase 6 is locally implemented and validated.** The six existing published CMS articles and three new repository-managed articles are prerendered, indexed in the local build, and represented in the blog sitemap. Content and imagery that require business evidence are documented for owner review and were not changed in the CMS.

The previous 416-route baseline is preserved with a legitimate increase of three new blog routes: **419 total routes = 355 products + 36 category/subcategory routes + 9 blog article routes + 19 static routes**. The three new articles are marked published in repository content for a future authorized deployment; this local build did not deploy or publish them to production.

## Initial audit

- Reviewed the Phase 2–5 reports, product and category keyword maps, blog components, route/prerender logic, sitemap generation, Vercel routing, and SEO helpers. The specifically named Phase 1 report was not present; the broader implementation report was present.
- Found six published CMS articles. The public blog-list endpoint returns excerpts and card data but omits full bodies. Before this phase, article prerenders could therefore show a “post will be updated soon” placeholder until the browser fetched the detail endpoint.
- The six existing articles had unique titles and distinct excerpts. The existing route implementation already generated article canonicals, robots directives, BlogPosting data, and breadcrumb schema. It did not expose the CMS body in initial prerender data, and articles had no contextual product/category/article links in their bodies.
- Existing CMS copy includes overlapping household-practice topics, outcome and health claims, an absolute “all the answers” title, and time-sensitive prasadam ordering details. These require business/editorial review. No CMS record was rewritten or deleted.
- All six CMS articles include remote ImageKit cover references. Their displayed alt currently falls back to the article title. Remote image availability, visual relevance, licensing, and precise image descriptions were not verified in this local build.
- The existing blog page has no pagination or tag archive behavior. It exposes published articles as a single listing, and the new local articles appear in that index. No new indexable filter/archive routes were added.

## Work implemented

### Content and topical strategy

- Added three catalog-grounded, repository-managed articles in `src/data/editorialArticles.json`:
  1. **How to Choose and Care for a Tulsi Kanthi Mala** — 475 words.
  2. **How to Choose a Bhagavad Gita Edition for Your Reading Needs** — 457 words.
  3. **Daily Pooja Essentials: A Practical Shopping Checklist** — 388 words.
- The articles use a simple safe Markdown subset, neutral product-label-based language, and real category/product routes. They avoid invented materials, sourcing, authenticity, health effects, ritual instructions, price, and availability claims. They have no cover images, author names, or publication/update dates because no such facts were supplied.
- Created nine qualitative topic mappings: the three new guides plus the six existing article topics. The map identifies intent, product/category relationship, overlap risk, and human verification requirements. It contains no fabricated volume, difficulty, CPC, ranking, or traffic metrics.
- Documented three initial clusters: devotional accessories, devotional reading, and pooja essentials. Current CMS articles are linked into those clusters only after their claims and overlap are reviewed. A separate audit bucket covers prasadam and food topics; it is not a recommendation to expand them.
- The product and category maps remain the strategy source of truth. Proposed keywords distinguish informational comparison/checklist intent from the transactional product and category targets. Rudraksha content is deferred because the Phase 4 product map contains no Rudraksha listing.

### Blog and prerender changes

- The build now fetches the full detail record for each published CMS slug, rejects a published CMS article with an empty public detail body, merges local published editorial articles, and rejects collisions with published CMS slugs. This makes full bodies available during server prerender and in sitemap generation without modifying the CMS or database.
- Blog detail pages now retain their prerendered post if the client detail request fails, render the authored Markdown safely, avoid the empty-body placeholder, show the article excerpt, infer headings from known CMS section-label patterns, and suppress a duplicate excerpt when it exactly repeats the first paragraph.
- Blog detail metadata includes a self-canonical, `index,follow`, `og:type=article`, Open Graph and Twitter fields, and BlogPosting plus BreadcrumbList schema. The schema uses only available author/date/image values; a build timestamp is never used as an article date. The visible author/date are omitted when absent.
- Added visible breadcrumbs and image dimensions/decoding behavior. Article and card images keep title-derived alt when the CMS supplies no alt field; the local article model supports a visually reviewed `coverImageAlt` value for future content.
- The blog index now describes its actual guides, links to all nine articles, and keeps image loading eager for the featured image and lazy for remaining cards. Draft filtering for authenticated administrators remains in place.
- Added relevant category-to-article links on Kanthi Mala, Bhagavad Gita, and Incense & Pooja category pages. No product, cart, checkout, payment, order, authentication, or admin business logic was changed.
- Created a maintainable repository content format, a publishing guide, a report generator, and generated content inventory/keyword-map CSVs.

## Content inventory findings

All **six existing CMS articles** and **three new local articles** were audited. Each of the nine prerendered article pages has a unique SEO title, a unique meta description, one H1, a self-canonical, `index,follow`, Article/BlogPosting and BreadcrumbList data, and a visible body. The body lengths range from 388 to 932 words in the build snapshot. The blog index links to all nine canonical article routes.

| Existing CMS article | Main finding and recommended owner action |
|---|---|
| ISKCON Vrindavan Prasadam Online Order: Menu & Timings Guide | 531 words; keyword-list excerpt and no body links. Verify organizational relationship, current menu/prices/timings/fulfillment, and image relevance before retaining the claims; then link to the appropriate category if relevant. |
| 5 Simple Pooja Niyams to Bring Positive Energy into Your Home | 684 words; no body links. Human-review practice and outcome language and differentiate it from the daily-habits article. |
| Feeling Lost in Life? These Ancient Spiritual Books Have All the Answers | 932 words; no body links. Review the absolute title promise and verify book references before adding category/product links. |
| 7 Real Benefits of Eating Sattvic Food for a Healthy Mind and Body | 401 words; no body links. Qualified evidence review is required for health/nutrition benefits; do not equate prasadam with a food product category without owner approval. |
| Daily Habits That Can Bring Peace and Positivity in Life | 389 words; no body links. Review overlap with the pooja-niyam article and wellbeing/product-effect statements. |
| How Tulsi Mala Strengthens Your Bond with Lord Krishna | 456 words; no body links. Review attribution of beliefs and claims about authenticity, purity, energy, focus, and spiritual effects; distinguish it from shopping intent. |

The six existing article bodies were not edited in the CMS because production database edits are outside scope. The generated inventory CSV contains the row-by-row URL, metadata, indexability, word count, contextual link state, schema checks, and recommended action for all nine routes.

## Keyword, cluster, and internal-link results

- **9 article/topic rows mapped** using Phase 4 and Phase 5 maps as commercial-intent reference data. All opportunities are qualitative; no keyword tool data was available.
- **3 implementation-ready topic clusters** are documented. No article-to-article links were added where that would send readers to an article whose content claims need review. Breadcrumb navigation remains visible on every article.
- The three new articles contain **15 contextual link placements** (13 unique product/category destinations). All destinations exist in the prerender output. The three corresponding category pages link back to their matching guides.
- The six existing CMS article bodies contain **zero contextual category, product, or article links** in the current build. Recommendations to add links are conditional on human review so the links do not endorse unverified claims.
- The blog index links to all nine article routes. No new tag/filter archives or pagination routes were created.

## Prerender, metadata, schema, and sitemap validation

The Phase 6 artifact validator checked all nine article HTML files and the blog index for title/description/H1 presence, uniqueness, duplicate metadata tags, canonical equality, robots directives, Open Graph/Twitter tags, BlogPosting/Article and BreadcrumbList schema, visible/schema headline agreement, factual author/date/image data, content presence, contextual link destinations, and sitemap routes. It returned zero validation errors.

The production build generated **419 prerendered routes**: 355 product pages, 36 category/subcategory routes, 9 blog articles, and 19 static routes. The blog sitemap contains nine published article URLs, with no duplicate route found. The existing SEO and Vercel routing checks passed; the SEO verifier reported all 36 category routes and product-content checks passing. No draft was included in the blog sitemap.

The new editorial bodies are in a shared lazy blog content chunk (11.56 kB raw / 4.49 kB gzip in this build); `BlogPage` and `BlogPostPage` are separate route chunks (6.77 kB / 2.37 kB gzip and 5.71 kB / 2.44 kB gzip). The largest initial application chunk was 257.53 kB raw / 84.84 kB gzip, with React in a separate 162.97 kB / 53.16 kB gzip chunk. The main CSS was 155.79 kB raw / 27.07 kB gzip. These are build artifact sizes, not lab Core Web Vitals or user-level performance measurements.

## Validation results

| Check | Result |
|---|---|
| Production Vite, SSR, prerender, sitemap, and llms build | Passed; 419 routes (355 products, 36 categories, 9 articles, 19 static). |
| TypeScript app and Node configs | Passed. |
| Existing frontend unit tests | Passed: 168/168 tests across 20 files. |
| Existing payment/checkout browser tests | Passed: 24/24 on full-suite rerun. The first full run had one Cashfree test fail to advance from the address step; the isolated case and full-suite rerun both passed. |
| Phase 6 article metadata/schema/link/sitemap validator | Passed; 9 articles audited, zero validation errors. |
| Existing SEO verifier | Passed; 36 category routes and prior SEO checks. |
| Vercel routing verifier | Passed. |
| Targeted ESLint on changed blog/category/type/build/audit files | Passed with no reported errors. |
| Live image HTTP/visual inspection, production HTTP statuses, and post-deploy redirects | Not performed. |

The production build emits a stale Browserslist data warning. Prerender also logs the existing Zustand storage-unavailable warning in the server environment; the build still completed successfully. Neither warning was changed in this content phase.

## Manual review and deployment actions

Before any authorized production deployment, a content owner/editor should:

1. Verify the six existing CMS articles’ religious, health, emotional-wellbeing, affiliation, menu, price, timing, and fulfillment claims, and decide whether to revise or retire any. No article was automatically deleted or noindexed.
2. Inspect each remote ImageKit cover image in context; confirm availability, relevance, permission, and descriptive alt text. The CMS model has no dedicated alt field today. The remote images were not visually inspected during this work.
3. Confirm the new articles’ product and category routes, language labels, and copy against the current catalog immediately before release. Supply an approved author/date only if known; no metadata was invented for the new articles.
4. After an authorized deployment, submit `https://www.brajmart.com/sitemap-index.xml` in the verified Google Search Console property and inspect the homepage, `/blog`, the three category backlinks, and all three new article URLs with URL Inspection. Monitor indexing coverage, organic impressions/clicks/CTR/position, and rich-result/schema reports. Do not interpret submission or indexing as guaranteed.
5. Do not claim Search Console verification, indexing, traffic, ranking, or conversion growth until those accounts and reports are actually reviewed. No Search Console or GA4 account was accessed in this phase.

## Unresolved risks

- The six CMS articles remain publicly published in the configured content source. Their claims and existing cover images need business-owner review; this phase intentionally did not alter database content.
- Article author and date values for existing posts come from CMS fields. Owners should confirm the authorship attribution and dates are accurate.
- Image paths, remote availability, content, licensing, and visual alt accuracy were not remotely checked. CMS alt text still defaults to the article title until the content model supports a reviewed alt field.
- New static articles are part of repository content and will become public only with an authorized deployment. They have no custom SEO title/description override fields; title and excerpt drive those values.
- Article-to-article links are held until related existing CMS copy is reviewed. Current article-to-category/product and category-to-article links are validated.
- Production deployment, server HTTP status/redirect checks, Google Search Console, and GA4 were not accessed or performed.

## Deliverables

- [SEO Phase 6 report](seo-phase-6-report.md)
- [Content keyword map](seo-content-keyword-map.csv)
- [Content inventory](seo-content-inventory.csv)
- [Editorial calendar](seo-editorial-calendar.md)
- [Blog publishing guide](blog-publishing-guide.md)
- [Prerender content audit generator](../scripts/generate-seo-phase6-artifacts.mjs)

No deployment or production database write occurred. No Google Search Console submission or verification was performed.
