# BrajMart Blog Publishing Guide

This repository currently combines published CMS articles from the public Blogs API with repository-managed editorial articles in `src/data/editorialArticles.json`. The production build fetches the full body for each published CMS article, merges approved local articles, prerenders each public article route, and regenerates the blog sitemap. No database migration is required for the repository-managed format.

## Choose the content source

### Repository-managed editorial article

Use this approach for new reviewed content that should be version-controlled and included in the same build as the website.

1. Add one object to `src/data/editorialArticles.json`. Copy the shape of an existing object, give it a unique stable `id` and lowercase hyphenated `slug`, and confirm the slug does not conflict with a published CMS slug.
2. Set a concise `title`, a factual `excerpt`, a useful `category`, `status: "published"` only after editorial approval, and `contentFormat: "markdown"`.
3. Write the body in original language. Use the title as the page H1; the body should start with an answer-oriented introduction and use `##` and `###` headings, paragraphs, and simple `-` bullet lists. Do not insert another H1.
4. Keep product, category, and article links as same-site canonical paths, for example `[Bhagavad Gita books](/category/books/bhagavad-gita)`. Prefer descriptive anchors and link only where the destination genuinely helps the reader.
5. The renderer supports headings, simple bullet lists, bold text, and same-origin internal links. It does not support embedded images, HTML, tables, numbered-list formatting, or arbitrary external Markdown links. Do not paste HTML or untrusted markup into this field.
6. Add `coverImage` only when a relevant image is approved and available. Set `coverImageAlt` to a concise, visually verified description. If no image is available, omit it; the page remains complete without one.
7. Set `author` only to an approved real person or organization. Set `publishedAt` only to the actual publication timestamp and `updatedAt` only when a meaningful article update occurs. Do not use build time or a planned date as a publication or modification date. Set `readTime` only when it has been reviewed; otherwise omit it.
8. Review all product names, category paths, specifications, claims, and links against current catalog data. Do not infer materials, sourcing, authenticity, rituals, health effects, prices, or availability.

The page derives its SEO title from `title` (with the BrajMart brand appended when needed), its meta description from `excerpt` (or the body as a fallback), its canonical from the normalized slug, and its Article/BlogPosting fields from visible content and supplied metadata. The current article model has no separate `seoTitle` or `seoDescription` override fields. Keep the title and excerpt publication-ready; ask for a separately scoped implementation if per-page overrides become necessary.

### Existing CMS article

Existing CMS records are managed through the authenticated Admin Blogs screen and are read from the backend API. Editing or publishing there writes to the connected database; it is not a local-only draft flow. Do not use that screen for an unapproved edit or while working in a production-connected session without the appropriate business approval.

The CMS fields include title, slug, excerpt, body, category, cover image, author, read time, status, and publication information. The detail API supplies the full article body during build; the list API supplies the excerpts and card fields. Enter the real article author, use an accurate excerpt, and check that a publish date reflects when publication actually occurs. Existing CMS body content is rendered as text paragraphs; use simple standalone section labels and numbered sections, and verify the rendered heading hierarchy after building.

CMS records do not currently expose a dedicated image-alt field in the content model. Their image alt falls back to the article title. Have an editor visually review every existing cover image and confirm its relationship and a useful description. This phase did not claim that remote ImageKit assets were visually inspected.

## Images and rights

- Use only an image the business is authorized to publish and that accurately illustrates the article.
- Inspect the actual image, dimensions, crop, and load behavior before choosing descriptive alt text. Do not infer the image subject from its filename.
- Keep a source/permission record in the business’s normal asset process; do not claim a license or image credit without evidence.
- Article and card images declare dimensions and use asynchronous decoding. The lead/featured image loads eagerly; the rest of the blog cards load lazily.

## Linking and editorial checks

- Link to the most specific relevant category and only to products discussed by the article.
- Use current canonical paths from the category and product maps. Avoid query filters, tracking parameters, search pages, and repeated exact-match anchors.
- Where a category guide link is appropriate, update the small guide mapping in `src/pages/CategoryPage.tsx` and confirm that route is present in the sitemap.
- Do not link related CMS articles merely because their themes are similar. Review their claims and intent first.
- Before marking an article ready, check spelling, readability, originality, H1/H2 hierarchy, citations or qualified review for claims, descriptive anchors, factual author/date, and responsive rendering.

## Build, sitemap, and local verification

1. Run `npm.cmd run build` from `frontend` with the configured absolute read-only build API. The strict build checks the catalog, fetches full published CMS bodies, rejects slug conflicts, and prerenders public routes.
2. Confirm the article URL appears exactly once in `public/sitemap-blog.xml` and that no draft appears there. `lastmod` is emitted only when a reliable `updatedAt`, `publishedAt`, or `createdAt` value is available from the source data.
3. Run `node scripts/generate-seo-phase6-artifacts.mjs` to refresh the Phase 6 content inventory and keyword map and validate prerendered blog metadata, schema, sitemap routes, and contextual links.
4. Run `npm.cmd run verify:seo`, `npm.cmd run verify:vercel-routing`, `npm.cmd run typecheck`, and the relevant frontend tests. Review the generated HTML under `dist/blog/<slug>/index.html`, not only the client-side page.
5. Have a reviewer compare the live production article, canonical, image, and sitemap after an explicitly authorized deployment. This repository guide does not submit pages to Google or deploy changes.

If a published CMS detail endpoint returns no body, the strict production build stops rather than publishing a placeholder article. Fix the CMS record through the approved content workflow; do not weaken strict build checks just to obtain a successful build.
