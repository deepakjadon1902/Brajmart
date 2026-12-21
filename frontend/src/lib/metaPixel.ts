import { Product } from '@/types/product';
import { getApiBase } from './api';
import { hasCookieConsent } from './cookieConsent';
import { publishGoogleCommerceIntent, type GoogleCommerceItem } from './googleCommerce';
import { metaPixelId } from '../../tracking-config.json';
import { getCatalogProductId } from '@/utils/productPresentation';

type MetaPixelEvent =
  | 'PageView'
  | 'ViewContent'
  | 'Search'
  | 'Contact'
  | 'AddPaymentInfo'
  | 'AddToCart'
  | 'AddToWishlist'
  | 'InitiateCheckout'
  | 'Lead'
  | 'Purchase';

type MetaPixelParams = {
  content_ids?: string[];
  content_name?: string;
  content_type?: string;
  contents?: Array<{
    id: string;
    item_price?: number;
    quantity?: number;
  }>;
  currency?: string;
  num_items?: number;
  value?: number | string;
  [key: string]: unknown;
};

type MetaPixelUserData = {
  email?: string;
  phone?: string;
  fbp?: string;
  fbc?: string;
};

type MetaPixelOptions = {
  eventId?: string;
  eventSourceUrl?: string;
  userData?: MetaPixelUserData;
  ecommerceItems?: GoogleCommerceItem[];
  ecommerceValue?: number;
  googlePaymentType?: string;
};

export type MetaAttributionContext = {
  marketingConsent: boolean;
  clientUserAgent?: string;
  eventSourceUrl?: string;
  fbp?: string;
  fbc?: string;
};

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    __brajmartLoadMarketing?: () => void;
    __brajmartTrackMetaPageView?: () => void;
  }
}

const DEFAULT_CURRENCY = 'INR';
const SENSITIVE_META_FIELDS = new Set([
  'address', 'billing_address', 'client_ip', 'client_ip_address', 'client_user_agent',
  'customer', 'customer_email', 'customer_name', 'customer_phone', 'email', 'external_id',
  'fbc', 'fbp', 'first_name', 'full_name', 'last_name', 'name', 'payment_id',
  'payment_method', 'payment_token', 'payment_type', 'phone', 'phone_number', 'postal_code',
  'query', 'shipping_address', 'search_string', 'user_agent', 'user_id', 'zip',
]);
const BROWSER_EVENTS = new Set<MetaPixelEvent>([
  'PageView', 'ViewContent', 'Search', 'Contact', 'AddPaymentInfo',
  'AddToCart', 'AddToWishlist', 'InitiateCheckout', 'Lead',
]);
const BROWSER_FALLBACK_EVENTS = new Set<MetaPixelEvent>([
  'AddToCart',
  'InitiateCheckout',
  'AddPaymentInfo',
]);

const getEventSourceUrl = () => {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}${window.location.pathname}`;
};

const getCookieValue = (name: string) => {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&')}=([^;]*)`));
  try { return match ? decodeURIComponent(match[1]) : ''; }
  catch { return ''; }
};

const getMetaBrowserIdentifiers = () => {
  if (typeof window === 'undefined' || !hasCookieConsent()) return {};
  const fbp = getCookieValue('_fbp');
  const storedFbc = getCookieValue('_fbc');
  let fbc = storedFbc;
  if (!fbc) {
    try {
      const fbclid = new URLSearchParams(window.location.search).get('fbclid');
      if (fbclid && /^[A-Za-z0-9._-]+$/.test(fbclid)) fbc = `fb.1.${Date.now()}.${fbclid}`;
    } catch {
      // Invalid URL state cannot contribute an attribution identifier.
    }
  }
  return {
    ...(fbp ? { fbp } : {}),
    ...(fbc ? { fbc } : {}),
  };
};

export const toPositiveMetaValue = (value: unknown): number | undefined => {
  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return undefined;
  return Math.round((amount + Number.EPSILON) * 100) / 100;
};

const normalizeMetaPixelParams = (params: MetaPixelParams): MetaPixelParams => {
  const cleanValue = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(cleanValue);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !SENSITIVE_META_FIELDS.has(key.toLowerCase()))
      .map(([key, nested]) => [key, cleanValue(nested)]));
  };
  const normalized = cleanValue(params) as MetaPixelParams;

  if ('value' in normalized) {
    const value = toPositiveMetaValue(normalized.value);
    if (value === undefined) {
      delete normalized.value;
    } else {
      normalized.value = value;
    }
  }

  return normalized;
};

export const createMetaEventId = (eventName: MetaPixelEvent) => {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `brajmart.${eventName}.${random}`;
};

export const getMetaAttributionContext = (): MetaAttributionContext => {
  const marketingConsent = typeof window !== 'undefined' && hasCookieConsent();
  return {
    marketingConsent,
    ...(marketingConsent ? {
      clientUserAgent: window.navigator?.userAgent || undefined,
      eventSourceUrl: getEventSourceUrl(),
      ...getMetaBrowserIdentifiers(),
    } : {}),
  };
};

const sendMetaConversionEvent = (eventName: MetaPixelEvent, eventId: string, params: MetaPixelParams, options: MetaPixelOptions) => {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;

  try {
    void fetch(`${getApiBase()}/meta/conversions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventName,
        eventId,
        marketingConsent: true,
        eventSourceUrl: options.eventSourceUrl || getEventSourceUrl(),
        userData: {
          clientUserAgent: window.navigator?.userAgent || '',
          ...getMetaBrowserIdentifiers(),
        },
        customData: {
          currency: DEFAULT_CURRENCY,
          ...params,
        },
      }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Optional analytics must never interrupt a cart update or checkout.
  }
};

const appendMetaPixelParam = (searchParams: URLSearchParams, key: string, value: unknown) => {
  if (value === undefined || value === null || value === '') return;
  const encodedValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
  searchParams.set(key, encodedValue);
};

const sendBrowserMetaPixelFallback = (eventName: MetaPixelEvent, eventId: string, params: MetaPixelParams) => {
  if (!BROWSER_FALLBACK_EVENTS.has(eventName) || typeof window === 'undefined' || typeof document === 'undefined') return;

  const searchParams = new URLSearchParams({
    id: metaPixelId,
    ev: eventName,
    dl: getEventSourceUrl() || '',
    if: 'false',
    ts: String(Date.now()),
  });

  appendMetaPixelParam(searchParams, 'eid', eventId);
  appendMetaPixelParam(searchParams, 'cd[currency]', params.currency || DEFAULT_CURRENCY);
  appendMetaPixelParam(searchParams, 'cd[value]', params.value);
  appendMetaPixelParam(searchParams, 'cd[content_ids]', params.content_ids);
  appendMetaPixelParam(searchParams, 'cd[content_name]', params.content_name);
  appendMetaPixelParam(searchParams, 'cd[content_type]', params.content_type);
  appendMetaPixelParam(searchParams, 'cd[contents]', params.contents);
  appendMetaPixelParam(searchParams, 'cd[num_items]', params.num_items);
  appendMetaPixelParam(searchParams, 'cd[order_id]', params.order_id);

  const pixel = document.createElement('img');
  pixel.width = 1;
  pixel.height = 1;
  pixel.alt = '';
  pixel.style.display = 'none';
  pixel.referrerPolicy = 'no-referrer-when-downgrade';
  pixel.src = `https://www.facebook.com/tr?${searchParams.toString()}`;
  (document.body || document.head || document.documentElement).appendChild(pixel);
};

export const trackMetaPixelEvent = (eventName: MetaPixelEvent, params: MetaPixelParams = {}, options: MetaPixelOptions = {}) => {
  if (typeof window === 'undefined' || window.location.pathname === '/search' || !BROWSER_EVENTS.has(eventName) || !hasCookieConsent()) return '';

  const eventId = options.eventId || createMetaEventId(eventName);
  const normalizedParams: MetaPixelParams = {
    currency: DEFAULT_CURRENCY,
    ...normalizeMetaPixelParams(params),
  };
  if (eventName === 'Search') delete normalizedParams.search_string;
  const safeUserData = options.userData ? { ...options.userData } : undefined;
  if (safeUserData) {
    delete safeUserData.email;
    delete safeUserData.phone;
  }
  const safeOptions = { ...options, userData: safeUserData };

  try {
    const googleParams = typeof options.ecommerceValue === 'number'
      ? { ...normalizedParams, value: options.ecommerceValue }
      : normalizedParams;
    if (options.googlePaymentType) googleParams.payment_type = options.googlePaymentType;
    const googlePublished = publishGoogleCommerceIntent(eventName, googleParams, eventId, options.ecommerceItems);
    if (!googlePublished) window.__brajmartLoadMarketing?.();
  } catch {
    // Another tag may replace dataLayer; keep the shopping action working.
  }

  let browserSent = false;
  try {
    if (typeof window.fbq === 'function') {
      window.fbq('trackSingle', metaPixelId, eventName, normalizedParams, { eventID: eventId });
      browserSent = true;
    }
  } catch {
    // A blocked/broken SDK can fall back without preventing CAPI delivery.
  }

  if (!browserSent) {
    sendBrowserMetaPixelFallback(eventName, eventId, normalizedParams);
  }
  sendMetaConversionEvent(eventName, eventId, normalizedParams, safeOptions);
  return eventId;
};

export const productToMetaPixelParams = (product: Product, quantity = 1): MetaPixelParams => {
  const catalogId = getCatalogProductId(product);
  const safeQuantity = Math.max(1, Number(quantity) || 1);
  const price = toPositiveMetaValue(product.price);
  const value = price === undefined ? undefined : toPositiveMetaValue(price * safeQuantity);
  const contents: MetaPixelParams['contents'] = [{
    id: catalogId,
    quantity: safeQuantity,
  }];

  if (price !== undefined) {
    contents[0].item_price = price;
  }

  const params: MetaPixelParams = {
    content_ids: [catalogId],
    content_name: product.name,
    content_type: 'product',
    contents,
    num_items: safeQuantity,
  };

  if (value !== undefined) {
    params.value = value;
  }

  return params;
};
