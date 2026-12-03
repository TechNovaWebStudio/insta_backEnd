const Settings = require('../models/Settings');
const ALLOWED = ['websiteName', 'websiteDescription', 'websiteLogo', 'websiteStatus', 'maintenanceMode', 'monitoringSettings', 'securitySettings', 'appearanceSettings', 'retentionSettings'];
exports.get = async (req, res) => res.json(await Settings.get());
exports.update = async (req, res) => {
  const s = await Settings.get();
  for (const k of ALLOWED) if (req.body[k] !== undefined) s.set(k, req.body[k]);
  await s.save(); res.json(s);
};
