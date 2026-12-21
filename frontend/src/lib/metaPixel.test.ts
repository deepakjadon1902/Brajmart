import { describe, expect, it, vi, beforeEach } from 'vitest';
import { getMetaAttributionContext, productToMetaPixelParams, toPositiveMetaValue, trackMetaPixelEvent } from './metaPixel';
import type { Product } from '@/types/product';
import trackingConfig from '../../tracking-config.json';

const { metaPixelId } = trackingConfig;

const consentMock = vi.hoisted(() => ({ hasCookieConsent: vi.fn(() => true) }));
vi.mock('./cookieConsent', () => consentMock);

const product = (price: number): Product => ({
  id: 'tilak-1',
  name: 'Tilak',
  slug: 'tilak',
  price,
  image: '/tilak.jpg',
  category: 'Puja',
  rating: 5,
  reviewCount: 1,
  inStock: true,
});

describe('metaPixel', () => {
  beforeEach(() => {
    consentMock.hasCookieConsent.mockReturnValue(true);
    window.fbq = vi.fn();
    delete window.__brajmartLoadMarketing;
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ ok: true }),
    }) as unknown as typeof fetch;
  });

  it('normalizes valid values to positive numeric money values', () => {
    expect(toPositiveMetaValue('9.90')).toBe(9.9);
    expect(toPositiveMetaValue(9)).toBe(9);
    expect(toPositiveMetaValue(9.999)).toBe(10);
  });

  it('rejects missing, zero, negative, and non-numeric values', () => {
    expect(toPositiveMetaValue(null)).toBeUndefined();
    expect(toPositiveMetaValue(0)).toBeUndefined();
    expect(toPositiveMetaValue(-1)).toBeUndefined();
    expect(toPositiveMetaValue('abc')).toBeUndefined();
  });

  it('uses the catalog ID for a cart variant in both Meta product fields', () => {
    expect(productToMetaPixelParams({ ...product(99), id: 'tilak-1::size=medium' }, 2)).toMatchObject({
      content_ids: ['tilak-1'],
      contents: [{ id: 'tilak-1', item_price: 99, quantity: 2 }],
      value: 198,
    });
  });

  it('does not send invalid value fields to Meta Pixel', () => {
    trackMetaPixelEvent('AddToCart', { value: 0, currency: 'INR' });

    expect(window.fbq).toHaveBeenCalledWith('trackSingle', metaPixelId, 'AddToCart', { currency: 'INR' }, expect.objectContaining({
      eventID: expect.stringContaining('brajmart.AddToCart.'),
    }));
  });

  it('does not publish marketing events before optional cookie consent', () => {
    consentMock.hasCookieConsent.mockReturnValue(false);

    expect(trackMetaPixelEvent('AddToCart', productToMetaPixelParams(product(99)))).toBe('');
    expect(getMetaAttributionContext()).toEqual({ marketingConsent: false });
    expect(window.fbq).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('does not load or publish third-party marketing events on free-text search URLs', () => {
    window.history.replaceState({}, '', '/search?q=person%40example.com');

    expect(trackMetaPixelEvent('Search', { content_type: 'product' })).toBe('');
    expect(window.fbq).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    window.history.replaceState({}, '', '/');
  });

  it('omits free-text search terms and query strings from server-side analytics payloads', () => {
    window.history.replaceState({}, '', '/products?sort=featured');

    trackMetaPixelEvent('Search', { search_string: 'person@example.com', content_type: 'product' }, {
      userData: { email: 'person@example.com', phone: '+911234567890' },
    });

    expect(window.fbq).toHaveBeenCalledWith('trackSingle', metaPixelId, 'Search', {
      currency: 'INR',
      content_type: 'product',
    }, expect.any(Object));
    const request = vi.mocked(global.fetch).mock.calls[0]?.[1] as RequestInit;
    const payload = JSON.parse(String(request?.body || '{}'));
    expect(payload.customData).not.toHaveProperty('search_string');
    expect(payload.userData).toEqual({ clientUserAgent: window.navigator.userAgent });
    expect(payload.marketingConsent).toBe(true);
    expect(payload.eventSourceUrl).toBe(`${window.location.origin}/products`);
    window.history.replaceState({}, '', '/');
  });

  it('captures Meta browser and click identifiers in the consented attribution context', () => {
    document.cookie = '_fbp=fb.1.1700000000000.123456789; path=/';
    document.cookie = '_fbc=fb.1.1700000000000.test-click; path=/';

    expect(getMetaAttributionContext()).toMatchObject({
      marketingConsent: true,
      fbp: 'fb.1.1700000000000.123456789',
      fbc: 'fb.1.1700000000000.test-click',
    });

    document.cookie = '_fbp=; Max-Age=0; path=/';
    document.cookie = '_fbc=; Max-Age=0; path=/';
  });

  it('sends valid value fields as numbers to Meta Pixel', () => {
    trackMetaPixelEvent('AddToCart', { value: '9.90' });

    expect(window.fbq).toHaveBeenCalledWith('trackSingle', metaPixelId, 'AddToCart', {
      currency: 'INR',
      value: 9.9,
    }, expect.objectContaining({
      eventID: expect.stringContaining('brajmart.AddToCart.'),
    }));
  });

  it('blocks purchase events without a confirmed order payload', () => {
    const eventId = trackMetaPixelEvent('Purchase', { value: '9.90' });

    expect(eventId).toBe('');
    expect(window.fbq).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('blocks purchase events even with an order payload because the backend sends verified purchases', () => {
    const eventId = trackMetaPixelEvent('Purchase', {
      content_ids: ['101'],
      contents: [{ id: '101', item_price: 199, quantity: 2 }],
      currency: 'INR',
      order_id: 1234,
      value: 398,
    }, {
      eventId: 'brajmart.Purchase.order.1234',
    });

    expect(eventId).toBe('');
    expect(window.fbq).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('sends matching browser and server event IDs for deduplication', () => {
    const eventId = trackMetaPixelEvent('AddToCart', { content_ids: ['tilak-1'] });

    expect(window.fbq).toHaveBeenCalledWith('trackSingle', metaPixelId, 'AddToCart', expect.any(Object), { eventID: eventId });
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/meta/conversions'), expect.objectContaining({
      method: 'POST',
      body: expect.stringContaining(`"eventId":"${eventId}"`),
    }));
  });

  it.each(['purchase', 'PURCHASE', ' Purchase ', 'unknown', '__proto__'])('rejects unsupported runtime event %s before any tracking', (eventName) => {
    expect(trackMetaPixelEvent(eventName as Parameters<typeof trackMetaPixelEvent>[0])).toBe('');
    expect(window.fbq).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('a broken browser SDK cannot interrupt shopping or the server tracking fallback', () => {
    window.fbq = vi.fn(() => { throw new Error('SDK failure'); });
    expect(() => trackMetaPixelEvent('AddToCart', productToMetaPixelParams(product(99)))).not.toThrow();
    expect(global.fetch).toHaveBeenCalledWith(expect.stringContaining('/meta/conversions'), expect.objectContaining({ method: 'POST' }));
  });

  it('loads deferred marketing before sending browser pixel events', () => {
    window.fbq = undefined;
    const fbq = vi.fn();
    window.__brajmartLoadMarketing = vi.fn(() => {
      window.fbq = fbq;
    });

    trackMetaPixelEvent('AddToCart', productToMetaPixelParams(product(99)));

    expect(window.__brajmartLoadMarketing).toHaveBeenCalledOnce();
    expect(fbq).toHaveBeenCalledWith('trackSingle', metaPixelId, 'AddToCart', expect.objectContaining({
      content_ids: ['tilak-1'],
      content_type: 'product',
      contents: [{ id: 'tilak-1', item_price: 99, quantity: 1 }],
      currency: 'INR',
      value: 99,
    }), expect.objectContaining({
      eventID: expect.stringContaining('brajmart.AddToCart.'),
    }));
  });

  it('does not send a direct browser fallback when fbq is available', () => {
    const imageSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    let fallbackSrc = '';
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true,
      get() {
        return imageSrc?.get?.call(this) || fallbackSrc;
      },
      set(value) {
        fallbackSrc = String(value);
        imageSrc?.set?.call(this, value);
      },
    });

    try {
      trackMetaPixelEvent('AddToCart', productToMetaPixelParams(product(99)));

      expect(fallbackSrc).toBe('');
    } finally {
      if (imageSrc) {
        Object.defineProperty(HTMLImageElement.prototype, 'src', imageSrc);
      }
    }
  });

  it('sends a direct browser AddToCart pixel fallback with product data when fbq is unavailable', () => {
    window.fbq = undefined;
    const imageSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    let fallbackSrc = '';
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true,
      get() {
        return imageSrc?.get?.call(this) || fallbackSrc;
      },
      set(value) {
        fallbackSrc = String(value);
        imageSrc?.set?.call(this, value);
      },
    });

    try {
      const eventId = trackMetaPixelEvent('AddToCart', productToMetaPixelParams(product(99)));
      const fallbackUrl = new URL(fallbackSrc);

      expect(fallbackUrl.origin).toBe('https://www.facebook.com');
      expect(fallbackUrl.pathname).toBe('/tr');
      expect(fallbackUrl.searchParams.get('id')).toBe(metaPixelId);
      expect(fallbackUrl.searchParams.get('ev')).toBe('AddToCart');
      expect(fallbackUrl.searchParams.get('eid')).toBe(eventId);
      expect(fallbackUrl.searchParams.get('cd[currency]')).toBe('INR');
      expect(fallbackUrl.searchParams.get('cd[value]')).toBe('99');
      expect(fallbackUrl.searchParams.get('cd[content_ids]')).toBe(JSON.stringify(['tilak-1']));
      expect(fallbackUrl.searchParams.get('cd[content_type]')).toBe('product');
      expect(JSON.parse(fallbackUrl.searchParams.get('cd[contents]') || '[]')).toEqual([{ id: 'tilak-1', item_price: 99, quantity: 1 }]);
    } finally {
      if (imageSrc) {
        Object.defineProperty(HTMLImageElement.prototype, 'src', imageSrc);
      }
    }
  });

  it('sends direct browser pixel fallbacks for checkout and payment info only when fbq is unavailable', () => {
    window.fbq = undefined;
    const imageSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    const fallbackSrcs: string[] = [];
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true,
      get() {
        return imageSrc?.get?.call(this) || fallbackSrcs[fallbackSrcs.length - 1] || '';
      },
      set(value) {
        fallbackSrcs.push(String(value));
        imageSrc?.set?.call(this, value);
      },
    });

    try {
      trackMetaPixelEvent('InitiateCheckout', {
        content_ids: ['tilak-1'],
        content_type: 'product',
        contents: [{ id: 'tilak-1', item_price: 99, quantity: 1 }],
        num_items: 1,
        value: 99,
      });
      trackMetaPixelEvent('AddPaymentInfo', {
        content_ids: ['tilak-1'],
        content_type: 'product',
        contents: [{ id: 'tilak-1', item_price: 99, quantity: 1 }],
        num_items: 1,
        payment_method: 'Razorpay',
        value: 99,
      });
      const fallbackUrls = fallbackSrcs.map((src) => new URL(src));
      expect(fallbackUrls.map((url) => url.searchParams.get('ev'))).toEqual([
        'InitiateCheckout',
        'AddPaymentInfo',
      ]);
      fallbackUrls.forEach((url) => {
        expect(url.origin).toBe('https://www.facebook.com');
        expect(url.pathname).toBe('/tr');
        expect(url.searchParams.get('id')).toBe(metaPixelId);
        expect(url.searchParams.get('cd[currency]')).toBe('INR');
        expect(url.searchParams.get('cd[value]')).toBe('99');
        expect(url.searchParams.get('cd[content_ids]')).toBe(JSON.stringify(['tilak-1']));
        expect(JSON.parse(url.searchParams.get('cd[contents]') || '[]')).toEqual([{ id: 'tilak-1', item_price: 99, quantity: 1 }]);
      });
      expect(fallbackUrls[1].searchParams.has('cd[payment_method]')).toBe(false);
    } finally {
      if (imageSrc) {
        Object.defineProperty(HTMLImageElement.prototype, 'src', imageSrc);
      }
    }
  });

  it('builds product params with a positive numeric value', () => {
    expect(productToMetaPixelParams(product(49.995), 2)).toMatchObject({
      contents: [{ id: 'tilak-1', item_price: 50, quantity: 2 }],
      num_items: 2,
      value: 100,
    });
  });

  it('omits product value when catalog price is not greater than zero', () => {
    expect(productToMetaPixelParams(product(0))).not.toHaveProperty('value');
  });
});
