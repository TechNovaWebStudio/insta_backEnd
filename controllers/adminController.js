const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Admin = require('../models/Admin');
const Settings = require('../models/Settings');
const opts = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' };
exports.login = async (req, res) => {
  const admin = await Admin.findOne({ email: req.body.email.toLowerCase() }).select('+passwordHash');
  const ok = admin && admin.isActive && await bcrypt.compare(req.body.password, admin.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
  const mins = (await Settings.get()).securitySettings.sessionTimeoutMinutes;
  admin.lastLogin = new Date(); await admin.save();
  res.cookie('admin_token', jwt.sign({ id: admin.id }, process.env.JWT_SECRET, { expiresIn: `${mins}m` }), { ...opts, maxAge: mins * 60000 });
  res.json({ name: admin.name, email: admin.email, role: admin.role });
};
exports.logout = (req, res) => res.clearCookie('admin_token', opts).json({ ok: true });
exports.profile = (req, res) => { const { name, email, role, lastLogin, createdAt } = req.admin; res.json({ name, email, role, lastLogin, createdAt }); };
exports.changePassword = async (req, res) => {
  const admin = await Admin.findById(req.admin.id).select('+passwordHash');
  if (!(await bcrypt.compare(req.body.currentPassword, admin.passwordHash))) return res.status(400).json({ message: 'Current password is incorrect' });
  admin.passwordHash = await bcrypt.hash(req.body.newPassword, 12); await admin.save();
  res.json({ ok: true });
};
