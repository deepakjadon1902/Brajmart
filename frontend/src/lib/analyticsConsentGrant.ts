import { getApiBase } from './api';

const PENDING_REVOCATION_KEY = 'brajmart-analytics-revocation-pending';
let operationQueue: Promise<unknown> = Promise.resolve();
let latestGrantRequest: Promise<boolean> | null = null;
let revocationRequest: Promise<boolean> | null = null;
let revocationPendingInMemory = false;
let consentActionRevision = 0;
let currentGrantState: 'unknown' | 'pending' | 'ready' | 'failed' = 'unknown';
let retryTimer: number | null = null;
let retryDelayMs = 5_000;

const hasPendingRevocation = () => {
  if (revocationPendingInMemory) return true;
  if (typeof window === 'undefined') return false;
  try { return window.localStorage.getItem(PENDING_REVOCATION_KEY) === '1'; }
  catch { return false; }
};

const markRevocationPending = () => {
  revocationPendingInMemory = true;
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(PENDING_REVOCATION_KEY, '1'); } catch { /* The current page still retries in memory. */ }
};

const clearRevocationPending = () => {
  revocationPendingInMemory = false;
  if (typeof window === 'undefined') return;
  try { window.localStorage.removeItem(PENDING_REVOCATION_KEY); } catch { /* The server has already revoked the grant. */ }
};

const enqueue = <T,>(operation: () => Promise<T>) => {
  const next = operationQueue.then(operation, operation);
  operationQueue = next.then(() => undefined, () => undefined);
  return next;
};

/** Web Locks serialize cookie-generation changes across same-origin tabs. */
const withBrowserConsentLock = <T,>(action: 'accept' | 'withdraw', operation: () => Promise<T>) => {
  const lockManager = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (lockManager?.request) {
    return lockManager.request('brajmart-analytics-consent-v1', { mode: 'exclusive' }, operation);
  }
  // Issuing without cross-tab coordination can create unrevokable parallel
  // initial grants. Fail closed for new grants on browsers without Web Locks;
  // withdrawal remains available for grants created by a supported browser.
  if (action === 'accept') return Promise.resolve(false as T);
  return operation();
};

const consentRequest = async (action: 'accept' | 'withdraw') => {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5_000);
  try {
    return await fetch(`${getApiBase()}/consent/analytics/${action === 'accept' ? 'grant' : 'revoke'}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Brajmart-Consent-Action': action,
      },
      body: '{}',
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
};

const scheduleRevocationRetry = () => {
  if (typeof window === 'undefined' || retryTimer !== null || !hasPendingRevocation()) return;
  retryTimer = window.setTimeout(() => {
    retryTimer = null;
    void retryPendingAnalyticsConsentRevocation();
    retryDelayMs = Math.min(60_000, retryDelayMs * 2);
  }, retryDelayMs);
};

/** Called only by the explicit consent acceptance action. The backend issues the capability. */
export const issueAnalyticsConsentGrant = () => {
  const revision = ++consentActionRevision;
  currentGrantState = 'pending';
  const request = enqueue(() => withBrowserConsentLock('accept', async () => {
    try {
      let response = await consentRequest('accept');
      if (response.status === 409) {
        await new Promise((resolve) => window.setTimeout(resolve, 50));
        response = await consentRequest('accept');
      }
      if (!response.ok) return false;
      if (revision === consentActionRevision) {
        clearRevocationPending();
        currentGrantState = 'ready';
      }
      retryDelayMs = 5_000;
      return true;
    } catch {
      return false;
    }
  }));
  latestGrantRequest = request;
  void request.finally(() => {
    if (revision === consentActionRevision && currentGrantState === 'pending') currentGrantState = 'failed';
    if (latestGrantRequest === request) latestGrantRequest = null;
  });
  return request;
};

/** Local refusal is immediate; this authenticated-by-capability request is retried if offline. */
export const revokeAnalyticsConsentGrant = () => {
  const revision = ++consentActionRevision;
  currentGrantState = 'failed';
  markRevocationPending();
  if (revocationRequest) return revocationRequest;
  const request = enqueue(() => withBrowserConsentLock('withdraw', async () => {
    if (!hasPendingRevocation()) return true;
    try {
      const response = await consentRequest('withdraw');
      if (!response.ok) return false;
      if (revision === consentActionRevision) clearRevocationPending();
      retryDelayMs = 5_000;
      return true;
    } catch {
      return false;
    }
  }));
  revocationRequest = request;
  void request.finally(() => {
    if (revocationRequest === request) revocationRequest = null;
    if (!hasPendingRevocation()) retryDelayMs = 5_000;
    else scheduleRevocationRetry();
  });
  return request;
};

export const retryPendingAnalyticsConsentRevocation = () => {
  if (!hasPendingRevocation()) return Promise.resolve(true);
  return revokeAnalyticsConsentGrant();
};

/**
 * Wait long enough for the HttpOnly grant cookie to be set before checkout
 * snapshots the Google client/session identifiers. A short wait here can
 * permanently lose purchase attribution when the visitor accepts cookies and
 * submits checkout immediately after the banner closes.
 */
export const waitForAnalyticsConsentGrant = async (timeoutMs = 2_000) => {
  if (hasPendingRevocation()) return false;
  const pending = latestGrantRequest;
  if (!pending) return currentGrantState !== 'failed';
  const revision = consentActionRevision;
  // The grant request can finish independently of a shopper submitting payment.
  return new Promise<boolean>((resolve) => {
    const timer = window.setTimeout(() => resolve(false), timeoutMs);
    const finish = (granted: boolean) => {
      window.clearTimeout(timer);
      resolve(granted && revision === consentActionRevision && !hasPendingRevocation());
    };
    void pending.then(finish, () => finish(false));
  });
};

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void retryPendingAnalyticsConsentRevocation(); });
}
