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
        // Attach user info to request
        req.user = {
            uid: decoded.id, // Mongoose User ID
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
            uid: decoded.id,
            email: decoded.email
        };
    } catch (error) {
        req.user = null;
    }

    next();
}

module.exports = {
    verifyToken,
    optionalAuth
};
