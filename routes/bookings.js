/**
 * Bookings API Routes — Mongoose/MongoDB
 * POST   /api/bookings         — Create new booking
 * GET    /api/bookings/:userId  — Get bookings for a user
 * GET    /api/bookings/:id/details — Get single booking
 * PUT    /api/bookings/:id/cancel  — Cancel a booking
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const { updateTrustScore } = require('../utils/trustScore');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { logger } = require('../services/logger');

/**
 * POST /api/bookings
 * Create a new booking
 */
router.post('/', verifyToken, async (req, res) => {
    try {
        const { product_id, start_date, end_date } = req.body;
        const renterId = req.user.uid;

        if (!product_id || !start_date || !end_date) {
            return res.status(400).json({ error: 'Missing required fields: product_id, start_date, end_date' });
        }

        // Validate dates
        const startDate = new Date(start_date);
        const endDate = new Date(end_date);
        const now = new Date();

        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
            return res.status(400).json({ error: 'Invalid date format' });
        }
        if (endDate <= startDate) {
            return res.status(400).json({ error: 'End date must be after start date' });
        }

        // Get product
        const product = await Product.findById(product_id);
        if (!product) {
            return res.status(404).json({ error: 'Product not found', code: 'PRODUCT_NOT_FOUND' });
        }

        // Check ownership
        if (product.owner_id.toString() === renterId) {
            return res.status(400).json({ error: 'Cannot book your own product', code: 'OWN_PRODUCT' });
        }

        // Check availability
        if (product.status !== 'available') {
            return res.status(400).json({ error: 'Product is not available', code: 'PRODUCT_UNAVAILABLE' });
        }

        // Check for double booking
        const overlapping = await Booking.findOne({
            product_id: product_id,
            status: { $nin: ['cancelled', 'expired'] },
            $or: [
                { start_date: { $lte: endDate }, end_date: { $gte: startDate } }
            ]
        });

        if (overlapping) {
            return res.status(400).json({ error: 'Product is already booked for these dates', code: 'DOUBLE_BOOKING' });
        }

        // Calculate pricing
        const days = Math.max(1, Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)));
        const rentalAmount = product.price_per_day * days;
        const deposit = product.deposit || 0;
        const totalAmount = rentalAmount + deposit;

        const booking = new Booking({
            product_id: product._id,
            product_title: product.title,
            renter_id: renterId,
            owner_id: product.owner_id,
            start_date: startDate,
            end_date: endDate,
            days,
            rental_amount: rentalAmount,
            deposit,
            total_amount: totalAmount,
            status: 'pending',
            paymentStatus: 'pending',
            depositAmount: deposit,
            commissionAmount: Math.round(rentalAmount * 0.10), // Default 10%
            expires_at: new Date(Date.now() + 30 * 60 * 1000), // 30 min
        });

        await booking.save();

        // Create notification for owner
        await Notification.create({
            user_id: product.owner_id,
            title: 'New Booking Request',
            body: `${product.title} has been booked for ${days} day(s).`,
            type: 'booking',
            related_id: booking._id.toString(),
        });

        // Trigger Push Notification
        const { sendPushNotification } = require('../services/notification.service');
        sendPushNotification(
            product.owner_id,
            'New Booking Request 📦',
            `Someone wants to rent your "${product.title}" for ${days} days. Tap to review!`,
            { type: 'booking', booking_id: booking._id.toString() }
        );

        logger.info('Booking created', { bookingId: booking._id, productId: product_id, renterId });

        res.status(201).json({
            success: true,
            data: {
                booking: booking.toJSON(),
                payment_required: {
                    total_amount: totalAmount,
                    rental_amount: rentalAmount,
                    deposit,
                    expires_at: booking.expires_at.toISOString(),
                }
            }
        });
    } catch (error) {
        console.error('Create booking error:', error);
        if (error.kind === 'ObjectId') {
            return res.status(400).json({ error: 'Invalid product ID' });
        }
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/bookings/user
 * Get bookings where current user is the RENTER
 */
router.get('/user', verifyToken, async (req, res) => {
    try {
        const { status, limit = 50, offset = 0 } = req.query;
        let query = { renter_id: req.user.uid };
        if (status) query.status = status;

        const bookings = await Booking.find(query)
            .sort({ createdAt: -1 })
            .skip(parseInt(offset))
            .limit(Math.min(parseInt(limit), 100));

        res.json({ success: true, data: { bookings: bookings.map(b => b.toJSON()), count: bookings.length } });
    } catch (error) {
        console.error('Get user bookings error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/bookings/owner
 * Get bookings where current user is the OWNER
 */
router.get('/owner', verifyToken, async (req, res) => {
    try {
        const { status, limit = 50, offset = 0 } = req.query;
        let query = { owner_id: req.user.uid };
        if (status) query.status = status;

        const bookings = await Booking.find(query)
            .sort({ createdAt: -1 })
            .skip(parseInt(offset))
            .limit(Math.min(parseInt(limit), 100));

        res.json({ success: true, data: { bookings: bookings.map(b => b.toJSON()), count: bookings.length } });
    } catch (error) {
        console.error('Get owner bookings error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/bookings/:id/details
 * Get single booking details
 */
router.get('/:id/details', verifyToken, async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ error: 'Booking not found', code: 'BOOKING_NOT_FOUND' });
        }

        // Only renter or owner can view
        const uid = req.user.uid;
        if (booking.renter_id.toString() !== uid && booking.owner_id.toString() !== uid) {
            return res.status(403).json({ error: 'Unauthorized', code: 'UNAUTHORIZED' });
        }

        res.json({ success: true, data: { booking: booking.toJSON() } });
    } catch (error) {
        if (error.kind === 'ObjectId') {
            return res.status(404).json({ error: 'Booking not found', code: 'BOOKING_NOT_FOUND' });
        }
        console.error('Get booking details error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * PUT /api/bookings/:id/cancel
 * Cancel a booking (only if status is booking_created)
 */
router.put('/:id/cancel', verifyToken, async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) {
            return res.status(404).json({ error: 'Booking not found', code: 'BOOKING_NOT_FOUND' });
        }

        if (booking.renter_id.toString() !== req.user.uid) {
            return res.status(403).json({ error: 'Only renter can cancel', code: 'UNAUTHORIZED' });
        }

        if (booking.status !== 'pending') {
            return res.status(400).json({ error: 'Cannot cancel after payment', code: 'ALREADY_PAID' });
        }

        booking.status = 'cancelled';
        booking.cancelled_at = new Date();
        await booking.save();

        // Notify owner
        await Notification.create({
            user_id: booking.owner_id,
            title: 'Booking Cancelled',
            body: `Booking for "${booking.product_title}" has been cancelled.`,
            type: 'booking',
            related_id: booking._id.toString(),
        });

        logger.info('Booking cancelled', { bookingId: req.params.id });

        // Update Trust Score (Negative impact for cancelling)
        await updateTrustScore(booking.renter_id, 'BOOKING_CANCELLED', booking._id.toString());

        res.json({ success: true, data: { message: 'Booking cancelled', booking: booking.toJSON() } });
    } catch (error) {
        if (error.kind === 'ObjectId') {
            return res.status(404).json({ error: 'Booking not found', code: 'BOOKING_NOT_FOUND' });
        }
        console.error('Cancel booking error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
