// src/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const { register, login, logout, me } = require('../controllers/authController');
const { requireAuth } = require('../controllers/authMiddleware');
const { requireSameOrigin } = require('../middleware/sameOrigin');
const { requireCsrfForLogout } = require('../middleware/csrfProtection');

router.post('/register', requireSameOrigin, register);
router.post('/login', requireSameOrigin, login);
router.post('/logout', requireSameOrigin, requireCsrfForLogout, logout);
router.get('/me', requireAuth, me); // protected: needs a valid cookie to answer

module.exports = router;


// ─────────────────────────────────────────────────────────────────────────────
// src/routes/profileRoutes.js
// (This is a SEPARATE file -- shown together here for convenience, but save
// them as two separate files matching their own filenames above)
// ─────────────────────────────────────────────────────────────────────────────
//
// const express = require('express');
// const router = express.Router();
// const { getProfile, updateProfile } = require('../controllers/profileController');
// const { requireAuth } = require('../middleware/authMiddleware');
//
// // requireAuth runs FIRST on both routes -- if there's no valid cookie,
// // the request is rejected with 401 before it ever reaches the controller
// router.get('/', requireAuth, getProfile);
// router.put('/', requireAuth, updateProfile);
//
// module.exports = router;