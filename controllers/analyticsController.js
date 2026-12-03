const Activity = require('../models/VisitorActivity');
const range = (q) => {
  const days = { today: 1, '7d': 7, '30d': 30, '90d': 90 }[q.range];
  const to = q.to ? new Date(q.to) : new Date();
  const from = q.from ? new Date(q.from) : new Date(Date.now() - (days || 7) * 864e5);
  return { eventType: 'login', createdAt: { $gte: from, $lte: to } };
};
const day = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } };
const cnt = (s) => ({ $sum: { $cond: [{ $eq: ['$loginStatus', s] }, 1, 0] } });
exports.daily = async (req, res) => res.json(await Activity.aggregate([{ $match: range(req.query) },
  { $group: { _id: day, total: { $sum: 1 }, success: cnt('success'), failed: cnt('failed') } }, { $sort: { _id: 1 } }]));
exports.weekly = async (req, res) => res.json(await Activity.aggregate([{ $match: range({ range: '7d' }) },
  { $group: { _id: day, total: { $sum: 1 } } }, { $sort: { _id: 1 } }]));
exports.monthly = async (req, res) => res.json(await Activity.aggregate([{ $match: { eventType: 'login' } },
  { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, total: { $sum: 1 } } }, { $sort: { _id: 1 } }, { $limit: 12 }]));
exports.devices = async (req, res) => res.json(await Activity.aggregate([{ $match: range(req.query) }, { $group: { _id: '$deviceType', count: { $sum: 1 } } }]));
exports.browsers = async (req, res) => res.json(await Activity.aggregate([{ $match: range(req.query) }, { $group: { _id: '$browser', count: { $sum: 1 } } }, { $sort: { count: -1 } }]));
exports.overview = async (req, res) => {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const prev = new Date(start - 864e5);
  const L = { eventType: 'login' };
  const [total, success, failed, unique, today, yesterday, sessions] = await Promise.all([
    Activity.countDocuments(L), Activity.countDocuments({ ...L, loginStatus: 'success' }), Activity.countDocuments({ ...L, loginStatus: 'failed' }),
    Activity.distinct('identifier', L).then(a => a.length), Activity.countDocuments({ ...L, createdAt: { $gte: start } }),
    Activity.countDocuments({ ...L, createdAt: { $gte: prev, $lt: start } }),
    Activity.distinct('sessionId', { createdAt: { $gte: new Date(Date.now() - 2 * 36e5) } }).then(a => a.length)]);
  res.json({ totalVisitors: unique, totalAttempts: total, success, failed, uniqueVisitors: unique, today, yesterday, activeSessions: sessions });
};
