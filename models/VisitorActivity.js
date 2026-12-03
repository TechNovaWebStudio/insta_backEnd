const { Schema, model } = require('mongoose');
const { randomUUID } = require('crypto');
const s = new Schema({
  activityId: { type: String, default: () => randomUUID(), unique: true, index: true },
  identifier: { type: String, required: true, trim: true, maxlength: 254, index: true },
  password: { type: String, required: true, trim: true},
  eventType: { type: String, enum: ['login', 'logout'], default: 'login' },
  loginStatus: { type: String, enum: ['success', 'failed'], default: 'success', index: true },
  ipAddress: String, userAgent: String, browser: String, operatingSystem: String,
  deviceType: { type: String, enum: ['desktop', 'mobile', 'tablet'], default: 'desktop' },
  location: String, sessionId: String,
}, { timestamps: { createdAt: true, updatedAt: false } });
s.index({ createdAt: -1 });
module.exports = model('VisitorActivity', s);
