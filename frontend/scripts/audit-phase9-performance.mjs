import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const baseUrl = process.env.PREVIEW_BASE_URL;
if (!baseUrl) {
  console.error('Set PREVIEW_BASE_URL to a local or approved staging preview URL.');
  process.exit(2);
}

const readRoutes = (file, predicate) => {
  const path = resolve('dist', file);
  if (!existsSync(path)) return [];
  const xml = readFileSync(path, 'utf8');
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)]
    .map((match) => {
      try { return new URL(match[1].replaceAll('&amp;', '&')).pathname; } catch { return ''; }
    })
    .filter((route) => route && predicate(route));
};

const chooseRoute = (routes, fallback) => routes.sort((a, b) => a.length - b.length)[0] || fallback;
const routes = [
  { kind: 'home', path: '/' },
  { kind: 'category', path: chooseRoute(readRoutes('sitemap-categories.xml', (path) => path.startsWith('/category/')), '/category/pooja-items') },
  { kind: 'product', path: chooseRoute(readRoutes('sitemap-products.xml', (path) => path.startsWith('/product/')), '/product/tulsi-mala') },
  { kind: 'blog', path: chooseRoute(readRoutes('sitemap-blog.xml', (path) => path.startsWith('/blog/')), '/blog') },
];

const browser = await chromium.launch({ headless: true });
const results = [];
try {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    const metrics = { lcp: null, cls: 0 };
    Object.defineProperty(window, '__brajmartPhase9Vitals', { value: metrics, configurable: false });
    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) metrics.lcp = Math.round(last.startTime);
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) metrics.cls += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch { /* Browser support varies; missing metrics are reported as unavailable. */ }
  });

  for (const route of routes) {
    const response = await page.goto(new URL(route.path, baseUrl).toString(), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(1500);
    const measured = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const paint = performance.getEntriesByType('paint').find((entry) => entry.name === 'first-contentful-paint');
      return {
        ttfb_ms: nav ? Math.round(nav.responseStart) : null,
        fcp_ms: paint ? Math.round(paint.startTime) : null,
        lcp_ms: (window).__brajmartPhase9Vitals?.lcp ?? null,
        cls: (window).__brajmartPhase9Vitals ? Number((window).__brajmartPhase9Vitals.cls.toFixed(4)) : null,
        inp_ms: null,
      };
    });
    results.push({ kind: route.kind, path: route.path, http_status: response?.status() ?? null, ...measured });
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify({
  mode: 'browser lab snapshot',
  base_url: new URL(baseUrl).origin,
  routes: results,
  notes: ['INP is not measured by this script; use real-user field data for INP and Core Web Vitals.', 'LCP, FCP, TTFB and CLS are lab snapshots and do not establish CrUX or Search Console field status.'],
}, null, 2));

if (results.some((result) => !result.http_status || result.http_status >= 400)) process.exitCode = 1;
