import { beforeEach, expect, it, vi } from 'vitest';
import {
  acceptCookieConsent,
  dismissCookieNotice,
  hasCookieConsent,
  hasSeenCookieNotice,
  openCookiePreferences,
} from './cookieConsent';

const KEY = 'brajmart-cookie-consent';
const VERSION = '2026-10';

beforeEach(() => {
  localStorage.clear();
  document.cookie = `${KEY}=; path=/; max-age=0`;
  delete (window as Window & { __brajmartLoadMarketing?: () => void }).__brajmartLoadMarketing;
  delete (window as Window & { __brajmartRevokeMarketing?: () => void }).__brajmartRevokeMarketing;
});

it('grants optional consent and starts the marketing loader', () => {
  const load = vi.fn();
  (window as Window & { __brajmartLoadMarketing?: () => void }).__brajmartLoadMarketing = load;
  const updated = vi.fn();
  window.addEventListener('brajmart:consent-updated', updated, { once: true });
  acceptCookieConsent();
  expect(hasCookieConsent()).toBe(true);
  expect(load).toHaveBeenCalledOnce();
  expect(updated).toHaveBeenCalledOnce();
});

it('withdraws consent and invokes marketing revocation', () => {
  const revoke = vi.fn();
  (window as Window & { __brajmartRevokeMarketing?: () => void }).__brajmartRevokeMarketing = revoke;
  dismissCookieNotice();
  expect(hasCookieConsent()).toBe(false);
  expect(hasSeenCookieNotice()).toBe(true);
  expect(revoke).toHaveBeenCalledOnce();
});

it('opens cookie preferences from another page control', () => {
  const listener = vi.fn();
  window.addEventListener('brajmart:open-cookie-preferences', listener, { once: true });
  openCookiePreferences();
  expect(listener).toHaveBeenCalledOnce();
});

it('requires the current consent version and lets stored refusal override a stale accepted cookie', () => {
  document.cookie = `${KEY}=accepted:${VERSION}; path=/`;
  localStorage.setItem(KEY, JSON.stringify({ accepted: false, version: VERSION, dismissedAt: new Date().toISOString() }));
  expect(hasCookieConsent()).toBe(false);
  localStorage.setItem(KEY, JSON.stringify({ accepted: true, version: 'old-version' }));
  expect(hasCookieConsent()).toBe(false);
});
