/**
 * Authentication Middleware
 * Verifies JWT token from request headers
 */

const jwt = require('jsonwebtoken');

function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            error: 'Unauthorized - No token provided',
            code: 'NO_TOKEN'
        });
    }

    const token = authHeader.split('Bearer ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecret_rento_key');
        req.user = {
            uid: decoded.userId || decoded.id, // Support both for safety
            email: decoded.email
        };
        next();
    } catch (error) {
        console.error('Token verification error:', error.message);
        
        return res.status(401).json({
            error: 'Unauthorized - Invalid token',
            code: 'INVALID_TOKEN'
        });
    }
}

function optionalAuth(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        req.user = null;
        return next();
    }

    const token = authHeader.split('Bearer ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecret_rento_key');
        req.user = {
            uid: decoded.userId || decoded.id,
            email: decoded.email
        };
    } catch (error) {
        req.user = null;
    }

    next();
}

async function verifyAdmin(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized', code: 'NO_TOKEN' });
    }

    const token = authHeader.split('Bearer ')[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecret_rento_key');
        
        // We need to fetch the user to check their role
        const User = require('../models/User');
        const user = await User.findById(decoded.userId || decoded.id);

        if (!user || user.role !== 'admin') {
            return res.status(403).json({ error: 'Forbidden - Admin access only', code: 'ADMIN_ONLY' });
        }

        req.user = {
            uid: user._id.toString(),
            email: user.email,
            role: user.role
        };
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Unauthorized', code: 'INVALID_TOKEN' });
    }
}

module.exports = {
    verifyToken,
    optionalAuth,
    verifyAdmin
};
