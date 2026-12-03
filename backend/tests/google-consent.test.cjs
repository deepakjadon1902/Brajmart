const assert = require('node:assert/strict');
const { beforeEach, test } = require('node:test');
const db = require('../src/lib/db');
let state;

const connection = {
  async execute(sql, params = []) {
    if (sql.includes('FROM google_analytics_consent_grants')) {
      const grant = sql.includes('token_hash')
        ? state.grants.find((item) => item.token_hash === params[0])
        : state.grants.find((item) => String(item.grant_id) === String(params[0]));
      const activeRequired = sql.includes("status = 'active'");
      const valid = grant && (!activeRequired || (grant.status === 'active' && grant.expires_at > Date.now()));
      return [[valid ? { grant_id: grant.grant_id, status: grant.status } : undefined].filter(Boolean), []];
    }
    if (sql.includes("SET status = 'revoked'")) {
      const grant = state.grants.find((item) => String(item.grant_id) === String(params[0]));
      if (grant) grant.status = 'revoked';
      return [{ affectedRows: grant ? 1 : 0 }, []];
    }
    if (sql.includes("SET status = 'cancelled'")) {
      for (const event of state.events) {
        if (String(event.grant_id) === String(params[0]) && ['pending', 'failed'].includes(event.status)) event.status = 'cancelled';
      }
      return [{ affectedRows: 1 }, []];
    }
    if (sql.startsWith('INSERT INTO google_analytics_consent_grants')) {
      state.grants.push({ grant_id: String(state.grants.length + 1), token_hash: params[0], status: 'active', expires_at: Date.now() + 180 * 24 * 60 * 60 * 1000 });
      return [{ affectedRows: 1 }, []];
    }
    throw new Error(`Unexpected transaction query: ${sql}`);
  },
};
db.withDbTransaction = async (operation) => operation(connection);

const {
  GOOGLE_CONSENT_COOKIE,
  hashGoogleConsentToken,
  issueGoogleConsentGrant,
  lockActiveGoogleConsentGrant,
  lockActiveGoogleConsentGrantById,
  readGoogleConsentToken,
  revokeGoogleConsentGrant,
} = require('../src/lib/googleConsent');

beforeEach(() => {
  state = { grants: [], events: [] };
});

test('acceptance creates a unique server generation and stores only the token digest', async () => {
  const token = await issueGoogleConsentGrant('');
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(state.grants.length, 1);
  assert.equal(state.grants[0].status, 'active');
  assert.equal(state.grants[0].token_hash, hashGoogleConsentToken(token));
  assert.equal(JSON.stringify(state.grants).includes(token), false);
});

test('a valid HttpOnly-cookie capability resolves only to its active server grant', async () => {
  const token = await issueGoogleConsentGrant('');
  const req = { headers: { cookie: `${GOOGLE_CONSENT_COOKIE}=${token}` } };
  assert.equal(readGoogleConsentToken(req), token);
  assert.equal(await lockActiveGoogleConsentGrant(connection, req), '1');
  assert.equal(await lockActiveGoogleConsentGrantById(connection, '1'), '1');
});

test('revocation invalidates the capability and is idempotent', async () => {
  const token = await issueGoogleConsentGrant('');
  state.events.push({ grant_id: '1', status: 'failed' }, { grant_id: '1', status: 'submitted' });
  assert.equal(await revokeGoogleConsentGrant(token), true);
  assert.equal(await revokeGoogleConsentGrant(token), true);
  assert.equal(state.grants[0].status, 'revoked');
  assert.equal(state.events[0].status, 'cancelled');
  assert.equal(state.events[1].status, 'submitted');
  assert.equal(await lockActiveGoogleConsentGrantById(connection, '1'), null);
});

test('new consent creates a different generation and cannot reactivate an old grant', async () => {
  const oldToken = await issueGoogleConsentGrant('');
  state.events.push({ grant_id: '1', status: 'pending' });
  const newToken = await issueGoogleConsentGrant(oldToken);
  assert.notEqual(newToken, oldToken);
  assert.equal(state.grants[0].status, 'revoked');
  assert.equal(state.grants[1].status, 'active');
  assert.notEqual(state.grants[0].grant_id, state.grants[1].grant_id);
  assert.equal(state.events[0].status, 'cancelled');
  assert.equal(await lockActiveGoogleConsentGrantById(connection, '1'), null);
  assert.equal(await lockActiveGoogleConsentGrantById(connection, '2'), '2');
});

test('a stale revoked cookie cannot fork another grant generation', async () => {
  const oldToken = await issueGoogleConsentGrant('');
  await revokeGoogleConsentGrant(oldToken);
  await assert.rejects(issueGoogleConsentGrant(oldToken), { name: 'GoogleConsentGenerationConflictError' });
  assert.equal(state.grants.length, 1);
  assert.equal(state.grants[0].status, 'revoked');
});

test('malformed, expired and unknown capabilities fail closed', async () => {
  assert.equal(readGoogleConsentToken({ headers: { cookie: `${GOOGLE_CONSENT_COOKIE}=short` } }), '');
  assert.equal(await revokeGoogleConsentGrant('short'), false);
  const token = await issueGoogleConsentGrant('');
  state.grants[0].expires_at = Date.now() - 1;
  assert.equal(await lockActiveGoogleConsentGrantById(connection, '1'), null);
  assert.equal(await revokeGoogleConsentGrant('B'.repeat(43)), false);
  assert.equal(await revokeGoogleConsentGrant(token), true);
});
