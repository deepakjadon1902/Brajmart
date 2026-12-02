import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { expect, it } from 'vitest';

const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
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

it('updates Google consent after initialization when consent is withdrawn and granted again', () => {
  const dom = new JSDOM(html, { url: 'https://www.brajmart.com/', runScripts: 'outside-only' });
  try {
    const { window: win } = dom;
    win.eval(win.document.querySelector('script')!.textContent!);
    win.localStorage.setItem('brajmart-cookie-consent', JSON.stringify({ accepted: true, version: '2026-10' }));
    win.document.cookie = 'brajmart-cookie-consent=accepted:2026-10; path=/';
    win.__brajmartLoadMarketing();
    win.__brajmartRevokeMarketing();
    win.localStorage.setItem('brajmart-cookie-consent', JSON.stringify({ accepted: false, version: '2026-10' }));
    win.document.cookie = 'brajmart-cookie-consent=dismissed:2026-10; path=/';
    win.__brajmartLoadMarketing();
    expect(marketingSources(win)).toHaveLength(2);
    win.localStorage.setItem('brajmart-cookie-consent', JSON.stringify({ accepted: true, version: '2026-10' }));
    win.document.cookie = 'brajmart-cookie-consent=accepted:2026-10; path=/';
    win.__brajmartLoadMarketing();
    const grantedUpdates = win.dataLayer.filter((entry) => {
      if (!entry || typeof entry !== 'object' || !(0 in entry)) return false;
      const args = entry as Record<number, unknown>;
      const consent = args[2] as { analytics_storage?: string } | undefined;
      return args[0] === 'consent' && args[1] === 'update' && consent?.analytics_storage === 'granted';
    });
    expect(grantedUpdates).toHaveLength(2);
  } finally {
    dom.window.close();
  }
});

it('lets an explicit stored refusal override a stale accepted cookie', () => {
  const dom = new JSDOM(html, { url: 'https://www.brajmart.com/', runScripts: 'outside-only' });
  try {
    const { window: win } = dom;
    win.localStorage.setItem('brajmart-cookie-consent', JSON.stringify({ accepted: false, version: '2026-10' }));
    win.document.cookie = 'brajmart-cookie-consent=accepted:2026-10; path=/';
    win.eval(win.document.querySelector('script')!.textContent!);
    win.__brajmartLoadMarketing();
    expect(marketingSources(win)).toEqual([]);
  } finally {
    dom.window.close();
  }
});
