const express = require('express');
const router = express.Router();
const Support = require('../models/Support');
const Notification = require('../models/Notification');
const { verifyToken, verifyAdmin } = require('../middleware/auth');

/**
 * GET /api/support
 * Default route for support screen to get user's own tickets
 */
router.get('/', verifyToken, async (req, res) => {
    try {
        const tickets = await Support.find({ user_id: req.user.uid }).sort({ createdAt: -1 });
        res.json({ success: true, data: { messages: tickets } });
    } catch (error) {
        console.error('Support fetch error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * POST /api/support
 * User submits a support request
 */
router.post('/', verifyToken, async (req, res) => {
    try {
        const { message, priority } = req.body;
        if (!message) return res.status(400).json({ error: 'Message is required' });

        const ticket = new Support({
            user_id: req.user.uid,
            message,
            sender: 'user', // Explicitly mark as user
            priority: priority || 'low'
        });

        await ticket.save();

        res.status(201).json({ success: true, data: { ticket } });
    } catch (error) {
        console.error('Support ticket creation error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/support/user
 * User gets their own tickets
 */
router.get('/user', verifyToken, async (req, res) => {
    try {
        const tickets = await Support.find({ user_id: req.user.uid }).sort({ createdAt: -1 });
        res.json({ success: true, tickets });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/support/admin
 * Admin sees all tickets
 */
router.get('/admin', verifyAdmin, async (req, res) => {
    try {
        const tickets = await Support.find().sort({ createdAt: -1 }).populate('user_id', 'name email');
        res.json({ success: true, tickets });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * PATCH /api/support/:id
 * Admin replies to a ticket
 */
router.patch('/:id', verifyAdmin, async (req, res) => {
    try {
        const { reply, status } = req.body;
        const ticket = await Support.findById(req.params.id);
        if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

        if (reply) ticket.reply = reply;
        if (status) ticket.status = status;
        
        await ticket.save();

        // Notify user
        if (reply) {
            await Notification.create({
                user_id: ticket.user_id,
                title: 'Support Reply',
                body: 'You have a new reply to your support ticket.',
                type: 'support',
                related_id: ticket._id.toString()
            });
        }

        res.json({ success: true, ticket });
    } catch (error) {
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
