// Usage: npm run create-admin -- "Name" admin@example.com 'StrongPassword123'
require('dotenv').config();
const bcrypt = require('bcryptjs'), mongoose = require('mongoose'), Admin = require('../models/Admin');
(async () => {
  const [name, email, pw] = process.argv.slice(2);
  if (!name || !email || !pw || pw.length < 10) { console.error('Usage: create-admin "Name" email password(10+ chars)'); process.exit(1); }
  await mongoose.connect(process.env.MONGODB_URI);
  await Admin.create({ name, email, passwordHash: await bcrypt.hash(pw, 12), role: 'superadmin' });
  console.log('Admin created'); process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
