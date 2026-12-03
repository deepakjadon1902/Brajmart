const assert = require('node:assert/strict');
const { test } = require('node:test');

process.env.APP_ENV = 'production';
process.env.FRONTEND_URL = 'https://www.brajmart.com';
process.env.SITE_URL = 'https://www.brajmart.com';
const { isTrustedBrowserConsentMutation } = require('../src/routes/consent');

const makeRequest = (headers = {}) => ({
  get(name) { return headers[name.toLowerCase()] || ''; },
});
const validHeaders = (action) => ({
  origin: 'https://www.brajmart.com',
  'sec-fetch-site': 'same-site',
  'content-type': 'application/json',
  'x-brajmart-consent-action': action,
});

test('grant and withdrawal require the configured frontend origin and action header', () => {
  assert.equal(isTrustedBrowserConsentMutation(makeRequest(validHeaders('accept')), 'accept'), true);
  assert.equal(isTrustedBrowserConsentMutation(makeRequest(validHeaders('withdraw')), 'withdraw'), true);
  assert.equal(isTrustedBrowserConsentMutation(makeRequest(validHeaders('accept')), 'withdraw'), false);
});

test('cross-site, opaque-origin and headerless requests are rejected', () => {
  assert.equal(isTrustedBrowserConsentMutation(makeRequest({ ...validHeaders('withdraw'), origin: 'https://attacker.example' }), 'withdraw'), false);
  assert.equal(isTrustedBrowserConsentMutation(makeRequest({ ...validHeaders('withdraw'), origin: 'null' }), 'withdraw'), false);
  assert.equal(isTrustedBrowserConsentMutation(makeRequest({ ...validHeaders('withdraw'), 'sec-fetch-site': 'cross-site' }), 'withdraw'), false);
  assert.equal(isTrustedBrowserConsentMutation(makeRequest({ 'content-type': 'application/json', 'x-brajmart-consent-action': 'withdraw' }), 'withdraw'), false);
  assert.equal(isTrustedBrowserConsentMutation(makeRequest({ ...validHeaders('withdraw'), 'content-type': 'text/plain' }), 'withdraw'), false);
});
