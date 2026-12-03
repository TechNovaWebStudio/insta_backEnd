
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const connect = require('./config/database');

const {
  notFound,
  errorHandler
} = require('./middleware/errorMiddleware');

const rl = require('./middleware/rateLimitMiddleware');

const Activity = require('./models/VisitorActivity');
const Settings = require('./models/Settings');

const routes = require('./routes');

// Validate environment variables
const requiredEnv = [
  'MONGODB_URI',
  'JWT_SECRET',
  'FRONTEND_URL'
];

for (const key of requiredEnv) {
  if (!process.env[key] || !process.env[key].trim()) {
    console.error(`Missing environment variable: ${key}`);
    process.exit(1);
  }
}

const app = express();

const PORT = process.env.PORT || 5000;

// Trust Render reverse proxy
app.set('trust proxy', 1);

// Security headers
app.use(helmet());

// CORS configuration
const allowedOrigin = process.env.FRONTEND_URL.trim().replace(/\/$/, '');

app.use(cors({
  origin: allowedOrigin,
  credentials: true,
  methods: [
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS'
  ],
  allowedHeaders: [
    'Content-Type',
    'Authorization'
  ]
}));

// Parse JSON requests
app.use(express.json({
  limit: '10kb'
}));

app.use(express.urlencoded({
  extended: false,
  limit: '10kb'
}));

// Parse cookies
app.use(cookieParser());

// API routes
app.use('/api', rl.api, routes);

// 404 handler
app.use(notFound);

// Global error handler
app.use(errorHandler);

// Automatic activity cleanup
const CLEANUP_INTERVAL = 6 * 60 * 60 * 1000;

async function cleanupActivities() {
  try {
    const settings = await Settings.get();

    const retention = settings?.retentionSettings;

    if (!retention?.autoCleanup) {
      return;
    }

    const retentionDays = Number(retention.retentionDays);

    if (!Number.isFinite(retentionDays) || retentionDays <= 0) {
      console.warn('Invalid retentionDays setting');
      return;
    }

    const cutoffDate = new Date(
      Date.now() - retentionDays * 24 * 60 * 60 * 1000
    );

    const result = await Activity.deleteMany({
      createdAt: {
        $lt: cutoffDate
      }
    });

    if (result.deletedCount > 0) {
      console.log(
        `Activity cleanup: ${result.deletedCount} records deleted`
      );
    }

  } catch (error) {
    console.error(
      'Activity cleanup error:',
      error.message
    );
  }
}

// Start server
async function startServer() {
  try {
    await connect();

    console.log('MongoDB connected successfully');

    app.listen(PORT, () => {
      console.log(`API running on port ${PORT}`);
    });

    // Run cleanup every 6 hours
    const cleanupTimer = setInterval(
      cleanupActivities,
      CLEANUP_INTERVAL
    );

    // Prevent timer from keeping process alive
    if (cleanupTimer.unref) {
      cleanupTimer.unref();
    }

    // Initial cleanup
    cleanupActivities();

  } catch (error) {
    console.error(
      'Server startup failed:',
      error.message
    );

    process.exit(1);
  }
}

startServer();

module.exports = app;
