const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const User = require('../models/User');
const { verifyToken } = require('../middleware/auth');

/**
 * POST /api/chat/send
 * Send a message
 */
router.post('/send', verifyToken, async (req, res) => {
    try {
        const { receiver_id, product_id, message } = req.body;
        const sender_id = req.user.uid;

        if (!receiver_id || !message) {
            return res.status(400).json({ error: 'Receiver ID and message are required' });
        }

        // Validate receiver exists
        const receiver = await User.findById(receiver_id);
        if (!receiver) {
            return res.status(404).json({ error: 'Receiver not found' });
        }

        const newMessage = new Message({
            sender_id,
            receiver_id,
            product_id,
            message
        });

        await newMessage.save();

        // Trigger Push Notification
        const { sendPushNotification } = require('../services/notification.service');
        const sender = await User.findById(sender_id).select('name');
        sendPushNotification(
            receiver_id,
            'New Message',
            `${sender?.name || 'Someone'} sent you a message: "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}"`,
            { 
                type: 'chat',
                sender_id,
                product_id: product_id || ''
            }
        );

        res.status(201).json({ success: true, message: newMessage.toJSON() });
    } catch (error) {
        console.error('Send message error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/chat/conversation/:otherUserId
 * Get messages between current user and another user
 */
router.get('/conversation/:otherUserId', verifyToken, async (req, res) => {
    try {
        const uid = req.user.uid;
        const otherId = req.params.otherUserId;

        const messages = await Message.find({
            $or: [
                { sender_id: uid, receiver_id: otherId },
                { sender_id: otherId, receiver_id: uid }
            ]
        }).sort({ createdAt: 1 }); // Ascending for chat history

        // Mark as read
        await Message.updateMany(
            { sender_id: otherId, receiver_id: uid, is_read: false },
            { is_read: true }
        );

        res.json({ success: true, messages: messages.map(m => m.toJSON()) });
    } catch (error) {
        console.error('Get conversation error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/chat/list
 * Get list of conversations for current user
 */
router.get('/list', verifyToken, async (req, res) => {
    try {
        const uid = req.user.uid;

        // Aggregate to find unique conversation partners
        const messages = await Message.find({
            $or: [{ sender_id: uid }, { receiver_id: uid }]
        }).sort({ createdAt: -1 });

        const conversationMap = new Map();

        for (const msg of messages) {
            const otherId = msg.sender_id.toString() === uid ? msg.receiver_id.toString() : msg.sender_id.toString();
            
            if (!conversationMap.has(otherId)) {
                // Find other user details
                const otherUser = await User.findById(otherId).select('name profile_image');
                conversationMap.set(otherId, {
                    other_user: otherUser,
                    last_message: msg.toJSON(),
                    unread_count: 0
                });
            }
            
            if (msg.receiver_id.toString() === uid && !msg.is_read) {
                conversationMap.get(otherId).unread_count++;
            }
        }

        res.json({ success: true, conversations: Array.from(conversationMap.values()) });
    } catch (error) {
        console.error('Get chat list error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
