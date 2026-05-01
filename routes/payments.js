/**
 * Payments API Routes - Production Hardened
 * POST /create-order - Create Razorpay order
 * POST /verify-payment - Verify and store payment
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { verifyToken } = require('../middleware/auth');
const { asyncHandler, successResponse, errorResponse } = require('../middleware/errorHandler');
const { paymentValidation } = require('../middleware/validators');
const { logger } = require('../services/logger');
const { createOrder, verifyPaymentSignature } = require('../services/razorpay.service');

/**
 * POST /api/payments/create-order
 * Create payment order for booking
 */
router.post('/create-order', verifyToken, asyncHandler(async (req, res) => {
    const { booking_id } = req.body;

    if (!booking_id) {
        return errorResponse(res, 'Booking ID required', 'MISSING_FIELDS', 400);
    }

    // Demo mode - return mock Razorpay order
    if (req.isDemoMode) {
        const demoOrder = {
            id: 'demo_order_' + Date.now().toString(36),
            amount: 10000, // in paise
            currency: 'INR',
            booking_id
        };
        
        return successResponse(res, {
            order: demoOrder,
            note: 'Demo mode - in production, this would create a real Razorpay order'
        });
    }

    const bookingDoc = await req.db.collection('bookings').doc(booking_id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    if (booking.renter_id !== req.user.uid) {
        return errorResponse(res, 'Only renter can pay', 'UNAUTHORIZED', 403);
    }

    if (booking.status !== 'booking_created') {
        return errorResponse(res, 'Booking not in pending status', 'INVALID_STATUS', 400);
    }

    const amount = booking.total_amount;
    const razorpayOrder = await createOrder(amount, 'INR', booking_id);

    await req.db.collection('bookings').doc(booking_id).update({
        razorpay_order_id: razorpayOrder.id,
        payment_pending: true,
        payment_created_at: new Date().toISOString()
    });

    logger.info('Payment order created', { booking_id, amount });

    successResponse(res, { order: razorpayOrder });
}));

/**
 * POST /api/payments/verify-payment
 * Verify and confirm payment
 */
router.post('/verify-payment', verifyToken, paymentValidation, asyncHandler(async (req, res) => {
    const { booking_id, razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;

    if (!booking_id) {
        return errorResponse(res, 'Booking ID required', 'MISSING_FIELDS', 400);
    }

    // Demo mode
    if (req.isDemoMode) {
        const demoPayment = {
            id: 'pay_demo_' + Date.now().toString(36),
            booking_id,
            razorpay_payment_id: razorpay_payment_id || 'demo_pay_' + Date.now().toString(36),
            amount: 10000,
            status: 'completed',
            verified_at: new Date().toISOString()
        };
        
        return successResponse(res, {
            payment: demoPayment,
            booking_status: 'payment_done',
            note: 'Demo mode - payment verified without real Razorpay'
        });
    }

    const bookingDoc = await req.db.collection('bookings').doc(booking_id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    if (booking.renter_id !== req.user.uid) {
        return errorResponse(res, 'Only renter can verify', 'UNAUTHORIZED', 403);
    }

    if (booking.payment_id || booking.status === 'payment_done') {
        return errorResponse(res, 'Already paid', 'ALREADY_PAID', 400);
    }

    const isSignatureValid = verifyPaymentSignature({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
    });

    if (!isSignatureValid) {
        return errorResponse(res, 'Invalid payment signature', 'INVALID_SIGNATURE', 400);
    }

    if (booking.razorpay_order_id && booking.razorpay_order_id !== razorpay_order_id) {
        return errorResponse(res, 'Order mismatch', 'ORDER_MISMATCH', 400);
    }

    const paymentId = 'pay_' + uuidv4().substring(0, 8);
    const payment = {
        id: paymentId,
        booking_id,
        razorpay_payment_id,
        razorpay_order_id,
        amount: booking.total_amount,
        status: 'completed',
        paid_by: req.user.uid,
        verified_at: new Date().toISOString(),
        created_at: new Date().toISOString()
    };

    await req.db.collection('payments').doc(paymentId).set(payment);

    await req.db.collection('bookings').doc(booking_id).update({
        status: 'payment_done',
        payment_id: paymentId,
        payment_verified_at: new Date().toISOString()
    });

    logger.info('Payment verified', { booking_id, paymentId });

    successResponse(res, { payment, booking_status: 'payment_done' });
}));

/**
 * POST /api/payments/webhook
 * Razorpay webhook handler (demo mode - just returns success)
 */
router.post('/webhook', asyncHandler(async (req, res) => {
    // Demo mode - just acknowledge
    if (req.isDemoMode) {
        return successResponse(res, { received: true, mode: 'demo' });
    }

    // Production webhook handling would go here
    successResponse(res, { received: true });
}));

/**
 * POST /api/payments/refund
 * Process refunds (demo mode)
 */
router.post('/refund', verifyToken, asyncHandler(async (req, res) => {
    const { booking_id, reason } = req.body;

    if (!booking_id) {
        return errorResponse(res, 'Booking ID required', 'MISSING_FIELDS', 400);
    }

    // Demo mode
    if (req.isDemoMode) {
        return successResponse(res, {
            refund: {
                amount: 5000,
                reason: reason || 'full_refund'
            },
            note: 'Demo mode - no real refund processed'
        });
    }

    const bookingDoc = await req.db.collection('bookings').doc(booking_id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    if (booking.owner_id !== req.user.uid) {
        return errorResponse(res, 'Only owner can refund', 'UNAUTHORIZED', 403);
    }

    successResponse(res, { refund: { amount: booking.deposit, reason: 'full_refund' } });
}));

/**
 * GET /api/payments/:bookingId
 * Get payment details
 */
router.get('/:bookingId', verifyToken, asyncHandler(async (req, res) => {
    const { bookingId } = req.params;

    // Demo mode
    if (req.isDemoMode) {
        const demoPayment = {
            id: 'pay_' + bookingId,
            booking_id: bookingId,
            amount: 10000,
            status: 'completed'
        };
        return successResponse(res, { payment: demoPayment });
    }

    const bookingDoc = await req.db.collection('bookings').doc(bookingId).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    if (booking.renter_id !== req.user.uid && booking.owner_id !== req.user.uid) {
        return errorResponse(res, 'Unauthorized', 'UNAUTHORIZED', 403);
    }

    if (!booking.payment_id) {
        return successResponse(res, { payment: null, booking });
    }

    const paymentDoc = await req.db.collection('payments').doc(booking.payment_id).get();

    successResponse(res, {
        payment: paymentDoc.exists ? { id: paymentDoc.id, ...paymentDoc.data() } : null,
        booking
    });
}));

module.exports = router;
