const { Schema, model } = require('mongoose');
const s = new Schema({
  key: { type: String, default: 'global', unique: true },
  websiteName: { type: String, default: 'Visitor Monitor' },
  websiteDescription: { type: String, default: '' },
  websiteLogo: { type: String, default: '' },
  websiteStatus: { type: String, enum: ['online', 'offline'], default: 'online' },
  maintenanceMode: { type: Boolean, default: false },
  monitoringSettings: { activityLogging: { type: Boolean, default: true }, ipLogging: { type: Boolean, default: true }, deviceInfo: { type: Boolean, default: true }, browserInfo: { type: Boolean, default: true } },
  securitySettings: { sessionTimeoutMinutes: { type: Number, default: 60, min: 5, max: 1440 }, loginRateLimiting: { type: Boolean, default: true }, securityEventLogging: { type: Boolean, default: true } },
  appearanceSettings: { theme: { type: String, enum: ['light', 'dark', 'system'], default: 'system' }, sidebarCollapsed: { type: Boolean, default: false } },
  retentionSettings: { retentionDays: { type: Number, default: 90, min: 1, max: 3650 }, autoCleanup: { type: Boolean, default: true } },
}, { timestamps: true });
s.statics.get = async function () { return (await this.findOne({ key: 'global' })) || this.create({ key: 'global' }); };
module.exports = model('Settings', s);
