import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { slugify } from './catalog-validation.mjs';

const root = process.cwd();
const dist = path.join(root, 'dist');
const assert = (condition, message) => { if (!condition) throw new Error(message); };

for (const route of ['', 'about', 'help-center', 'privacy-policy']) {
  const file = route ? path.join(dist, route, 'index.html') : path.join(dist, 'index.html');
  const html = await fs.readFile(file, 'utf8');
  assert(!html.includes('<div id="root"></div>'), `${route || '/'} still has an empty root`);
  assert(/<h1\b/i.test(html), `${route || '/'} has no server-rendered H1`);
  assert(/rel="canonical"/i.test(html), `${route || '/'} has no canonical`);
  assert(/application\/ld\+json/i.test(html), `${route || '/'} has no JSON-LD`);
}

const readSitemapLocations = async (filename) => {
  const xml = await fs.readFile(path.join(dist, filename), 'utf8');
  return [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map((match) => new URL(match[1].replaceAll('&amp;', '&')));
};
const productLocations = await readSitemapLocations('sitemap-products.xml');
const productLocationSet = new Set(productLocations.map((url) => url.pathname.replace(/\/$/, '') || '/'));
const categoryLocations = await readSitemapLocations('sitemap-categories.xml');
assert(categoryLocations.length > 0, 'Category sitemap contains no catalog pages');
const catalogPage = await fs.readFile(path.join(dist, 'products', 'index.html'), 'utf8');
const catalog = JSON.parse(catalogPage.match(/window\.__BRAJMART_INITIAL_DATA__=(\{[\s\S]*?\});<\/script>/)?.[1] || '{}');
const knownCategoryPaths = new Set((catalog.categories || []).flatMap((category) => {
  const categoryPath = `/category/${slugify(category.name)}`;
  return [categoryPath, ...(category.subcategories || []).map((subcategory) => `${categoryPath}/${slugify(subcategory.name)}`)];
}));
const robotsTxt = await fs.readFile(path.join(dist, 'robots.txt'), 'utf8');
assert(robotsTxt.includes('Sitemap: https://www.brajmart.com/sitemap-index.xml'), 'robots.txt does not reference the current sitemap index');
assert(!/Disallow:\s*\/category(?:\/|\s|$)/im.test(robotsTxt), 'robots.txt blocks category landing pages');
const sitemapIndex = await fs.readFile(path.join(dist, 'sitemap-index.xml'), 'utf8');
for (const childSitemap of ['sitemap-products.xml', 'sitemap-categories.xml', 'sitemap-pages.xml', 'sitemap-blog.xml']) {
  assert(sitemapIndex.includes(`https://www.brajmart.com/${childSitemap}`), `sitemap-index.xml is missing ${childSitemap}`);
}
const categoryTitles = new Set();
const categoryDescriptions = new Set();
const categoryH1s = new Set();
for (const url of categoryLocations) {
  const route = url.pathname.replace(/\/$/, '');
  const html = await fs.readFile(path.join(dist, ...route.replace(/^\//, '').split('/'), 'index.html'), 'utf8');
  const h1Tag = (html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/i) || [])[0] || '';
  assert(h1Tag, `${route} has no server-rendered H1`);
  const h1 = h1Tag.replace(/<[^>]*>/g, '').trim();
  const title = (html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.replace(/<[^>]*>/g, '').trim() || '';
  const descriptionTag = (html.match(/<meta\b[^>]*name="description"[^>]*>/i) || [])[0] || '';
  const description = (descriptionTag.match(/\bcontent="([^"]*)"/i) || [])[1] || '';
  const canonicalTag = (html.match(/<link\b[^>]*rel="canonical"[^>]*>/i) || [])[0] || '';
  const canonical = (canonicalTag.match(/\bhref="([^"]*)"/i) || [])[1] || '';
  const robotsTag = (html.match(/<meta\b[^>]*name="robots"[^>]*>/i) || [])[0] || '';
  const robots = (robotsTag.match(/\bcontent="([^"]*)"/i) || [])[1] || '';
  assert(title, `${route} has no title`);
  assert(description, `${route} has no meta description`);
  assert(canonical === url.href, `${route} canonical does not match its sitemap URL`);
  assert(/^index,follow$/i.test(robots), `${route} has an unexpected robots directive: ${robots}`);
  assert(!categoryTitles.has(title), `${route} duplicates a category title`);
  assert(!categoryDescriptions.has(description), `${route} duplicates a category meta description`);
  assert(!categoryH1s.has(h1), `${route} duplicates a category H1`);
  categoryTitles.add(title);
  categoryDescriptions.add(description);
  categoryH1s.add(h1);
  assert([...html.matchAll(/<title\b/gi)].length === 1, `${route} has duplicate title elements`);
  assert([...html.matchAll(/<meta\b[^>]*name="description"/gi)].length === 1, `${route} has duplicate meta descriptions`);
  assert([...html.matchAll(/<link\b[^>]*rel="canonical"/gi)].length === 1, `${route} has duplicate canonical links`);
  assert([...html.matchAll(/<meta\b[^>]*name="robots"/gi)].length === 1, `${route} has duplicate robots directives`);

  const schemas = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
    .flatMap((match) => { try { return [JSON.parse(match[1])]; } catch { return []; } });
  const schemaTypes = schemas.flatMap((item) => Array.isArray(item['@type']) ? item['@type'] : [item['@type']]);
  const collection = schemas.find((item) => item['@type'] === 'CollectionPage');
  const initialDataMatch = html.match(/window\.__BRAJMART_INITIAL_DATA__=(\{[\s\S]*?\});<\/script>/);
  let routeProductCount = 0;
  try { routeProductCount = JSON.parse(initialDataMatch?.[1] || '{}').products?.length || 0; } catch { /* report through the markup assertions below */ }
  assert(schemaTypes.includes('BreadcrumbList'), `${route} has no BreadcrumbList schema`);
  assert(routeProductCount > 0, `${route} is empty but appears in the sitemap`);
  assert(collection?.mainEntity?.['@type'] === 'ItemList', `${route} has products but no CollectionPage ItemList schema`);
  assert((collection.mainEntity.itemListElement || []).length > 0, `${route} has products but an empty CollectionPage ItemList`);
  for (const item of collection.mainEntity.itemListElement || []) {
    const itemUrl = new URL(item.url);
    assert(productLocationSet.has(itemUrl.pathname.replace(/\/$/, '')), `${route} ItemList references an unknown product: ${item.url}`);
  }

  for (const match of html.matchAll(/<a\b[^>]*href="([^"]+)"/gi)) {
    const target = new URL(match[1].replaceAll('&amp;', '&'), url.origin);
    if (target.pathname.startsWith('/category/')) {
      assert(knownCategoryPaths.has(target.pathname.replace(/\/$/, '')), `${route} links to an unknown category: ${target.href}`);
    }
    if (target.pathname.startsWith('/product/')) {
      assert(productLocationSet.has(target.pathname.replace(/\/$/, '')), `${route} links to an unknown product: ${target.href}`);
    }
  }
}

const { render } = await import(`${pathToFileURL(path.join(root, 'dist-ssr/entry-server.js')).href}?verify=${Date.now()}`);
const product = {
  id: 'SKU-VERIFY-1', name: 'SEO Verification Prasadam', slug: 'seo-verification-prasadam',
  price: 199, originalPrice: 249, image: 'https://ik.imagekit.io/example/product.jpg', images: ['https://ik.imagekit.io/example/product.jpg'],
  category: 'Prasadam', subcategory: 'Temple Prasadam', description: 'Catalog details used to verify product schema rendering.',
  rating: 0, reviewCount: 0, hasApprovedReviews: false, skuIsUnique: true, inStock: true, tags: ['bestseller'],
};
const data = {
  products: [product, { ...product, id: 'SKU-VERIFY-2', sku: 'SKU-VERIFY-2', name: 'Related Prasadam', slug: 'related-prasadam' }],
  categories: [{ id: '1', name: 'Prasadam', icon: '', color: '', productCount: 1, subcategories: [{ id: '2', categoryId: '1', name: 'Temple Prasadam' }] }],
  blogs: [], heroSlides: [], settings: { storeName: 'Brajmart', currency: 'INR', freeShippingThreshold: 299, shippingFee: 49 },
  generatedAt: new Date().toISOString(), catalogComplete: false,
};
const rendered = await render('/product/seo-verification-prasadam', data);
const productOutput = `${rendered.head}\n${rendered.appHtml}`;
for (const marker of ['SEO Verification Prasadam', 'SKU-VERIFY-1', '₹199', 'InStock', 'BreadcrumbList', 'You May Also Like', '/product/related-prasadam']) {
  assert(productOutput.includes(marker), `Rendered product is missing ${marker}`);
}

const queryCollection = await render('/products?purpose=daily-puja', data);
const queryCollectionOutput = `${queryCollection.head}\n${queryCollection.appHtml}`;
assert(queryCollectionOutput.includes('href="https://www.brajmart.com/collections/daily-puja"'), 'Legacy purpose URL did not canonicalize to its landing page');
const filteredCollection = await render('/products?purpose=daily-puja&min=100', data);
const filteredCollectionOutput = `${filteredCollection.head}\n${filteredCollection.appHtml}`;
assert(filteredCollectionOutput.includes('href="https://www.brajmart.com/collections/daily-puja"'), 'Filtered collection canonical did not point to its stable purpose URL');
assert(filteredCollectionOutput.includes('content="noindex,follow"'), 'Filtered collection did not receive noindex,follow');
const categoryFilter = await render('/products?category=Prasadam', data);
const categoryFilterOutput = `${categoryFilter.head}\n${categoryFilter.appHtml}`;
assert(categoryFilterOutput.includes('href="https://www.brajmart.com/category/prasadam"'), 'Category filter did not canonicalize to its dedicated category route');

const collectionDocument = await fs.readFile(path.join(dist, 'collections/japa-meditation/index.html'), 'utf8');
assert(collectionDocument.includes('href="https://www.brajmart.com/collections/japa-meditation"'), 'Prerendered collection is missing its canonical');
assert(/<h1[^>]*>Japa &amp; Meditation<\/h1>/.test(collectionDocument), 'Prerendered collection is missing its landing content');
const clientShell = await fs.readFile(path.join(dist, 'spa.html'), 'utf8');
assert(clientShell.includes('<div id="root"></div>') && clientShell.includes('content="noindex, nofollow"'), 'SPA shell must mount directly without indexing homepage markup');

for (const name of ['sitemap.xml', 'sitemap-index.xml', 'sitemap-products.xml', 'sitemap-categories.xml', 'sitemap-pages.xml', 'sitemap-blog.xml']) {
  const xml = await fs.readFile(path.join(dist, name), 'utf8');
  assert(xml.startsWith('<?xml'), `${name} is not XML`);
  assert(!xml.includes('?tag=') && !xml.includes('/cart') && !xml.includes('/checkout'), `${name} contains excluded URLs`);
}

const llms = await fs.readFile(path.join(dist, 'llms.txt'), 'utf8');
assert(llms.startsWith('# BrajMart'), 'llms.txt is missing the BrajMart heading');
assert(llms.includes('https://www.brajmart.com/products'), 'llms.txt is missing absolute public product URL');
assert(llms.includes('Sitemap index'), 'llms.txt is missing sitemap guidance');
assert(!/https:\/\/www\.brajmart\.com\/(admin|checkout|cart|profile|payment-status|login|register)\b/i.test(llms), 'llms.txt contains private route URLs');
assert(!/Bearer\s+[A-Za-z0-9._-]+|JWT_SECRET|MYSQL_|DATABASE_URL|RAZORPAY_.*SECRET|API_KEY/i.test(llms), 'llms.txt appears to expose private or sensitive content');

console.log(`SEO verification passed: ${categoryLocations.length} category routes, metadata/canonicals/schema/internal links, rendered product content, query canonical policy, llms.txt, and sitemap exclusions.`);
