import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const dist = path.join(root, 'dist');
const outputFile = path.join(root, 'docs', 'seo-structured-data-audit.csv');
const siteUrl = 'https://www.brajmart.com';

const decodeHtml = (value = '') => String(value)
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
  .replace(/&#x([\da-f]+);/gi, (_, number) => String.fromCodePoint(parseInt(number, 16)));
const visibleText = (html) => decodeHtml(html
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const attr = (tag, name) => {
  const found = tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return found ? decodeHtml(found[2]) : '';
};
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((match) => match[0]);
const csvCell = (value) => `"${String(value ?? '').replaceAll('"', '""').replace(/\s+/g, ' ').trim()}"`;
const flattenSchemas = (value) => {
  if (Array.isArray(value)) return value.flatMap(flattenSchemas);
  if (!value || typeof value !== 'object') return [];
  return [value, ...(Array.isArray(value['@graph']) ? value['@graph'].flatMap(flattenSchemas) : [])];
};
const normalizeUrl = (value) => {
  try {
    const url = new URL(value, siteUrl);
    return `${url.origin}${url.pathname.replace(/\/$/, '') || '/'}`;
  } catch {
    return '';
  }
};
const productPurchasable = (product) => {
  const price = Number(product?.price || 0);
  if (!Number.isFinite(price) || price <= 0) return false;
  const stock = product?.stockQuantity === null || product?.stockQuantity === undefined ? null : Number(product.stockQuantity);
  const reserved = Number(product?.reservedQuantity || 0);
  if (stock !== null && (!Number.isFinite(stock) || !Number.isFinite(reserved) || stock < 0 || reserved < 0 || reserved > stock)) return false;
  if (stock !== null) return stock - reserved > 0;
  return product?.inStock !== false;
};

const pageUrls = [];
for (const sitemapName of ['sitemap-pages.xml', 'sitemap-categories.xml', 'sitemap-products.xml', 'sitemap-blog.xml']) {
  const xml = await fs.readFile(path.join(dist, sitemapName), 'utf8');
  pageUrls.push(...[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => decodeHtml(match[1])));
}
const uniquePageUrls = [...new Set(pageUrls)].sort();
const productRouteCount = uniquePageUrls.filter((url) => new URL(url).pathname.startsWith('/product/')).length;
const categoryRouteCount = uniquePageUrls.filter((url) => new URL(url).pathname.startsWith('/category/')).length;
const blogRouteCount = uniquePageUrls.filter((url) => new URL(url).pathname.startsWith('/blog/')).length;

const rows = [];
const issues = [];
const typeCounts = new Map();
const productMetadata = [];
const productSchemaStats = {
  productSchemas: 0,
  offers: 0,
  positiveInrOffers: 0,
  uniqueSkusEmitted: 0,
  aggregateRatings: 0,
  explicitBrands: 0,
  conditionClaims: 0,
  returnPolicyClaims: 0,
  availability: { inStock: 0, outOfStock: 0 },
};
for (const publicUrl of uniquePageUrls) {
  const parsedUrl = new URL(publicUrl);
  const route = parsedUrl.pathname.replace(/\/$/, '') || '/';
  const file = route === '/'
    ? path.join(dist, 'index.html')
    : path.join(dist, ...route.slice(1).split('/'), 'index.html');
  let html;
  try {
    html = await fs.readFile(file, 'utf8');
  } catch {
    issues.push(`${route}: prerender file missing`);
    rows.push({ route, pageType: route.startsWith('/product/') ? 'product' : route.startsWith('/category/') ? 'category' : route.startsWith('/blog/') ? 'blog' : 'static', schemaType: 'None', required: 'N/A', canonical: 'FAIL', visible: 'N/A', validation: 'FAIL', action: 'Restore the missing prerendered HTML before deployment.' });
    continue;
  }

  const pageType = route === '/' ? 'home'
    : route.startsWith('/product/') ? 'product'
    : route.startsWith('/category/') ? 'category'
    : route.startsWith('/blog/') && route !== '/blog' ? 'blog article'
    : route === '/blog' ? 'blog index'
    : route === '/about' ? 'about'
    : 'static';
  const canonicalTag = tags(html, 'link').find((tag) => attr(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical')) || '';
  const canonical = attr(canonicalTag, 'href');
  const canonicalOk = normalizeUrl(canonical) === normalizeUrl(publicUrl);
  const body = html.slice(Math.max(0, html.indexOf('<body')));
  const bodyText = visibleText(body);
  const h1Match = body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const h1 = h1Match ? visibleText(h1Match[1]) : '';
  const h1Count = [...body.matchAll(/<h1\b/gi)].length;
  const robots = tags(html, 'meta').filter((tag) => attr(tag, 'name').toLowerCase() === 'robots').map((tag) => attr(tag, 'content').toLowerCase());
  const blocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const schemas = [];
  let invalidJsonCount = 0;
  for (const block of blocks) {
    try { schemas.push(...flattenSchemas(JSON.parse(block[1]))); } catch { invalidJsonCount += 1; }
  }
  const typeSet = schemas.map((schema) => Array.isArray(schema['@type']) ? schema['@type'] : [schema['@type']]).flat().filter(Boolean);
  const counts = new Map();
  for (const type of typeSet) counts.set(type, (counts.get(type) || 0) + 1);
  for (const [type, count] of counts) if (count > 1) issues.push(`${route}: duplicate ${type} blocks (${count})`);
  if (invalidJsonCount) issues.push(`${route}: ${invalidJsonCount} invalid JSON-LD block(s)`);
  if (robots.some((content) => /\bnoindex\b/.test(content))) issues.push(`${route}: public sitemap page has noindex`);
  if (!canonicalOk) issues.push(`${route}: canonical does not match sitemap URL`);

  let sourceProduct = null;
  if (pageType === 'product') {
    const titleMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const descriptionTag = tags(html, 'meta').find((tag) => attr(tag, 'name').toLowerCase() === 'description');
    productMetadata.push({
      route,
      title: titleMatch ? visibleText(titleMatch[1]) : '',
      description: attr(descriptionTag || '', 'content'),
      h1,
    });
    const match = html.match(/window\.__BRAJMART_INITIAL_DATA__=(\{[\s\S]*?\});<\/script>/);
    if (match) {
      try {
        const data = JSON.parse(match[1]);
        sourceProduct = (data.products || []).find((product) => product.slug === route.slice('/product/'.length)) || null;
      } catch { /* surfaced as a missing source record below */ }
    }
  }

  if (!schemas.length) {
    rows.push({ route, pageType, schemaType: 'None', required: 'N/A', canonical: canonicalOk ? 'PASS' : 'FAIL', visible: 'N/A', validation: canonicalOk && !invalidJsonCount ? 'PASS' : 'FAIL', action: 'No additional structured data is needed for this page type.' });
    continue;
  }

  for (const schema of schemas) {
    const type = Array.isArray(schema['@type']) ? schema['@type'].join('|') : String(schema['@type'] || 'Unknown');
    const offer = schema.offers && !Array.isArray(schema.offers) ? schema.offers : null;
    const requiredIssues = [];
    const visibleIssues = [];
    let recommendation = 'Keep the schema aligned with visible page content and current catalog data.';

    if (type.includes('Organization')) {
      if (!schema.name || !schema.url || !schema.logo) requiredIssues.push('Organization requires name, URL and logo source');
      if (normalizeUrl(schema.url) !== normalizeUrl(siteUrl)) requiredIssues.push('Organization URL is not the canonical site URL');
      recommendation = 'Business owner should verify the legal name, logo, address and contact details against current business records.';
    } else if (type.includes('WebSite')) {
      if (!schema.name || normalizeUrl(schema.url) !== normalizeUrl(siteUrl)) requiredIssues.push('WebSite name or URL is missing/incorrect');
      recommendation = 'No SearchAction is emitted; keep search schema out unless its target remains a stable public search URL.';
    } else if (type.includes('BreadcrumbList')) {
      const items = Array.isArray(schema.itemListElement) ? schema.itemListElement : [];
      if (!items.length || items.some((item, index) => Number(item.position) !== index + 1 || !item.name || !item.item)) requiredIssues.push('Breadcrumb positions, names or URLs are incomplete');
      if (items.length && normalizeUrl(items.at(-1).item) !== normalizeUrl(publicUrl)) requiredIssues.push('Last breadcrumb URL does not match the page canonical');
    } else if (type.includes('Product')) {
      productSchemaStats.productSchemas += 1;
      if (schema.sku) productSchemaStats.uniqueSkusEmitted += 1;
      if (schema.aggregateRating) productSchemaStats.aggregateRatings += 1;
      if (schema.brand) productSchemaStats.explicitBrands += 1;
      if (offer) {
        productSchemaStats.offers += 1;
        if (Number.isFinite(Number(offer.price)) && Number(offer.price) > 0 && offer.priceCurrency === 'INR') productSchemaStats.positiveInrOffers += 1;
        if (offer.itemCondition) productSchemaStats.conditionClaims += 1;
        if (offer.hasMerchantReturnPolicy) productSchemaStats.returnPolicyClaims += 1;
        if (offer.availability === 'https://schema.org/InStock') productSchemaStats.availability.inStock += 1;
        if (offer.availability === 'https://schema.org/OutOfStock') productSchemaStats.availability.outOfStock += 1;
      }
      if (!schema.name) requiredIssues.push('Product name missing');
      if (h1Count !== 1) requiredIssues.push(`Product page must have exactly one H1 (found ${h1Count})`);
      if (!Array.isArray(schema.image) || !schema.image.length) requiredIssues.push('Product image missing');
      if (!offer) requiredIssues.push('Offer missing');
      else {
        if (!Number.isFinite(Number(offer.price)) || Number(offer.price) <= 0 || offer.priceCurrency !== 'INR') requiredIssues.push('Offer price/currency missing or invalid');
        if (!['https://schema.org/InStock', 'https://schema.org/OutOfStock'].includes(offer.availability)) requiredIssues.push('Offer availability missing or invalid');
        if (normalizeUrl(offer.url) !== normalizeUrl(publicUrl)) requiredIssues.push('Offer URL does not match page canonical');
        if (offer.seller?.['@type'] !== 'Organization' || offer.seller?.name !== 'BrajMart' || normalizeUrl(offer.seller?.url) !== normalizeUrl(siteUrl)) requiredIssues.push('Offer seller organization name or URL is missing/incorrect');
      }
      if (!sourceProduct) requiredIssues.push('Matching catalog record missing from prerendered route data');
      else {
        const catalogName = String(sourceProduct.name || '').replace(/\s+/g, ' ').trim();
        if (schema.name !== catalogName || h1 !== schema.name) visibleIssues.push('H1/schema name differs from catalog product name');
        if (schema.sku && schema.sku !== String(sourceProduct.sku || '')) requiredIssues.push('Schema SKU differs from the source SKU');
        if (!sourceProduct.sku && schema.sku) requiredIssues.push('Schema emits a SKU without a catalog SKU');
        if (sourceProduct.skuIsUnique === false && schema.sku) requiredIssues.push('Schema emits a SKU that is duplicated across catalog products');
        if (sourceProduct.skuIsUnique === true && sourceProduct.sku && schema.sku !== sourceProduct.sku) requiredIssues.push('Schema omitted a unique catalog SKU');
        if (schema.aggregateRating && sourceProduct.hasApprovedReviews !== true) requiredIssues.push('AggregateRating lacks approved-review source evidence');
        if (schema.offers?.itemCondition) requiredIssues.push('Item condition is not backed by an explicit product condition field');
        if (schema.offers?.hasMerchantReturnPolicy) requiredIssues.push('Return policy schema needs a verified product-eligible mapping');
        const expectedAvailability = productPurchasable(sourceProduct) ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';
        if (offer?.availability !== expectedAvailability) requiredIssues.push('Offer availability differs from current catalog purchasability logic');
        const priceMeta = tags(html, 'meta').find((tag) => attr(tag, 'property').toLowerCase() === 'product:price:amount');
        if (priceMeta && Number(attr(priceMeta, 'content')) !== Number(offer?.price)) visibleIssues.push('Offer price differs from prerendered product price metadata');
      }
      const imageTags = tags(body, 'img');
      const productImage = imageTags.find((tag) => attr(tag, 'alt').trim() === String(schema.name || '').trim());
      if (!productImage) visibleIssues.push('No visible product image with product-specific alt text');
      else if (!schema.image?.some((image) => {
        try { return new URL(image).pathname === new URL(attr(productImage, 'src'), siteUrl).pathname; } catch { return false; }
      })) visibleIssues.push('Visible main image URL differs from Product schema images');
      if (schema.description && !bodyText.toLowerCase().includes(String(schema.description).slice(0, Math.min(60, schema.description.length)).toLowerCase())) {
        visibleIssues.push('Schema description text could not be matched to server-rendered page text');
      }
      recommendation = sourceProduct?.sizePricing?.length || sourceProduct?.piecePricing?.length || sourceProduct?.variantPricing?.length || sourceProduct?.colorVariants?.length
        ? 'Page represents its selected offer; add ProductGroup only after each purchasable variant has a stable ID and directly selectable URL.'
        : 'Keep the Product and Offer values synchronized with the product page.';
    } else if (type.includes('CollectionPage')) {
      const items = schema.mainEntity?.itemListElement || [];
      if (!schema.name || schema.mainEntity?.['@type'] !== 'ItemList' || !items.length) requiredIssues.push('CollectionPage name or visible ItemList is missing');
      if (items.some((item) => !item.name || !item.url)) requiredIssues.push('Collection ItemList contains an unnamed or unlinked product');
      if (items.some((item) => !bodyText.toLowerCase().includes(String(item.name).toLowerCase()))) visibleIssues.push('One or more listed products could not be matched to visible category text');
    } else if (type.includes('BlogPosting') || type === 'Article') {
      if (!schema.headline || !schema.mainEntityOfPage) requiredIssues.push('Article headline or canonical page reference missing');
      if (schema.headline !== h1) visibleIssues.push('Article headline differs from visible H1');
      if (normalizeUrl(schema.mainEntityOfPage) !== normalizeUrl(publicUrl)) requiredIssues.push('Article mainEntityOfPage differs from canonical');
      if (schema.datePublished && Number.isNaN(Date.parse(schema.datePublished))) requiredIssues.push('Article publication date is invalid');
      if (schema.author && !schema.author.name) requiredIssues.push('Article author object has no name');
      if (!schema.publisher?.name || !schema.publisher?.logo?.url) requiredIssues.push('Article publisher identity/logo is incomplete');
      if (!schema.datePublished || !schema.author?.name) recommendation = 'Publication date and/or author are not supplied for this article; keep them omitted unless the business owner verifies the source facts.';
    } else if (type.includes('TouristDestination')) {
      if (!schema.name || normalizeUrl(schema.url) !== normalizeUrl(publicUrl)) requiredIssues.push('Destination name/URL missing or incorrect');
      if (schema.name !== h1) visibleIssues.push('Destination schema name differs from visible H1');
    } else if (type.includes('AboutPage')) {
      if (!schema.name || normalizeUrl(schema.url) !== normalizeUrl(publicUrl)) requiredIssues.push('AboutPage name/URL missing or incorrect');
    }

    const canonicalStatus = canonicalOk && (!offer || normalizeUrl(offer.url) === normalizeUrl(publicUrl)) ? 'PASS' : 'FAIL';
    const visibleStatus = visibleIssues.length ? 'REVIEW' : 'PASS';
    const validationStatus = requiredIssues.length || invalidJsonCount || counts.get(type) > 1 ? 'FAIL' : 'PASS';
    if (requiredIssues.length) issues.push(`${route} (${type}): ${requiredIssues.join('; ')}`);
    if (visibleIssues.length) issues.push(`${route} (${type}): ${visibleIssues.join('; ')}`);
    if (typeCounts.has(type)) typeCounts.set(type, typeCounts.get(type) + 1);
    else typeCounts.set(type, 1);
    rows.push({
      route,
      pageType,
      schemaType: type,
      required: requiredIssues.length ? `FAIL: ${requiredIssues.join('; ')}` : 'PASS',
      canonical: canonicalStatus,
      visible: visibleStatus,
      validation: validationStatus,
      action: [...visibleIssues, ...requiredIssues, recommendation].join('; '),
    });
  }
  if (invalidJsonCount) rows.push({ route, pageType, schemaType: 'Invalid JSON-LD', required: 'FAIL', canonical: canonicalOk ? 'PASS' : 'FAIL', visible: 'N/A', validation: 'FAIL', action: `${invalidJsonCount} JSON-LD block(s) could not be parsed.` });
}

const header = ['Route', 'Page type', 'Schema type', 'Required property status', 'Canonical consistency', 'Visible content consistency', 'Validation result', 'Recommended action'];
const csv = [header.map(csvCell).join(','), ...rows.map((row) => [row.route, row.pageType, row.schemaType, row.required, row.canonical, row.visible, row.validation, row.action].map(csvCell).join(','))].join('\n');
await fs.writeFile(outputFile, `${csv}\n`, 'utf8');
const duplicateMetadata = (field) => {
  const groups = new Map();
  for (const row of productMetadata) {
    const value = String(row[field] || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (value) groups.set(value, [...(groups.get(value) || []), row.route]);
  }
  return [...groups.entries()].filter(([, routes]) => routes.length > 1).map(([value, routes]) => ({ value, routes }));
};
const duplicateProductTitles = duplicateMetadata('title');
const duplicateProductMetaDescriptions = duplicateMetadata('description');
const missingProductMetadata = productMetadata.filter((row) => !row.title || !row.description || !row.h1).map((row) => row.route);
if (duplicateProductTitles.length) issues.push(`Duplicate product page titles: ${JSON.stringify(duplicateProductTitles)}`);
if (duplicateProductMetaDescriptions.length) issues.push(`Duplicate product meta descriptions: ${JSON.stringify(duplicateProductMetaDescriptions)}`);
if (missingProductMetadata.length) issues.push(`Missing product title/meta description/H1: ${missingProductMetadata.join(', ')}`);
const summary = {
  routes: uniquePageUrls.length,
  productRoutes: productRouteCount,
  categoryRoutes: categoryRouteCount,
  blogRoutes: blogRouteCount,
  staticAndHomeRoutes: uniquePageUrls.length - productRouteCount - categoryRouteCount - blogRouteCount,
  schemaRows: rows.length,
  topLevelSchemaTypes: Object.fromEntries([...typeCounts.entries()].sort((a, b) => a[0].localeCompare(b[0]))),
  productSchema: productSchemaStats,
  validationFailures: rows.filter((row) => row.validation === 'FAIL').length,
  visibleContentReviews: rows.filter((row) => row.visible === 'REVIEW').length,
  productMetadata: {
    audited: productMetadata.length,
    uniqueTitles: productMetadata.length - duplicateProductTitles.reduce((sum, group) => sum + group.routes.length - 1, 0),
    uniqueMetaDescriptions: productMetadata.length - duplicateProductMetaDescriptions.reduce((sum, group) => sum + group.routes.length - 1, 0),
    duplicateTitles: duplicateProductTitles,
    duplicateMetaDescriptions: duplicateProductMetaDescriptions,
    missingMetadataRoutes: missingProductMetadata,
  },
  issues: [...new Set(issues)],
  output: path.relative(root, outputFile),
};
console.log(JSON.stringify(summary, null, 2));
if (summary.validationFailures || duplicateProductTitles.length || duplicateProductMetaDescriptions.length || missingProductMetadata.length || summary.routes !== 419 || productRouteCount !== 355 || categoryRouteCount !== 36 || blogRouteCount !== 9) process.exitCode = 1;
