/**
 * Notifications API Routes — Mongoose/MongoDB
 * GET  /api/notifications          — Get user's notifications
 * PUT  /api/notifications/:id/read — Mark single notification as read
 * PUT  /api/notifications/read-all — Mark all notifications as read
 */

const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { verifyToken } = require('../middleware/auth');

/**
 * GET /api/notifications
 * Get user's notifications (newest first)
 */
router.get('/', verifyToken, async (req, res) => {
    try {
        const { limit = 50, offset = 0 } = req.query;

        const [rawNotifications, unreadCount] = await Promise.all([
            Notification.find({ user_id: req.user.uid })
                .sort({ createdAt: -1 })
                .skip(parseInt(offset))
                .limit(Math.min(parseInt(limit), 100))
                .lean(),
            Notification.countDocuments({ user_id: req.user.uid, read: false })
        ]);

        const notifications = rawNotifications.map(n => ({
            id: n._id.toString(),
            title: n.title,
            body: n.body,
            type: n.type || 'info',
            read: n.read ?? false,
            createdAt: n.createdAt?.toISOString() || '',
        }));

        res.json({
            success: true,
            data: {
                notifications,
                unread_count: unreadCount,
                count: notifications.length,
            }
        });
    } catch (error) {
        console.error('Get notifications error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * PUT /api/notifications/read-all
 * Mark all notifications as read
 * NOTE: This must be defined BEFORE /:id/read to avoid route conflict
 */
router.put('/read-all', verifyToken, async (req, res) => {
    try {
        await Notification.updateMany(
            { user_id: req.user.uid, read: false },
            { $set: { read: true } }
        );

        res.json({ success: true, message: 'All notifications marked as read' });
    } catch (error) {
        console.error('Mark all read error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * PUT /api/notifications/:id/read
 * Mark single notification as read
 */
router.put('/:id/read', verifyToken, async (req, res) => {
    try {
        const notification = await Notification.findOne({ _id: req.params.id, user_id: req.user.uid });
        if (!notification) {
            return res.status(404).json({ error: 'Notification not found' });
        }

        notification.read = true;
        await notification.save();

        res.json({ success: true, data: { notification: notification.toJSON() } });
    } catch (error) {
        if (error.kind === 'ObjectId') {
            return res.status(404).json({ error: 'Notification not found' });
        }
        console.error('Mark read error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
