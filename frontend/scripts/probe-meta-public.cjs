const { chromium } = require('@playwright/test');
const { JSDOM } = require('jsdom');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const assert = require('node:assert/strict');
const { consentVersion, ga4MeasurementId, metaPixelId } = require('../tracking-config.json');

// Only public JS/HTML is downloaded. Browser transport is intercepted before
// navigation, so synthetic events cannot reach Meta, Google or the store API.
const download = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Public asset returned HTTP ${response.status}: ${url}`);
  return response.text();
};
const bootstrap = (html) => {
  const document = new JSDOM(html).window.document;
  const script = [...document.querySelectorAll('script')].find((element) => element.textContent.includes('__brajmartLoadMarketing'));
  if (!script) throw new Error('Meta bootstrap not found');
  return '<!doctype html><html><head><script>' + script.textContent + '</script></head><body><button>Isolated audit</button></body></html>';
};

(async () => {
  const localOnly = process.argv.includes('--local-only');
  const [deployedHtml, sdk, config, gtm] = await Promise.all([
    localOnly ? null : download('https://www.brajmart.com/'),
    download('https://connect.facebook.net/en_US/fbevents.js'),
    download(`https://connect.facebook.net/signals/config/${metaPixelId}`),
    download('https://www.googletagmanager.com/gtm.js?id=GTM-PBFHQWC4'),
  ]);
  const sources = {
    ...(deployedHtml ? { deployed: bootstrap(deployedHtml) } : {}),
    local: bootstrap(readFileSync(resolve(__dirname, '../index.html'), 'utf8')
      .replace('"__BRAJMART_CONSENT_VERSION__"', JSON.stringify(consentVersion))
      .replace('"__BRAJMART_GA4_MEASUREMENT_ID__"', JSON.stringify(ga4MeasurementId))
      .replace('"__BRAJMART_LEGACY_GTM__"', 'false')
      .replace('"__BRAJMART_META_PIXEL_ID__"', JSON.stringify(metaPixelId))),
  };
  const failures = [];
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [version, html] of Object.entries(sources)) {
      for (const mobile of [false, true]) {
        // Meta suppresses HeadlessChrome events. Use a normal browser UA while
        // retaining full network isolation to exercise the shopper SDK path.
        const userAgent = `Mozilla/5.0 (${mobile ? 'Linux; Android 13; Pixel 7' : 'Windows NT 10.0; Win64; x64'}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version()}${mobile ? ' Mobile' : ''} Safari/537.36`;
        const context = await browser.newContext({ serviceWorkers: 'block', userAgent, viewport: mobile ? { width: 390, height: 844 } : { width: 1365, height: 900 }, isMobile: mobile, hasTouch: mobile });
        try {
          const page = await context.newPage();
          const blockedPixelRequests = [];
          const errors = [];
          const sdkRequests = [];
          const warnings = [];
          const sdkCalls = [];
          const otherRequests = [];
          page.on('pageerror', (error) => errors.push(error.message));
          page.on('console', (message) => { if (message.type() === 'warning' || message.type() === 'error') warnings.push(message.text().slice(0, 240)); });
          await page.route('**/*', async (route) => {
            const request = route.request();
            const url = new URL(request.url());
            if (request.isNavigationRequest() && url.hostname === 'www.brajmart.com') return route.fulfill({ contentType: 'text/html', body: html });
            if (url.hostname === 'connect.facebook.net' && url.pathname.endsWith('/fbevents.js')) {
              sdkRequests.push('SDK');
              return route.fulfill({ contentType: 'application/javascript', body: sdk });
            }
            if (url.hostname === 'connect.facebook.net' && url.pathname === `/signals/config/${metaPixelId}`) {
              sdkRequests.push('Pixel config');
              return route.fulfill({ contentType: 'application/javascript', body: config });
            }
            if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtm.js') {
              sdkRequests.push('Legacy GTM');
              return route.fulfill({ contentType: 'application/javascript', body: gtm });
            }
            if (url.hostname.endsWith('facebook.com') && url.pathname.replace(/\/+$/, '') === '/tr') {
              const parameters = new URLSearchParams(url.search);
              const body = new URLSearchParams(request.postData() || '');
              blockedPixelRequests.push({
                event: parameters.get('ev') || body.get('ev'), pixel: parameters.get('id') || body.get('id'),
                eventId: parameters.get('eid') || body.get('eid'), pageUrl: parameters.get('dl') || body.get('dl'),
              });
            }
            const body = request.postData() || '';
            const names = [];
            try {
              const collect = (value) => {
                if (!value || typeof value !== 'object') return;
                for (const [key, nested] of Object.entries(value)) {
                  if (['event_name', 'eventName', 'ev'].includes(key)) names.push(nested);
                  else if (nested && typeof nested === 'object') collect(nested);
                }
              };
              collect(JSON.parse(body));
            } catch {}
            otherRequests.push({ host: url.hostname, path: url.pathname, type: request.resourceType(), eventNames: names, containsPurchase: /purchase/i.test(body) });
            return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
          });
          await page.goto('https://www.brajmart.com/', { waitUntil: 'domcontentloaded' });
          await page.evaluate(() => window.__brajmartLoadMarketing());
          assert.equal(await page.evaluate(() => typeof window.fbq), 'undefined', 'Pixel must wait for consent');
          const pixelStarted = await page.evaluate((version) => {
            localStorage.setItem('brajmart-cookie-consent', JSON.stringify({ accepted: true, version }));
            window.__brajmartLoadMarketing();
            return typeof window.fbq === 'function';
          }, consentVersion);
          if (!pixelStarted) {
            failures.push(`${version}/${mobile ? 'mobile' : 'desktop'}: Pixel did not start after current storefront consent`);
            continue;
          }
          await page.waitForFunction(() => typeof window.fbq?.callMethod === 'function', undefined, { timeout: 15_000 });
          await page.waitForTimeout(1_500);
          const homepageEvents = [...blockedPixelRequests];
          const bootstrapQueueLength = await page.evaluate(() => window.fbq.queue?.length);
          await page.exposeFunction('__auditSdkCall', (args) => sdkCalls.push(args));
          await page.evaluate(() => {
            const dispatch = window.fbq.callMethod;
            window.fbq.callMethod = function (...args) { window.__auditSdkCall(args); return dispatch.apply(this, args); };
          });
          await page.evaluate((id) => {
            window.fbq('init', id);
            window.fbq('trackSingle', id, 'AddToCart', { value: 199.99, currency: 'INR' }, { eventID: 'isolated-audit-cart' });
            window.fbq('track', 'Purchase', { value: 199.99, currency: 'INR' });
            window.dataLayer.push({ event: 'purchase', ecommerce: { transaction_id: 'ISOLATED_FAKE', value: 199.99, currency: 'INR' } });
          }, metaPixelId);
          await page.waitForTimeout(1_000);
          const eventsBeforeSearch = blockedPixelRequests.length;
          await page.evaluate(() => history.pushState({}, '', '/search?q=isolated-test-query'));
          await page.waitForTimeout(500);
          const eventsAfterSearch = blockedPixelRequests.length;
          const hasManualPageViews = await page.evaluate(() => {
            if (typeof window.__brajmartTrackMetaPageView !== 'function') return false;
            window.__brajmartTrackMetaPageView();
            history.pushState({}, '', '/collections/japa-meditation');
            window.__brajmartTrackMetaPageView();
            window.__brajmartTrackMetaPageView();
            return true;
          });
          if (hasManualPageViews) {
            await page.waitForTimeout(700);
          }
          const finalQueueLength = await page.evaluate(() => window.fbq.queue?.length);
          console.log(JSON.stringify({ version, viewport: mobile ? 'mobile' : 'desktop', sdkRequests, homepageEvents, interceptedPixelEvents: blockedPixelRequests, bootstrapQueueLength, finalQueueLength, sdkCalls, otherRequests, warnings, errors }));
          try {
            assert.deepEqual(errors, [], 'SDK must hydrate without errors');
            assert.equal(finalQueueLength, 0, 'SDK must drain the bootstrap queue');
            assert.equal(homepageEvents.filter((event) => event.event === 'PageView').length, 1, 'homepage must emit one PageView');
            assert.equal(blockedPixelRequests.filter((event) => event.event === 'AddToCart').length, 1, 'legitimate AddToCart must reach the intercepted transport');
            assert.equal(blockedPixelRequests.find((event) => event.event === 'AddToCart')?.eventId, 'isolated-audit-cart', 'the SDK must transmit the event ID for deduplication');
            assert.ok(blockedPixelRequests.every((event) => event.pixel === metaPixelId && event.event?.toLowerCase() !== 'purchase'), 'Purchase and foreign pixels must never reach transport');
            assert.ok(!sdkCalls.some((args) => args[0] === 'init'), 'a second initialization must be blocked');
            assert.equal(eventsAfterSearch, eventsBeforeSearch, 'the SDK must not send a Pixel event after navigating to search');
            if (hasManualPageViews) {
              const eventsAfterNavigation = blockedPixelRequests.slice(eventsAfterSearch);
              assert.equal(eventsAfterNavigation.length, 1, 'a public route must emit one PageView');
              assert.equal(eventsAfterNavigation[0].event, 'PageView');
              // Meta's protected data settings can reduce the reported URL to its origin.
              const pageUrl = new URL(eventsAfterNavigation[0].pageUrl);
              assert.equal(pageUrl.origin, 'https://www.brajmart.com');
              assert.ok(['/', '/collections/japa-meditation'].includes(pageUrl.pathname));
            }
            assert.ok(!sdkRequests.includes('Legacy GTM'), 'legacy GTM must stay disabled');
            assert.ok(!otherRequests.some((request) => request.containsPurchase), 'automatic gateway requests must not bypass the Purchase guard');
          } catch (error) {
            failures.push(`${version}/${mobile ? 'mobile' : 'desktop'}: ${error.message}`);
          }
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
  assert.deepEqual(failures, [], 'Meta SDK audit failures');
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
