import { hasCookieConsent } from './cookieConsent';
import { waitForAnalyticsConsentGrant } from './analyticsConsentGrant';
import trackingConfig from '../../tracking-config.json';

export const GOOGLE_MEASUREMENT_ID = import.meta.env.VITE_GA4_MEASUREMENT_ID?.trim() || trackingConfig.ga4MeasurementId;
type GoogleContext = { measurementId: string; analyticsConsent: boolean; clientId?: string; sessionId?: string };

export const getGooglePurchaseContext = async (): Promise<GoogleContext> => {
  const measurementId = GOOGLE_MEASUREMENT_ID;
  const base = { measurementId, analyticsConsent: hasCookieConsent() };
  if (!base.analyticsConsent || typeof window === 'undefined') return base;
  // Checkout may follow the consent click immediately. Give the server enough
  // time to issue the HttpOnly grant cookie so the order can retain its real
  // GA4 client/session identifiers instead of silently losing purchase joins.
  const grantReady = await waitForAnalyticsConsentGrant(2_000);
  if (!hasCookieConsent()) return { measurementId, analyticsConsent: false };
  if (!grantReady) return base;
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag !== 'function') return base;
  const get = (field: string) => new Promise<string>((resolve) => {
    const timer = window.setTimeout(() => resolve(''), 400);
    try { gtag('get', measurementId, field, (value: unknown) => { window.clearTimeout(timer); resolve(String(value ?? '')); }); }
    catch { window.clearTimeout(timer); resolve(''); }
  });
  const [clientId, sessionId] = await Promise.all([get('client_id'), get('session_id')]);
  if (!hasCookieConsent()) return { measurementId, analyticsConsent: false };
  return { ...base, ...(/^\d{1,20}\.\d{1,20}$/.test(clientId) ? { clientId } : {}), ...(/^\d{1,20}$/.test(sessionId) ? { sessionId } : {}) };
};
