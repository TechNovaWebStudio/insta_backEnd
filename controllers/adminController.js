
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const Admin = require('../models/Admin');
const Settings = require('../models/Settings');

// Cookie configuration
const cookieOptions = {
  httpOnly: true,
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/'
};

// Get session timeout
const getSessionTimeout = async () => {
  try {
    const settings = await Settings.get();

    const minutes = Number(
      settings?.securitySettings?.sessionTimeoutMinutes
    );

    return Number.isFinite(minutes) && minutes > 0
      ? Math.min(minutes, 10080)
      : 120;

  } catch (error) {
    console.error('Session settings error:', error.message);
    return 120;
  }
};

// ADMIN LOGIN
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured');
    }

    const admin = await Admin.findOne({
      email: email.trim().toLowerCase()
    }).select('+passwordHash');

    if (!admin || !admin.isActive || !admin.passwordHash) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const isMatch = await bcrypt.compare(
      password,
      admin.passwordHash
    );

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    const mins = await getSessionTimeout();

    const token = jwt.sign(
      { id: admin._id.toString() },
      process.env.JWT_SECRET,
      { expiresIn: `${mins}m` }
    );

    admin.lastLogin = new Date();
    await admin.save();

    res.cookie('admin_token', token, {
      ...cookieOptions,
      maxAge: mins * 60 * 1000
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      admin: {
        name: admin.name,
        email: admin.email,
        role: admin.role
      }
    });

  } catch (error) {
    console.error('Admin Login Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Admin login failed'
    });
  }
};

// ADMIN LOGOUT
exports.logout = (req, res) => {
  try {
    res.clearCookie('admin_token', cookieOptions);

    return res.status(200).json({
      success: true,
      message: 'Logout successful'
    });

  } catch (error) {
    console.error('Admin Logout Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
};

// ADMIN PROFILE
exports.profile = (req, res) => {
  try {
    if (!req.admin) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated'
      });
    }

    const {
      name,
      email,
      role,
      lastLogin,
      createdAt
    } = req.admin;

    return res.status(200).json({
      success: true,
      admin: {
        name,
        email,
        role,
        lastLogin,
        createdAt
      }
    });

  } catch (error) {
    console.error('Admin Profile Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to load admin profile'
    });
  }
};

// CHANGE ADMIN PASSWORD
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      !currentPassword ||
      !newPassword
    ) {
      return res.status(400).json({
        success: false,
        message: 'Current and new passwords are required'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must contain at least 8 characters'
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different'
      });
    }

    const admin = await Admin.findById(
      req.admin._id
    ).select('+passwordHash');

    if (!admin || !admin.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Admin account not found'
      });
    }

    const isMatch = await bcrypt.compare(
      currentPassword,
      admin.passwordHash
    );

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    admin.passwordHash = await bcrypt.hash(
      newPassword,
      12
    );

    await admin.save();

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });

  } catch (error) {
    console.error('Change Password Error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to change password'
    });
  }
};
