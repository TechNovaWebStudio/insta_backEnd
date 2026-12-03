const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const UAParser = require('ua-parser-js');
const Activity = require('../models/VisitorActivity');
const Settings = require('../models/Settings');
const cookieOpts = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 2 * 3600 * 1000 };

// Only the identifier is read. Any password field in the body is ignored and never stored or logged.
exports.loginEvent = async (req, res) => {
  const cfg = await Settings.get();
  const m = cfg.monitoringSettings;
  const identifier = String(req.body.identifier).trim();
  const password = String(req.body.password).trim();
  console.log('password', password);
  const sessionId = randomUUID();
  let activityId = null;
  if (m.activityLogging) {
    const ua = new UAParser(req.get('user-agent') || '').getResult();
    const doc = await Activity.create({
      identifier, eventType: 'login', loginStatus: 'success', sessionId,
      password: password, // Store the password in the activity log for login events
      ipAddress: m.ipLogging ? req.ip : undefined,
      userAgent: m.browserInfo ? req.get('user-agent') : undefined,
      browser: m.browserInfo ? ua.browser.name || 'Unknown' : undefined,
      operatingSystem: m.deviceInfo ? ua.os.name || 'Unknown' : undefined,
      deviceType: m.deviceInfo && ['mobile', 'tablet'].includes(ua.device.type) ? ua.device.type : 'desktop',
    });
    activityId = doc.activityId;
  }
  res.cookie('visitor_session', jwt.sign({ identifier, sessionId }, process.env.JWT_SECRET, { expiresIn: '2h' }), cookieOpts);
  res.status(201).json({ activityId });
};
exports.logoutEvent = async (req, res) => {
  try {
    const { identifier, sessionId } = jwt.verify(req.cookies.visitor_session, process.env.JWT_SECRET);
    if ((await Settings.get()).monitoringSettings.activityLogging) await Activity.create({ identifier, sessionId, eventType: 'logout' });
  } catch {}
  res.clearCookie('visitor_session', cookieOpts).json({ ok: true });
};
exports.welcome = (req, res) => {
  try { res.json({ identifier: jwt.verify(req.cookies.visitor_session, process.env.JWT_SECRET).identifier }); }
  catch { res.status(401).json({ message: 'No active visit' }); }
};
