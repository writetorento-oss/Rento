const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const User = require('../models/User');
const { verifyToken } = require('../middleware/auth');
const { getIO } = require('../services/socket.service');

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

        const payload = newMessage.toJSON();

        // Push to recipient in real-time — falls back to polling if socket not connected
        const io = getIO();
        if (io) io.to(receiver_id.toString()).emit('new_message', payload);

        res.status(201).json({ success: true, message: payload });
    } catch (error) {
        console.error('Send message error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/chat/conversation/:otherUserId
 * Get messages between current user and another user (paginated)
 */
router.get('/conversation/:otherUserId', verifyToken, async (req, res) => {
    try {
        const uid = req.user.uid;
        const otherId = req.params.otherUserId;
        const limit = Math.min(parseInt(req.query.limit) || 50, 100);
        const offset = parseInt(req.query.offset) || 0;

        const [rawMessages] = await Promise.all([
            Message.find({
                $or: [
                    { sender_id: uid, receiver_id: otherId },
                    { sender_id: otherId, receiver_id: uid }
                ]
            })
                .sort({ createdAt: 1 })
                .skip(offset)
                .limit(limit)
                .lean(),
            Message.updateMany(
                { sender_id: otherId, receiver_id: uid, is_read: false },
                { is_read: true }
            )
        ]);

        // Normalize lean docs to match Flutter MessageModel field names
        const messages = rawMessages.map(m => ({
            id: m._id.toString(),
            sender_id: m.sender_id.toString(),
            receiver_id: m.receiver_id.toString(),
            product_id: m.product_id?.toString() || null,
            message: m.message,
            is_read: m.is_read,
            created_at: m.createdAt?.toISOString() || '',
        }));

        res.json({ success: true, messages });
    } catch (error) {
        console.error('Get conversation error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/chat/list
 * Get list of conversations — single aggregation, no N+1 user fetches
 */
router.get('/list', verifyToken, async (req, res) => {
    try {
        const uid = req.user.uid;
        const mongoose = require('mongoose');
        const uidObj = new mongoose.Types.ObjectId(uid);

        const conversations = await Message.aggregate([
            // 1. Only messages involving this user
            { $match: { $or: [{ sender_id: uidObj }, { receiver_id: uidObj }] } },
            { $sort: { createdAt: -1 } },
            // 2. Compute the "other" participant
            { $addFields: {
                other_id: {
                    $cond: [{ $eq: ['$sender_id', uidObj] }, '$receiver_id', '$sender_id']
                }
            }},
            // 3. One document per conversation (first = latest message)
            { $group: {
                _id: '$other_id',
                last_message: { $first: '$$ROOT' },
                unread_count: {
                    $sum: {
                        $cond: [
                            { $and: [
                                { $eq: ['$receiver_id', uidObj] },
                                { $eq: ['$is_read', false] }
                            ]},
                            1, 0
                        ]
                    }
                }
            }},
            // 4. Join with users in one go — no per-document fetches
            { $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'other_user',
                pipeline: [{ $project: { name: 1, profile_image: 1 } }]
            }},
            { $unwind: { path: '$other_user', preserveNullAndEmpty: true } },
            { $sort: { 'last_message.createdAt': -1 } },
            // 5. Normalize last_message fields to match Flutter model
            { $project: {
                _id: 0,
                other_user: {
                    id: { $toString: '$other_user._id' },
                    name: '$other_user.name',
                    profile_image: '$other_user.profile_image',
                },
                unread_count: 1,
                last_message: {
                    id: { $toString: '$last_message._id' },
                    sender_id: { $toString: '$last_message.sender_id' },
                    receiver_id: { $toString: '$last_message.receiver_id' },
                    product_id: { $toString: '$last_message.product_id' },
                    message: '$last_message.message',
                    is_read: '$last_message.is_read',
                    created_at: { $dateToString: { format: '%Y-%m-%dT%H:%M:%S.%LZ', date: '$last_message.createdAt' } },
                }
            }}
        ]);

        res.json({ success: true, conversations });
    } catch (error) {
        console.error('Get chat list error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
