const test = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = 'test-only-jwt-secret';
process.env.NODE_ENV = 'test';
process.env.FRONTEND_URL = 'https://onionwatch.example';

const { requireDeviceAuth, requirePredictionAuth } = require('../middleware/deviceAuth');
const jwt = require('jsonwebtoken');
const {
  createCsrfToken,
  requireCsrf,
  requireCsrfForLogout,
  verifyCsrfToken,
} = require('../middleware/csrfProtection');
const { requireSameOrigin } = require('../middleware/sameOrigin');

function runMiddleware(middleware, req) {
  const response = {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  let calledNext = false;
  middleware(req, response, () => {
    calledNext = true;
  });

  return { response, calledNext };
}

test('device ingestion requires its configured bearer secret', () => {
  process.env.DEVICE_API_SECRET = 'test-device-secret';
  const valid = runMiddleware(requireDeviceAuth, {
    get: (name) => name === 'authorization' ? 'Bearer test-device-secret' : undefined,
  });
  assert.equal(valid.calledNext, true);

  const invalid = runMiddleware(requireDeviceAuth, {
    get: () => 'Bearer wrong-secret',
  });
  assert.equal(invalid.response.statusCode, 401);

  const unconfigured = process.env.PREDICTION_API_SECRET;
  delete process.env.PREDICTION_API_SECRET;
  const unavailable = runMiddleware(requirePredictionAuth, { get: () => '' });
  assert.equal(unavailable.response.statusCode, 503);
  if (unconfigured !== undefined) process.env.PREDICTION_API_SECRET = unconfigured;
});

test('CSRF token must be signed for the authenticated farmer and match the request header', () => {
  const token = createCsrfToken(42);
  assert.equal(verifyCsrfToken(token, 42), true);
  assert.equal(verifyCsrfToken(token, 43), false);

  const valid = runMiddleware(requireCsrf, {
    farmerId: 42,
    cookies: { csrfToken: token },
    get: (name) => name === 'X-CSRF-Token' ? token : undefined,
  });
  assert.equal(valid.calledNext, true);

  const invalid = runMiddleware(requireCsrf, {
    farmerId: 42,
    cookies: { csrfToken: token },
    get: () => 'tampered-token',
  });
  assert.equal(invalid.response.statusCode, 403);
});

test('logout requires CSRF when a valid session cookie is present', () => {
  const farmerId = 42;
  const token = createCsrfToken(farmerId);
  const authCookie = jwt.sign({ farmerId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const valid = runMiddleware(requireCsrfForLogout, {
    cookies: { token: authCookie, csrfToken: token },
    get: (name) => name === 'X-CSRF-Token' ? token : undefined,
  });
  assert.equal(valid.calledNext, true);

  const invalid = runMiddleware(requireCsrfForLogout, {
    cookies: { token: authCookie, csrfToken: token },
    get: () => '',
  });
  assert.equal(invalid.response.statusCode, 403);

  const legacySession = runMiddleware(requireCsrfForLogout, {
    cookies: { token: authCookie },
    get: () => '',
  });
  assert.equal(legacySession.calledNext, true);
});

test('cookie-authenticated mutations require an allowed Origin', () => {
  const valid = runMiddleware(requireSameOrigin, {
    get: (name) => name === 'Origin' ? 'https://onionwatch.example' : undefined,
  });
  assert.equal(valid.calledNext, true);

  const invalid = runMiddleware(requireSameOrigin, {
    get: (name) => name === 'Origin' ? 'https://attacker.example' : undefined,
  });
  assert.equal(invalid.response.statusCode, 403);
});
