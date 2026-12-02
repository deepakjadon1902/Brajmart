import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const docs = path.join(root, 'docs');
const siteUrl = 'https://www.brajmart.com';
const httpBase = process.argv.find((arg) => arg.startsWith('--http-base='))?.slice('--http-base='.length).replace(/\/$/, '');
const routeAuditPath = path.join(docs, 'seo-final-route-audit.csv');
const keywordMapPath = path.join(docs, 'seo-unified-keyword-url-map.csv');

const decodeEntities = (value = '') => String(value)
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
const textContent = (html = '') => decodeEntities(String(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const tags = (html, tag) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>`, 'gi'))].map((match) => match[0]);
const attr = (tag, name) => {
  const match = tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return match ? decodeEntities(match[2]) : '';
};
const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""').replace(/\r?\n/g, ' ').trim()}"`;
const writeCsv = async (filename, header, rows) => {
  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
  await fs.writeFile(filename, `${csv}\r\n`, 'utf8');
};
const parseCsv = (input) => {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  const text = input.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted && char === '"' && text[i + 1] === '"') { value += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === ',') { row.push(value); value = ''; }
    else if (!quoted && (char === '\n' || char === '\r')) {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(value); value = '';
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
    } else value += char;
  }
  if (value !== '' || row.length) { row.push(value); rows.push(row); }
  const [headers = [], ...data] = rows;
  return data.map((cells) => Object.fromEntries(headers.map((header, i) => [header.trim(), cells[i] ?? ''])));
};
const readInitialData = (html) => {
  const marker = 'window.__BRAJMART_INITIAL_DATA__=';
  const start = html.indexOf(marker);
  if (start < 0) return {};
  const jsonStart = start + marker.length;
  const jsonEnd = html.indexOf(';</script>', jsonStart);
  if (jsonEnd < 0) return {};
  try { return JSON.parse(html.slice(jsonStart, jsonEnd)); } catch { return {}; }
};
const flattenSchemas = (value) => {
  if (Array.isArray(value)) return value.flatMap(flattenSchemas);
  if (!value || typeof value !== 'object') return [];
  return [value, ...(Array.isArray(value['@graph']) ? value['@graph'].flatMap(flattenSchemas) : [])];
};
const routeFromIndex = (file) => {
  const relative = path.relative(dist, file).replaceAll(path.sep, '/');
  return relative === 'index.html' ? '/' : `/${relative.replace(/\/index\.html$/, '')}`;
};
const walkIndexes = async (directory) => {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const output = [];
  for (const entry of entries) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) output.push(...await walkIndexes(filename));
    else if (entry.name === 'index.html') output.push(filename);
  }
  return output;
};
const normalizePath = (value) => {
  try { return new URL(value, siteUrl).pathname.replace(/\/$/, '') || '/'; } catch { return ''; }
};
const slugify = (value) => String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
const sitemapFiles = ['sitemap-products.xml', 'sitemap-categories.xml', 'sitemap-pages.xml', 'sitemap-blog.xml'];
const sitemapRoutes = new Map();
const sitemapIssues = [];
for (const filename of sitemapFiles) {
  const xml = await fs.readFile(path.join(dist, filename), 'utf8');
  const locs = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((match) => decodeEntities(match[1]));
  for (const url of locs) {
    let parsed;
    try { parsed = new URL(url); } catch { sitemapIssues.push(`${filename}: invalid URL ${url}`); continue; }
    if (parsed.origin !== siteUrl || parsed.search || parsed.hash || (parsed.pathname !== '/' && parsed.pathname.endsWith('/'))) sitemapIssues.push(`${filename}: noncanonical URL ${url}`);
    if (sitemapRoutes.has(parsed.pathname)) sitemapIssues.push(`duplicate sitemap route ${parsed.pathname}`);
    else sitemapRoutes.set(parsed.pathname || '/', filename);
  }
}
const routeFiles = new Map();
for (const file of (await walkIndexes(dist)).sort()) {
  const route = routeFromIndex(file);
  if (route !== '/404') routeFiles.set(route, file);
}
const routeRows = new Map();
for (const [route, file] of routeFiles) {
  const html = await fs.readFile(file, 'utf8');
  const titleTags = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((match) => textContent(match[1]));
  const descriptions = tags(html, 'meta').filter((tag) => attr(tag, 'name').toLowerCase() === 'description').map((tag) => attr(tag, 'content').trim());
  const canonicalTags = tags(html, 'link').filter((tag) => attr(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical')).map((tag) => attr(tag, 'href'));
  const robots = tags(html, 'meta').filter((tag) => attr(tag, 'name').toLowerCase() === 'robots').map((tag) => attr(tag, 'content').toLowerCase());
  const body = html.slice(Math.max(0, html.indexOf('<body')));
  const h1s = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) => textContent(match[1]));
  const schemaBlocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const schemas = schemaBlocks.flatMap((match) => { try { return flattenSchemas(JSON.parse(match[1])); } catch { return []; } });
  const hrefs = tags(body, 'a').map((tag) => attr(tag, 'href')).filter(Boolean);
  const internalPaths = [];
  const brokenLinks = [];
  for (const href of hrefs) {
    try {
      const target = new URL(href, siteUrl);
      if (target.origin !== siteUrl || !/^\/(?:product|category|blog|braj-darshan)(?:\/|$)/.test(target.pathname)) continue;
      const targetPath = target.pathname.replace(/\/$/, '') || '/';
      internalPaths.push(targetPath);
      if (!routeFiles.has(targetPath)) brokenLinks.push(targetPath);
    } catch { /* malformed/external links are outside this local route audit */ }
  }
  const pageType = route === '/' ? 'Homepage'
    : route.startsWith('/product/') ? 'Product'
      : route.startsWith('/category/') ? (route.split('/').length === 3 ? 'Main category' : 'Subcategory')
        : route.startsWith('/blog/') ? 'Blog article' : route === '/blog' ? 'Blog index'
          : route.startsWith('/braj-darshan/') ? 'Braj Darshan landing page' : 'Static public page';
  const expectedCanonical = `${siteUrl}${route === '/' ? '/' : route}`;
  const productSchema = schemas.filter((schema) => (Array.isArray(schema['@type']) ? schema['@type'] : [schema['@type']]).includes('Product'));
  routeRows.set(route, {
    route, file, html, pageType, titleTags, descriptions, canonicalTags, robots, h1s,
    schemas, productSchema, internalPaths, brokenLinks, expectedCanonical,
  });
}

const robotsText = await fs.readFile(path.join(root, 'public', 'robots.txt'), 'utf8');
const sitemapDirective = robotsText.match(/^Sitemap:\s*(\S+)/im)?.[1] || '';
if (sitemapDirective !== `${siteUrl}/sitemap-index.xml`) sitemapIssues.push('robots.txt sitemap directive is missing or noncanonical');
const sitemapIndex = await fs.readFile(path.join(dist, 'sitemap-index.xml'), 'utf8');
const sitemapIndexRefs = [...sitemapIndex.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((match) => decodeEntities(match[1])).sort();
const expectedSitemapRefs = sitemapFiles.map((filename) => `${siteUrl}/${filename}`).sort();
if (!/<sitemapindex\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/.test(sitemapIndex)) sitemapIssues.push('sitemap index root or namespace missing');
if (JSON.stringify(sitemapIndexRefs) !== JSON.stringify(expectedSitemapRefs)) sitemapIssues.push('sitemap index child references do not match generated child sitemaps');
for (const alias of ['sitemap.xml', 'sitemap_index.xml']) {
  if (await fs.readFile(path.join(dist, alias), 'utf8') !== sitemapIndex) sitemapIssues.push(`${alias} differs from the canonical sitemap index`);
}
const disallow = [...robotsText.matchAll(/^Disallow:\s*(\S+)/gim)].map((match) => match[1]).filter((value) => value !== '/' && !value.includes('*') && !value.includes('?'));
const blockedByRobots = (route) => disallow.some((rule) => route === rule || route.startsWith(`${rule}/`));

const titleOwners = new Map();
const descriptionOwners = new Map();
for (const row of routeRows.values()) {
  const title = row.titleTags[0] || '';
  const description = row.descriptions[0] || '';
  if (title) titleOwners.set(title, [...(titleOwners.get(title) || []), row.route]);
  if (description) descriptionOwners.set(description, [...(descriptionOwners.get(description) || []), row.route]);
}
const duplicateTitles = new Set([...titleOwners.values()].filter((routes) => routes.length > 1).flat());
const duplicateDescriptions = new Set([...descriptionOwners.values()].filter((routes) => routes.length > 1).flat());
const incoming = new Map([...routeRows.keys()].map((route) => [route, 0]));
for (const row of routeRows.values()) for (const target of new Set(row.internalPaths)) if (incoming.has(target)) incoming.set(target, incoming.get(target) + 1);

const productHtml = await fs.readFile(path.join(dist, 'products', 'index.html'), 'utf8');
const categoriesHtml = await fs.readFile(path.join(dist, 'categories', 'index.html'), 'utf8');
const products = readInitialData(productHtml).products || [];
const categories = readInitialData(categoriesHtml).categories || [];
const productBySlug = new Map(products.map((product) => [String(product.slug || ''), product]));
const categoryCounts = new Map();
for (const category of categories) {
  const categorySlug = slugify(category.name);
  categoryCounts.set(`/category/${categorySlug}`, products.filter((product) => slugify(product.category) === categorySlug).length);
  for (const subcategory of category.subcategories || []) {
    const subSlug = slugify(subcategory.name);
    categoryCounts.set(`/category/${categorySlug}/${subSlug}`, products.filter((product) => slugify(product.category) === categorySlug && slugify(product.subcategory) === subSlug).length);
  }
}
const contentRows = parseCsv(await fs.readFile(path.join(docs, 'seo-product-content-verification.csv'), 'utf8'));
const ownerProductRoutes = new Set(contentRows.map((row) => row.route || row.Route || row.URL).filter(Boolean));
const articleMapRows = parseCsv(await fs.readFile(path.join(docs, 'seo-content-keyword-map.csv'), 'utf8'));
// The editorial inventory is the source for which pages still need claim/image review.
const contentInventoryRows = parseCsv(await fs.readFile(path.join(docs, 'seo-content-inventory.csv'), 'utf8'));
const ownerArticleRoutes = new Set(contentInventoryRows
  .filter((row) => /owner|review|CMS/i.test(Object.values(row).join(' ')))
  .map((row) => { try { return new URL(row.URL).pathname; } catch { return ''; } })
  .filter(Boolean));

const auditRecords = [];
let localHttpFailures = 0;
const routes = [...routeRows.keys()];
let cursor = 0;
const httpResults = new Map();
if (httpBase) {
  await Promise.all(Array.from({ length: Math.min(16, routes.length) }, async () => {
    while (cursor < routes.length) {
      const route = routes[cursor++];
      try {
        const response = await fetch(`${httpBase}${route === '/' ? '/' : route}`, { signal: AbortSignal.timeout(15000) });
        const html = await response.text();
        const canonical = tags(html, 'link').find((tag) => attr(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical'));
        httpResults.set(route, { status: response.status, canonical: canonical ? attr(canonical, 'href') : '', redirected: response.redirected, finalUrl: response.url });
      } catch (error) { httpResults.set(route, { status: 'ERROR', error: String(error?.message || error) }); }
    }
  }));
}
const auxiliaryHttp = {};
if (httpBase) {
  for (const endpoint of ['/robots.txt', '/sitemap-index.xml', ...sitemapFiles.map((filename) => `/${filename}`)]) {
    try {
      const response = await fetch(`${httpBase}${endpoint}`, { signal: AbortSignal.timeout(15000) });
      auxiliaryHttp[endpoint] = { status: response.status, contentType: response.headers.get('content-type') || '' };
      if (response.status !== 200) sitemapIssues.push(`local HTTP endpoint ${endpoint} returned ${response.status}`);
    } catch (error) {
      auxiliaryHttp[endpoint] = { status: 'ERROR', error: String(error?.message || error) };
      sitemapIssues.push(`local HTTP endpoint ${endpoint} failed`);
    }
  }
}

for (const row of routeRows.values()) {
  const issues = [];
  const warnings = [];
  const expectedUrl = row.expectedCanonical;
  const title = row.titleTags[0] || '';
  const description = row.descriptions[0] || '';
  const canonical = row.canonicalTags[0] || '';
  if (row.titleTags.length !== 1 || !title) issues.push(`title tag count ${row.titleTags.length}`);
  if (duplicateTitles.has(row.route)) issues.push('duplicate title');
  if (row.descriptions.length !== 1 || !description) issues.push(`meta description count ${row.descriptions.length}`);
  if (duplicateDescriptions.has(row.route)) issues.push('duplicate meta description');
  if (row.h1s.length !== 1 || !row.h1s[0]) issues.push(`H1 count ${row.h1s.length}`);
  if (row.canonicalTags.length !== 1 || canonical !== expectedUrl) issues.push('canonical missing, duplicated, or mismatched');
  if (row.robots.some((value) => /\bnoindex\b/.test(value))) issues.push('noindex on a sitemap route');
  if (!sitemapRoutes.has(row.route)) issues.push('missing from child sitemap');
  if (blockedByRobots(row.route)) issues.push('blocked by robots.txt');
  if (row.brokenLinks.length) issues.push(`broken internal targets: ${[...new Set(row.brokenLinks)].join('|')}`);
  if (row.internalPaths.length === 0) warnings.push('no crawlable product/category/article link found');
  if (incoming.get(row.route) === 0 && row.route !== '/') warnings.push('no incoming prerendered internal link (possible orphan)');

  const types = row.schemas.flatMap((schema) => Array.isArray(schema['@type']) ? schema['@type'] : [schema['@type']]).filter(Boolean);
  const schemaProblems = [];
  if (row.schemas.length === 0) schemaProblems.push('no valid JSON-LD blocks');
  if (new Set(types).size !== types.length) schemaProblems.push('duplicate schema type entity');
  if (row.pageType === 'Product') {
    const schema = row.productSchema[0];
    const offer = schema?.offers && !Array.isArray(schema.offers) ? schema.offers : null;
    if (row.productSchema.length !== 1) schemaProblems.push(`Product count ${row.productSchema.length}`);
    if (!offer || !Number.isFinite(Number(offer.price)) || Number(offer.price) <= 0 || offer.priceCurrency !== 'INR') schemaProblems.push('Offer price/currency missing or invalid');
    if (!['https://schema.org/InStock', 'https://schema.org/OutOfStock', 'https://schema.org/PreOrder', 'https://schema.org/BackOrder'].includes(offer?.availability)) schemaProblems.push('Offer availability missing or invalid');
    if (row.h1s[0] !== schema?.name) schemaProblems.push('Product H1 does not match schema name');
  } else if (row.pageType === 'Blog article') {
    if (types.filter((type) => type === 'BlogPosting').length !== 1) schemaProblems.push('BlogPosting missing/duplicated');
    if (row.h1s[0] !== row.schemas.find((schema) => schema['@type'] === 'BlogPosting')?.headline) schemaProblems.push('article H1/headline mismatch');
  } else if (row.pageType.startsWith('Main category') || row.pageType === 'Subcategory') {
    const productCount = categoryCounts.get(row.route) ?? 0;
    const collections = row.schemas.filter((schema) => schema['@type'] === 'CollectionPage');
    if (types.filter((type) => type === 'BreadcrumbList').length !== 1) schemaProblems.push('BreadcrumbList missing/duplicated');
    if (productCount > 0 && collections.length !== 1) schemaProblems.push('non-empty category CollectionPage missing/duplicated');
    if (productCount === 0 && collections.length) schemaProblems.push('empty category has collection schema');
    if (productCount === 0) warnings.push('empty category: owner must confirm business purpose/inventory');
  } else if (row.route === '/') {
    if (types.filter((type) => type === 'Organization').length !== 1 || types.filter((type) => type === 'WebSite').length !== 1) schemaProblems.push('Organization/WebSite entity missing/duplicated');
  } else if (types.filter((type) => type === 'BreadcrumbList').length !== 1) schemaProblems.push('BreadcrumbList missing/duplicated');
  if (schemaProblems.length) issues.push(...schemaProblems.map((problem) => `schema: ${problem}`));

  const actualHttp = httpResults.get(row.route);
  if (httpBase && (!actualHttp || actualHttp.status !== 200 || actualHttp.redirected || actualHttp.canonical !== expectedUrl)) {
    issues.push(`local HTTP preview status/canonical issue (${actualHttp?.status ?? 'not checked'})`);
    localHttpFailures += 1;
  }
  const httpStatus = httpBase
    ? `${actualHttp?.status ?? 'ERROR'} (local preview${actualHttp?.redirected ? '; redirected' : ''})`
    : 'PRERENDERED (HTTP not probed)';
  let businessReview = ownerProductRoutes.has(row.route) || ownerArticleRoutes.has(row.route);
  if (row.pageType === 'Main category' || row.pageType === 'Subcategory') {
    const count = categoryCounts.get(row.route) ?? 0;
    if (count <= 5) { warnings.push(`low inventory (${count}); owner review`); businessReview = true; }
  }
  const finalResult = issues.length ? 'FAIL' : businessReview || warnings.length ? 'REVIEW' : 'PASS';
  auditRecords.push([
    expectedUrl, row.pageType, httpStatus,
    row.titleTags.length === 1 && title && !duplicateTitles.has(row.route) ? 'PASS' : 'FAIL',
    row.descriptions.length === 1 && description && !duplicateDescriptions.has(row.route) ? 'PASS' : 'FAIL',
    row.h1s.length === 1 && row.h1s[0] ? 'PASS' : 'FAIL',
    row.canonicalTags.length === 1 && canonical === expectedUrl ? 'PASS' : 'FAIL',
    row.robots.some((value) => /\bnoindex\b/.test(value)) ? 'NOINDEX (review)' : blockedByRobots(row.route) ? 'BLOCKED (robots)' : 'INDEXABLE; sitemap included',
    schemaProblems.length ? `FAIL: ${schemaProblems.join('; ')}` : 'PASS',
    row.brokenLinks.length ? `FAIL: ${row.brokenLinks.length} broken target(s)` : `PASS: ${new Set(row.internalPaths).size} crawlable target(s); ${incoming.get(row.route) || 0} incoming`,
    finalResult,
  ]);
}

const routeHeader = ['URL', 'Page type', 'HTTP/build status', 'Title status', 'Meta description status', 'H1 status', 'Canonical status', 'Indexability', 'Schema status', 'Internal link status', 'Final result'];
await writeCsv(routeAuditPath, routeHeader, auditRecords);

// Consolidate the three strategy maps without converting qualitative ideas into search metrics.
const productMap = parseCsv(await fs.readFile(path.join(docs, 'seo-product-keyword-map.csv'), 'utf8'));
const categoryMap = parseCsv(await fs.readFile(path.join(docs, 'seo-category-keyword-map.csv'), 'utf8'));
const productReviewRoutes = ownerProductRoutes;
const proposed = [];
for (const item of productMap) {
  const target = item['Product URL'] || '';
  const route = normalizePath(target);
  const product = productBySlug.get(route.slice('/product/'.length));
  const categorySlug = slugify(product?.category || '');
  const subcategorySlug = slugify(product?.subcategory || '');
  const relatedCategory = categorySlug ? `${siteUrl}/category/${categorySlug}${subcategorySlug ? `/${subcategorySlug}` : ''}` : '';
  const relatedArticles = articleMapRows.filter((article) => String(article['Related products'] || '').split(/;\s*/).some((related) => normalizePath(related) === route)).map((article) => `${siteUrl}/blog/${slugify(article['URL slug'])}`);
  proposed.push({
    keyword: item['Primary keyword (intent estimate)'],
    supporting: [item['Secondary keywords (intent estimates)'], item['Long-tail keywords (intent estimates)'].replace(/\s*\|\s*/g, '; ')].filter(Boolean).join('; '),
    intent: item['Search intent'] || 'Transactional/commercial; inferred qualitatively from catalog listing',
    target: target,
    pageType: 'Product',
    related: [relatedCategory, ...relatedArticles].filter(Boolean).join('; '),
    risk: productReviewRoutes.has(route) ? 'Owner claim/copy review; qualitative query overlap remains unverified' : 'Qualitative only; check product/category/article intent overlap in Search Console',
    status: productReviewRoutes.has(route) ? 'Owner verification required; technical product page audited' : 'Technical SEO audit passed; qualitative mapping only',
    source: 'seo-product-keyword-map.csv; catalog name/taxonomy; no Search Console query data',
  });
}
for (const item of categoryMap) {
  const rawTarget = item.URL || '';
  const targetPath = normalizePath(rawTarget);
  const route = targetPath;
  const pageType = item['Page type'] || 'Category';
  const isQueryCollection = new URL(rawTarget || siteUrl).search.length > 0;
  const intended = isQueryCollection ? `${siteUrl}/products` : rawTarget;
  let status = 'Technical category route; qualitative strategy, inventory owner review';
  if (isQueryCollection) status = 'Supporting query collection only; canonical target is /products; not an independent sitemap landing page';
  else if (route && categoryCounts.get(route) === 0) status = 'Empty category; owner decision required; no automatic deindexing';
  else if (route && (categoryCounts.get(route) ?? 99) <= 5) status = `Low inventory (${categoryCounts.get(route)}); owner review required`;
  const relatedProducts = products.filter((product) => {
    const catRoute = `/category/${slugify(product.category || '')}${product.subcategory ? `/${slugify(product.subcategory)}` : ''}`;
    return catRoute === targetPath || (targetPath === `/category/${slugify(product.category || '')}`);
  }).slice(0, 12).map((product) => `${siteUrl}/product/${product.slug}`);
  const relatedArticles = articleMapRows.filter((article) => String(article['Related category'] || '').split(/;\s*/).some((related) => normalizePath(related) === targetPath)).map((article) => `${siteUrl}/blog/${slugify(article['URL slug'])}`);
  proposed.push({
    keyword: item['Primary keyword (intent estimate)'],
    supporting: item['Secondary keywords (intent estimates)'],
    intent: item['Search intent estimate'] || 'Estimated from category label; confirm with query data when available',
    target: intended,
    pageType,
    related: [...relatedProducts, ...relatedArticles].join('; '),
    risk: isQueryCollection ? 'High if treated as a separate indexable landing; query filter is not a distinct canonical page' : item['Phase 4 product keyword comparison'] || 'Qualitative category/product intent overlap review required',
    status,
    source: 'seo-category-keyword-map.csv; current catalog route inventory; no Search Console query data',
  });
}
for (const item of articleMapRows) {
  const target = `${siteUrl}/blog/${slugify(item['URL slug'])}`;
  const route = normalizePath(target);
  const linkedProducts = String(item['Related products'] || '').split(/;\s*/).filter(Boolean);
  const linkedCategories = String(item['Related category'] || '').split(/;\s*/).filter(Boolean);
  const contentReview = ownerArticleRoutes.has(route);
  proposed.push({
    keyword: item['Primary keyword'],
    supporting: item['Secondary keywords'],
    intent: item['Search intent'],
    target,
    pageType: 'Blog article',
    related: [...linkedCategories, ...linkedProducts].map((url) => /^https?:/i.test(url) ? url : `${siteUrl}${url.startsWith('/') ? url : `/${url}`}`).join('; '),
    risk: item['Cannibalization risk'] || 'Qualitative content/category/product overlap review; no query data available',
    status: contentReview ? 'CMS content requires owner claims/date/image review' : 'Repository content has technical metadata/schema; editorial review remains ongoing',
    source: 'seo-content-keyword-map.csv; article inventory; no Search Console query data',
  });
}
const exactKeywordGroups = new Map();
for (const item of proposed) {
  const key = String(item.keyword || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (key) exactKeywordGroups.set(key, [...(exactKeywordGroups.get(key) || []), item]);
}
for (const [keyword, group] of exactKeywordGroups) {
  if (group.length < 2) continue;
  for (const item of group) item.risk = `Potential exact-primary-keyword overlap across ${group.length} mappings (${keyword}); review intended search intent`;
}
await writeCsv(keywordMapPath,
  ['Keyword', 'Supporting keywords', 'Search intent', 'Intended canonical URL', 'Page type', 'Related products/categories/articles', 'Cannibalization risk', 'Optimization status', 'Data source'],
  proposed.map((item) => [item.keyword, item.supporting, item.intent, item.target, item.pageType, item.related, item.risk, item.status, item.source]));

const pageRows = [...routeRows.values()];
const productRoutes = pageRows.filter((row) => row.pageType === 'Product').length;
const categoryRoutes = pageRows.filter((row) => row.pageType === 'Main category' || row.pageType === 'Subcategory').length;
const blogRoutes = pageRows.filter((row) => row.pageType === 'Blog article').length;
const staticRoutes = pageRows.length - productRoutes - categoryRoutes - blogRoutes;
const failures = auditRecords.filter((row) => row[10] === 'FAIL').length + sitemapIssues.length + localHttpFailures;
const emptyCategories = [...categoryCounts].filter(([, count]) => count === 0).map(([route]) => route);
const lowInventoryCategories = [...categoryCounts].filter(([, count]) => count > 0 && count <= 5).map(([route, count]) => ({ route, count }));
console.log(JSON.stringify({
  auditStatus: failures ? 'FAIL' : 'PASS WITH OWNER REVIEWS',
  routes: pageRows.length,
  routeTypes: { products: productRoutes, categoriesAndSubcategories: categoryRoutes, blogArticles: blogRoutes, staticAndHome: staticRoutes },
  sitemapRoutes: sitemapRoutes.size,
  sitemapIssues,
  localHttpBase: httpBase || null,
  localHttpChecked: httpResults.size,
  localHttpFailures,
  auxiliaryHttp,
  metadataOrSchemaFailures: auditRecords.filter((row) => row[10] === 'FAIL').length,
  productVerificationRowsPreserved: ownerProductRoutes.size,
  emptyCategories,
  lowInventoryCategories,
  keywordMappings: proposed.length,
  routeAudit: path.relative(root, routeAuditPath),
  unifiedKeywordMap: path.relative(root, keywordMapPath),
}, null, 2));
if (failures) process.exitCode = 1;
