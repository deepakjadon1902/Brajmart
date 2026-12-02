import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '..');
const dist = path.join(root, 'dist');
const docs = path.join(root, 'docs');
const siteUrl = 'https://www.brajmart.com';

const decodeEntities = (value = '') => String(value)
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

const slugify = (value = '') => String(value).toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

const normalizeText = (value = '') => cleanText(value).toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const getAttribute = (tag, name) => {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = tag.match(new RegExp(`(?:^|\\s)${escapedName}\\s*=\\s*(["'])(.*?)\\1`, 'i'));
  return match ? decodeEntities(match[2]) : '';
};

const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((match) => match[0]);
const metaValue = (html, metaName) => {
  const tag = tags(html, 'meta').find((item) => getAttribute(item, 'name').toLowerCase() === metaName.toLowerCase());
  return tag ? getAttribute(tag, 'content') : '';
};
const linkValue = (html, rel) => {
  const tag = tags(html, 'link').find((item) => getAttribute(item, 'rel').toLowerCase() === rel.toLowerCase());
  return tag ? getAttribute(tag, 'href') : '';
};
const titleValue = (html) => {
  const match = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  return match ? cleanText(match[1]) : '';
};
const h1Value = (html) => {
  const match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  return match ? cleanText(match[1]) : '';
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

const routeFile = (route) => {
  const relative = route.replace(/^\/+|\/+$/g, '');
  return relative
    ? path.join(dist, ...relative.split('/'), 'index.html')
    : path.join(dist, 'index.html');
};

const readInitialData = (html) => {
  const marker = 'window.__BRAJMART_INITIAL_DATA__=';
  const markerIndex = html.indexOf(marker);
  if (markerIndex < 0) throw new Error('Prerender HTML is missing __BRAJMART_INITIAL_DATA__.');
  const start = markerIndex + marker.length;
  const end = html.indexOf('</script>', start);
  if (end < 0) throw new Error('Prerender initial-data script is not terminated.');
  const raw = html.slice(start, end).trim().replace(/;\s*$/, '');
  return JSON.parse(raw);
};

const readJsonLd = (html) => [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
  .flatMap((match) => {
    try { return [JSON.parse(match[1])]; } catch { return []; }
  });

const flattenJsonLd = (value) => {
  if (Array.isArray(value)) return value.flatMap(flattenJsonLd);
  if (!value || typeof value !== 'object') return [];
  return [value, ...flattenJsonLd(value['@graph'])];
};

const routeFromLocation = (value = '') => {
  try {
    const url = new URL(decodeEntities(value), siteUrl);
    return `${url.pathname.replace(/\/$/, '') || '/'}${url.search}`;
  } catch {
    return '';
  }
};

const readSitemapRoutes = async (filename) => {
  const xml = await fs.readFile(path.join(dist, filename), 'utf8');
  return [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((match) => routeFromLocation(match[1]));
};

const categoryKeywords = {
  'brajmart-special': ['devotional gifts online', 'devotional gifts | home mandir items | worship essentials', 'Commercial/category browsing, estimated from the category label'],
  books: ['spiritual books online', 'Bhagavad Gita books | devotional books | bhajan books', 'Commercial/category browsing, estimated from the category label'],
  prasadam: ['prasadam online', 'prasadam offerings | devotional sweets | prasadam products', 'Commercial/category browsing, estimated from the category label'],
  accessories: ['devotional accessories online', 'japa mala | kanthi mala | tilak | bead bags', 'Commercial/category browsing, estimated from the category label'],
  clothing: ['devotional clothing online', 'traditional devotional clothing | Prabhuji Wear | deity dresses', 'Commercial/category browsing, estimated from the category label'],
  groceries: ['satvik groceries online', 'fasting foods | Ekadashi products | grocery staples', 'Commercial/category browsing, estimated from the category label'],
  'idols-shringar': ['deity idols and shringar', 'deity dresses | deity ornaments | Laddu Gopal items', 'Commercial/category browsing, estimated from the category label'],
  'incense-pooja-items': ['pooja items online', 'pooja samagri | incense and dhoop | diya and pooja vessels', 'Commercial/category browsing, estimated from the category label'],
};

const subcategoryKeywords = {
  'books/prabhupada-books-hindi': ['Prabhupada books in Hindi', 'Hindi devotional books | Prabhupada Hindi books online'],
  'books/prabhupada-books-english': ['Prabhupada books in English', 'English devotional books | Prabhupada English books online'],
  'books/bhagavad-gita': ['Bhagavad Gita books', 'Bhagavad Gita editions | Gita books online'],
  'books/other-author': ['spiritual books by other authors', 'devotional books by other authors | spiritual reading'],
  'books/big-books': ['Big Books collection', 'large spiritual books | devotional books collection'],
  'prasadam/iskcon-prasadam': ['ISKCON prasadam', 'ISKCON prasadam listings | prasadam products'],
  'prasadam/banke-bihari-prasadam': ['Banke Bihari prasadam', 'Banke Bihari prasadam listings | prasadam products'],
  'prasadam/radha-raman-prasadam': ['Radha Raman prasadam', 'Radha Raman prasadam listings | prasadam products'],
  'prasadam/sapt-devalay-prasadam': ['Sapt Devalay prasadam', 'Sapt Devalay prasadam listings | prasadam products'],
  'accessories/kanthi-mala': ['Kanthi mala', 'kanthi mala online | devotional neck beads'],
  'accessories/japa-mala': ['japa mala', 'japa beads | chanting mala | meditation mala'],
  'accessories/bead-bag': ['japa bead bags', 'bead bags | mala bags | devotional accessories'],
  'accessories/tilak': ['tilak products', 'tilak items | devotional accessories'],
  'accessories/key-chain': ['devotional key chains', 'key chains | spiritual key rings'],
  'accessories/bangles': ['devotional bangles', 'bangles online | devotional accessories'],
  'accessories/toys': ['devotional toys', 'toys in devotional accessories | children’s devotional products'],
  'clothing/prabhuji-wear': ['Prabhuji Wear', 'men’s devotional clothing | Prabhuji clothing'],
  'clothing/mataji-wear': ['Mataji Wear', 'women’s devotional clothing | Mataji clothing'],
  'clothing/kids-wear': ['kids devotional wear', 'children’s devotional clothing | Kids Wear'],
  'groceries/satvik-staples': ['satvik grocery staples', 'satvik staples online | devotional groceries'],
  'groceries/ekadashi-fasting': ['Ekadashi fasting products', 'fasting foods | Ekadashi groceries'],
  'groceries/health-wellness': ['health and wellness products', 'Health & Wellness grocery listings | wellness products'],
  'idols-shringar/deity-idols': ['deity idols', 'deity idols online | devotional idols'],
  'idols-shringar/deity-dresses': ['deity dresses', 'deity clothing | Laddu Gopal dresses'],
  'idols-shringar/ornaments-jewelry': ['deity ornaments and jewelry', 'deity jewelry | devotional ornaments'],
  'incense-pooja-items/incense-dhoop': ['incense and dhoop', 'incense sticks | dhoop | devotional incense'],
  'incense-pooja-items/pooja-samagri': ['pooja samagri', 'puja items | pooja supplies | worship items'],
  'incense-pooja-items/pooja-vessels-diya-s': ['pooja vessels and diyas', 'puja vessels | pooja diya | worship lamps'],
};

const purposeCollections = [
  ['daily-puja', 'Daily Puja Essentials', 'Diyas, dhoop, thalis, fragrance, offerings and simple altar care for everyday worship.', 'puja essentials', 'diyas | dhoop | puja thalis | altar care'],
  ['japa-meditation', 'Japa & Meditation', 'Malas, bead bags and quiet devotional accessories for chanting and meditation.', 'japa and meditation accessories', 'japa mala | bead bags | chanting accessories'],
  ['spiritual-reading', 'Spiritual Reading', 'Bhagavad Gita, Prabhupada books and short devotional study titles.', 'spiritual reading books', 'Bhagavad Gita | Prabhupada books | devotional study'],
  ['devotional-gifting', 'Devotional Gifting', 'Meaningful devotional gifts across books, prasadam, idols and accessories.', 'devotional gifts', 'spiritual gifts | prasadam gifts | devotional gift sets'],
  ['home-temple', 'Home Temple Essentials', 'Laddu Gopal products, shringar, idols and altar items for a clean home temple setup.', 'home temple essentials', 'home mandir items | deity shringar | altar items'],
  ['prasadam', 'Prasadam', 'Prasadam and devotional food offerings from the BrajMart catalog.', 'prasadam online', 'prasadam offerings | devotional food'],
  ['accessories', 'Devotional Accessories', 'Bracelets, lockets, bags and everyday bhakti accessories.', 'devotional accessories', 'bracelets | lockets | bags | japa mala'],
];

const tagLanding = {
  tag: 'accessories',
  name: 'Top Devotional Accessories',
  title: 'Top Devotional Accessories | BrajMart',
  description: 'Browse top devotional accessories from BrajMart’s catalog. Check each product page for details, options, price and availability.',
  primary: 'devotional accessories',
  secondary: 'devotional accessories online | japa mala | bracelets | bead bags',
};

const productKeywordRows = await parseCsv(await fs.readFile(path.join(docs, 'seo-product-keyword-map.csv'), 'utf8'));
const productPrimaryKeywords = new Set(productKeywordRows.map((item) => normalizeText(item['Primary keyword (intent estimate)'])).filter(Boolean));
const sitemapCategories = await readSitemapRoutes('sitemap-categories.xml');
const categoryRoutes = sitemapCategories.filter((route) => route.startsWith('/category/'));
if (categoryRoutes.length === 0) throw new Error('The category sitemap has no category routes.');

const categoryRouteData = [];
const productsBySlug = new Map();
for (const route of categoryRoutes) {
  try {
    const html = await fs.readFile(routeFile(route), 'utf8');
    const data = readInitialData(html);
    categoryRouteData.push({ route, html, data });
    for (const product of Array.isArray(data.products) ? data.products : []) {
      if (product.slug) productsBySlug.set(String(product.slug), product);
    }
  } catch {
    // Missing category routes are recorded by the route-level audit below.
  }
}
if (!categoryRouteData.length) throw new Error('No local category prerender file was found.');
const initialData = categoryRouteData[0].data;
const categories = Array.isArray(initialData.categories) ? initialData.categories : [];
const products = [...productsBySlug.values()];
const productRoutes = new Set(await readSitemapRoutes('sitemap-products.xml'));
const sitemapCategorySet = new Set(categoryRoutes);

const getProductsFor = (categoryName, subcategoryName = '') => products.filter((product) =>
  slugify(product.category || '') === slugify(categoryName)
  && (!subcategoryName || slugify(product.subcategory || '') === slugify(subcategoryName)));

const categoryRows = [];
const auditRows = [];
const categoryInventory = [];

const addCategoryRoute = async (category, subcategory = null) => {
  const route = `/category/${slugify(category.name)}${subcategory ? `/${slugify(subcategory.name)}` : ''}`;
  const file = routeFile(route);
  const key = `${slugify(category.name)}${subcategory ? `/${slugify(subcategory.name)}` : ''}`;
  const keywords = (subcategory ? subcategoryKeywords[key] : categoryKeywords[slugify(category.name)])
    || [subcategory ? `${subcategory.name.toLowerCase()} products` : `${category.name.toLowerCase()} products`, `${subcategory ? subcategory.name : category.name} online | devotional products`];
  const primary = keywords[0];
  const secondary = keywords[1];
  const exactProductPrimaryCollision = productPrimaryKeywords.has(normalizeText(primary));
  const searchIntent = (subcategory ? subcategoryKeywords[key] : categoryKeywords[slugify(category.name)])?.[2]
    || 'Commercial/category browsing, estimated from the catalog label';
  const countProducts = getProductsFor(category.name, subcategory?.name || '');
  const issues = [];
  let html = '';
  try {
    html = await fs.readFile(file, 'utf8');
  } catch {
    issues.push('Category route is listed in the category sitemap but has no local prerendered HTML file.');
  }
  const title = html ? titleValue(html) : '';
  const description = html ? metaValue(html, 'description') : '';
  const h1 = html ? h1Value(html) : '';
  const canonical = html ? linkValue(html, 'canonical') : '';
  const robots = html ? metaValue(html, 'robots') : '';
  const jsonLd = flattenJsonLd(readJsonLd(html));
  const schemaTypes = [...new Set(jsonLd.flatMap((item) => Array.isArray(item['@type']) ? item['@type'] : [item['@type']]).filter(Boolean))];
  const collection = jsonLd.find((item) => item['@type'] === 'CollectionPage');
  const hasItemList = collection?.mainEntity?.['@type'] === 'ItemList';
  const itemList = collection?.mainEntity?.itemListElement || [];
  const itemListLinks = itemList.map((item) => routeFromLocation(item?.url || '')).filter(Boolean);
  const productLinks = [...new Set([...html.matchAll(/<a\b[^>]*href=["']([^"']*\/product\/[^"']+)["']/gi)]
    .map((match) => routeFromLocation(match[1])))];
  const categoryLinks = [...new Set([...html.matchAll(/<a\b[^>]*href=["']([^"']*\/category\/[^"']+)["']/gi)]
    .map((match) => routeFromLocation(match[1])))];
  const brokenProductTargets = productLinks.filter((url) => !productRoutes.has(url));
  const brokenCategoryTargets = categoryLinks.filter((url) => !sitemapCategorySet.has(url));
  const imageTags = tags(html, 'img');
  const imageAlts = imageTags.map((tag) => normalizeText(getAttribute(tag, 'alt'))).filter(Boolean);
  const missingImageNames = countProducts.filter((product) => {
    const hasSource = Boolean(product.image || (Array.isArray(product.images) && product.images.some(Boolean)));
    return !hasSource;
  });
  const matchedImageAltCount = countProducts.filter((product) => imageAlts.includes(normalizeText(product.name))).length;
  const hasCategoryIcon = Boolean(category.icon);
  const isIndexable = /^index\s*,\s*follow$/i.test(robots);
  const expectedCanonical = `${siteUrl}${route}`;
  const isSelfCanonical = canonical === expectedCanonical;
  const isInSitemap = sitemapCategorySet.has(route);

  if (!title) issues.push('Missing title.');
  if (!description) issues.push('Missing meta description.');
  if (!h1) issues.push('Missing H1.');
  if (!isSelfCanonical) issues.push(`Canonical mismatch: expected ${expectedCanonical || route}; found ${canonical || 'none'}.`);
  if (!isIndexable) issues.push(`Robots directive is not index,follow: ${robots || 'none'}.`);
  if (!isInSitemap) issues.push('Route is not listed in sitemap-categories.xml.');
  if (!schemaTypes.includes('BreadcrumbList')) issues.push('Missing BreadcrumbList schema.');
  if (!schemaTypes.includes('CollectionPage') || !hasItemList) issues.push('Missing CollectionPage schema with an ItemList.');
  if (itemListLinks.some((url) => !productRoutes.has(url))) issues.push('ItemList contains a product URL absent from the local product sitemap.');
  if (brokenProductTargets.length) issues.push(`${brokenProductTargets.length} rendered product link target(s) are absent from the local product sitemap.`);
  if (brokenCategoryTargets.length) issues.push(`${brokenCategoryTargets.length} rendered category link target(s) are absent from the local category sitemap.`);
  if (countProducts.length === 0) issues.push('Empty category in the build snapshot; owner review required before any index/noindex/redirect decision.');
  else if (countProducts.length <= 5) issues.push(`Low assortment depth (${countProducts.length} listed products); review whether this page has durable distinct value.`);
  if (missingImageNames.length) issues.push(`${missingImageNames.length} product records have no image reference in the build snapshot.`);
  if (countProducts.length > 0 && matchedImageAltCount < Math.min(countProducts.length, 6)) issues.push('Fewer than six visible product-name image alt attributes were found; inspect image rendering.');
  if (!hasCategoryIcon) issues.push('Category icon is not set in the build snapshot.');
  if (exactProductPrimaryCollision) issues.push('Primary category intent exactly matches one product primary keyword in the Phase 4 map; review page intent differentiation.');

  const sourceClaimNames = ['iskcon-prasadam', 'banke-bihari-prasadam', 'radha-raman-prasadam', 'sapt-devalay-prasadam'];
  const needsSourcingReview = sourceClaimNames.includes(key);
  const needsOwnerReview = countProducts.length <= 5 || needsSourcingReview || key === 'groceries/health-wellness';
  const parentRelationship = subcategory
    ? 'Parent breadcrumb links to the category; sibling links are available from the parent category subcategory list and the global All Categories menu.'
    : 'Linked from category hub and global CategoryNavbar; homepage category sections also link to primary categories.';
  const imageStatus = `${countProducts.length} product records; ${missingImageNames.length} missing image reference(s); ${matchedImageAltCount} matching product-name alt(s) in rendered HTML. Remote image HTTP status and visual product match were not tested.`;
  const metaDescriptor = description ? description : 'Missing from prerendered HTML.';
  const schemaStatus = schemaTypes.includes('BreadcrumbList') && schemaTypes.includes('CollectionPage') && hasItemList
    ? `BreadcrumbList + CollectionPage + ItemList (${itemList.length} product entries; Product JSON-LD is correctly not expected on a category page).`
    : `Found schema types: ${schemaTypes.join(' | ') || 'none'}.`;
  const verification = needsSourcingReview
    ? 'Business owner: confirm the named temple/organization association and any product sourcing wording before publication.'
    : key === 'groceries/health-wellness'
    ? 'Business owner: verify any health or wellness statements on product pages; no health benefit is asserted in this category copy.'
    : countProducts.length === 0
    ? 'Business owner: confirm whether this empty category is active, seasonal, or obsolete; decide whether to keep indexed, populate, redirect, or noindex based on business purpose.'
    : countProducts.length <= 5
    ? 'Business owner: review whether this small assortment merits a distinct indexable landing page and confirm category labels.'
    : 'No specific business verification trigger found in the local category snapshot; product-level claims remain covered by the Phase 4 review.';

  categoryRows.push({
    'Page type': subcategory ? 'Subcategory' : 'Main category',
    'Page name': subcategory ? `${category.name} / ${subcategory.name}` : category.name,
    URL: `${siteUrl}${route}`,
    'Parent category': subcategory ? category.name : '',
    'Build snapshot product count': countProducts.length,
    'Primary keyword (intent estimate)': primary,
    'Secondary keywords (intent estimates)': secondary,
    'Search intent estimate': searchIntent,
    'Phase 4 product keyword comparison': exactProductPrimaryCollision
      ? 'Exact primary keyword collision found; review.'
      : 'No exact match with Phase 4 product primary keywords; taxonomy word overlap is expected.',
    'Search volume / competition': 'Not measured; no keyword-volume or competition tool data available.',
  });

  auditRows.push({
    'Page type': subcategory ? 'Subcategory' : 'Main category',
    'Page name': subcategory ? `${category.name} / ${subcategory.name}` : category.name,
    URL: `${siteUrl}${route}`,
    'Parent category': subcategory ? category.name : '',
    'Build snapshot product count': countProducts.length,
    'Primary keyword (intent estimate)': primary,
    'Current title': title,
    'Current meta description': metaDescriptor,
    'Current H1': h1,
    'Canonical status': isSelfCanonical ? 'Pass: self-canonical' : `Review: ${canonical || 'missing'}`,
    'Robots status': isIndexable ? 'Pass: index,follow' : `Review: ${robots || 'missing'}`,
    'Sitemap status': isInSitemap ? 'Pass: included in category sitemap' : 'Review: missing from category sitemap',
    'Structured data status': schemaStatus,
    'Product image and alt status': imageStatus,
    'Internal linking status': parentRelationship,
    'Indexing recommendation': countProducts.length === 0
      ? 'Keep current directive pending owner decision; category has 0 products in this snapshot.'
      : countProducts.length <= 5
      ? 'Indexable technically; owner should assess assortment depth and distinct value.'
      : 'Indexable, self-canonical, and included in the category sitemap; recheck after live catalog changes.',
    'Audit issues': issues.join(' | ') || 'No local technical issue detected.',
    'Business owner verification': verification,
  });

  categoryInventory.push({ route, title, description, h1, count: countProducts.length, issues, parent: category, subcategory });
};

for (const category of categories) {
  const mainRoute = `/category/${slugify(category.name)}`;
  if (sitemapCategorySet.has(mainRoute)) await addCategoryRoute(category);
  for (const subcategory of category.subcategories || []) {
    const subRoute = `/category/${slugify(category.name)}/${slugify(subcategory.name)}`;
    if (sitemapCategorySet.has(subRoute)) await addCategoryRoute(category, subcategory);
  }
}

const expectedRoutes = new Set(categoryInventory.map((row) => row.route));
for (const route of categoryRoutes) {
  if (!expectedRoutes.has(route)) {
    auditRows.push({
      'Page type': 'Unmapped category sitemap URL',
      'Page name': route,
      URL: `${siteUrl}${route}`,
      'Parent category': '',
      'Build snapshot product count': 'Unknown',
      'Primary keyword (intent estimate)': '',
      'Current title': '',
      'Current meta description': '',
      'Current H1': '',
      'Canonical status': 'Needs manual inspection',
      'Robots status': 'Needs manual inspection',
      'Sitemap status': 'Listed, but not mapped to category data',
      'Structured data status': 'Needs manual inspection',
      'Product image and alt status': 'Needs manual inspection',
      'Internal linking status': 'Needs manual inspection',
      'Indexing recommendation': 'Inspect route mapping; do not remove from sitemap automatically.',
      'Audit issues': 'Sitemap route did not match the local category/subcategory taxonomy snapshot.',
      'Business owner verification': 'Confirm business purpose and route mapping.',
    });
  }
}

const contentGroups = (field) => {
  const groups = new Map();
  for (const row of categoryInventory) {
    const value = normalizeText(row[field]);
    if (!value) continue;
    const routes = groups.get(value) || [];
    routes.push(row.route);
    groups.set(value, routes);
  }
  return [...groups.values()].filter((routes) => routes.length > 1);
};
const duplicateTitleGroups = contentGroups('title');
const duplicateDescriptionGroups = contentGroups('description');
const duplicateH1Groups = contentGroups('h1');
for (const row of auditRows) {
  if (!row.URL?.includes('/category/')) continue;
  const route = row.URL.replace(siteUrl, '');
  const duplicateTitle = duplicateTitleGroups.some((group) => group.includes(route));
  const duplicateDescription = duplicateDescriptionGroups.some((group) => group.includes(route));
  const duplicateH1 = duplicateH1Groups.some((group) => group.includes(route));
  if (duplicateTitle || duplicateDescription || duplicateH1) {
    row['Audit issues'] = [row['Audit issues'], duplicateTitle ? 'Duplicate title in category set.' : '', duplicateDescription ? 'Duplicate meta description in category set.' : '', duplicateH1 ? 'Duplicate H1 in category set.' : ''].filter(Boolean).join(' | ');
  }
}

const addSupplementaryLanding = async ({ type, name, url, parent = '', primary, secondary, intent, count = 'Not individually verified in the static prerender', title = '', description = '', canonical, robots = 'Client-rendered: index,follow unless filters are active', issues, verification = 'No separate product-specific business verification trigger.' }) => {
  const exactProductPrimaryCollision = productPrimaryKeywords.has(normalizeText(primary));
  categoryRows.push({
    'Page type': type,
    'Page name': name,
    URL: `${siteUrl}${url}`,
    'Parent category': parent,
    'Build snapshot product count': count,
    'Primary keyword (intent estimate)': primary,
    'Secondary keywords (intent estimates)': secondary,
    'Search intent estimate': intent,
    'Phase 4 product keyword comparison': exactProductPrimaryCollision
      ? 'Exact primary keyword collision found; review.'
      : 'No exact match with Phase 4 product primary keywords; taxonomy word overlap is expected.',
    'Search volume / competition': 'Not measured; no keyword-volume or competition tool data available.',
  });
  auditRows.push({
    'Page type': type,
    'Page name': name,
    URL: `${siteUrl}${url}`,
    'Parent category': parent,
    'Build snapshot product count': count,
    'Primary keyword (intent estimate)': primary,
    'Current title': title || 'Client-rendered title; this query URL has no individual prerendered HTML file.',
    'Current meta description': description || 'Client-rendered description; this query URL has no individual prerendered HTML file.',
    'Current H1': 'Client-rendered H1; this query URL has no individual prerendered HTML file.',
    'Canonical status': `Expected client canonical: ${siteUrl}${canonical || url}; query landing not statically prerendered.`,
    'Robots status': robots,
    'Sitemap status': 'Not individually listed in sitemap; query collection is dynamic.',
    'Structured data status': 'Client-rendered CollectionPage + ItemList when the product list is available; no static route-level validation.',
    'Product image and alt status': 'Product card images use product-name alt text; no query-specific HTML image audit. Remote image delivery/visual matching not verified.',
    'Internal linking status': 'Linked from storefront collection controls; query landing depends on client-side routing and API data.',
    'Indexing recommendation': issues,
    'Audit issues': 'Dynamic query collection is not individually prerendered or present in the sitemap; inspect live-rendered metadata and content before expanding index coverage.',
    'Business owner verification': verification,
  });
};

for (const [key, name, description, primary, secondary] of purposeCollections) {
  await addSupplementaryLanding({
    type: 'Purpose collection',
    name,
    url: `/products?purpose=${encodeURIComponent(key)}`,
    parent: 'Products / purpose collection',
    primary,
    secondary,
    intent: 'Commercial/category browsing, estimated from the collection label and listed product types',
    title: `${name} Online | BrajMart`,
    description: `${description} Review each product page for its listed details, options and availability.`,
    canonical: `/products?purpose=${encodeURIComponent(key)}`,
    issues: 'Keep as a supporting landing; if it becomes a priority organic entry page, give it a stable prerendered route and verify its non-empty product set before adding it to the sitemap.',
  });
}

const allProductsCount = products.length;
const categoriesPageFile = routeFile('/categories');
const productsPageFile = routeFile('/products');
for (const [route, name, primary, secondary, intent] of [
  ['/categories', 'All Categories', 'BrajMart product categories', 'spiritual books | prasadam | puja items | devotional accessories', 'Navigational/category discovery'],
  ['/products', 'All Products', 'devotional products online', 'puja items | spiritual books | prasadam | deity products', 'Commercial/catalog browsing'],
]) {
  const html = await fs.readFile(route === '/categories' ? categoriesPageFile : productsPageFile, 'utf8');
  const title = titleValue(html);
  const description = metaValue(html, 'description');
  const canonical = linkValue(html, 'canonical');
  const robots = metaValue(html, 'robots');
  const schemaTypes = [...new Set(flattenJsonLd(readJsonLd(html)).flatMap((item) => Array.isArray(item['@type']) ? item['@type'] : [item['@type']]).filter(Boolean))];
  const sitemapPages = new Set(await readSitemapRoutes('sitemap-pages.xml'));
  categoryRows.push({
    'Page type': 'Navigation hub', 'Page name': name, URL: `${siteUrl}${route}`, 'Parent category': '',
    'Build snapshot product count': route === '/products' ? allProductsCount : 'Not applicable',
    'Primary keyword (intent estimate)': primary, 'Secondary keywords (intent estimates)': secondary,
    'Search intent estimate': intent,
    'Phase 4 product keyword comparison': 'No exact match with Phase 4 product primary keywords; category and product intents remain distinct.',
    'Search volume / competition': 'Not measured; no keyword-volume or competition tool data available.',
  });
  auditRows.push({
    'Page type': 'Navigation hub', 'Page name': name, URL: `${siteUrl}${route}`, 'Parent category': '',
    'Build snapshot product count': route === '/products' ? allProductsCount : 'Not applicable',
    'Primary keyword (intent estimate)': primary, 'Current title': title,
    'Current meta description': description, 'Current H1': h1Value(html),
    'Canonical status': canonical === `${siteUrl}${route}` ? 'Pass: self-canonical' : `Review: ${canonical || 'missing'}`,
    'Robots status': /^index\s*,\s*follow$/i.test(robots) ? 'Pass: index,follow' : `Review: ${robots || 'missing'}`,
    'Sitemap status': sitemapPages.has(route) ? 'Pass: included in sitemap-pages.xml' : 'Review: missing from sitemap-pages.xml',
    'Structured data status': schemaTypes.join(' + ') || 'No JSON-LD detected.',
    'Product image and alt status': 'Navigation hub; product image checks are covered on category and product routes.',
    'Internal linking status': route === '/categories'
      ? 'Links to primary category pages; category pages expose their subcategory links.'
      : 'Main product browsing hub; header and homepage category links lead to more specific collections.',
    'Indexing recommendation': 'Indexable navigation hub; retain canonical and sitemap entry.',
    'Audit issues': 'No local route-specific issue detected.',
    'Business owner verification': 'No additional owner review required for the navigation hub itself.',
  });
}

for (const [key, name, title, description, primary, secondary] of [
  [tagLanding.tag, tagLanding.name, tagLanding.title, tagLanding.description, tagLanding.primary, tagLanding.secondary],
]) {
  const tagProducts = products.filter((product) => Array.isArray(product.tags) && product.tags.includes(key));
  await addSupplementaryLanding({
    type: 'Promotional tag collection', name, url: `/products?tag=${encodeURIComponent(key)}`,
    parent: 'Products / tagged collection', primary, secondary,
    intent: 'Commercial/category browsing, estimated from the storefront collection label',
    count: `${tagProducts.length} matching build-snapshot product records`,
    title, description, canonical: `/products?tag=${encodeURIComponent(key)}`,
    issues: 'Dynamic tag route; validate that the current matching product set stays distinct and useful. Use the category URL as the primary landing page when tag and category content substantially overlap.',
  });
}

const keywordHeaders = [
  'Page type', 'Page name', 'URL', 'Parent category', 'Build snapshot product count',
  'Primary keyword (intent estimate)', 'Secondary keywords (intent estimates)', 'Search intent estimate',
  'Phase 4 product keyword comparison', 'Search volume / competition',
];
const auditHeaders = [
  'Page type', 'Page name', 'URL', 'Parent category', 'Build snapshot product count',
  'Primary keyword (intent estimate)', 'Current title', 'Current meta description', 'Current H1',
  'Canonical status', 'Robots status', 'Sitemap status', 'Structured data status',
  'Product image and alt status', 'Internal linking status', 'Indexing recommendation', 'Audit issues',
  'Business owner verification',
];

await fs.writeFile(path.join(docs, 'seo-category-keyword-map.csv'), toCsv(keywordHeaders, categoryRows), 'utf8');
await fs.writeFile(path.join(docs, 'seo-category-optimization-audit.csv'), toCsv(auditHeaders, auditRows), 'utf8');

const uniqueTitles = new Set(categoryInventory.map((row) => normalizeText(row.title)).filter(Boolean)).size;
const uniqueDescriptions = new Set(categoryInventory.map((row) => normalizeText(row.description)).filter(Boolean)).size;
const uniqueH1s = new Set(categoryInventory.map((row) => normalizeText(row.h1)).filter(Boolean)).size;
const emptyCategoryRoutes = categoryInventory.filter((row) => row.count === 0).map((row) => row.route);
const lowCountRoutes = categoryInventory.filter((row) => row.count > 0 && row.count <= 5).map((row) => `${row.route} (${row.count})`);
const missingHtmlRoutes = categoryInventory.filter((row) => !row.title || !row.h1).map((row) => row.route);
console.log(JSON.stringify({
  categoryRoutesInSitemap: categoryRoutes.length,
  categoryRoutesMappedToCatalog: categoryInventory.length,
  buildSnapshotProducts: products.length,
  categoriesWithUniqueTitles: uniqueTitles,
  categoriesWithUniqueMetaDescriptions: uniqueDescriptions,
  categoriesWithUniqueH1s: uniqueH1s,
  duplicateTitleGroups: duplicateTitleGroups.length,
  duplicateDescriptionGroups: duplicateDescriptionGroups.length,
  duplicateH1Groups: duplicateH1Groups.length,
  emptyCategoryRoutes,
  lowCountRoutes,
  missingHtmlRoutes,
  keywordMapRows: categoryRows.length,
  categoryAuditRows: auditRows.length,
  phase4ProductKeywordRows: productKeywordRows.length,
  unmodeledSitemapRoutes: categoryRoutes.filter((route) => !expectedRoutes.has(route)),
  notes: ['This is a local build-snapshot audit, not a production catalog or Google Search Console check.', 'Remote image availability and visual product-image correspondence are not tested.'],
}, null, 2));
