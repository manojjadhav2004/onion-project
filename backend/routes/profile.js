// src/routes/profileRoutes.js
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const { getProfile, updateProfile, uploadProfilePhoto } = require('../controllers/profileController');
const { requireAuth } = require('../controllers/authMiddleware');
const { requireCsrf } = require('../middleware/csrfProtection');
const { requireSameOrigin } = require('../middleware/sameOrigin');

const uploadDirectory = process.env.UPLOAD_DIR
  ? path.resolve(__dirname, '..', process.env.UPLOAD_DIR)
  : path.join(__dirname, '..', 'uploads', 'profiles');
const uploadsEnabled = process.env.NODE_ENV === 'development';
if (uploadsEnabled) {
  fs.mkdirSync(uploadDirectory, { recursive: true });
}

const upload = multer({
	storage: multer.diskStorage({
		destination: uploadDirectory,
		filename: (req, file, callback) => {
			const extension = path.extname(file.originalname).toLowerCase();
			callback(null, `farmer-${req.farmerId}-${Date.now()}${extension}`);
		},
	}),
	limits: { fileSize: 5 * 1024 * 1024 },
	fileFilter: (req, file, callback) => {
		if (file.mimetype.startsWith('image/')) callback(null, true);
		else callback(new Error('Only image files are allowed'));
	},
});

// Profile reads require a valid session; writes also require same-origin and CSRF checks.
router.get('/', requireAuth, getProfile);
router.put('/', requireSameOrigin, requireAuth, requireCsrf, updateProfile);
router.post('/photo', requireSameOrigin, requireAuth, requireCsrf, (req, res, next) => {
  if (!uploadsEnabled) {
    return res.status(503).json({
      success: false,
      message: 'Profile photo uploads are disabled on temporary production storage',
    });
  }

  upload.single('photo')(req, res, next);
}, uploadProfilePhoto);

module.exports = router;