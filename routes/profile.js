/**
 * Profile API Routes — Mongoose/MongoDB
 * GET  /api/profile          — Get current user profile
 * PUT  /api/profile          — Update profile (name, phone, email)
 * PUT  /api/profile/password — Change password
 */

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { verifyToken } = require('../middleware/auth');
const { logger } = require('../services/logger');

/**
 * GET /api/profile
 * Get authenticated user's profile
 */
router.get('/', verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.uid);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        res.json({ success: true, user: user.toJSON() });
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * PUT /api/profile
 * Update user profile fields
 */
router.put('/', verifyToken, async (req, res) => {
    try {
        const { name, phone, email } = req.body;
        const user = await User.findById(req.user.uid);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Update fields if provided
        if (name !== undefined && name.trim()) user.name = name.trim();
        if (phone !== undefined) user.phone = phone.trim();
        if (email !== undefined && email.trim()) {
            // Check uniqueness
            const existing = await User.findOne({ email: email.trim(), _id: { $ne: user._id } });
            if (existing) {
                return res.status(400).json({ error: 'Email already in use' });
            }
            user.email = email.trim();
        }

        await user.save();

        logger.info('Profile updated', { userId: req.user.uid });

        res.json({ success: true, user: user.toJSON(), message: 'Profile updated successfully' });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * PUT /api/profile/password
 * Change user password
 */
router.put('/password', verifyToken, async (req, res) => {
    try {
        const { current_password, new_password } = req.body;

        if (!current_password || !new_password) {
            return res.status(400).json({ error: 'Current and new password are required' });
        }

        if (new_password.length < 6) {
            return res.status(400).json({ error: 'New password must be at least 6 characters' });
        }

        // Need to explicitly select password since toJSON strips it
        const user = await User.findById(req.user.uid).select('+password');
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const isMatch = await bcrypt.compare(current_password, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: 'Current password is incorrect' });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(new_password, salt);
        await user.save();

        logger.info('Password changed', { userId: req.user.uid });

        res.json({ success: true, message: 'Password changed successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/profile/trust-score/:userId
 * Get trust score and badge for any user
 */
router.get('/trust-score/:userId', verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.params.userId);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const score = user.trust_score || 0;
        let badge = 'Average';
        if (score <= 30) badge = 'Risky';
        else if (score >= 71) badge = 'Trusted';

        res.json({
            success: true,
            data: {
                trust_score: score,
                badge: badge,
                total_transactions: user.total_transactions || 0,
                completed_transactions: user.completed_transactions || 0
            }
        });
    } catch (error) {
        console.error('Get trust score error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * POST /api/profile/save-token
 * Save FCM token for push notifications
 */
router.post('/save-token', verifyToken, async (req, res) => {
    try {
        const { fcmToken } = req.body;
        if (!fcmToken) {
            return res.status(400).json({ error: 'Token is required' });
        }

        await User.findByIdAndUpdate(req.user.uid, { fcmToken });
        
        logger.info('FCM token saved', { userId: req.user.uid });
        res.json({ success: true, message: 'Token saved successfully' });
    } catch (error) {
        console.error('Save token error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
