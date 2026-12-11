import { useEffect, useRef } from 'react';
import { hasCookieConsent } from './cookieConsent';
import { GOOGLE_MEASUREMENT_ID } from './googleAttribution';
import type { Product } from '@/types/product';
import { getCatalogProductId } from '@/utils/productPresentation';

export type GoogleCommerceItem = {
  item_id: string;
  item_name?: string;
  item_category?: string;
  item_variant?: string;
  index?: number;
  price?: number;
  quantity: number;
};

export type GoogleCommerceEvent =
  | 'view_item_list'
  | 'select_item'
  | 'view_item'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'view_cart'
  | 'begin_checkout'
  | 'add_shipping_info'
  | 'add_payment_info';

type GoogleCommercePayload = {
  currency?: string;
  value?: number;
  items: GoogleCommerceItem[];
  item_list_id?: string;
  item_list_name?: string;
  shipping_tier?: string;
  payment_type?: string;
  coupon?: string;
};

type GoogleWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  __brajmartLoadMarketing?: () => void;
  __brajmartLegacyGtmEnabled?: boolean;
};

const legacyEventMap: Record<string, GoogleCommerceEvent> = {
  AddToCart: 'add_to_cart',
  InitiateCheckout: 'begin_checkout',
  AddPaymentInfo: 'add_payment_info',
  ViewContent: 'view_item',
};

const allowedEvents = new Set<GoogleCommerceEvent>([
  'view_item_list', 'select_item', 'view_item', 'add_to_cart', 'remove_from_cart',
  'view_cart', 'begin_checkout', 'add_shipping_info', 'add_payment_info',
]);

const safeString = (value: unknown, maxLength = 100) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

const safePrice = (value: unknown) => {
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? Math.round((price + Number.EPSILON) * 100) / 100 : undefined;
};

const safeQuantity = (value: unknown) => {
  const quantity = Math.floor(Number(value));
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 1;
};

const cleanItems = (items: GoogleCommerceItem[]) => items
  .filter((item) => item && typeof item === 'object')
  .map((item) => ({
    item_id: safeString(item.item_id),
    ...(safeString(item.item_name) ? { item_name: safeString(item.item_name) } : {}),
    ...(safeString(item.item_category) ? { item_category: safeString(item.item_category) } : {}),
    ...(safeString(item.item_variant) ? { item_variant: safeString(item.item_variant) } : {}),
    ...(Number.isSafeInteger(item.index) && Number(item.index) >= 0 ? { index: item.index } : {}),
    ...(safePrice(item.price) !== undefined ? { price: safePrice(item.price) } : {}),
    quantity: safeQuantity(item.quantity),
  }))
  .filter((item) => item.item_id || item.item_name);

export const productToGoogleCommerceItem = (product: Product, quantity = 1, index?: number): GoogleCommerceItem => {
  const attributeVariants = Object.entries(product.selectedAttributes || {})
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([name, value]) => `${name}: ${value}`);
  const variant = [
    product.selectedSize ? `Size: ${product.selectedSize}` : '',
    product.selectedPieces ? `${product.selectedPieces} pieces` : '',
    ...attributeVariants,
  ].filter(Boolean).join(' / ');

  return {
    item_id: getCatalogProductId(product),
    item_name: product.name,
    item_category: product.category,
    ...(variant ? { item_variant: variant } : {}),
    ...(index !== undefined ? { index } : {}),
    price: safePrice(product.price),
    quantity: safeQuantity(quantity),
  };
};

export const googleCommerceValue = (items: GoogleCommerceItem[]) => {
  const total = cleanItems(items).reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);
  return Math.round((total + Number.EPSILON) * 100) / 100;
};

const createGoogleEventId = (eventName: string) => {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `brajmart.${eventName}.${random}`;
};

export const publishGoogleCommerceEvent = (
  eventName: GoogleCommerceEvent,
  payload: GoogleCommercePayload,
  eventId = createGoogleEventId(eventName),
) => {
  if (typeof window === 'undefined' || window.location.pathname === '/search' || !allowedEvents.has(eventName) || !hasCookieConsent()) return false;

  const items = cleanItems(payload.items || []);
  if (!items.length) return false;

  const ecommerce = {
    currency: safeString(payload.currency, 3) || 'INR',
    ...(safePrice(payload.value) !== undefined ? { value: safePrice(payload.value) } : {}),
    ...(safeString(payload.item_list_id) ? { item_list_id: safeString(payload.item_list_id) } : {}),
    ...(safeString(payload.item_list_name) ? { item_list_name: safeString(payload.item_list_name) } : {}),
    ...(safeString(payload.shipping_tier) ? { shipping_tier: safeString(payload.shipping_tier, 64) } : {}),
    ...(safeString(payload.payment_type) ? { payment_type: safeString(payload.payment_type, 64) } : {}),
    ...(safeString(payload.coupon) ? { coupon: safeString(payload.coupon, 64) } : {}),
    items,
  };
  const googleWindow = window as GoogleWindow;
  googleWindow.__brajmartLoadMarketing?.();
  googleWindow.dataLayer ||= [];

  if (googleWindow.__brajmartLegacyGtmEnabled) {
    googleWindow.dataLayer.push({ event: eventName, event_id: eventId, ecommerce });
  } else if (typeof googleWindow.gtag === 'function') {
    googleWindow.gtag('event', eventName, { ...ecommerce, event_id: eventId, send_to: GOOGLE_MEASUREMENT_ID });
  } else {
    // Preserve a consented event for a late-loaded GTM instance; never emit purchase here.
    googleWindow.dataLayer.push({ event: eventName, event_id: eventId, ecommerce });
  }

  return true;
};

export const publishGoogleCommerceIntent = (
  eventName: string,
  params: Record<string, unknown>,
  eventId: string,
  googleItems?: GoogleCommerceItem[],
) => {
  const event = legacyEventMap[eventName];
  if (!event) return false;

  const contents = Array.isArray(params.contents) ? params.contents : [];
  const items = googleItems || contents.map((content, index) => ({
    item_id: String(content?.id || ''),
    ...(contents.length === 1 && safeString(params.content_name) ? { item_name: safeString(params.content_name) } : {}),
    ...(safeString(params.item_category) ? { item_category: safeString(params.item_category) } : {}),
    ...(safePrice(content?.item_price) !== undefined ? { price: safePrice(content?.item_price) } : {}),
    index,
    quantity: safeQuantity(content?.quantity),
  }));

  return publishGoogleCommerceEvent(event, {
    currency: safeString(params.currency, 3) || 'INR',
    value: safePrice(params.value),
    payment_type: safeString(params.payment_type, 64),
    items,
  }, eventId);
};

export const publishGoogleProductSelection = (product: Product, index: number) =>
  publishGoogleCommerceEvent('select_item', {
    items: [productToGoogleCommerceItem(product, 1, index)],
  });

export const useTrackGoogleItemList = (products: Product[], itemListId: string, itemListName: string) => {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const lastTrackedKey = useRef('');
  const productsRef = useRef(products);
  productsRef.current = products;
  const productSignature = products.map((product) => [product.id, product.slug, product.price, product.name, product.category, product.selectedSize, product.selectedPieces, JSON.stringify(product.selectedAttributes || {})].join(':')).join('|');

  useEffect(() => {
    if (!productSignature) return;
    const eventKey = `${itemListId}:${productSignature}`;
    if (lastTrackedKey.current === eventKey) return;

    let isVisible = false;
    const track = () => {
      if (!isVisible) return;
      if (lastTrackedKey.current === eventKey) return;
      const items = productsRef.current.map((product, index) => productToGoogleCommerceItem(product, 1, index));
      const published = publishGoogleCommerceEvent('view_item_list', {
        item_list_id: itemListId,
        item_list_name: itemListName,
        items,
      });
      if (published) lastTrackedKey.current = eventKey;
    };

    const element = elementRef.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      isVisible = true;
      track();
    } else {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          isVisible = true;
          track();
        }
      }, { threshold: 0.01 });
      observer.observe(element);
      const handleConsentUpdate = () => track();
      window.addEventListener('brajmart:consent-updated', handleConsentUpdate);
      return () => {
        observer.disconnect();
        window.removeEventListener('brajmart:consent-updated', handleConsentUpdate);
      };
    }
    const handleConsentUpdate = () => track();
    window.addEventListener('brajmart:consent-updated', handleConsentUpdate);
    return () => window.removeEventListener('brajmart:consent-updated', handleConsentUpdate);
  }, [itemListId, itemListName, productSignature]);

  return elementRef;
};

const privatePagePath = /^\/(?:account|admin|profile|orders|my-orders|oauth(?:-callback)?|verify-email|verify-otp|forgot-password|payment-status|thank-you|track-orders?|search|cart\/(?:recover|unsubscribe)|email\/unsubscribe)(?:\/|$)/i;
const campaignParameters = [
  'utm_id', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'utm_source_platform', 'utm_creative_format', 'utm_marketing_tactic',
  'gclid', 'dclid', 'gbraid', 'wbraid', 'gclsrc', 'gad_source', 'gad_campaignid',
];

const readCampaign = (search: string) => {
  const query = new URLSearchParams(search);
  const campaign = new URLSearchParams();
  for (const name of campaignParameters) {
    const value = query.get(name);
    if (value && /^[\p{L}\p{N}_.~ +\-]{1,150}$/u.test(value)) campaign.set(name, value);
  }
  return campaign;
};

// Keep the original campaign in memory so consent given after a route change
// still attributes the first measured page to the arriving campaign.
const landingCampaign = typeof window !== 'undefined' && !privatePagePath.test(window.location.pathname)
  ? readCampaign(window.location.search)
  : new URLSearchParams();

const getPageReferrer = (value: string) => {
  try {
    const referrer = new URL(value);
    if (!/^https?:$/.test(referrer.protocol) || referrer.username || referrer.password) return '';
    if (referrer.origin !== window.location.origin) return referrer.origin + '/';
    return privatePagePath.test(referrer.pathname) ? '' : referrer.origin + referrer.pathname;
  } catch {
    return '';
  }
};

export const publishGooglePageView = (
  pathname: string,
  pageTitle: string,
  { firstTrackedPage = false, previousPath = '' } = {},
) => {
  const safePath = pathname.split(/[?#]/, 1)[0];
  if (!safePath.startsWith('/') || safePath.startsWith('//') || privatePagePath.test(safePath)) return false;
  if (typeof window === 'undefined' || !hasCookieConsent()) return false;

  const googleWindow = window as GoogleWindow;
  googleWindow.__brajmartLoadMarketing?.();
  googleWindow.dataLayer ||= [];
  const location = new URL(window.location.origin + safePath);
  if (firstTrackedPage) {
    const campaign = new URLSearchParams(landingCampaign);
    const currentCampaign = readCampaign(window.location.search);
    currentCampaign.forEach((value, name) => campaign.set(name, value));
    location.search = campaign.toString();
  }
  const data = {
    page_path: safePath,
    page_location: location.href,
    page_referrer: getPageReferrer(previousPath ? window.location.origin + previousPath : document.referrer),
    page_title: safeString(pageTitle, 160),
  };
  if (googleWindow.__brajmartLegacyGtmEnabled) {
    googleWindow.dataLayer.push({ event: 'page_view', ...data });
  } else if (typeof googleWindow.gtag === 'function') {
    googleWindow.gtag('event', 'page_view', { ...data, send_to: GOOGLE_MEASUREMENT_ID });
  } else {
    googleWindow.dataLayer.push({ event: 'page_view', ...data });
  }
  return true;
};
