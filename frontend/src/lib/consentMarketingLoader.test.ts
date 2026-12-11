import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { expect, it, vi } from 'vitest';
import { acceptCookieConsent, dismissCookieNotice } from './cookieConsent';
import { renderTrackingHtml } from '../../scripts/render-tracking-html';
import trackingConfig from '../../tracking-config.json';

vi.mock('./analyticsConsentGrant', () => ({
  issueAnalyticsConsentGrant: vi.fn(),
  revokeAnalyticsConsentGrant: vi.fn(),
}));

const html = renderTrackingHtml(readFileSync(resolve(process.cwd(), 'index.html'), 'utf8'));
const marketingSources = (window: Window) => [...window.document.scripts]
  .map((script) => script.src)
  .filter((src) => /facebook\.net|googletagmanager\.com/.test(src));

it('does not initialize Google or Meta tags after timers and ordinary interaction without consent', () => {
  const dom = new JSDOM(html, { url: 'https://www.brajmart.com/', runScripts: 'outside-only' });
  try {
    dom.window.eval(dom.window.document.querySelector('script')!.textContent!);
    dom.window.__brajmartLoadMarketing();
    dom.window.dispatchEvent(new dom.window.Event('pointerdown'));
    expect(marketingSources(dom.window)).toEqual([]);
    expect(dom.window.fbq).toBeUndefined();
  } finally {
    dom.window.close();
  }
});

it('loads both tags on current storefront consent and regrants Meta after withdrawal', () => {
  const dom = new JSDOM(html, { url: 'https://www.brajmart.com/', runScripts: 'outside-only' });
  try {
    const { window: win } = dom;
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', win.document);
    win.eval(win.document.querySelector('script')!.textContent!);
    acceptCookieConsent();
    expect(marketingSources(win)).toHaveLength(2);
    expect(marketingSources(win)).toContain(`https://www.googletagmanager.com/gtag/js?id=${trackingConfig.ga4MeasurementId}`);
    win.__brajmartLoadMarketing();
    dismissCookieNotice();
    win.__brajmartLoadMarketing();
    acceptCookieConsent();
    expect(marketingSources(win)).toHaveLength(2);
    const metaConsent = (win.fbq.queue as IArguments[]).map((args) => Array.from(args))
      .filter((args) => args[0] === 'consent');
    expect(metaConsent).toEqual([['consent', 'revoke'], ['consent', 'grant']]);
    const grantedUpdates = win.dataLayer.filter((entry) => {
      if (!entry || typeof entry !== 'object' || !(0 in entry)) return false;
      const args = entry as Record<number, unknown>;
      const consent = args[2] as { analytics_storage?: string } | undefined;
      return args[0] === 'consent' && args[1] === 'update' && consent?.analytics_storage === 'granted';
    });
    expect(grantedUpdates).toHaveLength(2);
    const commands = win.dataLayer.map((entry) => Array.from(entry as IArguments));
    expect(commands.slice(0, 3).map((args) => args.slice(0, 2))).toEqual([
      ['consent', 'default'], ['consent', 'update'], ['js', expect.anything()],
    ]);
    expect(commands.filter(([command]) => command === 'config')).toEqual([
      ['config', trackingConfig.ga4MeasurementId, { send_page_view: false }],
      ['config', 'AW-17517087439', { send_page_view: false }],
    ]);
  } finally {
    vi.unstubAllGlobals();
    dom.window.close();
  }
});

it('lets an explicit stored refusal override a stale accepted cookie', () => {
  const dom = new JSDOM(html, { url: 'https://www.brajmart.com/', runScripts: 'outside-only' });
  try {
    const { window: win } = dom;
    win.localStorage.setItem('brajmart-cookie-consent', JSON.stringify({ accepted: false, version: trackingConfig.consentVersion }));
    win.document.cookie = `brajmart-cookie-consent=accepted:${trackingConfig.consentVersion}; path=/`;
    win.eval(win.document.querySelector('script')!.textContent!);
    win.__brajmartLoadMarketing();
    expect(marketingSources(win)).toEqual([]);
  } finally {
    dom.window.close();
  }
});

it('tracks Meta PageView once per consented public path after navigation commits', () => {
  const dom = new JSDOM(html, { url: 'https://www.brajmart.com/', runScripts: 'outside-only' });
  try {
    const { window: win } = dom;
    win.document.cookie = `brajmart-cookie-consent=accepted:${trackingConfig.consentVersion}; path=/`;
    win.eval(win.document.querySelector('script')!.textContent!);
    win.__brajmartTrackMetaPageView();
    win.__brajmartTrackMetaPageView();
    win.history.replaceState({}, '', '/?sort=latest');
    win.__brajmartTrackMetaPageView();
    win.history.pushState({}, '', '/search?q=private');
    win.__brajmartTrackMetaPageView();
    win.history.pushState({}, '', '/collections/japa-meditation');
    win.__brajmartTrackMetaPageView();
    expect(win.fbq.disablePushState).toBe(true);
    const events = (win.fbq.queue as IArguments[]).map((args) => Array.from(args));
    expect(events.filter(([, , event]) => event === 'PageView')).toHaveLength(2);
  } finally {
    dom.window.close();
  }
});

it.each(['/thank-you?orderId=42', '/payment-status/order_Pending', '/email/unsubscribe#token=example'])(
  'keeps both SDKs off private landing URLs even with prior consent (%s)',
  (route) => {
    const dom = new JSDOM(html, { url: `https://www.brajmart.com${route}`, runScripts: 'outside-only' });
    try {
      const { window: win } = dom;
      win.document.cookie = `brajmart-cookie-consent=accepted:${trackingConfig.consentVersion}; path=/`;
      win.eval(win.document.querySelector('script')!.textContent!);
      win.__brajmartLoadMarketing();
      expect(marketingSources(win)).toEqual([]);
    } finally {
      dom.window.close();
    }
  },
);

it.each(['accepted', 'accepted:2026-10'])('does not load tags from an obsolete consent cookie (%s)', (cookie) => {
  const dom = new JSDOM(html, { url: 'https://www.brajmart.com/', runScripts: 'outside-only' });
  try {
    const { window: win } = dom;
    win.document.cookie = `brajmart-cookie-consent=${cookie}; path=/`;
    win.eval(win.document.querySelector('script')!.textContent!);
    win.__brajmartLoadMarketing();
    expect(marketingSources(win)).toEqual([]);
  } finally {
    dom.window.close();
  }
});
