
const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const UAParser = require('ua-parser-js');

const Activity = require('../models/VisitorActivity');
const Settings = require('../models/Settings');

// Cookie configuration for Vercel + Render deployment
const cookieOpts = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  maxAge: 2 * 60 * 60 * 1000,
  path: '/'
};

// Validate JWT configuration
const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  return process.env.JWT_SECRET;
};

// LOGIN EVENT
exports.loginEvent = async (req, res) => {
  try {
    const cfg = await Settings.get();
    const m = cfg.monitoringSettings || {};

    const identifier = String(req.body.identifier || '').trim();
    const password = String(req.body.password || '').trim();

    if (!identifier) {
      return res.status(400).json({
        message: 'Identifier is required'
      });
    }

    const sessionId = randomUUID();
    let activityId = null;

    if (m.activityLogging) {
      const userAgent = req.get('user-agent') || '';
      const ua = new UAParser(userAgent).getResult();

      const activity = await Activity.create({
        identifier,
        password,
        eventType: 'login',
        loginStatus: 'success',
        sessionId,

        ipAddress: m.ipLogging ? req.ip : undefined,

        userAgent: m.browserInfo
          ? userAgent
          : undefined,

        browser: m.browserInfo
          ? ua.browser.name || 'Unknown'
          : undefined,

        operatingSystem: m.deviceInfo
          ? ua.os.name || 'Unknown'
          : undefined,

        deviceType: m.deviceInfo
          ? (['mobile', 'tablet'].includes(ua.device.type)
              ? ua.device.type
              : 'desktop')
          : undefined
      });

      activityId = activity.activityId;
    }

    const token = jwt.sign(
      {
        identifier,
        sessionId
      },
      getJwtSecret(),
      {
        expiresIn: '2h'
      }
    );

    res.cookie('visitor_session', token, cookieOpts);

    return res.status(201).json({
      success: true,
      activityId
    });

  } catch (error) {
    console.error('Visitor login event error:', error.message);

    return res.status(500).json({
      message: 'Unable to record visitor login event'
    });
  }
};


// LOGOUT EVENT
exports.logoutEvent = async (req, res) => {
  try {
    const token = req.cookies?.visitor_session;

    if (token) {
      const decoded = jwt.verify(token, getJwtSecret());

      const cfg = await Settings.get();
      const m = cfg.monitoringSettings || {};

      if (m.activityLogging) {
        await Activity.create({
          identifier: decoded.identifier,
          sessionId: decoded.sessionId,
          eventType: 'logout'
        });
      }
    }

    res.clearCookie('visitor_session', {
      ...cookieOpts,
      maxAge: undefined
    });

    return res.status(200).json({
      success: true,
      message: 'Visitor logged out'
    });

  } catch (error) {
    res.clearCookie('visitor_session', {
      ...cookieOpts,
      maxAge: undefined
    });

    return res.status(200).json({
      success: true,
      message: 'Visitor logged out'
    });
  }
};


// WELCOME / CHECK VISITOR SESSION
exports.welcome = (req, res) => {
  try {
    const token = req.cookies?.visitor_session;

    if (!token) {
      return res.status(401).json({
        message: 'No active visit'
      });
    }

    const decoded = jwt.verify(token, getJwtSecret());

    return res.status(200).json({
      success: true,
      identifier: decoded.identifier,
      sessionId: decoded.sessionId
    });

  } catch (error) {
    return res.status(401).json({
      message: 'Invalid or expired visitor session'
    });
  }
};
