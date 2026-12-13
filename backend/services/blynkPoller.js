// src/services/blynkPoller.js
// ─────────────────────────────────────────────────────────────────────────────
// This service runs inside your Node.js backend.
// Every 5 seconds it fetches live sensor values from Blynk Cloud,
// then saves them into your MySQL sensor_readings table.
//
// Blynk virtual pin mapping (match your ESP32 code):
//   V0 → temperature_celsius
//   V1 → humidity_percent
//   V2 → fan state (0 or 1)  — read-only here, not saved as a reading
//   V3 → moisture_percent
//   V4 → gas_ppm
//
// How to start it: call startBlynkPoller() once in your server.js/app.js
// ─────────────────────────────────────────────────────────────────────────────

const pool = require('../db/connection');
const { getHardwareConnectionStatus } = require('./blynkDeviceStatus');

// ── Config ────────────────────────────────────────────────────────────────────
// Put your token in .env as BLYNK_TOKEN=your_token_here
// and your batch ID as BLYNK_BATCH_ID=BATCH-001
const BLYNK_TOKEN    = process.env.BLYNK_TOKEN;
const BATCH_ID       = process.env.BLYNK_BATCH_ID || 'BATCH-001';
const POLL_INTERVAL  = 5000; // milliseconds — matches ESP32 send interval
const BLYNK_BASE     = 'https://blynk.cloud/external/api/get';

// ── Helper: fetch one virtual pin value from Blynk ───────────────────────────

async function fetchPin(pin) {
  const url = `${BLYNK_BASE}?token=${encodeURIComponent(BLYNK_TOKEN)}&${pin}`;

  const res = await fetch(url);
  const responseBody = await res.text();

  if (!res.ok) {
    console.error(`[Blynk] Pin ${pin} returned HTTP ${res.status}`);
    console.error('[Blynk] Response body:', responseBody);

    throw new Error(`Blynk request failed for ${pin}: HTTP ${res.status}`);
  }

  const val = parseFloat(responseBody.trim());

  if (isNaN(val)) {
    throw new Error(`Blynk returned non-numeric value for ${pin}`);
  }

  return val;
}


// ── Main poll function ────────────────────────────────────────────────────────
async function pollAndSave() {
  try {
    const isOnline = await getHardwareConnectionStatus();

    if (!isOnline) {
      console.log('[Blynk] ESP32 offline — readings are not fetched or stored');
      return;
    }

    // 1. Fetch all 4 sensor pins from Blynk in parallel
    const [temperature, humidity, moisture, gas] = await Promise.all([
      fetchPin('V0'),  // temperature_celsius
      fetchPin('V1'),  // humidity_percent
      fetchPin('V3'),  // moisture_percent
      fetchPin('V4'),  // gas_ppm
    ]);

    console.log(
      `[Blynk] temp=${temperature}°C  hum=${humidity}%  ` +
      `moist=${moisture}%  gas=${gas}ppm`
    );

    // 2. Save to MySQL sensor_readings table
    const [result] = await pool.query(
      `INSERT INTO sensor_readings
         (batch_id, temperature_celsius, humidity_percent, moisture_percent, gas_ppm)
       VALUES (?, ?, ?, ?, ?)`,
      [BATCH_ID, temperature, humidity, moisture, gas]
    );

    console.log(`[Blynk] Saved reading id=${result.insertId} for batch ${BATCH_ID}`);

  } catch (err) {
    // Log the error but do NOT crash — poller keeps running
    console.error('[Blynk] Poll error:', err.message);
  }
}

// ── Start the poller ──────────────────────────────────────────────────────────
// Call this once from server.js after your DB connection is ready.
// Returns the interval handle so you can stop it with clearInterval() if needed.
function startBlynkPoller() {
  if (!BLYNK_TOKEN) {
    console.error('[Blynk] Poller not started: BLYNK_TOKEN is not configured');
    return null;
  }

  console.log(`[Blynk] Poller started — polling every ${POLL_INTERVAL / 1000}s`);
  console.log(`[Blynk] Batch: ${BATCH_ID}`);

  // Run immediately on start, then every POLL_INTERVAL
  pollAndSave();
  const handle = setInterval(pollAndSave, POLL_INTERVAL);
  return handle;
}

module.exports = { startBlynkPoller };