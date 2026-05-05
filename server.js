/**
 * Rento - P2P Rental Platform Backend
 * Main Server Entry Point
 */

require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const compression = require('compression');
const { initSocket } = require('./services/socket.service');

// Database configuration
const connectDB = require('./config/db');

// Connect to MongoDB (Handled in startServer below)

// Routes
const authRouter = require('./routes/auth');
const productsRouter = require('./routes/products');
const bookingsRouter = require('./routes/bookings');
const kycRouter = require('./routes/kyc');
const profileRouter = require('./routes/profile');
const supportRouter = require('./routes/support');
const notificationsRouter = require('./routes/notifications');
const paymentsRouter = require('./routes/payments');
const ratingsRouter = require('./routes/ratings');
const handoverRouter = require('./routes/handover');
const returnRouter = require('./routes/return');
const chatRouter = require('./routes/chat');
const adminRouter = require('./routes/admin');

// Middleware
const { generalLimiter, authLimiter } = require('./middleware/rateLimiter');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;
const loopbackOriginPattern =
    /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/;

// Gzip compression — reduces response size ~70%
app.use(compression());

// Security middleware
app.use(helmet({
    crossOriginResourcePolicy: false,
}));
const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [];
app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl)
        if (!origin) return callback(null, true);
        // Allow local development origins across loopback hosts and ports.
        if (loopbackOriginPattern.test(origin)) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true
}));

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// HTTP request logging
app.use(morgan('dev'));

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Apply rate limiting
app.use('/api/', generalLimiter);
app.use('/api/auth', authLimiter);

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        data: {
            status: 'ok',
            timestamp: new Date().toISOString(),
            service: 'Rento API (MongoDB)',
        }
    });
});

// Simple test route for connectivity verification
app.get('/api/test', (req, res) => {
    res.json({ message: "API working" });
});

// GET /api/test-db - Verify DB connection
app.get('/api/test-db', (req, res) => {
    const isConnected = mongoose.connection.readyState === 1;
    if (isConnected) {
        res.json({ 
            success: true, 
            message: "Database connected successfully",
            host: mongoose.connection.host,
            dbName: mongoose.connection.name
        });
    } else {
        res.status(500).json({ 
            success: false, 
            message: "Database not connected",
            readyState: mongoose.connection.readyState 
        });
    }
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/kyc', kycRouter);
app.use('/api/profile', profileRouter);
app.use('/api/support', supportRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/ratings', ratingsRouter);
app.use('/api/handover', handoverRouter);
app.use('/api/return', returnRouter);
app.use('/api/chat', chatRouter);
app.use('/api/admin', adminRouter);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Start server after DB connection
const startServer = async () => {
    try {
        await connectDB();

        const httpServer = http.createServer(app);
        initSocket(httpServer);

        httpServer.listen(PORT, '0.0.0.0', () => {
            const addr = httpServer.address();
            const bind = typeof addr === 'string' ? `pipe ${addr}` : `port ${addr.port}`;
            console.log(`🚀 Rento API server running on ${bind}`);
            console.log(`⚡ Socket.io real-time chat enabled`);
            console.log(`📡 Accepting connections from all networks (0.0.0.0)`);
            console.log(`🩺 Health check: http://localhost:${PORT}/api/health`);
            console.log(`🧪 Connectivity Test: http://localhost:${PORT}/api/test`);
            console.log(`🗄️  DB Test: http://localhost:${PORT}/api/test-db`);
        });
    } catch (error) {
        console.error('❌ Failed to start server:', error.message);
        process.exit(1);
    }
};

startServer();

module.exports = app;
