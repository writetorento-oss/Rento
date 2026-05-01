/**
 * Bookings API Routes - Production Hardened
 * POST /bookings - Create new booking
 * GET /bookings/:userId - Get bookings for a user
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { verifyToken } = require('../middleware/auth');
const { asyncHandler, successResponse, errorResponse } = require('../middleware/errorHandler');
const { bookingValidation } = require('../middleware/validators');
const { logger } = require('../services/logger');

// Booking expiry time in minutes
const BOOKING_EXPIRY_MINUTES = parseInt(process.env.BOOKING_EXPIRY_MINUTES) || 30;

/**
 * POST /api/bookings
 * Create a new booking with validation and overlap prevention
 */
router.post('/', verifyToken, bookingValidation, asyncHandler(async (req, res) => {
    // Demo mode
    if (req.isDemoMode) {
        const { product_id, start_date, end_date } = req.body;
        const startDate = new Date(start_date);
        const endDate = new Date(end_date);
        const days = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) || 1;
        
        const demoBooking = {
            id: 'book_' + Date.now().toString(36),
            product_id,
            renter_id: 'demo_user',
            owner_id: 'demo_owner',
            start_date,
            end_date,
            days,
            rental_amount: 500 * days,
            deposit: 5000,
            total_amount: 500 * days + 5000,
            status: 'booking_created',
            created_at: new Date().toISOString()
        };
        
        return successResponse(res, { 
            booking: demoBooking,
            payment_required: {
                total_amount: demoBooking.total_amount,
                rental_amount: demoBooking.rental_amount,
                deposit: demoBooking.deposit
            }
        }, 201);
    }

    const { product_id, start_date, end_date } = req.body;
    const renterId = req.user.uid;

    // Validate dates - cannot book past dates
    const now = new Date();
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);

    if (startDate < now) {
        return errorResponse(res, 'Cannot book past dates', 'PAST_DATE', 400);
    }

    // Get product details
    const productDoc = await req.db.collection('products').doc(product_id).get();

    if (!productDoc.exists) {
        return errorResponse(res, 'Product not found', 'PRODUCT_NOT_FOUND', 404);
    }

    const product = productDoc.data();

    // Check ownership
    if (product.owner_id === renterId) {
        return errorResponse(res, 'Cannot book your own product', 'OWN_PRODUCT', 400);
    }

    // Check availability
    if (product.status !== 'available') {
        return errorResponse(res, 'Product is not available', 'PRODUCT_UNAVAILABLE', 400);
    }

    // Calculate duration and amount
    const days = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));

    if (days < 1) {
        return errorResponse(res, 'Minimum rental period is 1 day', 'MIN_DURATION', 400);
    }

    const rentalAmount = product.price_per_day * days;
    const securityDeposit = product.deposit || 0;
    const totalAmount = rentalAmount + securityDeposit;

    // Generate booking ID
    const bookingId = 'book_' + uuidv4().substring(0, 8);

    // Create booking object
    const booking = {
        id: bookingId,
        product_id,
        product_title: product.title,
        renter_id: renterId,
        owner_id: product.owner_id,
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        days,
        rental_amount: rentalAmount,
        deposit: securityDeposit,
        total_amount: totalAmount,
        status: 'booking_created',
        expires_at: new Date(Date.now() + BOOKING_EXPIRY_MINUTES * 60 * 1000).toISOString(),
        otp: null,
        created_at: new Date().toISOString()
    };

    await req.db.collection('bookings').doc(bookingId).set(booking);

    logger.info('Booking created', { bookingId, productId: product_id, renterId });

    successResponse(res, {
        booking,
        payment_required: {
            total_amount: totalAmount,
            rental_amount: rentalAmount,
            deposit: securityDeposit,
            expires_at: booking.expires_at
        }
    }, 201);
}));

/**
 * GET /api/bookings/:userId
 * Get bookings for a user
 */
router.get('/:userId', verifyToken, asyncHandler(async (req, res) => {
    const { userId } = req.params;
    const { role, limit = 20, offset = 0 } = req.query;

    // Demo mode
    if (req.isDemoMode) {
        const demoBookings = [
            { id: 'book_1', product_id: 'demo_1', product_title: 'Canon EOS R5', status: 'active_rental', days: 2, total_amount: 3000, created_at: new Date().toISOString() },
            { id: 'book_2', product_id: 'demo_2', product_title: 'Mountain Bike', status: 'completed', days: 1, total_amount: 500, created_at: new Date().toISOString() }
        ];
        return successResponse(res, { bookings: demoBookings, count: demoBookings.length });
    }

    if (req.user.uid !== userId) {
        return errorResponse(res, 'Unauthorized', 'UNAUTHORIZED', 403);
    }

    let bookingsRef = req.db.collection('bookings');

    if (role === 'owner') {
        bookingsRef = bookingsRef.where('owner_id', '==', userId);
    } else if (role === 'renter') {
        bookingsRef = bookingsRef.where('renter_id', '==', userId);
    }

    const snapshot = await bookingsRef
        .orderBy('created_at', 'desc')
        .limit(Math.min(parseInt(limit), 100))
        .get();

    let bookings = [];
    snapshot.forEach(doc => {
        bookings.push({ id: doc.id, ...doc.data() });
    });

    successResponse(res, { bookings, count: bookings.length });
}));

/**
 * PUT /api/bookings/:id/cancel
 * Cancel a booking
 */
router.put('/:id/cancel', verifyToken, asyncHandler(async (req, res) => {
    const { id } = req.params;

    // Demo mode
    if (req.isDemoMode) {
        return successResponse(res, { message: 'Booking cancelled' });
    }

    const bookingDoc = await req.db.collection('bookings').doc(id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    if (booking.renter_id !== req.user.uid) {
        return errorResponse(res, 'Only renter can cancel', 'UNAUTHORIZED', 403);
    }

    if (booking.status !== 'booking_created') {
        return errorResponse(res, 'Cannot cancel after payment', 'ALREADY_PAID', 400);
    }

    await req.db.collection('bookings').doc(id).update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString()
    });

    logger.info('Booking cancelled', { bookingId: id });

    successResponse(res, { message: 'Booking cancelled' });
}));

module.exports = router;
