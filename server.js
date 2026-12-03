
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

// ==========================================
// ENVIRONMENT VALIDATION
// ==========================================

const requiredEnv = [
  'MONGODB_URI',
  'JWT_SECRET',
  'FRONTEND_URL'
];

for (const key of requiredEnv) {
  if (
    !process.env[key] ||
    !process.env[key].trim()
  ) {
    console.error(
      `Missing environment variable: ${key}`
    );
    process.exit(1);
  }
}

if (process.env.JWT_SECRET.length < 32) {
  console.error(
    'JWT_SECRET must contain at least 32 characters'
  );
  process.exit(1);
}

// ==========================================
// EXPRESS APP
// ==========================================

const app = express();

const PORT = process.env.PORT || 5000;

const allowedOrigin = process.env.FRONTEND_URL
  .trim()
  .replace(/\/$/, '');

// Trust Render reverse proxy
app.set('trust proxy', 1);

// Disable framework signature
app.disable('x-powered-by');

// ==========================================
// SECURITY HEADERS
// ==========================================

app.use(helmet());

// ==========================================
// CORS CONFIGURATION
// ==========================================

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

// ==========================================
// REQUEST PARSING
// ==========================================

app.use(express.json({
  limit: '10kb'
}));

app.use(express.urlencoded({
  extended: false,
  limit: '10kb'
}));

// ==========================================
// COOKIE PARSER
// ==========================================

app.use(cookieParser());

// ==========================================
// HEALTH CHECK
// ==========================================

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'API is running',
    environment: process.env.NODE_ENV || 'development'
  });
});

// ==========================================
// API ROUTES
// ==========================================

app.use('/api', rl.api, routes);

// ==========================================
// 404 HANDLER
// ==========================================

app.use(notFound);

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use(errorHandler);

// ==========================================
// AUTOMATIC ACTIVITY CLEANUP
// ==========================================

const CLEANUP_INTERVAL = 6 * 60 * 60 * 1000;

let cleanupTimer = null;
let cleanupRunning = false;

async function cleanupActivities() {
  if (cleanupRunning) {
    return;
  }

  cleanupRunning = true;

  try {
    const settings = await Settings.get();

    const retention = settings?.retentionSettings;

    if (!retention?.autoCleanup) {
      return;
    }

    const retentionDays = Number(
      retention.retentionDays
    );

    if (
      !Number.isFinite(retentionDays) ||
      retentionDays <= 0
    ) {
      console.warn(
        'Invalid retentionDays setting'
      );
      return;
    }

    const cutoffDate = new Date(
      Date.now() -
      retentionDays * 24 * 60 * 60 * 1000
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

  } finally {
    cleanupRunning = false;
  }
}

// ==========================================
// START SERVER
// ==========================================

let server;

async function startServer() {
  try {
    await connect();

    console.log(
      'MongoDB connected successfully'
    );

    server = app.listen(PORT, () => {
      console.log(
        `API running on port ${PORT}`
      );
    });

    // Initial cleanup
    cleanupActivities();

    // Cleanup every 6 hours
    cleanupTimer = setInterval(
      cleanupActivities,
      CLEANUP_INTERVAL
    );

    if (cleanupTimer.unref) {
      cleanupTimer.unref();
    }

  } catch (error) {
    console.error(
      'Server startup failed:',
      error.message
    );

    process.exit(1);
  }
}

// ==========================================
// GRACEFUL SHUTDOWN
// ==========================================

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down...`);

  if (cleanupTimer) {
    clearInterval(cleanupTimer);
  }

  if (server) {
    server.close(async () => {
      try {
        const mongoose = require('mongoose');
        await mongoose.disconnect();

        console.log('MongoDB disconnected');
        process.exit(0);

      } catch (error) {
        console.error(
          'Shutdown error:',
          error.message
        );
        process.exit(1);
      }
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// ==========================================
// START APPLICATION
// ==========================================

startServer();

module.exports = app;
