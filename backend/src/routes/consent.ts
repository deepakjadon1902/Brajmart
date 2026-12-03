import { Router, type Request, type Response } from 'express';
import { rateLimit } from '../middleware/rateLimit';
import { resolveCorsOrigins } from '../lib/environmentOrigins';
import {
  GOOGLE_CONSENT_COOKIE,
  GOOGLE_CONSENT_TTL_SECONDS,
  GoogleConsentGenerationConflictError,
  issueGoogleConsentGrant,
  readGoogleConsentToken,
  revokeGoogleConsentGrant,
} from '../lib/googleConsent';

const router = Router();
const allowedOrigins = resolveCorsOrigins(process.env, [
  'http://localhost:8080', 'http://127.0.0.1:8080',
  'http://localhost:8081', 'http://127.0.0.1:8081',
  'https://www.brajmart.com', 'https://brajmart.com',
]);
const consentLimiter = rateLimit('analytics-consent', {
  windowMs: 15 * 60_000,
  max: 30,
  message: 'Consent could not be updated right now. Please try again.',
});

export const isTrustedBrowserConsentMutation = (req: Request, action: 'accept' | 'withdraw') => {
  const origin = String(req.get('origin') || '');
  const fetchSite = String(req.get('sec-fetch-site') || '').toLowerCase();
  const contentType = String(req.get('content-type') || '').split(';')[0].trim().toLowerCase();
  return Boolean(origin && origin !== 'null' && allowedOrigins.includes(origin)
    && (!fetchSite || fetchSite === 'same-site' || fetchSite === 'same-origin')
    && contentType === 'application/json'
    && req.get('x-brajmart-consent-action') === action);
};

const cookieAttributes = (req: Request) => {
  const requestHost = String(req.hostname || '').toLowerCase().replace(/\.$/, '');
  const domain = requestHost === 'brajmart.com' || requestHost.endsWith('.brajmart.com') ? '; Domain=.brajmart.com' : '';
  const secure = process.env.NODE_ENV === 'production'
    || ['production', 'staging'].includes(String(process.env.APP_ENV || '').toLowerCase())
    || req.secure;
  return `Path=/api; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}${domain}`;
};

const setGrantCookie = (req: Request, res: Response, token: string) => {
  res.append('Set-Cookie', `${GOOGLE_CONSENT_COOKIE}=${encodeURIComponent(token)}; Max-Age=${GOOGLE_CONSENT_TTL_SECONDS}; ${cookieAttributes(req)}`);
};

const clearGrantCookie = (req: Request, res: Response) => {
  res.append('Set-Cookie', `${GOOGLE_CONSENT_COOKIE}=; Max-Age=0; ${cookieAttributes(req)}`);
};

router.post('/analytics/grant', consentLimiter, async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!isTrustedBrowserConsentMutation(req, 'accept')) return res.status(403).json({ message: 'Consent request rejected.' });
  try {
    const token = await issueGoogleConsentGrant(readGoogleConsentToken(req));
    setGrantCookie(req, res, token);
    return res.sendStatus(204);
  } catch (error) {
    // A concurrent accept may have already rotated this cookie. The client
    // retries once with the cookie set by the winning response.
    if (error instanceof GoogleConsentGenerationConflictError) return res.status(409).json({ message: 'Consent generation changed. Please retry.' });
    return res.status(503).json({ message: 'Consent could not be saved. Optional analytics remains unavailable.' });
  }
});

router.post('/analytics/revoke', consentLimiter, async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!isTrustedBrowserConsentMutation(req, 'withdraw')) return res.status(403).json({ message: 'Consent request rejected.' });
  try {
    await revokeGoogleConsentGrant(readGoogleConsentToken(req));
    clearGrantCookie(req, res);
    return res.sendStatus(204);
  } catch {
    // Keep the cookie so the browser can retry. The local preference is already
    // false; callers must never turn a failed revocation into a fresh grant.
    return res.status(503).json({ message: 'Consent withdrawal is pending. Please keep this preference and retry.' });
  }
});

export default router;
