const r = require('express').Router();
const { body } = require('express-validator');
const { protect, authorize } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/errorMiddleware');
const rl = require('../middleware/rateLimitMiddleware');
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const v = require('../controllers/visitorController'), a = require('../controllers/adminController'),
  act = require('../controllers/activityController'), an = require('../controllers/analyticsController'), st = require('../controllers/settingsController');

r.post('/visitor/login-event', rl.visitorEvent, body('identifier').isString().trim().isLength({ min: 1, max: 254 }), validate, wrap(v.loginEvent));
r.post('/visitor/logout-event', wrap(v.logoutEvent));
r.get('/visitor/welcome', v.welcome);

r.post('/admin/login', rl.adminLogin, body('email').isEmail(), body('password').isString().isLength({ min: 1, max: 200 }), validate, wrap(a.login));
r.post('/admin/logout', a.logout);

r.use('/admin', protect);
r.get('/admin/profile', a.profile);
r.post('/admin/change-password', body('currentPassword').isString(), body('newPassword').isLength({ min: 10, max: 200 }), validate, wrap(a.changePassword));
r.get('/admin/dashboard/overview', wrap(an.overview));
r.get('/admin/dashboard/statistics', wrap(an.overview));
r.get('/admin/activities/export', wrap(act.exportCsv));
r.get('/admin/activities', wrap(act.list));
r.get('/admin/activities/:id', wrap(act.get));
r.delete('/admin/activities/:id', authorize('superadmin'), wrap(act.remove));
for (const k of ['daily', 'weekly', 'monthly', 'devices', 'browsers']) r.get(`/admin/analytics/${k}`, wrap(an[k]));
r.get('/admin/settings', wrap(st.get));
r.put('/admin/settings', authorize('superadmin'), wrap(st.update));
module.exports = r;
