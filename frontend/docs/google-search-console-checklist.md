# Google Search Console Checklist for BrajMart

Use this after the authorized production deployment. Do not submit a local preview URL or report Google verification/indexing until the owner has completed the corresponding step in the authorized account.

## 1. Verify the property

1. Sign in to [Google Search Console](https://search.google.com/search-console/) with the Google account that will own BrajMart's search reporting.
2. In the property selector choose **Add property**. Google's [property guide](https://support.google.com/webmasters/answer/34592) explains the two property types.
3. Recommended: choose **Domain** and enter `brajmart.com` (no protocol, path, or `www`). This covers HTTP/HTTPS and subdomains, including `www`.
4. Search Console displays the DNS TXT value for that property. A TXT record in Google's verification format is already present at the domain apex. First try verification with the existing DNS state. Do not delete or overwrite existing TXT records. If Google gives a different token or verification fails, have the domain DNS owner add exactly the new value Google supplies while preserving every existing record. No token is stored in this repository or this checklist.
5. Wait for the DNS provider's change to appear, then select **Verify** in Search Console. Keep the verification record in DNS so ownership remains verified.
6. If DNS access is unavailable, add the URL-prefix property `https://www.brajmart.com/` and use one of Google's offered methods, such as its exact HTML tag or HTML file. Add only the exact value generated for the property; confirm Vercel serves it at the site root and do not overwrite another verification method. Domain properties require DNS verification.
7. Select the verified property and confirm the site uses `https://www.brajmart.com` as its canonical host. The repository's canonicals and sitemap use this host. Confirm in production that HTTP and the apex host redirect directly to the final HTTPS `www` URL, with no redirect loop or chain. DNS resolution alone does not prove this.

## 2. Check production crawl files and submit the sitemap index

After deployment, open these production URLs in a browser or use an HTTP client:

- `https://www.brajmart.com/robots.txt` — expect HTTP 200, readable text, and a `Sitemap:` line pointing to `https://www.brajmart.com/sitemap-index.xml`.
- `https://www.brajmart.com/sitemap-index.xml` — expect HTTP 200 and valid XML with the four current child sitemap references.
- `https://www.brajmart.com/sitemap-products.xml`
- `https://www.brajmart.com/sitemap-categories.xml`
- `https://www.brajmart.com/sitemap-pages.xml`
- `https://www.brajmart.com/sitemap-blog.xml`

Then in Search Console:

1. Select the verified `brajmart.com` Domain property or the `https://www.brajmart.com/` URL-prefix property.
2. Open **Indexing → Sitemaps**.
3. In **Add a new sitemap**, enter `sitemap-index.xml` and select **Submit**. The submitted address must resolve to the production sitemap above.
4. Confirm that the sitemap row is processed successfully and that Google discovers the product, category, page, and blog child sitemaps. Record submission date, discovered URL counts, and any sitemap fetch or parse error.
5. If Google reports a fetch/parse error, open the production XML directly, confirm 200, valid XML, canonical URLs, and no private/query URLs. Fix the source/build and deploy a correction before resubmitting.

Google's [Sitemaps report guide](https://support.google.com/webmasters/answer/7451001) and [sitemap protocol guide](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) explain reporting and sitemap behavior. Sitemap submission is a discovery hint, not an indexing guarantee.

## 3. Inspect a manageable set of URLs

In the Search Console URL inspection field, paste each complete production URL. Start with this short set:

1. Homepage: `https://www.brajmart.com/`
2. Main category: `https://www.brajmart.com/category/prasadam`
3. Subcategory: `https://www.brajmart.com/category/prasadam/iskcon-prasadam`
4. Catalog-tagged bestseller: `https://www.brajmart.com/product/divine-jagannath-devotional-gift-combo-kit`
5. Recently updated listing: `https://www.brajmart.com/product/matchless-gift-hindi`
6. Article: `https://www.brajmart.com/blog/iskcon-vrindavan-prasadam-online-order-menu-price`

For each URL:

1. Review the indexed result first: status, last crawl, crawl allowed, page fetch, indexing allowed, user-declared canonical, and Google-selected canonical.
2. Select **Test live URL** after deployment. Confirm successful fetch, crawl allowed, indexing allowed for public routes, the expected final canonical, rendered text/H1, and required images/resources.
3. For the product sample, compare rendered product name, visible price, stock state, product image, and JSON-LD with the live listing. Run the URL through Google's [Rich Results Test](https://search.google.com/test/rich-results), then review **Merchant listings** in Search Console.
4. Use **Request indexing** only if the page is important, live-test eligible, materially new/updated, canonical, and free of content/business verification blockers. Do not request all product URLs. A request is not proof of indexing.
5. Record the observed status and date in the URL audit or owner tracking sheet. Re-inspect after fixes; do not mark a URL indexed just because a request was sent.

The [URL Inspection guide](https://support.google.com/webmasters/answer/9012289/) describes indexed data, live testing, and request limitations. The API cannot substitute for the live test or submit indexing requests.

## 4. Monitor indexing and crawl health

- During the first month, review **Indexing → Pages** weekly; after the initial rollout, review monthly and after large catalog or route changes.
- Confirm critical homepage, category, and product pages appear as indexed canonical URLs. Do not target 100% of all routes: duplicates, low-value pages, filtered URLs, and private routes can appropriately remain excluded.
- Prioritize spikes in 5xx, 404, soft 404, redirect errors, accidental noindex, blocked public routes, and Google-selected canonical differences.
- Treat `Discovered – currently not indexed` and `Crawled – currently not indexed` as investigation statuses. Check value, uniqueness, internal links, product availability/content, fetch stability, and canonical signals before requesting a crawl.
- Compare the Page indexing report against the 416-route audit and current sitemap. Expected private/search routes must not be treated as priority indexing failures.
- Review the **Merchant listings** report for product rich-result errors and warnings. Correct visible-data/schema mismatches; valid structured data does not guarantee a search feature.

Use the [Page indexing report guide](https://support.google.com/webmasters/answer/7440203) and [Google technical requirements](https://developers.google.com/search/docs/essentials/technical) when triaging. A page needs to be crawlable, return a successful response, and contain indexable content, but meeting those requirements does not guarantee indexing.

## 5. Monitor organic performance

After enough complete data exists, open **Performance → Search results** and use the same date range for each comparison:

1. Record total clicks, impressions, CTR, and average position for Web search.
2. Compare the first 28 complete days after launch with the immediately preceding 28 days. Add year-over-year comparison when there is enough history.
3. Segment queries into branded (query contains `BrajMart` and known brand variations) and non-branded.
4. Review pages separately: homepage, `/category/`, `/product/`, and `/blog/`. Find pages with impressions but low clicks/CTR, pages gaining impressions but not clicks, and important URLs with no impressions.
5. Review device and country dimensions. Use page/query filters for investigation; avoid treating small low-volume changes as conclusive.
6. Keep Search Console clicks distinct from GA4 sessions. Track organic landing page sessions, product views, add-to-cart, begin-checkout, and confirmed purchases in GA4 only after the existing tag and ecommerce events are verified.

Google documents the [Performance report](https://support.google.com/webmasters/answer/10268906). The Search Console [Search Analytics API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) can query date, page, query, device, and country dimensions, but it has result and quota limits and may omit low-volume/anonymized queries.

## 6. Monthly monitoring log

| Month/window | Clicks | Impressions | CTR | Avg. position | Indexed critical URLs | Product/schema issues | 5xx/404/soft 404 | Follow-up owner/action |
| --- | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| Pending first verified production window | Pending | Pending | Pending | Pending | Pending | Pending | Pending | Pending |

Store the reporting period and property used alongside every snapshot so that comparisons remain consistent. Historical data is pending until an authorized owner accesses Search Console.

## 7. Optional Search Console API setup

Do not add an API integration unless reporting volume justifies it. For a controlled analyst script or backend job:

1. Use an existing or new Google Cloud project owned by the business.
2. Enable the Google Search Console API in that project.
3. Configure Google's OAuth consent screen and an OAuth client appropriate to the controlled tool.
4. Ensure the authenticated Google account has access to the verified Search Console property.
5. Request `https://www.googleapis.com/auth/webmasters.readonly` for Search Analytics and URL Inspection reads. Request `https://www.googleapis.com/auth/webmasters` only if the tool must submit or manage sitemaps.
6. Keep client secrets and refresh/access tokens in a secure server-side secret store or local analyst credential store. Never ship them in frontend assets or commit them to the repository.
7. URL Inspection API endpoint: `POST https://searchconsole.googleapis.com/v1/urlInspection/index:inspect`. It reports the indexed version; it cannot live-test or request indexing. Google currently documents 2,000 inspections/day and 600/minute per site.
8. Search Analytics API endpoint: `POST https://www.googleapis.com/webmasters/v3/sites/{siteUrl}/searchAnalytics/query`. Data is bounded and not guaranteed to contain every row; request only the dimensions and dates needed.
9. Sitemaps API submission uses the write scope. A manual UI submission is sufficient for BrajMart; do not create a separate integration just to submit the index once.

See Google's [API reference](https://developers.google.com/webmaster-tools/v1/api_reference_index), [OAuth guide](https://developers.google.com/webmaster-tools/v1/how-tos/authorizing), [URL Inspection method](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect), [Sitemaps method](https://developers.google.com/webmaster-tools/v1/sitemaps/submit), and [current quota page](https://developers.google.com/webmaster-tools/limits) before implementation.
