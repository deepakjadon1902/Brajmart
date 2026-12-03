import crypto from 'node:crypto';
import type { Request } from 'express';
import { withDbTransaction } from './db';

export const GOOGLE_CONSENT_COOKIE = 'brajmart_ga_consent_grant';
export const GOOGLE_CONSENT_TTL_SECONDS = 60 * 60 * 24 * 180;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export class GoogleConsentGenerationConflictError extends Error {
  constructor() {
    super('Consent grant generation has already changed. Retry with the current browser grant.');
    this.name = 'GoogleConsentGenerationConflictError';
  }
}

export const readGoogleConsentToken = (req: Pick<Request, 'headers'>) => {
  const cookieHeader = String(req.headers.cookie || '');
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0 || part.slice(0, separator).trim() !== GOOGLE_CONSENT_COOKIE) continue;
    let value = part.slice(separator + 1).trim();
    try { value = decodeURIComponent(value); } catch { return ''; }
    return TOKEN_PATTERN.test(value) ? value : '';
  }
  return '';
};

export const hashGoogleConsentToken = (token: string) =>
  TOKEN_PATTERN.test(token) ? crypto.createHash('sha256').update(token).digest('hex') : '';

const cancelRetryableEvents = async (connection: any, grantId: string | number) => {
  await connection.execute(
    `UPDATE google_purchase_events
        SET status = 'cancelled', last_error = 'consent_revoked', updated_at = NOW()
      WHERE grant_id = ? AND status IN ('pending', 'failed')`,
    [grantId]
  );
};

/**
 * Rotates the browser capability when the visitor explicitly accepts again.
 * The old generation is revoked before the new one is inserted, in the same
 * transaction. Only a SHA-256 digest of the bearer token is persisted.
 */
export const issueGoogleConsentGrant = async (previousToken: string) => {
  const token = crypto.randomBytes(32).toString('base64url');
  const previousHash = hashGoogleConsentToken(previousToken);
  const tokenHash = hashGoogleConsentToken(token);

  await withDbTransaction(async (connection) => {
    if (previousHash) {
      const [rows] = await connection.execute<any[]>(
        'SELECT grant_id, status FROM google_analytics_consent_grants WHERE token_hash = ? LIMIT 1 FOR UPDATE',
        [previousHash]
      );
      const previous = rows[0];
      if (previous) {
        if (previous.status !== 'active') throw new GoogleConsentGenerationConflictError();
        await connection.execute(
          `UPDATE google_analytics_consent_grants
              SET status = 'revoked', revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP())
            WHERE grant_id = ?`,
          [previous.grant_id]
        );
        await cancelRetryableEvents(connection, previous.grant_id);
      }
    }

    await connection.execute(
      `INSERT INTO google_analytics_consent_grants (token_hash, status, expires_at)
       VALUES (?, 'active', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 180 DAY))`,
      [tokenHash]
    );
  });

  return token;
};

/** A bearer capability authenticates only revocation of its own grant. */
export const revokeGoogleConsentGrant = async (token: string) => {
  const tokenHash = hashGoogleConsentToken(token);
  if (!tokenHash) return false;

  return withDbTransaction(async (connection) => {
    const [rows] = await connection.execute<any[]>(
      'SELECT grant_id FROM google_analytics_consent_grants WHERE token_hash = ? LIMIT 1 FOR UPDATE',
      [tokenHash]
    );
    const grant = rows[0];
    if (!grant) return false;

    await connection.execute(
      `UPDATE google_analytics_consent_grants
          SET status = 'revoked', revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP())
        WHERE grant_id = ?`,
      [grant.grant_id]
    );
    await cancelRetryableEvents(connection, grant.grant_id);
    return true;
  });
};

/** Must be called inside a transaction; the row lock serializes capture/send with revocation. */
export const lockActiveGoogleConsentGrant = async (connection: any, req: Pick<Request, 'headers'>) => {
  const tokenHash = hashGoogleConsentToken(readGoogleConsentToken(req));
  if (!tokenHash) return null;

  const [rows] = await connection.execute(
    `SELECT grant_id FROM google_analytics_consent_grants
      WHERE token_hash = ? AND status = 'active' AND expires_at > UTC_TIMESTAMP()
      LIMIT 1 FOR UPDATE`,
    [tokenHash]
  );
  return rows[0]?.grant_id ?? null;
};

/** Must be called inside a transaction and holds the grant row lock until commit. */
export const lockActiveGoogleConsentGrantById = async (connection: any, grantId: string | number) => {
  if (!/^\d+$/.test(String(grantId))) return null;
  const [rows] = await connection.execute(
    `SELECT grant_id FROM google_analytics_consent_grants
      WHERE grant_id = ? AND status = 'active' AND expires_at > UTC_TIMESTAMP()
      LIMIT 1 FOR UPDATE`,
    [grantId]
  );
  return rows[0]?.grant_id ?? null;
};
