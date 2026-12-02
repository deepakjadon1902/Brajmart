import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const dist = path.join(root, 'dist');
const productDir = path.join(dist, 'product');
const docs = path.join(root, 'docs');
const verificationFile = path.join(docs, 'seo-product-content-verification.csv');
const siteUrl = 'https://www.brajmart.com';

const decodeEntities = (value = '') => value
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
  .replace(/&#x([\da-f]+);/gi, (_, number) => String.fromCodePoint(parseInt(number, 16)));

const cleanText = (value = '') => decodeEntities(String(value).replace(/<[^>]*>/g, ' '))
  .replace(/\s+/g, ' ')
  .trim();

const attribute = (tag, name) => {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = tag.match(new RegExp(`(?:^|\\s)${escapedName}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return match ? decodeEntities(match[2]) : '';
};

const readTags = (source, tagName) => [...source.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, 'gi'))]
  .map((match) => match[0]);

const readMeta = (html, name) => readTags(html, 'meta')
  .find((tag) => attribute(tag, 'name').toLowerCase() === name.toLowerCase()) || '';

const readJsonLd = (html) => [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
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

const parseCsv = (content) => {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    if (quoted && char === '"' && content[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(value);
      value = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && content[index + 1] === '\n') index += 1;
      row.push(value);
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }
  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }
  const [headers = [], ...data] = rows;
  return data.map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] || ''])));
};

const toCsv = (headers, rows) => {
  const escape = (value) => {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [headers, ...rows.map((row) => headers.map((header) => row[header] ?? ''))]
    .map((cells) => cells.map(escape).join(','))
    .join('\r\n') + '\r\n';
};

const groupBy = (items, keyOf) => {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!key) continue;
    const values = groups.get(key) || [];
    values.push(item);
    groups.set(key, values);
  }
  return groups;
};

const normalizeText = (value) => cleanText(value)
  .toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const wordShingles = (value) => {
  const words = normalizeText(value).split(/\s+/).filter(Boolean);
  const shingles = new Set();
  for (let index = 0; index <= words.length - 3; index += 1) {
    shingles.add(words.slice(index, index + 3).join(' '));
  }
  return shingles;
};

const similarity = (left, right) => {
  const leftSet = wordShingles(left);
  const rightSet = wordShingles(right);
  if (!leftSet.size || !rightSet.size) return 0;
  let shared = 0;
  for (const item of leftSet) if (rightSet.has(item)) shared += 1;
  return shared / (leftSet.size + rightSet.size - shared);
};

const truncateMeta = (value, maxLength) => {
  const clean = cleanText(value);
  if (clean.length <= maxLength) return clean;
  const clipped = clean.slice(0, maxLength - 3).trimEnd();
  const lastSpace = clipped.lastIndexOf(' ');
  return `${(lastSpace > 40 ? clipped.slice(0, lastSpace) : clipped).trimEnd()}...`;
};

const previousTitle = (product) => truncateMeta(`${product.name} | Buy Online at BrajMart`, 120);
const previousMetaDescription = (product) => {
  const source = cleanText(product.metaDescription || product.description || `Explore ${product.name} in BrajMart's ${product.category || 'devotional products'} collection.`);
  return truncateMeta(`Buy ${product.name} online at BrajMart. ${source} Check current price, options and availability before ordering.`, 180);
};

const canonicalize = (value) => {
  try {
    const url = new URL(value, siteUrl);
    return `${url.origin}${url.pathname.replace(/\/$/, '') || '/'}`;
  } catch {
    return '';
  }
};

const distinctiveNameSuffix = (product, peers) => {
  const names = [product, ...peers].map((item) => cleanText(item.name));
  if (names.length < 2) return '';
  const shortest = Math.min(...names.map((name) => name.length));
  let prefix = 0;
  while (prefix < shortest && names.every((name) => name[prefix] === names[0][prefix])) prefix += 1;
  const suffixes = names.map((name) => name.slice(prefix).replace(/^[\s–—:|/-]+/, '').trim());
  const numberWords = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10' };
  const normalizeVariant = (value) => value.toLowerCase()
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (word) => numberWords[word])
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const normalizedSuffixes = suffixes.map(normalizeVariant);
  return suffixes.every(Boolean) && new Set(normalizedSuffixes).size === suffixes.length ? suffixes[0] : '';
};

const variantDescription = (label) => {
  if (!label) return '';
  return /^\d+(?:[.,]\d+)?\s*(?:kg|kgs|g|gm|gms|gram|grams|ml|l|lt|ltr|litre|litres|liter|liters)$/i.test(label)
    ? `Pack size listed: ${label}.`
    : `Variant listed: ${label}.`;
};

const productFolders = (await fs.readdir(productDir, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();
if (!productFolders.length) throw new Error(`No prerendered product folders found in ${productDir}`);

const productsBySlug = new Map();
for (const slug of productFolders) {
  const html = await fs.readFile(path.join(productDir, slug, 'index.html'), 'utf8');
  const marker = 'window.__BRAJMART_INITIAL_DATA__=';
  const start = html.indexOf(marker);
  const end = html.indexOf(';</script>', start);
  if (start < 0 || end < 0) throw new Error(`Missing prerender catalog data in /product/${slug}`);
  const initialData = JSON.parse(html.slice(start + marker.length, end));
  const product = (initialData.products || []).find((item) => item.slug === slug);
  if (!product) throw new Error(`Product ${slug} is missing from prerender catalog data`);
  productsBySlug.set(slug, product);
}

const products = [...productsBySlug.values()];
const verificationRows = parseCsv(await fs.readFile(verificationFile, 'utf8'));
const verificationByRoute = new Map(verificationRows.map((row) => [row.route, row]));
const descGroups = groupBy(products, (product) => normalizeText(product.description));
const metaGroups = groupBy(products, (product) => cleanText(product.metaDescription));
const duplicateDescriptionPeers = new Map();
const duplicateMetaPeers = new Map();
for (const group of descGroups.values()) {
  if (group.length < 2) continue;
  for (const product of group) duplicateDescriptionPeers.set(product.slug, group.filter((item) => item.id !== product.id));
}
for (const group of metaGroups.values()) {
  if (group.length < 2) continue;
  for (const product of group) duplicateMetaPeers.set(product.slug, group.filter((item) => item.id !== product.id));
}

const nearDuplicatePeers = new Map(products.map((product) => [product.slug, []]));
for (let leftIndex = 0; leftIndex < products.length; leftIndex += 1) {
  const left = products[leftIndex];
  for (let rightIndex = leftIndex + 1; rightIndex < products.length; rightIndex += 1) {
    const right = products[rightIndex];
    if (normalizeText(left.description) === normalizeText(right.description)) continue;
    const score = similarity(left.description, right.description);
    if (score >= 0.85) {
      nearDuplicatePeers.get(left.slug).push({ product: right, score });
      nearDuplicatePeers.get(right.slug).push({ product: left, score });
    }
  }
}

const productRouteSet = new Set(productFolders.map((slug) => `/product/${slug}`));
const categoryRouteSet = new Set();
const categoryDir = path.join(dist, 'category');
const walkHtml = async (directory, relative = '') => {
  let entries = [];
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const childRelative = path.posix.join(relative, entry.name);
    const childPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await walkHtml(childPath, childRelative);
    else if (entry.name === 'index.html') categoryRouteSet.add(`/category/${relative.replaceAll(path.sep, '/')}`);
  }
};
await walkHtml(categoryDir);

const detailedRows = [];
for (const slug of productFolders) {
  const product = productsBySlug.get(slug);
  const route = `/product/${slug}`;
  const html = await fs.readFile(path.join(productDir, slug, 'index.html'), 'utf8');
  const titleTag = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
  const title = cleanText(titleTag);
  const descriptionTag = readMeta(html, 'description');
  const metaDescription = attribute(descriptionTag, 'content');
  const canonicalTag = readTags(html, 'link').find((tag) => attribute(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical')) || '';
  const canonical = attribute(canonicalTag, 'href');
  const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) => cleanText(match[1]));
  const jsonLd = readJsonLd(html).flatMap(flattenJsonLd);
  const productSchemas = jsonLd.filter((schema) => (Array.isArray(schema['@type']) ? schema['@type'] : [schema['@type']]).includes('Product'));
  const productSchema = productSchemas[0];
  const offer = productSchema?.offers && !Array.isArray(productSchema.offers) ? productSchema.offers : null;
  const schemaImages = (Array.isArray(productSchema?.image) ? productSchema.image : [productSchema?.image]).filter(Boolean);
  const bodyHtml = html.slice(Math.max(0, html.indexOf('</head>') + 7));
  const imageTags = readTags(bodyHtml, 'img');
  const mainImage = imageTags.find((tag) => cleanText(attribute(tag, 'alt')) === cleanText(product.name)) || '';
  const mainImageSrc = attribute(mainImage, 'src');
  const mainImageUrl = (() => { try { return new URL(mainImageSrc, siteUrl); } catch { return null; } })();
  const schemaImageMatch = mainImageUrl && schemaImages.some((value) => {
    try { return new URL(value, siteUrl).pathname === mainImageUrl.pathname; } catch { return false; }
  });
  const imageWidth = attribute(mainImage, 'width');
  const imageHeight = attribute(mainImage, 'height');
  const imageLoading = attribute(mainImage, 'loading');
  const imagePriority = attribute(mainImage, 'fetchpriority') || attribute(mainImage, 'fetchPriority');
  const anchorTags = readTags(bodyHtml, 'a');
  const hrefs = anchorTags.map((tag) => attribute(tag, 'href')).filter(Boolean);
  const productLinks = [...new Set(hrefs.filter((href) => /^\/product\/[^/?#]+\/?(?:[?#].*)?$/.test(href)).map((href) => canonicalize(href)))];
  const categoryLinks = [...new Set(hrefs.filter((href) => /^\/category\/[^?#]+/.test(href)).map((href) => canonicalize(href)))];
  const brokenProductLinks = productLinks.filter((href) => !productRouteSet.has(new URL(href, siteUrl).pathname.replace(/\/$/, '')));
  const brokenCategoryLinks = categoryLinks.filter((href) => !categoryRouteSet.has(new URL(href, siteUrl).pathname.replace(/\/$/, '')));
  const verification = verificationByRoute.get(route);
  const exactDescriptionPeers = duplicateDescriptionPeers.get(slug) || [];
  const exactMetaPeers = duplicateMetaPeers.get(slug) || [];
  const nearPeers = nearDuplicatePeers.get(slug) || [];
  const variants = exactDescriptionPeers.length
    ? exactDescriptionPeers
    : exactMetaPeers;
  const variantLabel = variants.length ? distinctiveNameSuffix(product, variants) : '';
  const variantDetail = variantDescription(variantLabel);
  const technicalIssues = [];

  if (!title || title.length > 120) technicalIssues.push('Title missing or exceeds 120 characters');
  if (!metaDescription) technicalIssues.push('Meta description missing');
  if (canonicalize(canonical) !== canonicalize(`${siteUrl}${route}`)) technicalIssues.push('Canonical does not match product URL');
  if (headings.length !== 1 || headings[0] !== cleanText(product.name)) technicalIssues.push('H1 missing, duplicated, or different from catalog name');
  if (productSchemas.length !== 1) technicalIssues.push(`Product JSON-LD count ${productSchemas.length}`);
  if (!productSchema || !Number.isFinite(Number(offer?.price)) || Number(offer?.price) <= 0 || offer?.priceCurrency !== 'INR') technicalIssues.push('Product Offer missing a valid positive INR price');
  if (!['https://schema.org/InStock', 'https://schema.org/OutOfStock', 'https://schema.org/PreOrder', 'https://schema.org/BackOrder'].includes(offer?.availability)) technicalIssues.push('Product Offer availability missing or invalid');
  if (!mainImage || !mainImageSrc || !schemaImageMatch || !mainImageUrl || !['http:', 'https:'].includes(mainImageUrl.protocol)) technicalIssues.push('Main product image, alt, URL, or schema image mismatch');
  if (brokenProductLinks.length) technicalIssues.push(`${brokenProductLinks.length} broken product links`);
  if (brokenCategoryLinks.length) technicalIssues.push(`${brokenCategoryLinks.length} broken category links`);

  const imageStatus = mainImage && schemaImageMatch
    ? `URL, Product schema path, and alt match; ${imageLoading || 'loading mode missing'}; ${imageWidth || '?'}×${imageHeight || '?'} intrinsic; remote load and visual content not fetched`
    : 'Image mismatch or missing; review required';
  const schemaStatus = technicalIssues.some((issue) => /Product JSON-LD|Offer|availability|schema image/i.test(issue))
    ? `Review required: ${technicalIssues.filter((issue) => /Product JSON-LD|Offer|availability|schema image/i.test(issue)).join('; ')}`
    : 'Product JSON-LD and INR Offer pass local structure checks; stock and price are build snapshot values';
  const internalStatus = `${categoryLinks.length} category link(s), ${productLinks.length} product link(s) in prerender; ${brokenCategoryLinks.length + brokenProductLinks.length} broken product/category targets`;
  const duplicateStatus = exactDescriptionPeers.length
    ? `Exact description duplicate with: ${exactDescriptionPeers.map((peer) => `${peer.name} (${peer.slug})`).join(' | ')}${variantDetail ? `; page adds ${variantDetail}` : '; no distinct product attribute can be derived safely; owner copy review required'}`
    : nearPeers.length
    ? `Near-duplicate candidate(s), 3-word shingle Jaccard ≥0.85: ${nearPeers.map(({ product: peer, score }) => `${peer.name} (${peer.slug}, ${score.toFixed(2)})`).join(' | ')}`
    : 'No exact duplicate or high-similarity candidate found in the local description scan';
  const metaStatus = exactMetaPeers.length
    ? `Repeated catalog meta description made unique with ${variantDetail || `the exact product name ${product.name}`}; ${metaDescription.length} characters`
    : exactDescriptionPeers.length && !variantDetail
    ? `Unique catalog meta description retained; exact product name appended because the repeated body copy has no distinct catalog-name attribute; ${metaDescription.length} characters`
    : `Unique catalog meta description retained; ${metaDescription.length} characters`;
  const descriptionStatus = exactDescriptionPeers.length
    ? variantDetail
      ? `Catalog description retained; added catalog-name-derived variant line: ${variantDetail}`
      : 'Catalog description retained; duplicate copy is not differentiated because the names do not establish a distinct product attribute'
    : 'Catalog description retained; no unverified product claims added';
  const verificationRequirements = [
    verification ? `${verification['review reason']}${verification['claim evidence'] ? `; evidence terms: ${verification['claim evidence']}` : ''}` : 'No heuristic queue flag; catalog facts and remote image content still require primary-source confirmation',
    exactDescriptionPeers.length && !variantDetail ? 'Exact duplicate description has no distinct catalog-name attribute; owner review required' : '',
  ].filter(Boolean).join('; ');
  const hasOwnerReview = Boolean(verification || (exactDescriptionPeers.length && !variantDetail));
  const completion = technicalIssues.length
    ? 'Blocked by insufficient information or technical issue'
    : hasOwnerReview
    ? 'Owner verification required'
    : 'Partially optimized — local fields checked; remote image and catalog fact confirmation pending';

  detailedRows.push({
    product,
    route,
    title,
    metaDescription,
    canonical,
    productSchema,
    offer,
    headings,
    imageStatus,
    schemaStatus,
    internalStatus,
    duplicateStatus,
    metaStatus,
    descriptionStatus,
    verificationRequirements,
    completion,
    technicalIssues,
    hasOwnerReview,
    exactDescriptionPeers,
    exactMetaPeers,
    nearPeers,
  });
}

const titleGroups = groupBy(detailedRows, (row) => row.title);
const metaDescriptionGroups = groupBy(detailedRows, (row) => row.metaDescription);
const duplicateTitles = [...titleGroups.values()].filter((group) => group.length > 1);
const duplicateMetaDescriptions = [...metaDescriptionGroups.values()].filter((group) => group.length > 1);
const slugify = (value) => cleanText(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

const keywordRows = detailedRows.map((row) => {
  const { product } = row;
  const name = cleanText(product.name);
  const category = cleanText(product.category);
  const subcategory = cleanText(product.subcategory);
  const distinctKeywords = (values) => [...new Set(values.map(cleanText).filter(Boolean).map((value) => value.toLowerCase()))];
  return {
    'Product ID': product.id,
    'Product URL': `${siteUrl}${row.route}`,
    'Product name': product.name,
    'Primary keyword (intent estimate)': name,
    'Secondary keywords (intent estimates)': distinctKeywords([
      `${name} online`,
      category ? `${name} ${category}` : '',
      subcategory && slugify(name).includes(slugify(subcategory)) ? '' : (subcategory ? `${name} ${subcategory}` : ''),
    ]).join(' | '),
    'Long-tail keywords (intent estimates)': distinctKeywords([
      `buy ${name} online`,
      `shop ${name} online`,
      `${name} price and availability`,
    ]).join(' | '),
    'Search intent': 'Transactional / commercial; estimated from the exact product listing and purchase controls',
    'Customer purchase intent': 'Find this named catalog item, review the listing details and current displayed price/availability, then decide whether to purchase',
    'Research basis': 'Catalog name and taxonomy only; estimated terms, not verified query data',
    'Search volume / competition': 'Not measured; no keyword-volume or competition tool data available',
  };
});

const auditRows = detailedRows.map((row) => ({
  'Product ID': row.product.id,
  'Product URL': `${siteUrl}${row.route}`,
  'Product name': row.product.name,
  'Primary keyword': row.product.name,
  'Secondary keywords': keywordRows.find((item) => item['Product ID'] === row.product.id)?.['Secondary keywords (intent estimates)'] || '',
  'Previous title': previousTitle(row.product),
  'New title': row.title,
  'Previous meta description': previousMetaDescription(row.product),
  'New meta description': row.metaDescription,
  'Meta description status': row.metaStatus,
  'Description status': row.descriptionStatus,
  'Duplicate content status': row.duplicateStatus,
  'Image SEO status': row.imageStatus,
  'Schema status': row.schemaStatus,
  'Canonical status': canonicalize(row.canonical) === canonicalize(`${siteUrl}${row.route}`) ? 'Self-canonical matches product route' : 'Canonical review required',
  'Internal linking status': row.internalStatus,
  'Verification requirements': row.verificationRequirements,
  'Completion status': row.completion,
  'Technical issues': row.technicalIssues.join(' | '),
}));

const keywordHeaders = Object.keys(keywordRows[0] || {});
const auditHeaders = Object.keys(auditRows[0] || {});
await fs.writeFile(path.join(docs, 'seo-product-keyword-map.csv'), toCsv(keywordHeaders, keywordRows), 'utf8');
await fs.writeFile(path.join(docs, 'seo-product-optimization-audit.csv'), toCsv(auditHeaders, auditRows), 'utf8');

const allDescriptions = products.map((product) => String(product.description || ''));
const descriptionLengths = allDescriptions.map((value) => cleanText(value).length).sort((a, b) => a - b);
const medianDescriptionLength = descriptionLengths[Math.floor(descriptionLengths.length / 2)] || 0;
const titleLengths = detailedRows.map((row) => row.title.length).sort((a, b) => a - b);
const previousTitleLengths = detailedRows.map((row) => previousTitle(row.product).length).sort((a, b) => a - b);
const metaLengths = detailedRows.map((row) => row.metaDescription.length).sort((a, b) => a - b);
const previousMetaLengths = detailedRows.map((row) => previousMetaDescription(row.product).length).sort((a, b) => a - b);
const exactDescriptionGroups = [...descGroups.values()].filter((group) => group.length > 1);
const nearPairCount = detailedRows.reduce((sum, row) => sum + row.nearPeers.length, 0) / 2;
const ownerRows = detailedRows.filter((row) => row.hasOwnerReview);
const blockedRows = detailedRows.filter((row) => row.technicalIssues.length);
const inStockCount = detailedRows.filter((row) => row.offer?.availability === 'https://schema.org/InStock').length;
const outOfStockCount = detailedRows.filter((row) => row.offer?.availability === 'https://schema.org/OutOfStock').length;

console.log(JSON.stringify({
  products: detailedRows.length,
  ownerVerificationRows: ownerRows.length,
  fullyOptimized: detailedRows.filter((row) => row.completion.startsWith('Fully')).length,
  partiallyOptimized: detailedRows.filter((row) => row.completion.startsWith('Partially')).length,
  blocked: blockedRows.length,
  duplicateTitleGroups: duplicateTitles.length,
  duplicateMetaDescriptionGroups: duplicateMetaDescriptions.length,
  exactDescriptionDuplicateGroups: exactDescriptionGroups.map((group) => group.map((product) => product.slug)),
  nearDuplicatePairsAt085: nearPairCount,
  titleLength: {
    previous: {
      min: previousTitleLengths[0],
      median: previousTitleLengths[Math.floor(previousTitleLengths.length / 2)],
      max: previousTitleLengths.at(-1),
      over70: detailedRows.filter((row) => previousTitle(row.product).length > 70).length,
    },
    new: { min: titleLengths[0], median: titleLengths[Math.floor(titleLengths.length / 2)], max: titleLengths.at(-1), over70: detailedRows.filter((row) => row.title.length > 70).length },
  },
  metaDescriptionLength: {
    previous: { min: previousMetaLengths[0], median: previousMetaLengths[Math.floor(previousMetaLengths.length / 2)], max: previousMetaLengths.at(-1) },
    new: { min: metaLengths[0], median: metaLengths[Math.floor(metaLengths.length / 2)], max: metaLengths.at(-1) },
  },
  listingDescriptionLength: { min: descriptionLengths[0], median: medianDescriptionLength, max: descriptionLengths.at(-1), under80: allDescriptions.filter((value) => cleanText(value).length < 80).length },
  offerAvailabilitySnapshot: { inStock: inStockCount, outOfStock: outOfStockCount },
  generated: ['docs/seo-product-keyword-map.csv', 'docs/seo-product-optimization-audit.csv'],
}, null, 2));
