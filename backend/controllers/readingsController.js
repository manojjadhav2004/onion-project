// src/controllers/readingsController.js
// ─────────────────────────────────────────────────────────────────────────────
// Handles all database logic for sensor_readings table.
// Controllers keep the route files clean — routes just call these functions.
// ─────────────────────────────────────────────────────────────────────────────

const pool = require('../db/connection');

// GET /api/readings
// Returns the latest 48 sensor readings (newest last, so charts draw left→right)
const getReadings = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        id,
        batch_id,
        CAST(moisture_percent    AS FLOAT) AS moisture_percent,
        CAST(temperature_celsius AS FLOAT) AS temperature_celsius,
        CAST(gas_ppm             AS FLOAT) AS gas_ppm,
        CAST(humidity_percent    AS FLOAT) AS humidity_percent,
        created_at
      FROM sensor_readings
      ORDER BY created_at DESC
      LIMIT 48
    `);

    // Reverse so oldest is first → charts draw correctly left to right
    const readings = rows.reverse();

    res.json({
      success: true,
      count: readings.length,
      data: readings,
    });

  } catch (error) {
    console.error('getReadings errorfff:', error.message);
    res.status(500).json({ success: false, message: 'Failed to fetch readings' });
  }
};

// GET /api/readings/latest
// Returns only the single most recent reading (used for the gauge cards)
const getLatestReading = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        id,
        batch_id,
        CAST(moisture_percent    AS FLOAT) AS moisture_percent,
        CAST(temperature_celsius AS FLOAT) AS temperature_celsius,
        CAST(gas_ppm             AS FLOAT) AS gas_ppm,
        CAST(humidity_percent    AS FLOAT) AS humidity_percent,
        created_at
      FROM sensor_readings
      ORDER BY created_at DESC
      LIMIT 1
    `);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No readings found' });
    }

    res.json({ success: true, data: rows[0] });

  } catch (error) {
    console.error('getLatestReading error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to fetch latest reading' });
  }
};

// POST /api/readings
// ESP32 calls this endpoint to save a new sensor reading
// Body: { batch_id, moisture_percent, temperature_celsius, gas_ppm, humidity_percent }
const createReading = async (req, res) => {
  try {
    const { batch_id, moisture_percent, temperature_celsius, gas_ppm, humidity_percent } = req.body;

    // Validate all required fields are present
    if (!batch_id || moisture_percent == null || temperature_celsius == null || gas_ppm == null || humidity_percent == null) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: batch_id, moisture_percent, temperature_celsius, gas_ppm, humidity_percent',
      });
    }

    const [result] = await pool.query(`
      INSERT INTO sensor_readings (batch_id, moisture_percent, temperature_celsius, gas_ppm, humidity_percent)
      VALUES (?, ?, ?, ?, ?)
    `, [batch_id, moisture_percent, temperature_celsius, gas_ppm, humidity_percent]);

    res.status(201).json({
      success: true,
      message: 'Sensor reading saved',
      data: { id: result.insertId },
    });

  } catch (error) {
    console.error('createReading error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to save reading' });
  }
};

module.exports = { getReadings, getLatestReading, createReading };
