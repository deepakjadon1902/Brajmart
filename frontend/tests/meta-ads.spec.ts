import { expect, test } from '../playwright-fixture';

const pixelId = '1824114108557446';
const foreignPixelId = '9999999999999999';

test('browser transport guards block Purchase and retain legitimate SDK events', async ({ page, request }) => {
  const storefront = await request.get('/');
  expect(storefront.ok()).toBe(true);
  const html = await storefront.text();
  const consentVersion = html.match(/BRAJMART_CONSENT_VERSION\s*=\s*"(\d{4}-\d{2})"/)?.[1];
  expect(consentVersion).toBeTruthy();
  const pixelRequests: string[] = [];
  const gatewayRequests: string[] = [];
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'brajmart-meta.test' && route.request().isNavigationRequest()) {
      return route.fulfill({ contentType: 'text/html', body: html });
    }
    if (url.hostname === 'connect.facebook.net' && url.pathname.endsWith('fbevents.js')) {
      // Hydration drains commands already queued before the browser guard wrapped fbq.
      return route.fulfill({ contentType: 'application/javascript', body: `
        window.__metaDispatched = [];
        window.fbq.callMethod = function () { window.__metaDispatched.push(Array.from(arguments)); };
        window.fbq.queue.splice(0).forEach(function (args) { window.fbq.callMethod.apply(window.fbq, args); });
      ` });
    }
    if (url.hostname.endsWith('facebook.com')) pixelRequests.push(route.request().url());
    if (url.pathname === '/events') gatewayRequests.push(route.request().url());
    // Every external request is intercepted. No tracking or payments reach a service.
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
  });
  await page.goto('https://brajmart-meta.test/checkout');
  await page.evaluate((version) => {
    window.__brajmartLoadMarketing?.();
    if (window.fbq) throw new Error('The Pixel started before consent');
    localStorage.setItem('brajmart-cookie-consent', JSON.stringify({ accepted: true, version }));
    window.__brajmartLoadMarketing?.();
  }, consentVersion);
  await page.waitForFunction(() => typeof window.fbq?.callMethod === 'function');
  const initial = await page.evaluate(() => window.__metaDispatched);
  expect(initial.filter((args) => args[0] === 'init')).toEqual([['init', pixelId]]);
  expect(initial.filter((args) => args[0] === 'trackSingle' && args[2] === 'PageView')).toEqual([['trackSingle', pixelId, 'PageView']]);
  pixelRequests.length = 0;
  await page.evaluate(async ({ id, other }) => {
    const url = `https://www.facebook.com/tr?id=${id}&ev=Purchase`;
    history.pushState({}, '', '/payment-status/order_Fake?status=paid');
    window.fbq('track', 'Purchase', { value: 199.99 });
    window.fbq('trackCustom', 'Purchase');
    window.fbq('trackSingle', id, 'Purchase');
    window.fbq('trackSingleCustom', id, 'Purchase');
    window._fbq('track', 'Purchase');
    window.fbq.push('track', 'Purchase');
    history.replaceState({}, '', '/checkout');
    await fetch(url);
    await fetch(new URL(url));
    await fetch(new Request(url));
    await fetch('https://www.facebook.com/tr/', { method: 'POST', body: new URLSearchParams({ id, ev: 'Purchase' }) });
    await fetch(new Request('https://www.facebook.com/tr/', { method: 'POST', body: `id=${id}&ev=Purchase` }));
    navigator.sendBeacon(url, '');
    navigator.sendBeacon('https://www.facebook.com/tr/', `id=${id}&ev=Purchase`);
    const gateway = 'https://fh-118116076e9a4c2a96a99fbb70bea2a0.ecs.us-west-2.on.aws/events';
    await fetch(gateway, { method: 'POST', body: JSON.stringify({ event_name: 'Purchase' }) });
    navigator.sendBeacon(gateway, new Blob(['gateway payload']));
    const changedGateway = 'https://changed-relay.example/events';
    const purchaseBody = JSON.stringify({ data: [{ event_name: 'Purchase', action_source: 'website' }] });
    await fetch(changedGateway, { method: 'POST', body: purchaseBody });
    await fetch(new Request(changedGateway, { method: 'POST', body: purchaseBody }));
    await fetch(changedGateway, { method: 'POST', body: new Blob([purchaseBody]) });
    const image = new Image();
    image.src = url;
    image.setAttribute('src', url);
    document.body.appendChild(image);
    const script = document.createElement('script');
    script.src = url;
    document.body.appendChild(script);
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url);
    xhr.send();
    const post = new XMLHttpRequest();
    post.open('POST', 'https://www.facebook.com/tr/');
    post.send(`id=${id}&ev=Purchase`);
    window.fbq('trackSingle', id, 'AddToCart', { value: 199.99 });
    window.fbq('init', id);
    window.fbq('init', other);
    window.fbq('trackSingle', other, 'PageView');
  }, { id: pixelId, other: foreignPixelId });
  // Flush browser request scheduling without sending anything to the network.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const dispatched = await page.evaluate(() => window.__metaDispatched);
  expect(dispatched.some((args) => args[0] === 'trackSingle' && args[1] === pixelId && args[2] === 'AddToCart')).toBe(true);
  expect(dispatched.filter((args) => args[0] === 'init')).toEqual([['init', pixelId]]);
  expect(dispatched.some((args) => args.includes('Purchase'))).toBe(false);
  expect(dispatched.some((args) => args.includes(foreignPixelId))).toBe(false);
  expect(pixelRequests).toEqual([]);
  expect(gatewayRequests).toEqual([]);
});
