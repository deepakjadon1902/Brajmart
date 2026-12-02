import { readFile, readdir, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const dist = new URL('../dist/', import.meta.url);
const html = await readFile(new URL('index.html', dist));
const files = await readdir(new URL('assets/', dist));
const assets = await Promise.all(files.map(async (name) => ({
  name,
  bytes: (await stat(new URL(`assets/${name}`, dist))).size,
  gzipBytes: gzipSync(await readFile(new URL(`assets/${name}`, dist))).length,
})));
const source = html.toString();
const mainJs = assets.filter((asset) => /^index-.*\.js$/.test(asset.name)).sort((a, b) => b.bytes - a.bytes)[0];
const cssAssets = assets.filter((asset) => asset.name.endsWith('.css'));
const initialCssNames = [...source.matchAll(/href=["'](?:\.\/|\/)?assets\/([^"']+\.css)["']/g)].map((match) => match[1]);
const initialCssRawBytes = cssAssets
  .filter((asset) => initialCssNames.includes(asset.name))
  .reduce((sum, asset) => sum + asset.bytes, 0);
const totalCssRawBytes = cssAssets.reduce((sum, asset) => sum + asset.bytes, 0);
const totalCssGzipBytes = cssAssets.reduce((sum, asset) => sum + asset.gzipBytes, 0);
const initialCssGzipBytes = cssAssets
  .filter((asset) => initialCssNames.includes(asset.name))
  .reduce((sum, asset) => sum + asset.gzipBytes, 0);
const homeChunk = assets.find((asset) => asset.name.startsWith('Home-') && asset.name.endsWith('.js'));
const cartChunk = assets.find((asset) => asset.name.startsWith('CartDrawer-'));
const domEstimate = (source.match(/<[^!/][^>]*>/g) || []).length;
const cardCount = (source.match(/class="[^"]*product-card/g) || []).length;

const budgets = {
  mainJsRawBytes: 285_000,
  initialCssRawBytes: 160_000,
  cartChunkRawBytes: 8_000,
  homepageHtmlGzipBytes: 60_000,
  homepagePrerenderedProductCards: 90,
  homepagePrerenderedDomEstimate: 4_500,
};
const referenceLimits = {
  previousTotalCssRawBytes: 155_000,
};
const actual = {
  mainJsRawBytes: mainJs?.bytes || 0,
  mainJsGzipBytes: mainJs?.gzipBytes || 0,
  homeChunkRawBytes: homeChunk?.bytes || 0,
  homeChunkGzipBytes: homeChunk?.gzipBytes || 0,
  initialCssRawBytes,
  initialCssGzipBytes,
  deferredCssRawBytes: totalCssRawBytes - initialCssRawBytes,
  deferredCssGzipBytes: totalCssGzipBytes - initialCssGzipBytes,
  totalCssRawBytes,
  totalCssGzipBytes,
  cartChunkRawBytes: cartChunk?.bytes || 0,
  homepageHtmlGzipBytes: gzipSync(html).length,
  homepagePrerenderedProductCards: cardCount,
  homepagePrerenderedDomEstimate: domEstimate,
};
const failures = Object.entries(budgets)
  .filter(([key, limit]) => actual[key] > limit)
  .map(([key, limit]) => `${key}: ${actual[key]} > ${limit}`);
const warnings = actual.totalCssRawBytes > referenceLimits.previousTotalCssRawBytes
  ? [`totalCssRawBytes: ${actual.totalCssRawBytes} > previous total-CSS limit ${referenceLimits.previousTotalCssRawBytes}; festival CSS is deferred but remains in the complete artifact set`]
  : [];

console.log(JSON.stringify({ budgets, referenceLimits, actual, failures, warnings }, null, 2));
if (failures.length) process.exitCode = 1;
