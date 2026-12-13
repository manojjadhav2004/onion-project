// src/middleware/authMiddleware.js
// ─────────────────────────────────────────────────────────────────────────────
// Runs before any protected route (e.g. /api/profile). Reads the JWT from
// the httpOnly cookie, verifies its signature and active server-side session,
// and attaches the farmer's ID to the request.
// ─────────────────────────────────────────────────────────────────────────────

const jwt = require('jsonwebtoken');
const pool = require('../db/connection');

const JWT_SECRET = process.env.JWT_SECRET;

async function requireAuth(req, res, next) {
  const token = req.cookies?.token;

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not logged in' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (!decoded.farmerId || !decoded.jti) {
      return res.status(401).json({ success: false, message: 'Session is invalid, please log in again' });
    }

    const [sessions] = await pool.query(
      `SELECT 1
       FROM auth_sessions
       WHERE jti = ? AND revoked_at IS NULL AND expires_at > ?
       LIMIT 1`,
      [decoded.jti, Date.now()]
    );
    if (sessions.length === 0) {
      return res.status(401).json({ success: false, message: 'Session is invalid, please log in again' });
    }

    req.farmerId = decoded.farmerId;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError' || error.name === 'NotBeforeError') {
      return res.status(401).json({ success: false, message: 'Session expired, please log in again' });
    }

    console.error('Authentication session lookup failed:', error.message);
    return res.status(503).json({ success: false, message: 'Authentication is temporarily unavailable' });
  }
}

module.exports = { requireAuth };