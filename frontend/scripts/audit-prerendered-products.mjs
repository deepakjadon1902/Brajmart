import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const dist = path.join(root, 'dist');
const productDir = path.join(dist, 'product');
const reviewFile = path.join(root, 'docs', 'seo-product-content-verification.csv');
const siteUrl = 'https://www.brajmart.com';

const decodeEntities = (value = '') => value
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
  .replace(/&#x([\da-f]+);/gi, (_, number) => String.fromCodePoint(parseInt(number, 16)));

const textContent = (value = '') => decodeEntities(value.replace(/<[^>]*>/g, ' '))
  .replace(/\s+/g, ' ')
  .trim();

const readTags = (source, tagName) => [...source.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, 'gi'))]
  .map((match) => match[0]);

const attribute = (tag, name) => {
  const match = tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return match ? decodeEntities(match[2]) : '';
};

const readJsonLd = (source) => [...source.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
  .flatMap((match) => {
    try {
      return [JSON.parse(match[1])];
    } catch {
      return [];
    }
  });

const flattenJsonLd = (value) => {
  if (Array.isArray(value)) return value.flatMap(flattenJsonLd);
  if (!value || typeof value !== 'object') return [];
  return [value, ...flattenJsonLd(value['@graph'])];
};

const collectHtmlFiles = async (directory) => {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return collectHtmlFiles(entryPath);
    return entry.name.endsWith('.html') ? [entryPath] : [];
  }));
  return files.flat();
};

const sitemapUrls = async () => {
  const xml = await fs.readFile(path.join(dist, 'sitemap-products.xml'), 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => decodeEntities(match[1]));
};

const canonicalHostUrl = (value) => {
  try {
    const url = new URL(value, siteUrl);
    return `${url.origin}${url.pathname.replace(/\/$/, '') || '/'}`;
  } catch {
    return '';
  }
};

const normalizeSlug = (value) => String(value || '')
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)+/g, '');

const duplicateGroups = (rows, field) => {
  const byValue = new Map();
  for (const row of rows) {
    const value = row[field];
    if (!value) continue;
    const group = byValue.get(value) || [];
    group.push(row.route);
    byValue.set(value, group);
  }
  return [...byValue.entries()].filter(([, routes]) => routes.length > 1);
};

const allPages = await collectHtmlFiles(dist);
const globalRows = [];
for (const file of allPages) {
  const html = await fs.readFile(file, 'utf8');
  const relative = path.relative(dist, file).replaceAll(path.sep, '/');
  const route = relative === 'index.html' ? '/' : `/${relative.replace(/\/index\.html$/, '').replace(/\.html$/, '')}`;
  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((match) => textContent(match[1]));
  const descriptions = readTags(html, 'meta')
    .filter((tag) => attribute(tag, 'name').toLowerCase() === 'description')
    .map((tag) => attribute(tag, 'content'));
  const canonicals = readTags(html, 'link')
    .filter((tag) => attribute(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical'))
    .map((tag) => attribute(tag, 'href'));
  const robots = readTags(html, 'meta')
    .filter((tag) => attribute(tag, 'name').toLowerCase() === 'robots')
    .map((tag) => attribute(tag, 'content').toLowerCase());
  const expectedCanonical = canonicalHostUrl(`${siteUrl}${route}`);
  globalRows.push({
    route,
    title: titles[0] || '',
    description: descriptions[0] || '',
    canonical: canonicals[0] || '',
    issues: [
      ...(titles.length !== 1 ? [`title count ${titles.length}`] : []),
      ...(descriptions.length !== 1 ? [`description count ${descriptions.length}`] : []),
      ...(canonicals.length !== 1 ? [`canonical count ${canonicals.length}`] : []),
      ...(canonicals.length === 1 && canonicalHostUrl(canonicals[0]) !== expectedCanonical ? [`canonical mismatch: ${canonicals[0]}`] : []),
      ...(robots.some((content) => /\bnoindex\b/.test(content))
        && route !== '/404'
        && !/^\/(?:account|cart|checkout|compare|email\/unsubscribe|forgot-password|login|my-orders|oauth-callback|orders|payment-status|profile|register|search|thank-you|track-order|track-orders|verify-email|verify-otp|wishlist|admin)(?:\/|$)/.test(route)
        ? [`unexpected noindex: ${robots.join('; ')}`]
        : []),
    ],
  });
}

const productFolders = (await fs.readdir(productDir, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
const blogDir = path.join(dist, 'blog');
const blogFolders = (await fs.readdir(blogDir, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
const blogDiagnostics = [];
for (const slug of blogFolders) {
  const html = await fs.readFile(path.join(blogDir, slug, 'index.html'), 'utf8');
  const initialDataMatch = html.match(/window\.__BRAJMART_INITIAL_DATA__=(\{[\s\S]*?\});<\/script>/);
  let blogs = [];
  try {
    blogs = JSON.parse(initialDataMatch?.[1] || '{}').blogs || [];
  } catch {
    // The metadata and article heading checks below still report a useful record.
  }
  const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const headingMatch = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const post = blogs.find((item) => normalizeSlug(item.slug) === normalizeSlug(slug));
  const blogPostingSchemas = readJsonLd(html).flatMap(flattenJsonLd)
    .filter((schema) => schema['@type'] === 'BlogPosting');
  const h1 = textContent(headingMatch?.[1] || '');
  const blogIssues = [
    ...(post ? [] : ['Blog post data missing from prerender initial data']),
    ...(blogPostingSchemas.length !== 1 ? [`BlogPosting schema count ${blogPostingSchemas.length}`] : []),
    ...(post && h1 !== String(post.title || '').trim() ? ['H1 does not match initial blog title'] : []),
  ];
  blogDiagnostics.push({
    route: `/blog/${slug}`,
    title: textContent(titleMatch?.[1] || ''),
    h1,
    initialBlogCount: blogs.length,
    matchedInitialPost: Boolean(post),
    postTitle: post?.title || '',
    blogPostingSchemaCount: blogPostingSchemas.length,
    issues: blogIssues,
  });
}

const productRows = [];
const claimPattern = /\b(?:authentic(?:ity)?|genuine|original|pure|organic|certified|blessed|hand[ -]?made|handcrafted|natural|chemical[ -]?free|alcohol[ -]?free|temple[ -]?(?:sourced|authenticated|made)|made in (?:vrindavan|mathura)|sourced (?:from|directly)|iskcon|ayurvedic|health(?:y| benefits?)?|wellness|antioxidant|supports? (?:heart|immune|health|wellness)|boosts? (?:immunity|health|wellness)|relieves? (?:pain|stress|symptoms)|cures? (?:illness|disease)|heals? (?:wounds|skin)|brings? (?:positive energy|peace|prosperity)|promotes? (?:peace|prosperity|wellness))\b|\b100\s*%/gi;

for (const slug of productFolders) {
  const route = `/product/${slug}`;
  const file = path.join(productDir, slug, 'index.html');
  const html = await fs.readFile(file, 'utf8');
  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((match) => textContent(match[1]));
  const descriptions = readTags(html, 'meta')
    .filter((tag) => attribute(tag, 'name').toLowerCase() === 'description')
    .map((tag) => attribute(tag, 'content'));
  const canonicals = readTags(html, 'link')
    .filter((tag) => attribute(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical'))
    .map((tag) => attribute(tag, 'href'));
  const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) => textContent(match[1]));
  const productSchemas = readJsonLd(html).flatMap(flattenJsonLd)
    .filter((schema) => (Array.isArray(schema['@type']) ? schema['@type'] : [schema['@type']]).includes('Product'));
  const product = productSchemas[0];
  const offer = product?.offers && !Array.isArray(product.offers) ? product.offers : null;
  const schemaImages = (Array.isArray(product?.image) ? product.image : [product?.image]).filter(Boolean);
  const imageTags = readTags(html.slice(html.indexOf('</head>') + 7), 'img');
  const mainImageTag = imageTags.find((tag) => attribute(tag, 'alt').trim() === String(product?.name || '').trim());
  const visibleImageUrl = mainImageTag ? attribute(mainImageTag, 'src') : '';
  const issues = [];

  if (titles.length !== 1) issues.push(`title count ${titles.length}`);
  if (descriptions.length !== 1) issues.push(`description count ${descriptions.length}`);
  if (canonicals.length !== 1) issues.push(`canonical count ${canonicals.length}`);
  if (canonicals.length === 1 && canonicalHostUrl(canonicals[0]) !== canonicalHostUrl(`${siteUrl}${route}`)) {
    issues.push(`canonical mismatch: ${canonicals[0]}`);
  }
  if (productSchemas.length !== 1) issues.push(`Product schema count ${productSchemas.length}`);
  if (!product) issues.push('Product schema missing or invalid JSON-LD');
  if (product && headings.length !== 1) issues.push(`H1 count ${headings.length}`);
  if (product && headings.length === 1 && textContent(product.name || '') !== headings[0]) issues.push(`H1 differs from schema name: ${headings[0]}`);
  if (product && (!offer || !Number.isFinite(Number(offer.price)) || Number(offer.price) <= 0)) issues.push('Offer price missing or invalid');
  if (product && offer?.priceCurrency !== 'INR') issues.push(`Offer currency is ${offer?.priceCurrency || 'missing'}`);
  if (product && !['https://schema.org/InStock', 'https://schema.org/OutOfStock', 'https://schema.org/PreOrder', 'https://schema.org/BackOrder'].includes(offer?.availability)) {
    issues.push(`Offer availability missing or invalid: ${offer?.availability || 'missing'}`);
  }
  if (product && !schemaImages.length) issues.push('Product schema image missing');
  if (product && !mainImageTag) issues.push('Visible product image with product-name alt text missing');
  if (product && mainImageTag && schemaImages.length) {
    try {
      const visibleUrl = new URL(visibleImageUrl, siteUrl);
      const schemaImageUrls = schemaImages.map((image) => new URL(image, siteUrl));
      if (!schemaImageUrls.some((image) => image.pathname === visibleUrl.pathname)) {
        issues.push('Visible product image path does not match Product schema image');
      }
    } catch {
      issues.push('Visible or schema product image URL is invalid');
    }
  }
  const productDescription = String(product?.description || '').trim();
  if (!productDescription) issues.push('Product description missing from listing data');
  else if (productDescription.length < 80) issues.push(`Product description is short (${productDescription.length} characters; review manually)`);

  const claimText = `${product?.name || headings[0] || ''}. ${productDescription || descriptions[0] || ''}`;
  const claims = [...new Set([...claimText.matchAll(claimPattern)].map((match) => match[0].toLowerCase()))];
  if (claims.length) issues.push(`Business verification suggested for claims: ${claims.join(', ')}`);

  productRows.push({
    route,
    name: product?.name || headings[0] || slug,
    title: titles[0] || '',
    description: descriptions[0] || '',
    listingDescription: productDescription,
    issues,
    claims,
  });
}

const productSitemap = await sitemapUrls();
const prerenderedProductUrls = productFolders.map((slug) => `${siteUrl}/product/${slug}`);
const sitemapProductSet = new Set(productSitemap.map(canonicalHostUrl));
const prerenderProductSet = new Set(prerenderedProductUrls.map(canonicalHostUrl));
const sitemapMissingPages = [...sitemapProductSet].filter((url) => !prerenderProductSet.has(url));
const prerenderMissingSitemap = [...prerenderProductSet].filter((url) => !sitemapProductSet.has(url));
const titleDuplicates = duplicateGroups(productRows, 'title');
const descriptionDuplicates = duplicateGroups(productRows, 'description');
const listingDescriptionDuplicates = duplicateGroups(productRows, 'listingDescription');
const duplicateListingDescriptionRoutes = new Set(listingDescriptionDuplicates.flatMap(([, routes]) => routes));
const uniqueGlobalRows = [...new Map(globalRows.map((row) => [row.route, row])).values()];
const publicTitleDuplicates = duplicateGroups(uniqueGlobalRows, 'title');
const publicDescriptionDuplicates = duplicateGroups(uniqueGlobalRows, 'description');
const productPageIssues = productRows.filter((row) => row.issues.some((issue) => !issue.startsWith('Business verification suggested')));
const contentReviewRows = productRows.filter((row) => row.claims.length
  || row.issues.some((issue) => issue.includes('description'))
  || duplicateListingDescriptionRoutes.has(row.route));
const productDescriptionLengths = productRows.map((row) => row.listingDescription.length).sort((a, b) => a - b);
const medianDescriptionLength = productDescriptionLengths.length
  ? productDescriptionLengths[Math.floor(productDescriptionLengths.length / 2)]
  : 0;

const escapeCsv = (value) => `"${String(value || '').replaceAll('"', '""').replace(/\s+/g, ' ').trim()}"`;
const csv = [
  ['route', 'product name', 'review reason', 'claim evidence', 'listing description'].map(escapeCsv).join(','),
  ...contentReviewRows.map((row) => [
    row.route,
    row.name,
    [
      ...row.issues.filter((issue) => issue.includes('description') || issue.startsWith('Business verification suggested')),
      ...(duplicateListingDescriptionRoutes.has(row.route) ? ['Duplicate listing description; review for product-specific copy'] : []),
    ].join('; '),
    row.claims.join('; '),
    row.listingDescription,
  ].map(escapeCsv).join(',')),
].join('\n');

await fs.mkdir(path.dirname(reviewFile), { recursive: true });
await fs.writeFile(reviewFile, `${csv}\n`, 'utf8');

console.log(JSON.stringify({
  generatedAt: new Date().toISOString(),
  prerenderedHtmlFiles: allPages.length,
  uniquePrerenderedPublicRoutes: uniqueGlobalRows.filter((row) => row.route !== '/404').length,
  productPages: productRows.length,
  publicMetadataIssues: globalRows.filter((row) => row.issues.length),
  duplicatePublicTitles: publicTitleDuplicates,
  duplicatePublicDescriptions: publicDescriptionDuplicates,
  duplicateProductTitles: titleDuplicates,
  duplicateProductDescriptions: descriptionDuplicates,
  duplicateProductListingDescriptions: listingDescriptionDuplicates,
  productDescriptionStats: {
    minimumCharacters: productDescriptionLengths[0] || 0,
    medianCharacters: medianDescriptionLength,
    maximumCharacters: productDescriptionLengths.at(-1) || 0,
    below80Characters: productDescriptionLengths.filter((length) => length < 80).length,
  },
  blogPagesWithFallbackMetadata: blogDiagnostics.filter((row) => row.title.startsWith('Blog Post |') || row.h1 === 'Blog Post'),
  blogTechnicalIssues: blogDiagnostics.filter((row) => row.issues.length),
  blogDiagnostics,
  productTechnicalIssues: productPageIssues.map(({ route, name, issues }) => ({ route, name, issues })),
  sitemapProductUrls: productSitemap.length,
  sitemapMissingPages,
  prerenderMissingSitemap,
  productsForBusinessContentReview: contentReviewRows.length,
  contentReviewFile: path.relative(root, reviewFile),
}, null, 2));

if (globalRows.some((row) => row.issues.length)
  || publicTitleDuplicates.length
  || publicDescriptionDuplicates.length
  || productPageIssues.length
  || blogDiagnostics.some((row) => row.issues.length)
  || sitemapMissingPages.length
  || prerenderMissingSitemap.length
  || productRows.length !== productSitemap.length) process.exitCode = 1;
