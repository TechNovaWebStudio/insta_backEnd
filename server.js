require('dotenv').config();
const express = require('express'), helmet = require('helmet'), cors = require('cors'), cookieParser = require('cookie-parser');
const connect = require('./config/database');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const rl = require('./middleware/rateLimitMiddleware');
const Activity = require('./models/VisitorActivity'), Settings = require('./models/Settings');
for (const k of ['MONGODB_URI', 'JWT_SECRET', 'FRONTEND_URL']) if (!process.env[k]) { console.error(`Missing env ${k}`); process.exit(1); }
const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use('/api', rl.api, require('./routes'));
app.use(notFound); app.use(errorHandler);
connect().then(() => {
  app.listen(process.env.PORT || 5000, () => console.log('API running'));
  setInterval(async () => { // retention cleanup
    const { retentionSettings: r } = await Settings.get();
    if (r.autoCleanup) await Activity.deleteMany({ createdAt: { $lt: new Date(Date.now() - r.retentionDays * 864e5) } });
  }, 6 * 36e5);
}).catch(e => { console.error(e.message); process.exit(1); });
