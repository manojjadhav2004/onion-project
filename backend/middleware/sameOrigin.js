function normalizeOrigin(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

function getAllowedOrigins() {
  const configuredOrigins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const developmentOrigins = process.env.NODE_ENV === 'production'
    ? []
    : ['http://localhost:5173', 'http://localhost:8080'];

  return new Set(
    [...developmentOrigins, ...configuredOrigins]
      .map(normalizeOrigin)
      .filter(Boolean)
  );
}

function requireSameOrigin(req, res, next) {
  const requestOrigin = normalizeOrigin(req.get('Origin') || '');
  if (!requestOrigin || !getAllowedOrigins().has(requestOrigin)) {
    return res.status(403).json({ success: false, message: 'Request origin is not allowed' });
  }

  next();
}

module.exports = { requireSameOrigin };
