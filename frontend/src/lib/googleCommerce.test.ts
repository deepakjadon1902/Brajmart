import { beforeEach, expect, it, vi } from 'vitest';
import { hasCookieConsent } from './cookieConsent';
import { GOOGLE_MEASUREMENT_ID } from './googleAttribution';
import {
  publishGoogleCommerceEvent,
  publishGoogleCommerceIntent,
  publishGooglePageView,
} from './googleCommerce';

vi.mock('./cookieConsent', () => ({ hasCookieConsent: vi.fn() }));

type TestWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  __brajmartLegacyGtmEnabled?: boolean;
  __brajmartLoadMarketing?: () => void;
};
const state = window as TestWindow;

beforeEach(() => {
  state.dataLayer = [];
  state.gtag = undefined;
  state.__brajmartLegacyGtmEnabled = false;
  state.__brajmartLoadMarketing = undefined;
  vi.mocked(hasCookieConsent).mockReturnValue(true);
});

it('publishes GA4 ecommerce items through gtag with safe item fields and no PII', () => {
  const gtag = vi.fn();
  state.gtag = gtag;
  publishGoogleCommerceEvent('add_to_cart', {
    currency: 'INR', value: 200, items: [{
      item_id: '101', item_name: 'Tulsi Mala', item_category: 'Mala', item_variant: '8 mm',
      price: 100, quantity: 2,
    }],
    email: 'private@example.com', address: 'private address',
  } as never, 'event-1');
  expect(gtag).toHaveBeenCalledWith('event', 'add_to_cart', {
    currency: 'INR', value: 200, items: [{
      item_id: '101', item_name: 'Tulsi Mala', item_category: 'Mala', item_variant: '8 mm',
      price: 100, quantity: 2,
    }], event_id: 'event-1', send_to: GOOGLE_MEASUREMENT_ID,
  });
});

it('publishes recommended ecommerce event names to a consented GTM dataLayer', () => {
  state.__brajmartLegacyGtmEnabled = true;
  publishGoogleCommerceEvent('view_item_list', {
    item_list_id: 'home-featured', item_list_name: 'Featured',
    items: [{ item_id: '101', item_name: 'Tulsi Mala', index: 0, price: 100, quantity: 1 }],
  }, 'event-2');
  expect(state.dataLayer).toEqual([{
    event: 'view_item_list', event_id: 'event-2', ecommerce: {
      currency: 'INR', item_list_id: 'home-featured', item_list_name: 'Featured',
      items: [{ item_id: '101', item_name: 'Tulsi Mala', index: 0, price: 100, quantity: 1 }],
    },
  }]);
});

it('maps only approved ecommerce intents and never allows browser purchase', () => {
  publishGoogleCommerceIntent('InitiateCheckout', {
    value: 159, contents: [{ id: '101', quantity: 1, item_price: 100 }], email: 'private@example.com',
  }, 'intent-1');
  expect(state.dataLayer).toEqual([{
    event: 'begin_checkout', event_id: 'intent-1',
    ecommerce: { currency: 'INR', value: 159, items: [{ item_id: '101', quantity: 1, price: 100, index: 0 }] },
  }]);
  state.dataLayer = [];
  for (const event of ['Purchase', 'purchase', 'conversion', 'PageView', 'constructor', 'toString', '__proto__']) {
    publishGoogleCommerceIntent(event, { value: 100 }, 'fake');
  }
  expect(state.dataLayer).toEqual([]);
});

it('includes the selected non-sensitive payment type on add_payment_info', () => {
  publishGoogleCommerceIntent('AddPaymentInfo', {
    value: 100, payment_type: 'cashfree', contents: [{ id: '101', item_price: 100, quantity: 1 }],
  }, 'payment-1');
  expect((state.dataLayer[0] as { ecommerce: Record<string, unknown> }).ecommerce).toMatchObject({ payment_type: 'cashfree' });
});

it('does not publish analytics or marketing events without optional consent', () => {
  vi.mocked(hasCookieConsent).mockReturnValue(false);
  const gtag = vi.fn();
  state.gtag = gtag;
  expect(publishGoogleCommerceEvent('view_item', { items: [{ item_id: '101', quantity: 1 }] })).toBe(false);
  expect(publishGooglePageView('/', 'Home')).toBe(false);
  expect(gtag).not.toHaveBeenCalled();
  expect(state.dataLayer).toEqual([]);
});

it('omits query-bearing sensitive and admin page views and emits a clean public path', () => {
  const gtag = vi.fn();
  state.gtag = gtag;
  expect(publishGooglePageView('/search', 'Search')).toBe(false);
  expect(publishGooglePageView('/profile/orders', 'Orders')).toBe(false);
  expect(publishGooglePageView('/product/tulsi-mala?email=x%40example.com', 'Tulsi Mala')).toBe(true);
  expect(gtag).toHaveBeenCalledWith('event', 'page_view', {
    page_path: '/product/tulsi-mala',
    page_location: `${window.location.origin}/product/tulsi-mala`,
    page_referrer: '',
    page_title: 'Tulsi Mala',
    send_to: GOOGLE_MEASUREMENT_ID,
  });
});

it('retains the landing campaign after navigation and drops unapproved query data', async () => {
  const gtag = vi.fn();
  state.gtag = gtag;
  window.history.replaceState({}, '', '/?utm_source=facebook&utm_medium=paid_social&gclid=Test-Click_1&utm_content=test%40example.com');
  vi.resetModules();
  try {
    const { hasCookieConsent: consent } = await import('./cookieConsent');
    vi.mocked(consent).mockReturnValue(true);
    const { publishGooglePageView: publish } = await import('./googleCommerce');
    window.history.replaceState({}, '', '/collections/japa-meditation?email=test%40example.com');
    expect(publish('/collections/japa-meditation', 'Japa & Meditation', { firstTrackedPage: true })).toBe(true);
    expect(gtag).toHaveBeenLastCalledWith('event', 'page_view', expect.objectContaining({
      page_location: `${window.location.origin}/collections/japa-meditation?utm_source=facebook&utm_medium=paid_social&gclid=Test-Click_1`,
    }));
    expect(publish('/product/tulsi-mala', 'Tulsi Mala', { previousPath: '/collections/japa-meditation' })).toBe(true);
    expect(gtag).toHaveBeenLastCalledWith('event', 'page_view', expect.objectContaining({
      page_location: `${window.location.origin}/product/tulsi-mala`,
      page_referrer: `${window.location.origin}/collections/japa-meditation`,
    }));
    expect(publish('/oauth-callback', 'Sign in')).toBe(false);
    expect(publish('/thank-you?orderId=42', 'Order')).toBe(false);
  } finally {
    window.history.replaceState({}, '', '/');
  }
});
