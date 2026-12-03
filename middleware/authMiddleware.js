const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
exports.protect = async (req, res, next) => {
  try {
    const token = req.cookies.admin_token;
    if (!token) return res.status(401).json({ message: 'Not authenticated' });
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    const admin = await Admin.findById(id);
    if (!admin || !admin.isActive) return res.status(401).json({ message: 'Not authenticated' });
    req.admin = admin; next();
  } catch { res.status(401).json({ message: 'Session expired' }); }
};
exports.authorize = (...roles) => (req, res, next) =>
  roles.includes(req.admin.role) ? next() : res.status(403).json({ message: 'Forbidden' });
