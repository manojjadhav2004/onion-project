// src/controllers/authController.js
// ─────────────────────────────────────────────────────────────────────────────
// Handles registration, login, and logout for individual farmers.
// Passwords are hashed with bcrypt (never stored plain text).
// Sessions are managed via a JWT stored in an httpOnly cookie -- this means
// client-side JS can never read the token directly (protects against XSS
// token theft), but the browser automatically sends it on every request
// to your API as long as the frontend fetch calls include credentials.
// ─────────────────────────────────────────────────────────────────────────────

const bcrypt = require('bcrypt');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../db/connection');
const { createCsrfToken, csrfCookieOptions } = require('../middleware/csrfProtection');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '7d'; // how long a login session lasts before needing to log in again
const JWT_EXPIRES_IN_MS = 7 * 24 * 60 * 60 * 1000;

if (!JWT_SECRET) {
  // Fail loudly at startup rather than silently signing tokens with "undefined"
  throw new Error('JWT_SECRET is not set. Add it to your .env file.');
}

function createSession(farmerId) {
  const jti = crypto.randomBytes(32).toString('hex');
  return {
    jti,
    expiresAt: Date.now() + JWT_EXPIRES_IN_MS,
    token: jwt.sign({ farmerId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN, jwtid: jti }),
  };
}

function setAuthCookies(res, session, farmerId) {
  res.cookie('token', session.token, {
    httpOnly: true,                 // JS on the frontend can't read this -- mitigates XSS token theft
    secure: process.env.NODE_ENV === 'production', // only sent over HTTPS in production
    sameSite: 'lax',                 // reasonable default for same-site dev setups
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, matching JWT_EXPIRES_IN above
  });
  res.cookie('csrfToken', createCsrfToken(farmerId), {
    ...csrfCookieOptions(),
    maxAge: JWT_EXPIRES_IN_MS,
  });
}

// POST /api/auth/register
// Body: { email, password, full_name, farm_name, location, phone, email(farm), farm_size_acres, years_of_experience }
const register = async (req, res) => {
  const connection = await pool.getConnection();
  try {
    const {
      email, password,
      full_name, farm_name, location,
      phone, farm_size_acres, years_of_experience,
    } = req.body;

    if (!email || !password || !full_name || !farm_name || !location) {
      return res.status(400).json({
        success: false,
        message: 'email, password, full_name, farm_name, and location are required',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters',
      });
    }

    await connection.beginTransaction();

    // Check for an existing account with this email first, so we can give
    // a clear error instead of a confusing duplicate-key database error.
    const [existing] = await connection.query(
      'SELECT id FROM farmers WHERE email = ?', [email]
    );
    if (existing.length > 0) {
      await connection.rollback();
      return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }

    // 10 salt rounds is a solid default -- higher is more secure but slower
    const passwordHash = await bcrypt.hash(password, 10);

    const [farmerResult] = await connection.query(
      'INSERT INTO farmers (email, password_hash) VALUES (?, ?)',
      [email, passwordHash]
    );
    const farmerId = farmerResult.insertId;

    await connection.query(
      `INSERT INTO farmer_profiles
        (farmer_id, full_name, farm_name, location, phone, email, farm_size_acres, years_of_experience)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [farmerId, full_name, farm_name, location, phone || null, email, farm_size_acres || 0, years_of_experience || 0]
    );

    const session = createSession(farmerId);
    await connection.query(
      'INSERT INTO auth_sessions (jti, expires_at) VALUES (?, ?)',
      [session.jti, session.expiresAt]
    );

    await connection.commit();
    setAuthCookies(res, session, farmerId);

    res.status(201).json({ success: true, message: 'Account created successfully' });

  } catch (error) {
    await connection.rollback();
    console.error('register error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to create account' });
  } finally {
    connection.release();
  }
};

// POST /api/auth/login
// Body: { email, password }
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'email and password are required' });
    }

    const [rows] = await pool.query(
      'SELECT id, password_hash FROM farmers WHERE email = ?', [email]
    );

    if (rows.length === 0) {
      // Deliberately vague -- don't reveal whether the email exists or not
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const farmer = rows[0];
    const passwordMatches = await bcrypt.compare(password, farmer.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const session = createSession(farmer.id);
    await pool.query(
      'INSERT INTO auth_sessions (jti, expires_at) VALUES (?, ?)',
      [session.jti, session.expiresAt]
    );
    setAuthCookies(res, session, farmer.id);

    res.json({ success: true, message: 'Logged in successfully' });

  } catch (error) {
    console.error('login error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to log in' });
  }
};

// POST /api/auth/logout
const logout = async (req, res) => {
  const token = req.cookies?.token;
  let jti;

  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET, { ignoreExpiration: true });
      jti = decoded.jti;
    } catch {
      // An invalid or expired cookie should still be removed from the browser.
    }
  }

  if (jti) {
    try {
      await pool.query(
        'UPDATE auth_sessions SET revoked_at = ? WHERE jti = ? AND revoked_at IS NULL',
        [Date.now(), jti]
      );
    } catch (error) {
      console.error('logout session revocation error:', error.message);
      return res.status(503).json({
        success: false,
        message: 'Could not revoke the server session; please retry logout',
      });
    }
  }

  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
  res.clearCookie('csrfToken', csrfCookieOptions());
  res.json({ success: true, message: 'Logged out successfully' });
};

// GET /api/auth/me
// Lets the frontend check "am I currently logged in?" on page load,
// without needing to store anything itself (the cookie is httpOnly).
const me = async (req, res) => {
  // req.farmerId is set by the auth middleware after verifying the cookie's JWT
  res.json({ success: true, farmerId: req.farmerId });
};

module.exports = { register, login, logout, me };