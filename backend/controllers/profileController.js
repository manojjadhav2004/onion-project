// src/controllers/profileController.js
// ─────────────────────────────────────────────────────────────────────────────
// Handles all database logic for farmer_profiles table.
// Now scoped to the CURRENTLY LOGGED-IN farmer (req.farmerId, set by
// authMiddleware.requireAuth) instead of always returning/updating the
// first row in the table.
// ─────────────────────────────────────────────────────────────────────────────

const pool = require('../db/connection');

// GET /api/profile
// Returns the logged-in farmer's own profile
const getProfile = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
        id,
        full_name,
        farm_name,
        location,
        phone,
        email,
        profile_photo_url,
        CAST(farm_size_acres AS FLOAT) AS farm_size_acres,
        years_of_experience,
        created_at
      FROM farmer_profiles
      WHERE farmer_id = ? 
      LIMIT 1`,
      [req.farmerId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No profile found' });
    }

    res.json({ success: true, data: rows[0] });

  } catch (error) {
    console.error('getProfile error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to fetch profile' });
  }
};

// POST /api/profile/photo
const uploadProfilePhoto = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'An image file is required' });
  }

  try {
    const photoUrl = `/api/uploads/profiles/${req.file.filename}`;
    await pool.query(
      'UPDATE farmer_profiles SET profile_photo_url = ? WHERE farmer_id = ?',
      [photoUrl, req.farmerId]
    );
    res.json({ success: true, data: { profile_photo_url: photoUrl } });
  } catch (error) {
    console.error('uploadProfilePhoto error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to save profile photo' });
  }
};

// PUT /api/profile
// Updates ONLY the logged-in farmer's own profile
// Body: { full_name, farm_name, location, phone, email, farm_size_acres, years_of_experience }
const updateProfile = async (req, res) => {
  try {
    const { full_name, farm_name, location, phone, email, farm_size_acres, years_of_experience } = req.body;

    if (!full_name || !farm_name || !location) {
      return res.status(400).json({
        success: false,
        message: 'full_name, farm_name, and location are required',
      });
    }

    const [result] = await pool.query(
      `UPDATE farmer_profiles
       SET
         full_name           = ?,
         farm_name           = ?,
         location            = ?,
         phone               = ?,
         email               = ?,
         farm_size_acres     = ?,
         years_of_experience = ?
       WHERE farmer_id = ?`,
      [full_name, farm_name, location, phone || null, email || null,
       farm_size_acres || 0, years_of_experience || 0, req.farmerId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'No profile found to update' });
    }

    res.json({ success: true, message: 'Profile updated successfully' });

  } catch (error) {
    console.error('updateProfile error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
};

module.exports = { getProfile, updateProfile, uploadProfilePhoto };