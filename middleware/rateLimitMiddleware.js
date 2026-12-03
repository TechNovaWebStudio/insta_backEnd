const rateLimit = require('express-rate-limit');
const Settings = require('../models/Settings');
const make = (windowMs, limit) => rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many requests' } });
exports.api = make(15 * 60 * 1000, 300);
exports.adminLogin = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many requests' },
  skip: async () => !(await Settings.get()).securitySettings.loginRateLimiting });
exports.visitorEvent = make(60 * 1000, 20);
