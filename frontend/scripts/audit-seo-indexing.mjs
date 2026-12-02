import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const dist = path.join(root, 'dist');
const outputFile = path.join(root, 'docs', 'seo-indexing-audit.csv');
const siteUrl = 'https://www.brajmart.com';
const httpBase = process.argv.find((arg) => arg.startsWith('--http-base='))?.slice('--http-base='.length).replace(/\/$/, '');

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
    try { return [JSON.parse(match[1])]; } catch { return []; }
  });

const flattenJsonLd = (value) => {
  if (Array.isArray(value)) return value.flatMap(flattenJsonLd);
  if (!value || typeof value !== 'object') return [];
  return [value, ...flattenJsonLd(value['@graph'])];
};

const walkHtml = async (directory) => {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) return walkHtml(filename);
    return entry.name.endsWith('.html') ? [filename] : [];
  }));
  return nested.flat();
};

const routeFromFile = (file) => {
  const relative = path.relative(dist, file).replaceAll(path.sep, '/');
  if (relative === 'index.html') return '/';
  return `/${relative.replace(/\/index\.html$/, '').replace(/\.html$/, '')}`;
};

const parseInitialData = (html) => {
  const match = html.match(/window\.__BRAJMART_INITIAL_DATA__=(\{[\s\S]*?\});<\/script>/);
  if (!match) return {};
  try { return JSON.parse(match[1]); } catch { return {}; }
};

const slugify = (value) => String(value || '')
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)+/g, '');

const sitemapFiles = [
  'sitemap-products.xml',
  'sitemap-categories.xml',
  'sitemap-pages.xml',
  'sitemap-blog.xml',
];

const parseXmlEntities = (value) => value
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>');

const parseUrlset = async (filename) => {
  const xml = await fs.readFile(path.join(dist, filename), 'utf8');
  const issues = [];
  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) issues.push('XML declaration missing or invalid');
  if (!/<urlset\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/.test(xml)) issues.push('urlset root or sitemap namespace missing');
  if ((xml.match(/<url>/g) || []).length !== (xml.match(/<\/url>/g) || []).length) issues.push('url element count mismatch');
  const rows = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => ({
    loc: parseXmlEntities(match[1].match(/<loc>([\s\S]*?)<\/loc>/)?.[1] || ''),
    lastmod: parseXmlEntities(match[1].match(/<lastmod>([\s\S]*?)<\/lastmod>/)?.[1] || ''),
  }));
  if (rows.some((row) => !row.loc)) issues.push('url element missing loc');
  return { xml, rows, issues };
};

const htmlFiles = await walkHtml(dist);
const routeFiles = new Map();
for (const file of htmlFiles) {
  const route = routeFromFile(file);
  if (route !== '/404') routeFiles.set(route, file);
}

const pageRows = new Map();
for (const [route, file] of routeFiles) {
  const html = await fs.readFile(file, 'utf8');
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
  const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) => textContent(match[1]));
  const schemas = readJsonLd(html).flatMap(flattenJsonLd);
  const productSchemas = schemas.filter((schema) => (Array.isArray(schema['@type']) ? schema['@type'] : [schema['@type']]).includes('Product'));
  pageRows.set(route, { route, file, html, titles, descriptions, canonicals, robots, headings, schemas, productSchemas });
}

const rootData = parseInitialData(await fs.readFile(routeFiles.get('/') || path.join(dist, 'index.html'), 'utf8'));
const productsFile = routeFiles.get('/products') || path.join(dist, 'products', 'index.html');
const productsData = parseInitialData(await fs.readFile(productsFile, 'utf8'));
const categoriesFile = routeFiles.get('/categories') || path.join(dist, 'categories', 'index.html');
const categoriesData = parseInitialData(await fs.readFile(categoriesFile, 'utf8'));
const blogFile = routeFiles.get('/blog') || path.join(dist, 'blog', 'index.html');
const blogData = parseInitialData(await fs.readFile(blogFile, 'utf8'));
const generatedAt = rootData.generatedAt || productsData.generatedAt || new Date().toISOString();
const productsBySlug = new Map((productsData.products || []).map((product) => [String(product.slug || ''), product]));
const categories = categoriesData.categories || productsData.categories || [];
const bestSellerSlugs = new Set((productsData.products || [])
  .filter((product) => (product.tags || []).some((tag) => /best.?seller/i.test(String(tag))))
  .map((product) => String(product.slug || '')));

const verificationText = await fs.readFile(path.join(root, 'docs', 'seo-product-content-verification.csv'), 'utf8').catch(() => '');
const ownerReviewRoutes = new Set([...verificationText.matchAll(/^"(\/product\/[^\"]+)"/gm)].map((match) => match[1]));

const allSitemaps = new Map();
const sitemapProblems = [];
for (const filename of sitemapFiles) {
  const parsed = await parseUrlset(filename);
  sitemapProblems.push(...parsed.issues.map((issue) => `${filename}: ${issue}`));
  const seen = new Set();
  for (const row of parsed.rows) {
    if (seen.has(row.loc)) sitemapProblems.push(`${filename}: duplicate URL ${row.loc}`);
    seen.add(row.loc);
    let parsedUrl;
    try { parsedUrl = new URL(row.loc); } catch { sitemapProblems.push(`${filename}: invalid URL ${row.loc}`); continue; }
    if (parsedUrl.origin !== siteUrl || parsedUrl.search || parsedUrl.hash || parsedUrl.username || parsedUrl.password) {
      sitemapProblems.push(`${filename}: noncanonical, query, or invalid URL ${row.loc}`);
    }
    if (row.lastmod && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(row.lastmod) || Number.isNaN(Date.parse(row.lastmod)))) {
      sitemapProblems.push(`${filename}: invalid lastmod ${row.lastmod} for ${row.loc}`);
    } else if (row.lastmod && Date.parse(row.lastmod) > Date.now() + 86_400_000) {
      sitemapProblems.push(`${filename}: future lastmod ${row.lastmod} for ${row.loc}`);
    }
    if (!allSitemaps.has(row.loc)) allSitemaps.set(row.loc, filename);
    else sitemapProblems.push(`URL appears in multiple child sitemaps: ${row.loc}`);
  }
}

const indexXml = await fs.readFile(path.join(dist, 'sitemap-index.xml'), 'utf8');
const childRefs = [...indexXml.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((match) => parseXmlEntities(match[1]));
const expectedChildren = sitemapFiles.map((name) => `${siteUrl}/${name}`).sort();
if (!/<sitemapindex\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/.test(indexXml)) sitemapProblems.push('Sitemap index root or namespace missing');
if (JSON.stringify([...childRefs].sort()) !== JSON.stringify(expectedChildren)) sitemapProblems.push('Sitemap index child references do not match expected child files');
for (const alias of ['sitemap.xml', 'sitemap_index.xml']) {
  if ((await fs.readFile(path.join(dist, alias), 'utf8')) !== indexXml) sitemapProblems.push(`${alias} differs from the canonical sitemap index`);
}

const robots = await fs.readFile(path.join(root, 'public', 'robots.txt'), 'utf8');
const sitemapDirective = robots.match(/^Sitemap:\s*(\S+)/im)?.[1] || '';
if (sitemapDirective !== `${siteUrl}/sitemap-index.xml`) sitemapProblems.push('robots.txt does not point to the canonical sitemap index');
const disallowRules = [...robots.matchAll(/^Disallow:\s*(\S+)/gim)].map((match) => match[1]).filter((rule) => !rule.includes('?') && !rule.includes('*'));
const isDisallowed = (route) => disallowRules.some((rule) => rule !== '/' && (route === rule || route.startsWith(`${rule}/`)));

const vercel = JSON.parse(await fs.readFile(path.join(root, 'vercel.json'), 'utf8'));
const redirectRegexes = (vercel.redirects || []).map(({ source }) => {
  const escaped = source
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/:([A-Za-z0-9_]+)\*/g, '.*')
    .replace(/:([A-Za-z0-9_]+)/g, '[^/]+');
  try { return new RegExp(`^${escaped}$`); } catch { return null; }
}).filter(Boolean);

const duplicates = (rows, getter) => {
  const groups = new Map();
  for (const row of rows) {
    const value = getter(row);
    if (!value) continue;
    groups.set(value, [...(groups.get(value) || []), row.route]);
  }
  return [...groups].filter(([, routes]) => routes.length > 1);
};

const routeLinkAudit = new Map();
for (const row of pageRows.values()) {
  const hrefs = [...row.html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)]
    .map((match) => decodeEntities(match[1]));
  const relevantPaths = [];
  for (const href of hrefs) {
    try {
      const target = new URL(href, siteUrl);
      if (target.origin !== siteUrl) continue;
      const pathname = target.pathname.replace(/\/$/, '') || '/';
      if (/^\/(?:product|category|blog|braj-darshan)(?:\/|$)/.test(pathname)) relevantPaths.push(pathname);
    } catch { /* malformed/fragment links are not crawlable internal route targets */ }
  }
  routeLinkAudit.set(row.route, [...new Set(relevantPaths)]);
}

const productRows = [...pageRows.values()].filter((row) => row.route.startsWith('/product/'));
const productDescriptionDupes = duplicates(productRows, (row) => String(row.productSchemas[0]?.description || '').trim());
const duplicateDescriptionRoutes = new Set(productDescriptionDupes.flatMap(([, routes]) => routes));
const duplicateProductTitles = duplicates(productRows, (row) => row.titles[0] || '');
const duplicateProductMetaDescriptions = duplicates(productRows, (row) => row.descriptions[0] || '');
const sitemapUrlSet = new Set(allSitemaps.keys());

const sitemapNameByRoute = new Map([...allSitemaps].map(([url, name]) => [new URL(url).pathname.replace(/\/$/, '') || '/', name]));
const sourceLastmodByRoute = new Map();
const sourceTimestamp = (record) => record?.updatedAt || record?.updated_at || record?.publishedAt || record?.createdAt || '';
for (const product of productsData.products || []) {
  const slug = String(product.slug || '');
  const timestamp = sourceTimestamp(product);
  if (slug && timestamp) sourceLastmodByRoute.set(`/product/${slug}`, timestamp);
}
for (const category of categories) {
  const categorySlug = String(category.name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  if (!categorySlug) continue;
  const categoryTimestamp = sourceTimestamp(category);
  if (categoryTimestamp) sourceLastmodByRoute.set(`/category/${categorySlug}`, categoryTimestamp);
  for (const subcategory of category.subcategories || []) {
    const subSlug = String(subcategory.name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
    const subcategoryTimestamp = subcategory.updatedAt || subcategory.updated_at || categoryTimestamp;
    if (subSlug && subcategoryTimestamp) sourceLastmodByRoute.set(`/category/${categorySlug}/${subSlug}`, subcategoryTimestamp);
  }
}
for (const post of blogData.blogs || []) {
  const slug = slugify(post.slug);
  const timestamp = sourceTimestamp(post);
  if (slug && timestamp) sourceLastmodByRoute.set(`/blog/${slug}`, timestamp);
}

const routeProblems = [];
for (const row of pageRows.values()) {
  const expected = `${siteUrl}${row.route === '/' ? '/' : row.route}`;
  const canon = row.canonicals[0] || '';
  if (row.titles.length !== 1) routeProblems.push(`${row.route}: title count ${row.titles.length}`);
  if (row.descriptions.length !== 1) routeProblems.push(`${row.route}: description count ${row.descriptions.length}`);
  if (row.canonicals.length !== 1 || canon !== expected) routeProblems.push(`${row.route}: canonical mismatch/count`);
  if (!row.headings.length) routeProblems.push(`${row.route}: no server-rendered H1`);
  if (row.robots.some((content) => /\bnoindex\b/.test(content))) routeProblems.push(`${row.route}: unexpected noindex`);
  if (!sitemapUrlSet.has(expected)) routeProblems.push(`${row.route}: missing from child sitemap`);
  if (isDisallowed(row.route)) routeProblems.push(`${row.route}: public sitemap URL blocked in robots.txt`);
  if (redirectRegexes.some((regex) => regex.test(row.route))) routeProblems.push(`${row.route}: sitemap URL matches a configured redirect source`);
  const brokenRouteTargets = (routeLinkAudit.get(row.route) || []).filter((target) => !pageRows.has(target));
  if (brokenRouteTargets.length) routeProblems.push(`${row.route}: internal route links target missing prerender output (${brokenRouteTargets.join(', ')})`);
  const sitemapName = sitemapNameByRoute.get(row.route);
  const sitemapRow = sitemapName ? [...(await fs.readFile(path.join(dist, sitemapName), 'utf8')).matchAll(/<url>([\s\S]*?)<\/url>/g)]
    .map((match) => ({ loc: parseXmlEntities(match[1].match(/<loc>([\s\S]*?)<\/loc>/)?.[1] || ''), lastmod: parseXmlEntities(match[1].match(/<lastmod>([\s\S]*?)<\/lastmod>/)?.[1] || '') }))
    .find((item) => item.loc === expected) : null;
  if (sitemapRow && sourceLastmodByRoute.has(row.route)) {
    const actual = Date.parse(sitemapRow.lastmod);
    const expectedSource = Date.parse(sourceLastmodByRoute.get(row.route));
    if (!sitemapRow.lastmod || (Number.isFinite(actual) && Number.isFinite(expectedSource) && actual !== expectedSource)) {
      routeProblems.push(`${row.route}: lastmod differs from source record timestamp`);
    }
  }
}

const sourceUrlPaths = [...sitemapUrlSet].map((url) => new URL(url).pathname.replace(/\/$/, '') || '/');
const missingRouteUrls = [...pageRows.keys()].filter((route) => !sitemapNameByRoute.has(route));
const extraSitemapUrls = sourceUrlPaths.filter((route) => !pageRows.has(route));
if (missingRouteUrls.length) sitemapProblems.push(`${missingRouteUrls.length} prerendered routes missing from child sitemaps`);
if (extraSitemapUrls.length) sitemapProblems.push(`${extraSitemapUrls.length} sitemap URLs missing from prerendered output`);
if (pageRows.size !== sitemapUrlSet.size) sitemapProblems.push(`Prerendered public route count ${pageRows.size} differs from sitemap URL count ${sitemapUrlSet.size}`);

const httpResults = new Map();
if (httpBase) {
  const routes = [...pageRows.keys()];
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(12, routes.length) }, async () => {
    while (cursor < routes.length) {
      const route = routes[cursor++];
      try {
        const response = await fetch(`${httpBase}${route === '/' ? '/' : route}`, { signal: AbortSignal.timeout(15000) });
        const html = await response.text();
        const canonical = html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i)?.[1] || '';
        const expected = `${siteUrl}${route === '/' ? '/' : route}`;
        const ok = response.status === 200 && canonical === expected;
        httpResults.set(route, { status: response.status, ok, canonical });
      } catch (error) {
        httpResults.set(route, { status: 'ERROR', ok: false, error: String(error?.message || error) });
      }
    }
  }));
}

const csvEscape = (value) => `"${String(value ?? '').replaceAll('"', '""').replace(/\r?\n/g, ' ').trim()}"`;
const header = [
  'URL', 'Page type', 'HTTP status', 'Canonical URL', 'Robots status', 'Sitemap inclusion',
  'Priority', 'Indexing recommendation', 'Issue', 'Recommended action', 'Verification status',
];
const records = [];

for (const row of [...pageRows.values()].sort((a, b) => a.route.localeCompare(b.route))) {
  const expectedUrl = `${siteUrl}${row.route === '/' ? '/' : row.route}`;
  const product = row.productSchemas[0];
  const offer = product?.offers && !Array.isArray(product.offers) ? product.offers : null;
  const sourceProduct = productsBySlug.get(row.route.slice('/product/'.length));
  const issues = [];
  let pageType = row.route === '/' ? 'Homepage' : row.route.startsWith('/product/') ? 'Product'
    : row.route.startsWith('/category/') ? (row.route.split('/').length === 3 ? 'Main category' : 'Subcategory')
      : row.route.startsWith('/blog/') ? 'Blog article' : row.route === '/blog' ? 'Blog index'
        : row.route.startsWith('/braj-darshan/') ? 'Braj Darshan landing page' : 'Static information/commerce';
  let priority = 'Medium';
  let recommendation = 'Keep available to Google; review the page in Page indexing after deployment and prioritize by customer value.';
  let action = 'Use internal links and the canonical sitemap; inspect only after production deployment and verified ownership.';
  let httpStatus = 'Prerendered file exists; production HTTP pending';
  let robotsStatus = row.robots.length ? row.robots.join('; ') : 'Indexable by default; no noindex directive';
  const sitemapName = sitemapNameByRoute.get(row.route);
  const sitemapInclusion = sitemapName ? `Yes (${sitemapName})` : 'No';

  if (row.route === '/') {
    priority = 'High';
    recommendation = 'Inspect first; request indexing only after the live test passes.';
    action = 'Confirm 200, crawl allowed, indexing allowed, rendered homepage content, and canonical https://www.brajmart.com/.';
  } else if (row.route.startsWith('/product/')) {
    const slug = row.route.slice('/product/'.length);
    const desc = String(product?.description || '').trim();
    const imageValues = (Array.isArray(product?.image) ? product.image : [product?.image]).filter(Boolean);
    const imageTags = readTags(row.html.slice(row.html.indexOf('</head>') + 7), 'img');
    const mainImage = imageTags.find((tag) => attribute(tag, 'alt').trim() === String(product?.name || '').trim());
    const visibleImage = mainImage ? attribute(mainImage, 'src') : '';
    const internalLinks = [...row.html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)]
      .map((match) => decodeEntities(match[1])).filter((href) => href.startsWith('/'));
    if (row.productSchemas.length !== 1) issues.push(`Product JSON-LD count ${row.productSchemas.length}`);
    if (row.headings.length !== 1 || textContent(product?.name || '') !== row.headings[0]) issues.push('Product H1 does not match Product name');
    if (!offer || !Number.isFinite(Number(offer.price)) || Number(offer.price) <= 0 || offer.priceCurrency !== 'INR') issues.push('Offer price/currency missing or invalid');
    if (!['https://schema.org/InStock', 'https://schema.org/OutOfStock', 'https://schema.org/PreOrder', 'https://schema.org/BackOrder'].includes(offer?.availability)) issues.push('Offer availability missing or invalid');
    if (!desc || desc.length < 80) issues.push(`Product description is missing or short (${desc.length} characters)`);
    if (!mainImage || !imageValues.length) issues.push('Product image or meaningful product-name alt is missing');
    if (mainImage && imageValues.length) {
      try {
        const visiblePath = new URL(visibleImage, siteUrl).pathname;
        if (!imageValues.some((image) => new URL(typeof image === 'string' ? image : image.url, siteUrl).pathname === visiblePath)) issues.push('Visible image differs from Product JSON-LD image');
      } catch { issues.push('Visible or schema image URL is invalid'); }
    }
    if (!internalLinks.length) issues.push('No crawlable internal links found in prerendered HTML');
    if (duplicateDescriptionRoutes.has(row.route)) issues.push('Listing description duplicates another pack-size variant');
    if (ownerReviewRoutes.has(row.route)) issues.push('Business-owner content verification queue (claim/copy review)');
    if (bestSellerSlugs.has(slug)) {
      priority = 'High';
      recommendation = 'High-value commercial candidate; inspect after content verification flags are resolved.';
      action = 'Verify any queued sourcing/material/health claims, confirm live stock and price, then inspect this URL selectively.';
    } else {
      priority = 'Medium';
      recommendation = 'Eligible candidate; prioritize after high-value pages and after queued product copy is verified.';
      action = ownerReviewRoutes.has(row.route)
        ? 'Review this route in seo-product-content-verification.csv; resolve claims with the business owner before requesting indexing.'
        : 'Keep self-canonical and linked from its category; inspect a representative sample rather than requesting all products.';
    }
    if (duplicateDescriptionRoutes.has(row.route)) {
      priority = 'Low';
      recommendation = 'Defer a separate indexing request until the owner confirms the variant has distinct standalone search value.';
      action = 'Review variant-specific value and copy with the owner. If it is not independently useful, decide on consolidation/canonicalization before changing SEO directives.';
    }
    if (!sourceProduct) issues.push('Product absent from complete products listing data snapshot');
  } else if (row.route.startsWith('/category/')) {
    const isMain = row.route.split('/').length === 3;
    if (isMain) {
      priority = 'High';
      recommendation = 'Inspect main category pages as priority commercial landings.';
      action = 'Confirm useful category content, products, breadcrumbs, self-canonical, and rendered collection after deployment.';
    } else {
      priority = 'Medium';
      recommendation = 'Index if the selected subcategory has a distinct, useful product set.';
      action = 'Check that the subcategory has active products and useful distinct content; avoid separate indexing if it becomes empty/thin.';
    }
  } else if (row.route.startsWith('/blog/')) {
    priority = 'Medium';
    recommendation = 'Index useful articles that answer a distinct customer question and link to relevant commerce pages.';
    action = 'Inspect article rendering, author/date data, canonical, and meaningful article body; no request needed if already found.';
  } else if (row.route.startsWith('/braj-darshan/')) {
    priority = 'Medium';
    recommendation = 'Index only where the route provides distinctive visitor information with independent value.';
    action = 'Review unique content and customer usefulness; keep lower priority than product/category landings if the page is mainly navigational.';
  } else if (['/privacy-policy', '/terms'].includes(row.route)) {
    priority = 'Low';
    recommendation = 'Keep accessible for customers; no individual indexing request needed.';
    action = 'Maintain a self-canonical and correct policy content; treat as low organic acquisition priority.';
  } else if (['/products', '/categories'].includes(row.route)) {
    priority = 'Medium';
    recommendation = 'Keep as useful catalog navigation pages; prioritize focused category landings first.';
    action = 'Confirm the page has helpful crawlable links and a self-canonical.';
  } else if (row.route !== '/blog') {
    priority = 'Medium';
    recommendation = 'Keep customer-help and business information pages available; inspect selectively.';
    action = 'Confirm the content is current and useful; no individual request is needed for every informational page.';
  }

  if (row.canonicals.length !== 1 || row.canonicals[0] !== expectedUrl) issues.push('Canonical missing, duplicated, or differs from route');
  if (row.robots.some((content) => /\bnoindex\b/.test(content))) issues.push('Unexpected public noindex directive');
  if (!sitemapName) issues.push('Not included in a child sitemap');
  if (isDisallowed(row.route)) issues.push('Public URL is disallowed by robots.txt');
  if (redirectRegexes.some((regex) => regex.test(row.route))) issues.push('Public URL matches Vercel redirect source');

  if (httpBase) {
    const result = httpResults.get(row.route);
    httpStatus = result ? (result.status === 200 ? '200 (local preview)' : `${result.status} (local preview)`) : 'Not checked';
    if (!result?.ok) issues.push(result?.status === 200 ? 'Local preview canonical mismatch' : `Local preview request failed (${result?.status || 'unknown'})`);
  }
  const verification = httpBase
    ? (httpResults.get(row.route)?.ok ? 'Prerender HTML and local HTTP preview verified; production pending' : 'Local preview issue; production pending')
    : 'Prerender HTML verified; HTTP and production verification pending';

  records.push([
    expectedUrl, pageType, httpStatus, row.canonicals[0] || '', robotsStatus, sitemapInclusion,
    priority, recommendation, issues.length ? issues.join('; ') : 'No local technical issue found', action, verification,
  ]);
}

const csv = [header, ...records].map((row) => row.map(csvEscape).join(',')).join('\r\n');
await fs.mkdir(path.dirname(outputFile), { recursive: true });
await fs.writeFile(outputFile, `${csv}\r\n`, 'utf8');

const countsByFile = Object.fromEntries(await Promise.all(sitemapFiles.map(async (name) => {
  const xml = await fs.readFile(path.join(dist, name), 'utf8');
  return [name, (xml.match(/<url>/g) || []).length];
})));
const lastmodStats = Object.fromEntries(await Promise.all(sitemapFiles.map(async (name) => {
  const xml = await fs.readFile(path.join(dist, name), 'utf8');
  const total = (xml.match(/<url>/g) || []).length;
  return [name, { total, withLastmod: (xml.match(/<lastmod>/g) || []).length, withoutLastmod: total - (xml.match(/<lastmod>/g) || []).length }];
})));
const productLengths = productRows.map((row) => String(row.productSchemas[0]?.description || '').trim().length).sort((a, b) => a - b);
const productOffers = productRows.map((row) => row.productSchemas[0]?.offers).filter((offer) => offer && !Array.isArray(offer));
const availabilityCounts = Object.fromEntries([...new Set(productOffers.map((offer) => offer.availability))]
  .map((availability) => [availability, productOffers.filter((offer) => offer.availability === availability).length]));
const non200Local = [...httpResults].filter(([, result]) => !result.ok).map(([route, result]) => ({ route, status: result.status, canonical: result.canonical, error: result.error }));
const publicTechnicalProblems = [...new Set([...routeProblems, ...sitemapProblems])];
const publicTitleDuplicates = duplicates([...pageRows.values()], (row) => row.titles[0] || '');
const publicDescriptionDuplicates = duplicates([...pageRows.values()], (row) => row.descriptions[0] || '');
const mainCategoryCount = [...pageRows.keys()].filter((route) => route.startsWith('/category/') && route.split('/').length === 3).length;
const subcategoryCount = [...pageRows.keys()].filter((route) => route.startsWith('/category/') && route.split('/').length === 4).length;
const bestsellerCount = productRows.filter((row) => bestSellerSlugs.has(row.route.slice('/product/'.length))).length;

console.log(JSON.stringify({
  generatedAt: new Date().toISOString(),
  uniquePublicRoutes: pageRows.size,
  sitemapCounts: countsByFile,
  lastmodStats,
  allSitemapUrls: sitemapUrlSet.size,
  productRoutes: productRows.length,
  productRoutesInContentReviewQueue: productRows.filter((row) => ownerReviewRoutes.has(row.route)).length,
  productPagesWithCrawlableRouteLinks: productRows.filter((row) => (routeLinkAudit.get(row.route) || []).length > 0).length,
  brokenProductRouteLinkTargets: productRows.flatMap((row) => (routeLinkAudit.get(row.route) || []).filter((target) => !pageRows.has(target)).map((target) => ({ from: row.route, to: target }))),
  bestSellerTaggedProducts: bestsellerCount,
  mainCategories: mainCategoryCount,
  subcategories: subcategoryCount,
  blogArticles: [...pageRows.keys()].filter((route) => route.startsWith('/blog/')).length,
  duplicatePublicTitles: publicTitleDuplicates,
  duplicatePublicMetaDescriptions: publicDescriptionDuplicates,
  duplicateProductTitles,
  duplicateProductMetaDescriptions,
  duplicateProductListingDescriptions: productDescriptionDupes,
  productDescriptionCharacters: { minimum: productLengths[0] || 0, median: productLengths[Math.floor(productLengths.length / 2)] || 0, maximum: productLengths.at(-1) || 0, below80: productLengths.filter((length) => length < 80).length },
  productAvailability: availabilityCounts,
  routeProblems: publicTechnicalProblems,
  sitemapProblems,
  localHttpBase: httpBase || null,
  localHttpRoutesChecked: httpResults.size,
  localHttpFailures: non200Local,
  csv: path.relative(root, outputFile),
}, null, 2));

const sitemapProductCount = [...allSitemaps].filter(([, filename]) => filename === 'sitemap-products.xml').length;
if (publicTechnicalProblems.length || non200Local.length || productRows.length !== sitemapProductCount) process.exitCode = 1;
