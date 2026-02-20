const express = require('express');

const {
  getProfile,
  updateProfile,
  becomeAgent,
  getFavorites,
  addToFavorites,
  removeFromFavorites,
  getDashboardStats,
  updatePreferences,
  changePassword,
  uploadAvatar,
  deleteAvatar,
  getMyProperties,
  getMyInquiries,
  getAgentProfile,
  getAgentReviews,
  submitAgentReview,
  updateAgentProfile,
  getAgentStats,
  getNearbyUsers
} = require('../controllers/userController');

const {
  becomeAgentValidation,
  changePasswordValidation,
  updatePreferencesValidation,
  agentProfileValidation,
  submitReviewValidation
} = require('../validations/userValidation');

const { auth, authorize, optionalAuth } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validationMiddleware');
const upload = require('../middleware/upload');

const router = express.Router();

/* =====================================================
   PUBLIC ROUTES (NO AUTH REQUIRED)
   ===================================================== */

// 🌍 GEO SEARCH – Nearby users / agents
// Example: /api/users/nearby?lat=18.52&lng=73.85&radius=5
router.get('/nearby', optionalAuth, getNearbyUsers);

// Public agent profile
router.get('/profile/agent/:id', optionalAuth, getAgentProfile);

// Public agent reviews
router.get('/profile/agent/:id/reviews', optionalAuth, getAgentReviews);

/* =====================================================
   PROTECTED ROUTES (AUTH REQUIRED)
   ===================================================== */

router.use(auth);

/* ------------------ PROFILE ------------------ */

// Get logged-in user profile
router.get('/profile', getProfile);

// ✅ UPDATE PROFILE (NO VALIDATION – FIXED)
router.put('/profile', updateProfile);

// Update agent-specific profile
router.put(
  '/profile/agent',
  authorize('agent', 'admin'),
  agentProfileValidation,
  handleValidationErrors,
  updateAgentProfile
);

/* ------------------ AVATAR ------------------ */

router.post(
  '/profile/avatar',
  upload.single('avatar'),
  uploadAvatar
);


router.delete('/profile/avatar', deleteAvatar);

/* ------------------ PASSWORD ------------------ */

router.put(
  '/change-password',
  changePasswordValidation,
  handleValidationErrors,
  changePassword
);

/* ------------------ AGENT REGISTRATION ------------------ */

router.post(
  '/become-agent',
  becomeAgentValidation,
  handleValidationErrors,
  becomeAgent
);

/* ------------------ FAVORITES ------------------ */

router.get('/favorites', getFavorites);
router.post('/favorites/:propertyId', addToFavorites);
router.delete('/favorites/:propertyId', removeFromFavorites);

/* ------------------ DASHBOARD ------------------ */

router.get('/dashboard/stats', getDashboardStats);

router.get(
  '/dashboard/agent-stats',
  authorize('agent', 'admin'),
  getAgentStats
);

router.get(
  '/dashboard/my-properties',
  authorize('agent', 'admin'),
  getMyProperties
);

router.get('/dashboard/my-inquiries', getMyInquiries);

/* ------------------ REVIEWS ------------------ */

router.post(
  '/reviews/agent/:agentId',
  submitReviewValidation,
  handleValidationErrors,
  submitAgentReview
);

/* ------------------ PREFERENCES ------------------ */

router.put(
  '/preferences',
  updatePreferencesValidation,
  handleValidationErrors,
  updatePreferences
);

module.exports = router;
