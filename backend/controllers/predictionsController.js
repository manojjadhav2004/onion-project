// src/controllers/predictionsController.js
// ─────────────────────────────────────────────────────────────────────────────
// Handles all database logic for spoilage_predictions table.
// ─────────────────────────────────────────────────────────────────────────────

const pool = require('../db/connection');

// GET /api/predictions
// Returns the latest 12 spoilage predictions with their linked sensor reading data
const getPredictions = async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
    
        reading_id,
        batch_id,
        predicted_shelf_life_days,
        spoilage_risk_level,
        CAST(spoilage_probability AS FLOAT) AS spoilage_probability,
        CAST(confidence_score AS FLOAT) AS confidence_score,
        recommendation,
        created_at
      FROM spoilage_predictions
      ORDER BY created_at DESC
      LIMIT 12
    `);

    // Reverse so oldest prediction is first (same order as mockData)
    const predictions = rows.reverse();

    res.json({
      success: true,
      count: predictions.length,
      data: predictions,
    });

  } catch (error) {
    console.error('getPredictions error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to fetch predictions' });
  }
};

// GET /api/predictions/latest
// Returns the single most recent prediction (used for the homepage banner)
const getLatestPrediction = async (req, res) => {
  try {
   const [rows] = await pool.query(`
    SELECT
      
        reading_id,
        batch_id,
        predicted_shelf_life_days,
        spoilage_risk_level,
        CAST(spoilage_probability AS FLOAT) AS spoilage_probability,
      CAST(confidence_score AS FLOAT) AS confidence_score,
      recommendation,
      created_at
    FROM spoilage_predictions
    ORDER BY created_at DESC
    LIMIT 1
`);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No predictions found' });
    }

    res.json({ success: true, data: rows[0] });

  } catch (error) {
    console.error('getLatestPrediction error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to fetch latest prediction' });
  }
};

// POST /api/predictions
// Called by your AI model (Python Flask) after it analyses a reading
// Body: { reading_id, batch_id, predicted_shelf_life_days, spoilage_risk_level, spoilage_probability, confidence_score, recommendation }
const createPrediction = async (req, res) => {
  try {
    const {
      reading_id,
      batch_id,
      predicted_shelf_life_days,
      spoilage_risk_level,
      spoilage_probability,
      confidence_score,
      recommendation,
    } = req.body;

    // Validate required fields
    if (!reading_id || !batch_id || !predicted_shelf_life_days || !spoilage_risk_level || spoilage_probability == null || confidence_score == null || !recommendation) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields',
      });
    }

    // Validate risk level is one of the allowed values
    if (!['LOW', 'MEDIUM', 'HIGH'].includes(spoilage_risk_level)) {
      return res.status(400).json({
        success: false,
        message: 'spoilage_risk_level must be LOW, MEDIUM, or HIGH',
      });
    }

    const [result] = await pool.query(`
      INSERT INTO spoilage_predictions
        (reading_id, batch_id, predicted_shelf_life_days, spoilage_risk_level, spoilage_probability, confidence_score, recommendation)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [reading_id, batch_id, predicted_shelf_life_days, spoilage_risk_level, spoilage_probability, confidence_score, recommendation]);

    res.status(201).json({
      success: true,
      message: 'Prediction saved',
      data: { id: result.insertId },
    });

  } catch (error) {
    console.error('createPrediction error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to save prediction' });
  }
};

module.exports = { getPredictions, getLatestPrediction, createPrediction };
