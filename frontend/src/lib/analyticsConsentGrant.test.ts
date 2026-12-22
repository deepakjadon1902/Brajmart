import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  issueAnalyticsConsentGrant,
  revokeAnalyticsConsentGrant,
  retryPendingAnalyticsConsentRevocation,
  waitForAnalyticsConsentGrant,
} from './analyticsConsentGrant';

vi.mock('./api', () => ({ getApiBase: () => 'https://api.example.test/api' }));

const fetchMock = vi.fn();
let consentLockQueue: Promise<unknown>;
const lockRequest = vi.fn((_: string, __: { mode: 'exclusive' }, operation: () => Promise<unknown>) => {
  const result = consentLockQueue.then(operation, operation);
  consentLockQueue = result.then(() => undefined, () => undefined);
  return result;
});
beforeEach(() => {
  localStorage.clear();
  consentLockQueue = Promise.resolve();
  lockRequest.mockClear();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, status: 204 });
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('navigator', { locks: { request: lockRequest } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllTimers();
  vi.unstubAllGlobals();
});

it('requests a server-issued grant only on acceptance and sends no consent boolean or grant secret', async () => {
  await issueAnalyticsConsentGrant();
  expect(fetchMock).toHaveBeenCalledOnce();
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe('https://api.example.test/api/consent/analytics/grant');
  expect(request).toMatchObject({ method: 'POST', credentials: 'include', cache: 'no-store' });
  expect(request.headers).toEqual({ 'Content-Type': 'application/json', 'X-Brajmart-Consent-Action': 'accept' });
  expect(request.body).toBe('{}');
  expect(JSON.stringify(request)).not.toMatch(/analyticsConsent|grantToken|clientId|sessionId/i);
  expect(lockRequest).toHaveBeenCalledWith('brajmart-analytics-consent-v1', { mode: 'exclusive' }, expect.any(Function));
  expect(await waitForAnalyticsConsentGrant()).toBe(true);
});

it('keeps revocation pending after network failure and retries the same capability action', async () => {
  vi.useFakeTimers();
  fetchMock.mockResolvedValueOnce({ ok: false, status: 503 }).mockResolvedValueOnce({ ok: true, status: 204 });
  expect(await revokeAnalyticsConsentGrant()).toBe(false);
  expect(localStorage.getItem('brajmart-analytics-revocation-pending')).toBe('1');
  expect(await waitForAnalyticsConsentGrant()).toBe(false);
  expect(await retryPendingAnalyticsConsentRevocation()).toBe(true);
  expect(localStorage.getItem('brajmart-analytics-revocation-pending')).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls.every(([, request]) => request.credentials === 'include')).toBe(true);
});

it('lets checkout continue while the browser consent grant is still pending', async () => {
  vi.useFakeTimers();
  let finishGrant: ((response: { ok: boolean; status: number }) => void) | undefined;
  fetchMock.mockImplementationOnce(() => new Promise((resolve) => { finishGrant = resolve; }));
  const request = issueAnalyticsConsentGrant();
  const checkoutWait = waitForAnalyticsConsentGrant();
  await vi.advanceTimersByTimeAsync(2_000);
  expect(await checkoutWait).toBe(false);
  finishGrant?.({ ok: true, status: 204 });
  expect(await request).toBe(true);
  expect(await waitForAnalyticsConsentGrant()).toBe(true);
});

it('serializes accept and withdrawal so a late grant response cannot undo withdrawal', async () => {
  let finishGrant: ((value: { ok: boolean; status: number }) => void) | undefined;
  fetchMock.mockImplementationOnce(() => new Promise((resolve) => { finishGrant = resolve; }));
  const acceptance = issueAnalyticsConsentGrant();
  while (!finishGrant) await new Promise((resolve) => setTimeout(resolve, 0));
  const withdrawal = revokeAnalyticsConsentGrant();
  finishGrant?.({ ok: true, status: 204 });
  expect(await acceptance).toBe(true);
  expect(await withdrawal).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'https://api.example.test/api/consent/analytics/grant',
    'https://api.example.test/api/consent/analytics/revoke',
  ]);
  expect(lockRequest).toHaveBeenCalledTimes(2);
  expect(localStorage.getItem('brajmart-analytics-revocation-pending')).toBeNull();
  expect(await waitForAnalyticsConsentGrant()).toBe(false);
});

it('keeps a newer withdrawal pending when an older revocation response finishes late', async () => {
  let finishWithdrawal: ((value: { ok: boolean; status: number }) => void) | undefined;
  fetchMock.mockImplementationOnce(() => new Promise((resolve) => { finishWithdrawal = resolve; }));
  const firstWithdrawal = revokeAnalyticsConsentGrant();
  while (!finishWithdrawal) await new Promise((resolve) => setTimeout(resolve, 0));

  const acceptance = issueAnalyticsConsentGrant();
  const latestWithdrawal = revokeAnalyticsConsentGrant();
  finishWithdrawal?.({ ok: true, status: 204 });
  await Promise.all([firstWithdrawal, latestWithdrawal, acceptance]);

  expect(localStorage.getItem('brajmart-analytics-revocation-pending')).toBe('1');
  expect(await retryPendingAnalyticsConsentRevocation()).toBe(true);
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    'https://api.example.test/api/consent/analytics/revoke',
    'https://api.example.test/api/consent/analytics/grant',
    'https://api.example.test/api/consent/analytics/revoke',
  ]);
  expect(localStorage.getItem('brajmart-analytics-revocation-pending')).toBeNull();
  expect(await waitForAnalyticsConsentGrant()).toBe(false);
});

it('fails closed for new grant creation when cross-tab locks are unavailable', async () => {
  vi.stubGlobal('navigator', {});
  expect(await issueAnalyticsConsentGrant()).toBe(false);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(await waitForAnalyticsConsentGrant()).toBe(false);
});
