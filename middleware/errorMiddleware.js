const { validationResult } = require('express-validator');
exports.validate = (req, res, next) => {
  const e = validationResult(req);
  return e.isEmpty() ? next() : res.status(400).json({ message: 'Invalid input', errors: e.array().map(x => ({ field: x.path, msg: x.msg })) });
};
exports.notFound = (req, res) => res.status(404).json({ message: 'Not found' });
exports.errorHandler = (err, req, res, next) => {
  console.error(err.message);
  res.status(err.status || 500).json({ message: process.env.NODE_ENV === 'production' ? 'Server error' : err.message });
};
