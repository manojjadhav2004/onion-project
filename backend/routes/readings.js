// src/routes/readings.js
// ─────────────────────────────────────────────────────────────────────────────
// Defines the URL paths for sensor reading endpoints.
// Route files only define WHAT url maps to WHICH controller function.
// ─────────────────────────────────────────────────────────────────────────────

const express = require('express');
const router = express.Router();
const { getReadings, getLatestReading, createReading } = require('../controllers/readingsController');
const { requireAuth } = require('../controllers/authMiddleware');
const { requireDeviceAuth } = require('../middleware/deviceAuth');

// GET  /api/readings         → fetch last 48 readings (for history chart)
// GET  /api/readings/latest  → fetch only the newest reading (for gauge cards)
// POST /api/readings         → ESP32 posts a new sensor reading here

router.get('/',        requireAuth, getReadings);
router.get('/latest',  requireAuth, getLatestReading);
router.post('/',       requireDeviceAuth, createReading);

module.exports = router;
