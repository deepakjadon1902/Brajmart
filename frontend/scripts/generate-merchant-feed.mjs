import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const distDir = path.join(root, 'dist');
const productsDir = path.join(distDir, 'product');
const docsDir = path.join(root, 'docs');
const siteUrl = 'https://www.brajmart.com';
const outputFile = path.join(distDir, 'merchant-center-feed.xml');
const auditFile = path.join(docsDir, 'seo-product-feed-audit.csv');

const decodeHtml = (value = '') => String(value)
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&#(\d+);/g, (_, number) => String.fromCodePoint(Number(number)))
  .replace(/&#x([\da-f]+);/gi, (_, number) => String.fromCodePoint(parseInt(number, 16)));

const textContent = (value = '') => decodeHtml(value.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const attr = (tag, name) => {
  const found = tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return found ? decodeHtml(found[2]) : '';
};
const readTags = (html, tagName) => [...html.matchAll(new RegExp(`<${tagName}\\b[^>]*>`, 'gi'))].map((match) => match[0]);
const xmlEscape = (value) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;');
const csvCell = (value) => {
  const cell = String(value ?? '').replace(/\s+/g, ' ').trim();
  const safeCell = /^[=+@-]/.test(cell) ? "'" + cell : cell;
  return `"${safeCell.replaceAll('"', '""')}"`;
};
const clean = (value) => String(value ?? '').trim();
const absoluteHttpsUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
};
const canonicalPath = (value) => {
  try {
    const url = new URL(value, siteUrl);
    return `${url.origin}${url.pathname.replace(/\/$/, '') || '/'}`;
  } catch {
    return '';
  }
};
const imageKey = (value) => {
  try {
    const url = new URL(value, siteUrl);
    return `${url.hostname.toLowerCase()}${url.pathname}`;
  } catch {
    return '';
  }
};
const hasSupportedImageExtension = (value) => /\.(?:jpe?g|png|gif|webp|bmp|tiff?)(?:$)/i.test(new URL(value).pathname);
const isValidGtin = (value) => {
  if (!/^\d+$/.test(value) || ![8, 12, 13, 14].includes(value.length)) return false;
  const digits = value.split('').map(Number);
  const checkDigit = digits.pop();
  let sum = 0;
  let multiplier = 3;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    sum += digits[index] * multiplier;
    multiplier = multiplier === 3 ? 1 : 3;
  }
  return (10 - (sum % 10)) % 10 === checkDigit;
};

const flattenSchemas = (value) => {
  if (Array.isArray(value)) return value.flatMap(flattenSchemas);
  if (!value || typeof value !== 'object') return [];
  return [value, ...(Array.isArray(value['@graph']) ? value['@graph'].flatMap(flattenSchemas) : [])];
};

const readPage = async (slug) => {
  const file = path.join(productsDir, slug, 'index.html');
  const html = await fs.readFile(file, 'utf8');
  const schemaNodes = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .flatMap((match) => {
      try { return flattenSchemas(JSON.parse(match[1])); } catch { return []; }
    });
  const initialDataMatch = html.match(/window\.__BRAJMART_INITIAL_DATA__=(\{[\s\S]*?\});<\/script>/);
  let product = null;
  if (initialDataMatch) {
    try {
      const data = JSON.parse(initialDataMatch[1]);
      product = (data.products || []).find((item) => clean(item.slug) === slug) || null;
    } catch {
      // The structured data and canonical checks below still report missing source data.
    }
  }
  const canonicalTag = readTags(html, 'link').find((tag) => attr(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical')) || '';
  const productSchema = schemaNodes.find((node) => node['@type'] === 'Product') || null;
  const availability = productSchema?.offers?.availability === 'https://schema.org/InStock'
    ? 'in_stock'
    : productSchema?.offers?.availability === 'https://schema.org/OutOfStock' ? 'out_of_stock' : '';
  const visibleProductImage = readTags(html.slice(Math.max(0, html.indexOf('<body'))), 'img')
    .find((tag) => attr(tag, 'alt').trim() === clean(productSchema?.name)) || '';
  const visibleImageUrl = attr(visibleProductImage, 'src');
  const schemaImages = (Array.isArray(productSchema?.image) ? productSchema.image : [productSchema?.image]).map(absoluteHttpsUrl).filter(Boolean);
  const imageMatchesVisible = Boolean(visibleProductImage && schemaImages.some((imageUrl) => imageKey(imageUrl) === imageKey(visibleImageUrl)));
  return {
    slug,
    html,
    product,
    productSchema,
    canonical: attr(canonicalTag, 'href'),
    offer: productSchema?.offers || null,
    availability,
    imageMatchesVisible,
  };
};

const attributeValue = (product, names) => {
  const direct = names.map((name) => product?.[name]).find((value) => clean(value));
  if (direct !== undefined) return clean(direct);
  const normalized = new Set(names.map((name) => name.toLowerCase().replace(/[^a-z]/g, '')));
  const attribute = (Array.isArray(product?.attributes) ? product.attributes : []).find((item) =>
    normalized.has(clean(item?.name).toLowerCase().replace(/[^a-z]/g, ''))
    || normalized.has(clean(item?.slug).toLowerCase().replace(/[^a-z]/g, '')),
  );
  const values = Array.isArray(attribute?.terms) ? attribute.terms : [];
  return values.length === 1 ? clean(values[0]) : '';
};

const categoryFor = (product) => {
  const category = clean(product?.category);
  const subcategory = clean(product?.subcategory);
  const title = clean(product?.name);
  const context = `${category} ${subcategory} ${title}`.toLowerCase();
  if (/\b(?:japa|kanthi|prayer)\s*mala\b|\bprayer beads\b/.test(context)) {
    return { id: '3923', path: 'Religious & Ceremonial > Religious Items > Prayer Beads' };
  }
  if (/\bincense\s*(?:holder|stand|burner)\b/.test(context)) {
    return { id: '4741', path: 'Home & Garden > Decor > Home Fragrance Accessories > Incense Holders' };
  }
  if (/\b(?:agarbatti|dhoop|incense sticks?|incense cones?)\b/.test(context)) {
    return { id: '3686', path: 'Home & Garden > Decor > Home Fragrances > Incense' };
  }
  if (/\b(?:books?|spiritual books?)\b/.test(`${category} ${subcategory}`.toLowerCase())) {
    return { id: '784', path: 'Media > Books' };
  }
  if (/\b(?:idols?|deity shringar|puja items?)\b/.test(`${category} ${subcategory}`.toLowerCase())) {
    return { id: '97', path: 'Religious & Ceremonial > Religious Items' };
  }
  return { id: '', path: '' };
};

const hasSelectableVariants = (product) => {
  const multipleSizeChoices = (product?.sizes || []).length > 1;
  const multipleSizePrices = (product?.sizePricing || []).length > 1;
  const multiplePiecePrices = (product?.piecePricing || []).length > 1;
  const explicitVariantPrices = (product?.variantPricing || []).length > 0;
  const multipleAttributeTerms = (product?.attributes || []).some((attribute) => (attribute?.terms || []).length > 1);
  const multipleColorImages = (product?.colorVariants || []).length > 1;
  return multipleSizeChoices || multipleSizePrices || multiplePiecePrices || explicitVariantPrices || multipleAttributeTerms || multipleColorImages;
};

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const loadOverrides = async (slugs) => {
  const overridePath = process.argv[2] ? path.resolve(process.cwd(), process.argv[2]) : '';
  if (!overridePath) return new Map();
  const parsed = JSON.parse(await fs.readFile(overridePath, 'utf8'));
  if (!isRecord(parsed) || !isRecord(parsed.products)) {
    throw new Error('Override file must contain a products object keyed by public product slug.');
  }
  const products = new Map();
  for (const [slug, row] of Object.entries(parsed.products)) {
    if (!slugs.has(slug) || !isRecord(row)) throw new Error(`Invalid Merchant Center review for slug "${slug}".`);
    const suppliedFields = Object.keys(row);
    const textFields = ['condition', 'brand', 'gtin', 'mpn', 'reference'];
    if (suppliedFields.some((key) => ![...textFields, 'identifierExists', 'claimReview'].includes(key))
      || textFields.some((field) => Object.hasOwn(row, field) && (typeof row[field] !== 'string' || !row[field].trim()))
      || (Object.hasOwn(row, 'identifierExists') && typeof row.identifierExists !== 'boolean')) {
      throw new Error(`Invalid attribute in Merchant Center review for "${slug}".`);
    }
    if (!row.reference && suppliedFields.some((field) => field !== 'claimReview')) {
      throw new Error(`The Merchant Center review for "${slug}" requires a source reference.`);
    }
    if (Object.hasOwn(row, 'claimReview') && (!isRecord(row.claimReview)
      || typeof row.claimReview.reference !== 'string' || !row.claimReview.reference.trim()
      || typeof row.claimReview.contentSha256 !== 'string' || !/^[0-9a-f]{64}$/.test(row.claimReview.contentSha256))) {
      throw new Error(`Invalid copy review in Merchant Center review for "${slug}".`);
    }
    products.set(slug, row);
  }
  return products;
};

const requiredHeaders = [
  'Product ID', 'Product URL', 'Title', 'Price', 'Currency', 'Availability', 'Image status',
  'Brand status', 'GTIN status', 'MPN status', 'Google category', 'Required field completeness',
  'Feed eligibility', 'Verification notes',
];

const folders = (await fs.readdir(productsDir, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort((a, b) => a.localeCompare(b));
if (!folders.length) throw new Error(`No prerendered product pages found in ${productsDir}; run npm run build first.`);

const productSitemap = await fs.readFile(path.join(distDir, 'sitemap-products.xml'), 'utf8');
const sitemapUrls = new Set([...productSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => canonicalPath(decodeHtml(match[1]))));
const overrides = await loadOverrides(new Set(folders));
const rows = [];
for (const slug of folders) {
  const page = await readPage(slug);
  const { product, productSchema, offer } = page;
  const overlay = overrides.get(slug) || {};
  const notes = [];
  const completenessIssues = [];
  const canonical = page.canonical;
  const expectedUrl = `${siteUrl}/product/${slug}`;
  const link = canonicalPath(canonical) === expectedUrl && sitemapUrls.has(expectedUrl) ? canonical : '';
  const title = clean(product?.name || productSchema?.name);
  const description = clean(productSchema?.description || product?.description);
  const imageList = (Array.isArray(productSchema?.image) ? productSchema.image : [productSchema?.image]).map(absoluteHttpsUrl).filter(Boolean);
  const image = imageList[0] || '';
  const priceAmount = Number(offer?.price);
  const price = Number.isFinite(priceAmount) && priceAmount > 0 ? priceAmount.toFixed(2) : '';
  const currency = clean(offer?.priceCurrency);
  const availability = page.availability;
  const condition = clean(overlay.condition || product?.condition).toLowerCase();
  const brand = attributeValue(product, ['brand']);
  const verifiedBrand = brand || clean(overlay.brand);
  const gtin = attributeValue(product, ['gtin', 'gtin13', 'gtin12', 'gtin14', 'ean', 'upc']);
  const verifiedGtin = gtin || clean(overlay.gtin);
  const mpn = attributeValue(product, ['mpn', 'manufacturerPartNumber']);
  const verifiedMpn = mpn || clean(overlay.mpn);
  const identifierExists = typeof overlay.identifierExists === 'boolean'
    ? overlay.identifierExists
    : typeof product?.identifierExists === 'boolean' ? product.identifierExists : null;
  const category = categoryFor(product);
  const variants = hasSelectableVariants(product);
  // Use the same catalog identity as storefront Pixel and GA4 ecommerce events.
  const id = clean(product?.id);
  const claimPattern = /\b(?:authentic(?:ity)?|genuine|original|pure|organic|certified|blessed|hand[ -]?made|handcrafted|natural|chemical[ -]?free|alcohol[ -]?free|temple[ -]?(?:sourced|authenticated|made)|made in (?:vrindavan|mathura)|sourced (?:from|directly)|iskcon|ayurvedic|health(?:y| benefits?)?|wellness|antioxidant|supports? (?:heart|immune|health|wellness)|boosts? (?:immunity|health|wellness)|relieves? (?:pain|stress|symptoms)|cures? (?:illness|disease)|heals? (?:wounds|skin)|brings? (?:positive energy|peace|prosperity)|promotes? (?:peace|prosperity|wellness))\b|\b100\s*%/gi;
  const contentClaims = [...new Set([...`${title}. ${description}`.matchAll(claimPattern)].map((match) => match[0].toLowerCase()))];
  const copyHash = contentClaims.length
    ? createHash('sha256').update(JSON.stringify([title, description])).digest('hex')
    : '';
  const claimsApproved = copyHash !== '' && overlay.claimReview?.contentSha256 === copyHash;

  if (!product) notes.push('Catalog record not embedded in this prerender; owner must refresh the local build data.');
  if (!product) completenessIssues.push('catalog record missing from prerendered route data');
  if (!/^[A-Za-z0-9_-]{1,50}$/.test(id)) completenessIssues.push('stable catalog product ID missing or invalid');
  if (!link) completenessIssues.push('canonical product URL missing from matching product sitemap');
  if (!title) completenessIssues.push('title missing');
  if (!description) completenessIssues.push('description missing');
  if (!image) completenessIssues.push('valid HTTPS product image missing');
  if (image && !hasSupportedImageExtension(image)) completenessIssues.push('image format is not identifiable as a Google-supported image extension');
  if (!price) completenessIssues.push('valid positive price missing');
  if (currency !== 'INR') completenessIssues.push(`unsupported or missing currency (${currency || 'unset'})`);
  if (!availability) completenessIssues.push('valid stock availability missing');
  if (!page.imageMatchesVisible) completenessIssues.push('visible product image/alt text does not match Product schema image');
  if (!['new', 'used', 'refurbished'].includes(condition)) completenessIssues.push('condition needs business-owner verification');
  if (verifiedGtin && !isValidGtin(verifiedGtin)) completenessIssues.push('GTIN is not a valid 8/12/13/14 digit identifier with checksum');
  if (verifiedMpn && clean(product?.sku).toLowerCase() === verifiedMpn.toLowerCase()) completenessIssues.push('MPN matches SKU; verify it is a manufacturer part number rather than a copied SKU');
  if (identifierExists === false && (verifiedGtin || verifiedMpn)) completenessIssues.push('identifier_exists=no conflicts with a provided GTIN or MPN');
  if (!(verifiedGtin && verifiedBrand) && !(verifiedMpn && verifiedBrand) && identifierExists !== false) {
    completenessIssues.push('brand plus GTIN/MPN, or owner-verified identifier_exists=no, needs verification');
  }
  if (variants) completenessIssues.push('selectable variants need distinct identifiers and directly selectable URLs');
  if (contentClaims.length && !claimsApproved) {
    completenessIssues.push(`product claims require owner verification: ${contentClaims.join(', ')}`);
  }
  if (!productSchema) completenessIssues.push('Product JSON-LD missing');
  if (!product?.sku && productSchema?.sku) notes.push('Schema SKU has no matching catalog SKU; remove it before feed use.');
  if (product?.sku && productSchema?.sku !== product.sku) notes.push('Schema SKU differs from the catalog SKU.');
  if (!category.id) notes.push('Google category left blank because the current hierarchy does not support a defensible match.');
  if (!product?.condition && !overlay.condition) notes.push('Condition is absent from the catalog; no condition was assumed.');
  if (!verifiedBrand) notes.push('No product-level brand source is available.');
  if (!verifiedGtin) notes.push('GTIN/UPC/EAN is missing; do not infer it from the product ID or SKU.');
  if (!verifiedMpn) notes.push('MPN is missing; do not copy the SKU into MPN.');
  if (image) notes.push('Image host availability and actual file dimensions were not checked over the network.');
  if (variants) notes.push('Do not submit as one grouped offer until each purchasable variant has verified data and a selectable URL.');
  if (description.length > 0 && description.length < 80) notes.push(`Description is short (${description.length} characters); owner should add only verified product details.`);
  if (copyHash) {
    notes.push(`Copy SHA-256: ${copyHash}`);
    if (!claimsApproved) notes.push(overlay.claimReview ? 'Reviewed copy changed; review the current title and description.' : 'Verify flagged product copy against business records.');
  }
  if (!imageList.length) notes.push('Product image could not be checked for remote availability or visually verified.');

  const rowEligible = completenessIssues.length === 0;
  const feedId = id;
  const feedItem = rowEligible ? {
    id: feedId,
    title,
    description,
    link,
    image,
    additionalImages: imageList.slice(1),
    availability,
    price: `${price} ${currency}`,
    condition,
    brand: verifiedBrand,
    gtin: verifiedGtin,
    mpn: verifiedMpn,
    identifierExists,
    googleCategory: category.id,
    productType: [clean(product?.category), clean(product?.subcategory)].filter(Boolean).join(' > '),
  } : null;
  rows.push({
    slug,
    feedId,
    sku: clean(product?.sku),
    skuIsUnique: product?.skuIsUnique === true,
    contentClaims,
    claimsApproved,
    title,
    description,
    link,
    image,
    imageStatus: image && page.imageMatchesVisible ? 'Visible image, alt text and schema URL match; remote fetch/visual inspection not performed' : 'Missing, invalid or inconsistent',
    availability,
    price,
    currency,
    condition,
    brand: verifiedBrand,
    gtin: verifiedGtin,
    mpn: verifiedMpn,
    category,
    variants,
    completenessIssues,
    notes,
    eligible: rowEligible,
    feedItem,
  });
}

const descriptionGroups = new Map();
for (const row of rows.filter((item) => item.description)) {
  const key = row.description.toLowerCase().replace(/\s+/g, ' ').trim();
  descriptionGroups.set(key, [...(descriptionGroups.get(key) || []), row.slug]);
}
const duplicateDescriptions = [...descriptionGroups.entries()].filter(([, slugs]) => slugs.length > 1);
for (const row of rows.filter((item) => duplicateDescriptions.some(([, slugs]) => slugs.includes(item.slug)))) {
  row.notes.push('Description duplicates another product route; owner should verify product-specific accuracy.');
}

const primaryImageGroups = new Map();
for (const row of rows.filter((item) => item.image)) {
  const key = imageKey(row.image);
  primaryImageGroups.set(key, [...(primaryImageGroups.get(key) || []), row.slug]);
}
const duplicatePrimaryImages = [...primaryImageGroups.entries()].filter(([, slugs]) => slugs.length > 1);
for (const row of rows.filter((item) => duplicatePrimaryImages.some(([key]) => key === imageKey(item.image)))) {
  row.notes.push('Primary image URL is shared by multiple product routes; owner should confirm each listing image is correct.');
}

const idGroups = new Map();
for (const row of rows.filter((item) => item.feedId)) {
  const key = row.feedId.toLowerCase();
  idGroups.set(key, [...(idGroups.get(key) || []), row.slug]);
}
const duplicateIds = [...idGroups.entries()].filter(([, slugs]) => slugs.length > 1);
if (duplicateIds.length) {
  for (const row of rows.filter((item) => duplicateIds.some(([id]) => id === item.feedId.toLowerCase()))) {
    row.eligible = false;
    row.feedItem = null;
    row.completenessIssues.push('duplicate Merchant Center ID');
    row.notes.push('Assign and verify a stable unique feed ID before submission.');
  }
}
const feedLinkGroups = new Map();
for (const row of rows.filter((item) => item.link)) {
  feedLinkGroups.set(row.link, [...(feedLinkGroups.get(row.link) || []), row.slug]);
}
const duplicateLinks = [...feedLinkGroups.entries()].filter(([, slugs]) => slugs.length > 1);
for (const row of rows.filter((item) => duplicateLinks.some(([url]) => url === item.link))) {
  row.eligible = false;
  row.feedItem = null;
  row.completenessIssues.push('duplicate product URL');
  row.notes.push('Each feed item must use a unique canonical product URL.');
}
const skuGroups = new Map();
for (const row of rows.filter((item) => item.sku)) {
  const key = row.sku.toLowerCase();
  skuGroups.set(key, [...(skuGroups.get(key) || []), row.slug]);
}
const duplicateSkus = [...skuGroups.entries()].filter(([, slugs]) => slugs.length > 1);
for (const row of rows.filter((item) => duplicateSkus.some(([sku]) => sku === item.sku.toLowerCase()))) {
  row.notes.push(`Catalog SKU '${row.sku}' appears on multiple product routes; owner should confirm its intended scope.`);
}

const feedItems = rows.filter((row) => row.eligible && row.feedItem).map((row) => row.feedItem);
const itemsXml = feedItems.map((item) => {
  const elements = [
    ['g:id', item.id], ['g:title', item.title], ['g:description', item.description], ['g:link', item.link],
    ['g:image_link', item.image], ...item.additionalImages.map((imageUrl) => ['g:additional_image_link', imageUrl]),
    ['g:availability', item.availability], ['g:price', item.price], ['g:condition', item.condition],
    ...(item.brand ? [['g:brand', item.brand]] : []), ...(item.gtin ? [['g:gtin', item.gtin]] : []),
    ...(item.mpn ? [['g:mpn', item.mpn]] : []),
    ...(item.identifierExists === false ? [['g:identifier_exists', 'no']] : []),
    ...(item.googleCategory ? [['g:google_product_category', item.googleCategory]] : []),
    ...(item.productType ? [['g:product_type', item.productType]] : []),
  ];
  return `    <item>\n${elements.map(([key, value]) => `      <${key}>${xmlEscape(value)}</${key}>`).join('\n')}\n    </item>`;
}).join('\n');
const feedXml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">\n  <channel>\n    <title>BrajMart product feed</title>\n    <link>${xmlEscape(siteUrl)}</link>\n    <description>Local Merchant Center feed generated from the prerendered public catalog.</description>${itemsXml ? `\n${itemsXml}` : ''}\n  </channel>\n</rss>\n`;

const feedChecks = [];
for (const item of feedItems) {
  const required = ['id', 'title', 'description', 'link', 'image', 'availability', 'price', 'condition'];
  const missing = required.filter((key) => !clean(item[key]));
  if (missing.length) feedChecks.push(`${item.id}: missing ${missing.join(', ')}`);
  if (!['in_stock', 'out_of_stock', 'preorder', 'backorder'].includes(item.availability)) feedChecks.push(`${item.id}: invalid availability`);
  if (item.googleCategory && !/^\d+$/.test(item.googleCategory)) feedChecks.push(`${item.id}: invalid Google taxonomy ID`);
  if (!absoluteHttpsUrl(item.link) || canonicalPath(item.link) !== item.link) feedChecks.push(`${item.id}: invalid/noncanonical product URL`);
  if (!absoluteHttpsUrl(item.image)) feedChecks.push(`${item.id}: invalid image URL`);
}
if (feedChecks.length) throw new Error(`Generated feed validation failed:\n${feedChecks.join('\n')}`);

const auditCsv = [
  requiredHeaders.map(csvCell).join(','),
  ...rows.map((row) => [
    row.feedId,
    row.link || `${siteUrl}/product/${row.slug}`,
    row.title,
    row.price,
    row.currency,
    row.availability,
    row.imageStatus,
    row.brand ? 'Available; verify source' : 'Missing; owner verification required',
    row.gtin ? 'Available; validate checksum/source' : 'Missing; owner verification required',
    row.mpn ? 'Available; verify manufacturer source' : 'Missing; owner verification required',
    row.category.id ? `${row.category.id} — ${row.category.path}` : '',
    row.completenessIssues.length ? `Incomplete: ${row.completenessIssues.join('; ')}` : 'Complete',
    row.eligible ? 'Yes' : 'No',
    [...row.notes, ...(row.completenessIssues.length ? row.completenessIssues : [])].join('; '),
  ].map(csvCell).join(',')),
].join('\n');

await fs.mkdir(docsDir, { recursive: true });
await fs.writeFile(auditFile, `${auditCsv}\n`, 'utf8');
if (feedItems.length) {
  await fs.writeFile(outputFile, feedXml, 'utf8');
} else {
  // Remove a previously generated feed so a later publish cannot pick up stale offers.
  await fs.rm(outputFile, { force: true });
}
console.log(JSON.stringify({
  productsAudited: rows.length,
  feedItems: feedItems.length,
  excludedProducts: rows.length - feedItems.length,
  productsWithSelectableVariants: rows.filter((row) => row.variants).length,
  googleCategoryAssigned: rows.filter((row) => row.category.id).length,
  productsWithCatalogSku: rows.filter((row) => row.sku).length,
  productsWithUniqueCatalogSku: rows.filter((row) => row.skuIsUnique).length,
  productsWithBrand: rows.filter((row) => row.brand).length,
  productsWithGtin: rows.filter((row) => row.gtin).length,
  productsWithMpn: rows.filter((row) => row.mpn).length,
  productsWithCondition: rows.filter((row) => row.condition).length,
  productsWithShortDescriptions: rows.filter((row) => row.description && row.description.length < 80).length,
  productsWithUnverifiedClaims: rows.filter((row) => row.contentClaims.length && !row.claimsApproved).length,
  productsWithReviewedClaims: rows.filter((row) => row.claimsApproved).length,
  productsWithDuplicateDescriptions: new Set(duplicateDescriptions.flatMap(([, slugs]) => slugs)).size,
  productsRequiringOwnerVerification: rows.filter((row) => !row.eligible).length,
  duplicateFeedIds: duplicateIds,
  duplicateCatalogSkus: duplicateSkus,
  duplicateProductLinks: duplicateLinks,
  duplicatePrimaryImageGroups: duplicatePrimaryImages,
  feedValidation: feedItems.length ? 'passed' : 'no_eligible_items',
  output: feedItems.length ? path.relative(root, outputFile) : null,
  audit: path.relative(root, auditFile),
}, null, 2));
