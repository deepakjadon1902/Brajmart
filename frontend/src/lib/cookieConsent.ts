const CONSENT_KEY = 'brajmart-cookie-consent';
const CONSENT_VERSION = '2026-10';
const ACCEPTED_COOKIE_VALUE = `accepted:${CONSENT_VERSION}`;
const DISMISSED_COOKIE_VALUE = `dismissed:${CONSENT_VERSION}`;
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;

type ConsentWindow = Window & {
  __brajmartLoadMarketing?: () => void;
  __brajmartRevokeMarketing?: () => void;
};

type ConsentRecord = {
  accepted: boolean;
  version: string;
  acceptedAt?: string;
  dismissedAt?: string;
};

const readCookie = (name: string) => {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&')}=([^;]*)`));
  try { return match ? decodeURIComponent(match[1]) : ''; }
  catch { return ''; }
};

const readStoredConsent = (): ConsentRecord | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed as ConsentRecord : null;
  } catch {
    return null;
  }
};

export const hasCookieConsent = () => {
  const stored = readStoredConsent();
  if (stored) return Boolean(stored.accepted && stored.version === CONSENT_VERSION);
  const cookieValue = readCookie(CONSENT_KEY);
  if (cookieValue === ACCEPTED_COOKIE_VALUE) return true;
  if (cookieValue === 'accepted' && !stored) return true;
  return false;
};

export const hasSeenCookieNotice = () => {
  const cookieValue = readCookie(CONSENT_KEY);
  if (cookieValue === ACCEPTED_COOKIE_VALUE || cookieValue === DISMISSED_COOKIE_VALUE) return true;

  const stored = readStoredConsent();
  if ((cookieValue === 'accepted' || cookieValue === 'dismissed') && !stored) return true;
  return Boolean(stored?.version === CONSENT_VERSION && (stored.accepted || stored.dismissedAt));
};

const saveCookieNoticeChoice = (record: ConsentRecord, cookieValue: string) => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
  } catch {
    // Consent still falls back to the browser cookie below.
  }

  document.cookie = `${CONSENT_KEY}=${cookieValue}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
};

export const acceptCookieConsent = () => {
  const record: ConsentRecord = {
    accepted: true,
    version: CONSENT_VERSION,
    acceptedAt: new Date().toISOString(),
  };

  saveCookieNoticeChoice(record, ACCEPTED_COOKIE_VALUE);
  const consentWindow = window as ConsentWindow;
  consentWindow.__brajmartLoadMarketing?.();
  window.dispatchEvent(new window.Event('brajmart:consent-updated'));
};

export const dismissCookieNotice = () => {
  const record: ConsentRecord = {
    accepted: false,
    version: CONSENT_VERSION,
    dismissedAt: new Date().toISOString(),
  };

  saveCookieNoticeChoice(record, DISMISSED_COOKIE_VALUE);
  const consentWindow = window as ConsentWindow;
  consentWindow.__brajmartRevokeMarketing?.();
  window.dispatchEvent(new window.Event('brajmart:consent-updated'));
};

export const openCookiePreferences = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new window.Event('brajmart:open-cookie-preferences'));
  }
};
