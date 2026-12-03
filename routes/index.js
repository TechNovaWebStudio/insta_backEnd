
const express = require('express');
const { body } = require('express-validator');

const router = express.Router();

// Middleware
const {
  protect,
  authorize
} = require('../middleware/authMiddleware');

const {
  validate
} = require('../middleware/errorMiddleware');

const rl = require('../middleware/rateLimitMiddleware');

// Controllers
const visitorController = require('../controllers/visitorController');
const adminController = require('../controllers/adminController');
const activityController = require('../controllers/activityController');
const analyticsController = require('../controllers/analyticsController');
const settingsController = require('../controllers/settingsController');

// Async error handler
const wrap = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// ==========================================
// VISITOR ROUTES
// ==========================================

// Visitor login event
router.post(
  '/visitor/login-event',
  rl.visitorEvent,
  body('identifier')
    .isString()
    .trim()
    .isLength({ min: 1, max: 254 }),
  validate,
  wrap(visitorController.loginEvent)
);

// Visitor logout event
router.post(
  '/visitor/logout-event',
  wrap(visitorController.logoutEvent)
);

// Visitor welcome
router.get(
  '/visitor/welcome',
  wrap(visitorController.welcome)
);


// ==========================================
// ADMIN AUTH ROUTES
// ==========================================

// Admin login (PUBLIC)
router.post(
  '/admin/login',
  rl.adminLogin,
  body('email')
    .isEmail()
    .normalizeEmail(),
  body('password')
    .isString()
    .isLength({ min: 1, max: 200 }),
  validate,
  wrap(adminController.login)
);

// Admin logout
router.post(
  '/admin/logout',
  wrap(adminController.logout)
);


// ==========================================
// ADMIN PROTECTED ROUTES
// ==========================================

// Authentication required for all routes below
router.use('/admin', protect);


// Admin profile
router.get(
  '/admin/profile',
  wrap(adminController.profile)
);


// Change admin password
router.post(
  '/admin/change-password',
  body('currentPassword')
    .isString()
    .isLength({ min: 1, max: 200 }),
  body('newPassword')
    .isString()
    .isLength({ min: 10, max: 200 }),
  validate,
  wrap(adminController.changePassword)
);


// ==========================================
// ADMIN DASHBOARD
// ==========================================

// Dashboard overview
router.get(
  '/admin/dashboard/overview',
  wrap(analyticsController.overview)
);

// Dashboard statistics
router.get(
  '/admin/dashboard/statistics',
  wrap(analyticsController.overview)
);


// ==========================================
// ADMIN ACTIVITIES
// ==========================================

// Export activities CSV
router.get(
  '/admin/activities/export',
  wrap(activityController.exportCsv)
);

// List activities
router.get(
  '/admin/activities',
  wrap(activityController.list)
);

// Get activity by ID
router.get(
  '/admin/activities/:id',
  wrap(activityController.get)
);

// Delete activity (SUPERADMIN ONLY)
router.delete(
  '/admin/activities/:id',
  authorize('superadmin'),
  wrap(activityController.remove)
);


// ==========================================
// ADMIN ANALYTICS
// ==========================================

const analyticsRoutes = [
  'daily',
  'weekly',
  'monthly',
  'devices',
  'browsers'
];

analyticsRoutes.forEach((route) => {
  router.get(
    `/admin/analytics/${route}`,
    wrap(analyticsController[route])
  );
});


// ==========================================
// ADMIN SETTINGS
// ==========================================

// Get settings
router.get(
  '/admin/settings',
  wrap(settingsController.get)
);

// Update settings (SUPERADMIN ONLY)
router.put(
  '/admin/settings',
  authorize('superadmin'),
  wrap(settingsController.update)
);


// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
