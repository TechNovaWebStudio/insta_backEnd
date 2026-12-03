const Activity = require('../models/VisitorActivity');
const build = (q) => {
  const f = { eventType: 'login' };
  if (q.search) { const r = new RegExp(String(q.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); f.$or = [{ identifier: r }, { activityId: r }]; }
  if (['success', 'failed'].includes(q.status)) f.loginStatus = q.status;
  if (['desktop', 'mobile', 'tablet'].includes(q.device)) f.deviceType = q.device;
  if (q.browser) f.browser = String(q.browser);
  if (q.from || q.to) { f.createdAt = {}; if (q.from) f.createdAt.$gte = new Date(q.from); if (q.to) f.createdAt.$lte = new Date(q.to); }
  return f;
};
exports.list = async (req, res) => {
  const page = Math.max(1, +req.query.page || 1), limit = Math.min(100, +req.query.limit || 20);
  const f = build(req.query);
  const [items, total] = await Promise.all([Activity.find(f).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Activity.countDocuments(f)]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
};
exports.get = async (req, res) => {
  const a = await Activity.findOne({ activityId: req.params.id }).lean();
  a ? res.json(a) : res.status(404).json({ message: 'Not found' });
};
exports.remove = async (req, res) => {
  const r = await Activity.deleteOne({ activityId: req.params.id });
  r.deletedCount ? res.json({ ok: true }) : res.status(404).json({ message: 'Not found' });
};
// Prefix cells starting with = + - @ to prevent CSV formula injection
const cell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
exports.exportCsv = async (req, res) => {
  const rows = await Activity.find(build(req.query)).sort({ createdAt: -1 }).limit(50000).lean();
  const cols = ['activityId', 'identifier', 'loginStatus', 'ipAddress', 'browser', 'operatingSystem', 'deviceType', 'location', 'createdAt'];
  res.set({ 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="activities.csv"' });
  res.send([cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\n'));
};
