import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { renderTrackingHtml } from '../../scripts/render-tracking-html';
import { consentVersion } from '../../tracking-config.json';

const html = renderTrackingHtml(readFileSync(resolve(process.cwd(), 'index.html'), 'utf8'), { ga4MeasurementId: '' });
let dom: JSDOM;
let fetchSpy: ReturnType<typeof vi.fn>;
let beaconSpy: ReturnType<typeof vi.fn>;
beforeEach(() => {
  dom = new JSDOM(html, { url: 'https://www.brajmart.com/thank-you?orderId=999', runScripts: 'outside-only' });
  dom.window.localStorage.setItem('brajmart-cookie-consent', JSON.stringify({ accepted: true, version: consentVersion }));
  dom.window.document.cookie = `brajmart-cookie-consent=accepted:${consentVersion}; path=/`;
  fetchSpy = vi.fn().mockResolvedValue({ ok: true }); beaconSpy = vi.fn().mockReturnValue(true);
  dom.window.fetch = fetchSpy; dom.window.Response = Response; dom.window.navigator.sendBeacon = beaconSpy;
  dom.window.console.warn = vi.fn();
  dom.window.eval(dom.window.document.querySelector('script')!.textContent!);
  dom.window.__brajmartLoadMarketing();
});
afterEach(() => dom.window.close());
for (const event of ['purchase', 'Purchase', 'PURCHASE']) it(`blocks browser gtag/dataLayer ${event} even with a client verified flag`, () => {
  dom.window.dataLayer.length = 0;
  dom.window.gtag('event', event, { transaction_id: '42', value: 100, verified: true });
  dom.window.dataLayer.push({ event, ecommerce: { transaction_id: '42', value: 100 }, verified: true });
  expect(dom.window.dataLayer).toHaveLength(0);
});
it('blocks the legacy purchase conversion label without blocking other funnel events', () => {
  dom.window.dataLayer.length = 0;
  dom.window.gtag('event', 'conversion', { send_to: 'AW-17517087439/al0OCM6NiK8cEM-V5qBB' });
  expect(dom.window.dataLayer).toHaveLength(0);
  dom.window.gtag('event', 'begin_checkout', { value: 100 });
  dom.window.dataLayer.push({ event: 'add_to_cart' });
  expect(dom.window.dataLayer).toHaveLength(2);
});
it('blocks legacy purchase labels in object and eventModel dataLayer formats', () => {
  dom.window.dataLayer.length = 0;
  dom.window.dataLayer.push({ event: 'conversion', send_to: 'AW-17517087439/al0OCM6NiK8cEM-V5qBB' });
  dom.window.dataLayer.push({ event: 'conversion', eventModel: { send_to: ['AW-17517087439/al0OCM6NiK8cEM-V5qBB'] } });
  expect(dom.window.dataLayer).toHaveLength(0);
});
it('removes preloaded purchase messages while preserving existing funnel messages', () => {
  const early = new JSDOM(html, { url: 'https://www.brajmart.com/', runScripts: 'outside-only' });
  try {
    early.window.dataLayer = [{ event: 'purchase' }, ['event', 'Purchase', {}], { event: 'add_to_cart' }];
    early.window.eval(early.window.document.querySelector('script')!.textContent!);
    expect(early.window.dataLayer.filter((entry: { event?: string }) => entry.event).map((entry: { event?: string }) => entry.event)).toEqual(['add_to_cart']);
  } finally {
    early.window.close();
  }
});
it('blocks Google purchase fetch, beacon, Request bodies and server-only MP from browsers', async () => {
  await dom.window.fetch('https://region1.google-analytics.com/g/collect?en=purchase');
  dom.window.navigator.sendBeacon('https://www.google-analytics.com/g/collect', 'en=purchase');
  await dom.window.fetch(new Request('https://www.google-analytics.com/g/collect', { method: 'POST', body: 'en=purchase' }));
  await dom.window.fetch('https://www.google-analytics.com/mp/collect', { method: 'POST', body: '{}' });
  await dom.window.fetch('https://www.googleadservices.com/pagead/conversion/17517087439/?label=al0OCM6NiK8cEM-V5qBB');
  expect(fetchSpy).not.toHaveBeenCalled(); expect(beaconSpy).not.toHaveBeenCalled();
  await dom.window.fetch('/api/payments/status/order_Real');
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});
it('blocks Google requests that carry private storefront URLs in the query or a batch', async () => {
  const search = 'https://www.brajmart.com/search?q=private-query';
  const ads = new URL('https://www.google.com/pagead/viewthroughconversion/17517087439/');
  ads.searchParams.set('url', search);
  await dom.window.fetch(ads.toString());
  const source = new URLSearchParams({ en: 'page_view', dl: 'https://www.brajmart.com/privacy-policy' });
  const referrer = new URLSearchParams({ en: 'page_view', dr: search });
  const collector = 'https://analytics.google.com/g/collect';
  await dom.window.fetch(collector, { method: 'POST', body: `${source}\n${referrer}` });
  dom.window.navigator.sendBeacon(collector, referrer);
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(beaconSpy).not.toHaveBeenCalled();

  dom.window.history.pushState({}, '', '/search?q=private-query');
  await dom.window.fetch(collector, { method: 'POST', body: source });
  await dom.window.fetch(collector);
  expect(fetchSpy).toHaveBeenCalledTimes(1);
});
it('keeps the conflicting legacy container disabled by default and removes unguarded noscript tracking', () => {
  const sources = [...dom.window.document.scripts].map((script) => script.src);
  expect(sources.some((url) => url.includes('/gtm.js?id=GTM-PBFHQWC4'))).toBe(false);
  expect(sources.some((url) => url.includes('/gtag/js?id=AW-17517087439'))).toBe(true);
  expect(html).not.toMatch(/ns\.html\?id=GTM-|ev=PageView&noscript/);
});
