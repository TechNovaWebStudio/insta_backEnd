
require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const connect = require('./config/database');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const rl = require('./middleware/rateLimitMiddleware');

const Activity = require('./models/VisitorActivity');
const Settings = require('./models/Settings');

// Check required environment variables
const requiredEnv = [
    'MONGODB_URI',
    'JWT_SECRET',
    'FRONTEND_URL'
];

for (const key of requiredEnv) {
    if (!process.env[key]) {
        console.error(`Missing environment variable: ${key}`);
        process.exit(1);
    }
}

// Normalize frontend URL (remove trailing slash)
let frontendOrigin;

try {
    frontendOrigin = new URL(process.env.FRONTEND_URL.trim()).origin;
} catch (error) {
    console.error('Invalid FRONTEND_URL:', process.env.FRONTEND_URL);
    process.exit(1);
}

const app = express();

app.set('trust proxy', 1);

// CORS Configuration
const corsOptions = {
    origin: frontendOrigin,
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
    ],
    optionsSuccessStatus: 204
};

// Middleware
app.use(cors(corsOptions));

app.use(helmet());

app.use(express.json({
    limit: '10kb'
}));

app.use(cookieParser());

// API Routes
app.use('/api', rl.api, require('./routes'));

// Error handling
app.use(notFound);
app.use(errorHandler);

// Database connection and server startup
connect()
    .then(() => {

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`API running on port ${PORT}`);
            console.log(`Allowed frontend: ${frontendOrigin}`);
        });

        // Automatic visitor activity cleanup
        setInterval(async () => {
            try {
                const { retentionSettings: r } = await Settings.get();

                if (r && r.autoCleanup) {
                    const cutoffDate = new Date(
                        Date.now() - r.retentionDays * 864e5
                    );

                    const result = await Activity.deleteMany({
                        createdAt: {
                            $lt: cutoffDate
                        }
                    });

                    console.log(
                        `Cleanup completed: ${result.deletedCount} records deleted`
                    );
                }

            } catch (error) {
                console.error('Automatic cleanup error:', error.message);
            }

        }, 6 * 36e5);

    })
    .catch(error => {
        console.error('Database connection failed:', error.message);
        process.exit(1);
    });
