// index.js
// C:\Users\DELL\Downloads\onionwatch-frontend-only\backend\index.js
// ─────────────────────────────────────────────────────────────────────────────

const express = require('express');
const cors    = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
const profileUploadsDirectory = process.env.UPLOAD_DIR
  ? path.resolve(__dirname, process.env.UPLOAD_DIR)
  : path.join(__dirname, 'uploads', 'profiles');

// ── Import route files ────────────────────────────────────────────────────────
const readingsRoutes    = require('./routes/readings');
const predictionsRoutes = require('./routes/predictions');
const authRoutes = require('./routes/authRoutes');  
const profileRoutes = require('./routes/profile');
const deviceRoutes = require('./routes/device');
const marketPriceRoutes = require('./routes/marketPrices');
const { addFrontendHosting } = require('./middleware/frontendHosting');

// ── Import Blynk poller ───────────────────────────────────────────────────────
const { startBlynkPoller } = require('./services/blynkPoller'); // NEW

const app  = express();
const PORT = process.env.PORT || 8080;
const frontendOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({
  origin: [...new Set([...frontendOrigins, 'http://localhost:5173'])],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
}));
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/uploads/profiles', express.static(profileUploadsDirectory));
app.use('/api/uploads', express.static(path.join(__dirname, 'uploads')));


// ── Routes ────────────────────────────────────────────────────────────────────
app.use(cookieParser());
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'OnionWatch API is running ✅', timestamp: new Date() });
});

app.use('/api/readings',    readingsRoutes);
app.use('/api/predictions', predictionsRoutes);

app.use('/api/auth', authRoutes);     // <-- NEW
app.use('/api/profile', profileRoutes);
app.use('/api/device', deviceRoutes);
app.use('/api/market-prices', marketPriceRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

if (process.env.NODE_ENV === 'production') {
  const frontendDirectory = path.resolve(__dirname, '..', 'frontend-only', 'dist');
  addFrontendHosting(app, frontendDirectory);
}

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.url} not found` });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// ── Start server ──────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 OnionWatch API listening on port ${PORT}`);
  console.log(`📋 Health check: /api/health`);

  // Start polling Blynk every 5 seconds and saving to MySQL  // NEW
  if (process.env.ENABLE_BLYNK_POLLER === 'true') {
    startBlynkPoller();                                          // NEW
  }
});