# BrajMart Continuous SEO Growth Calendar

This schedule distinguishes checks that the repository can run from activities requiring a human, deployed environment, or external account. There is no scheduler, alert service, GA4/GSC importer, or live SEO data connection active.

| Cadence | Automated/local checks | Owner and human review | Evidence to record |
|---|---|---|---|
| Daily | When CI/deployment tooling exists: build/deploy result, public availability, `/robots.txt`, sitemap-index and key route status. No recurring job is configured by this repository today. | On-call/developer checks host health, API availability, checkout errors and current release status. | Date, environment, deploy/build ID, route/endpoint failures, incident link |
| Weekly | Run `npm run verify:seo`, `npm run audit:phase10`, and sitemap/feed checks against a current strict build when catalog data changed. | SEO/content owner reviews GSC query/page changes, indexing exclusions, submitted sitemap status, new products/categories, and new article links. | Data window, property alias, inspected URLs, issue owner and due date |
| Monthly | Compare route count and metadata/schema checks; run `npm run verify:performance-budgets` and the local performance lab script after changes. | Owner reviews product/category impressions and clicks, feed diagnostics, content freshness, business claims, ecommerce funnel, event receipt, and CRO backlog. | GA4/GSC/Merchant Center report date, segment/filter, baseline and observed values; mark unavailable when no access |
| Quarterly | Run the complete route audit, full product/category/content/schema/feed audit, routing verification, typechecks, test suites, and `git diff --check`. | Cross-functional technical SEO review, competitor research sampling, content cluster/cannibalization review, taxonomy and mobile-shopping journey review, growth plan refresh. | Release report, sample URLs, evidence links, decision log, next-quarter priorities |

## Responsibility split

- **Business/catalog owner:** product facts, claims, condition/identifiers, SKU/variant resolution, inventory and taxonomy decisions, policy accuracy, price/stock business authority.
- **Content editor:** CMS article facts, time-sensitive details, author/date/image accuracy, editorial quality, internal links, review-by dates.
- **SEO/growth owner:** Search Console and GA4 review, query/page trends, cannibalization decisions, prioritization, CRO measurement plan, external competitor-source log.
- **Developer/release owner:** strict build, prerender, route/sitemap/schema audits, performance artifacts, tests, Vercel/Render checks, defect ownership and rollback evidence.
- **Privacy/legal owner:** consent wording, data destinations, retention, jurisdictions, withdrawal requirements, and privacy approval.

## Required data and tools

Local checks need the repository, Node/npm dependencies, a successful strict catalog API health/read, generated `frontend/dist`, and optional local Vite preview. External performance/indexing/growth claims require authorized Search Console, GA4, CrUX or consented RUM, and Merchant Center access. CRO experiments additionally require approved experiment assignment and analysis infrastructure. Account exports should be access-controlled and must not contain unnecessary customer data.

## Escalation rules

- Stop a release candidate if the strict catalog health check, prerender route validation, canonical/sitemap check, checkout/payment tests, or critical accessibility review fails.
- Ask an owner for a business decision where facts or category purpose are unknown. Do not silently write a claim or indexability directive.
- Treat missing Search Console/GA4/Merchant Center data as **unavailable**, never as zero.
- A local lab regression is a developer signal; confirm field impact in CrUX/Search Console/RUM before calling it a Core Web Vitals field regression.
