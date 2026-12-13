const crypto = require('crypto');

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length
    && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function requireSecret(secretName, message) {
  return (req, res, next) => {
    const expectedSecret = process.env[secretName];
    if (!expectedSecret) {
      return res.status(503).json({
        success: false,
        message: `${message} is not configured`,
      });
    }

    const authorization = req.get('authorization') || '';
    const match = authorization.match(/^Bearer ([^\s]+)$/i);
    if (!match || !safeEqual(match[1], expectedSecret)) {
      return res.status(401).json({ success: false, message: 'Invalid ingestion credentials' });
    }

    next();
  };
}

module.exports = {
  requireDeviceAuth: requireSecret('DEVICE_API_SECRET', 'Device authentication'),
  requirePredictionAuth: requireSecret('PREDICTION_API_SECRET', 'Prediction authentication'),
};
