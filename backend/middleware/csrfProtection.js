const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is required to sign CSRF tokens');
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length
    && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function signatureFor(nonce, farmerId) {
  return crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${farmerId}:${nonce}`)
    .digest('hex');
}

function createCsrfToken(farmerId) {
  const nonce = crypto.randomBytes(32).toString('hex');
  return `${nonce}.${signatureFor(nonce, farmerId)}`;
}

function verifyCsrfToken(token, farmerId) {
  if (typeof token !== 'string') return false;
  const [nonce, signature, ...rest] = token.split('.');
  if (rest.length || !/^[a-f0-9]{64}$/i.test(nonce || '') || !/^[a-f0-9]{64}$/i.test(signature || '')) {
    return false;
  }

  return safeEqual(signature, signatureFor(nonce, farmerId));
}

function csrfCookieOptions() {
  return {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  };
}

function requireCsrf(req, res, next) {
  const cookieToken = req.cookies?.csrfToken || '';
  const headerToken = req.get('X-CSRF-Token') || '';

  if (
    !cookieToken
    || !safeEqual(cookieToken, headerToken)
    || !verifyCsrfToken(cookieToken, req.farmerId)
  ) {
    return res.status(403).json({ success: false, message: 'Invalid CSRF token' });
  }

  next();
}

function requireCsrfForLogout(req, res, next) {
  const token = req.cookies?.token;
  if (!token || !req.cookies?.csrfToken) return next();

  try {
    const decoded = jwt.verify(token, JWT_SECRET, { ignoreExpiration: true });
    if (!decoded.farmerId) return next();
    req.farmerId = decoded.farmerId;
  } catch {
    return next();
  }

  return requireCsrf(req, res, next);
}

module.exports = {
  createCsrfToken,
  csrfCookieOptions,
  requireCsrf,
  requireCsrfForLogout,
  verifyCsrfToken,
};
