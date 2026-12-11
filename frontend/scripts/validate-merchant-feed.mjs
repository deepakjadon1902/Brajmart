import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const feedPath = path.join(root, 'dist', 'merchant-center-feed.xml');
let xml;
try {
  xml = await fs.readFile(feedPath, 'utf8');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  console.error('No Merchant Center feed was generated. Run the generator and check the product eligibility audit.');
  process.exit(1);
}
const parsed = new JSDOM(xml, { contentType: 'text/xml' });
const doc = parsed.window.document;
const errors = [];
if (doc.getElementsByTagName('parsererror').length) errors.push('XML parser reported a malformed feed.');
const rss = doc.documentElement;
if (rss?.localName !== 'rss' || rss.getAttribute('version') !== '2.0') errors.push('Root element must be RSS 2.0.');
if (rss?.getAttribute('xmlns:g') !== 'http://base.google.com/ns/1.0') errors.push('Google product namespace is missing.');
const items = [...doc.getElementsByTagName('item')];
if (!items.length) errors.push('The feed needs at least one eligible product.');
const ids = new Set();
const urls = new Set();
const googleNamespace = 'http://base.google.com/ns/1.0';
const field = (item, name) => item.getElementsByTagNameNS(googleNamespace, name)[0]?.textContent?.trim() || '';
const requiredFields = ['id', 'title', 'description', 'link', 'image_link', 'availability', 'price', 'condition'];

for (const item of items) {
  const id = field(item, 'id');
  const link = field(item, 'link');
  if (!/^[A-Za-z0-9_-]{1,50}$/.test(id)) errors.push('An item is missing a valid stable catalog ID.');
  if (ids.has(id)) errors.push(`Duplicate product ID: ${id}`);
  ids.add(id);
  for (const name of requiredFields) if (!field(item, name)) errors.push(`${id || '(unknown item)'} is missing g:${name}.`);
  if (!['in_stock', 'out_of_stock', 'preorder', 'backorder'].includes(field(item, 'availability'))) errors.push(`${id}: invalid availability.`);
  const price = field(item, 'price');
  if (!/^(?:\d+)(?:\.\d{2}) INR$/.test(price) || Number(price.split(' ')[0]) <= 0) errors.push(`${id}: price must be a positive decimal amount in INR.`);
  if (!['new', 'used', 'refurbished'].includes(field(item, 'condition'))) errors.push(`${id}: invalid condition.`);
  try {
    const url = new URL(link);
    if (url.protocol !== 'https:' || url.hostname !== 'www.brajmart.com') errors.push(`${id}: product URL is not on the canonical HTTPS host.`);
    if (urls.has(link)) errors.push(`Duplicate product URL: ${link}`);
    urls.add(link);
  } catch {
    errors.push(`${id}: product URL is invalid.`);
  }
  try {
    if (new URL(field(item, 'image_link')).protocol !== 'https:') errors.push(`${id}: image URL must use HTTPS.`);
  } catch {
    errors.push(`${id}: image URL is invalid.`);
  }
  const googleCategory = field(item, 'google_product_category');
  if (googleCategory && !/^\d+$/.test(googleCategory)) errors.push(`${id}: Google category must be a numeric taxonomy ID.`);
}

if (errors.length) {
  console.error(JSON.stringify({ valid: false, itemCount: items.length, errors }, null, 2));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({
    valid: true,
    itemCount: items.length,
    xmlWellFormed: true,
    uniqueIds: ids.size,
    uniqueProductUrls: urls.size,
    note: 'Feed structure and required fields passed local validation.',
  }, null, 2));
}
