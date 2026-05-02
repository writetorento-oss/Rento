/**
 * Payments API Routes - Mongoose/MongoDB
 * POST /create-order - Create Razorpay order
 * POST /verify-payment - Verify and store payment
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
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

    const booking = await Booking.findById(booking_id);

    if (!booking) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    if (booking.renter_id.toString() !== req.user.uid) {
        return errorResponse(res, 'Only renter can pay', 'UNAUTHORIZED', 403);
    }

    if (booking.status !== 'pending') {
        return errorResponse(res, 'Booking not in pending status', 'INVALID_STATUS', 400);
    }

    // Calculate commission (e.g., 10%)
    const commissionRate = 0.10;
    const commissionAmount = Math.round(booking.rental_amount * commissionRate);
    
    const amount = booking.total_amount;
    const razorpayOrder = await createOrder(amount, 'INR', booking_id);

    booking.razorpay_order_id = razorpayOrder.id;
    booking.orderId = razorpayOrder.id;
    booking.commissionAmount = commissionAmount;
    booking.depositAmount = booking.deposit;
    await booking.save();

    logger.info('Payment order created', { booking_id, amount, commissionAmount });

    successResponse(res, { 
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount, // in paise
        currency: razorpayOrder.currency,
        key_id: process.env.RAZORPAY_KEY_ID
    });
}));

/**
 * POST /api/payments/verify
 * Verify and confirm payment
 */
router.post('/verify', verifyToken, asyncHandler(async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        return errorResponse(res, 'Missing payment verification fields', 'MISSING_FIELDS', 400);
    }

    const booking = await Booking.findOne({ razorpay_order_id });

    if (!booking) {
        return errorResponse(res, 'Booking not found for this order', 'BOOKING_NOT_FOUND', 404);
    }

    const isSignatureValid = verifyPaymentSignature({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
    });

    if (!isSignatureValid) {
        return errorResponse(res, 'Invalid payment signature', 'INVALID_SIGNATURE', 400);
    }

    const payment = new Payment({
        booking_id: booking._id,
        razorpay_payment_id,
        razorpay_order_id,
        amount: booking.total_amount,
        status: 'completed',
        paid_by: req.user.uid,
        verified_at: new Date()
    });

    await payment.save();

    booking.status = 'paid';
    booking.paymentStatus = 'paid';
    booking.paymentId = razorpay_payment_id;
    booking.razorpay_payment_id = razorpay_payment_id;
    booking.razorpay_signature = razorpay_signature;
    await booking.save();

    // Notify owner
    // (Assuming Notification model exists and is imported)
    const Notification = require('../models/Notification');
    await Notification.create({
        user_id: booking.owner_id,
        title: 'Payment Received',
        body: `Payment for "${booking.product_title}" has been verified. You can now handover the item.`,
        type: 'payment',
        related_id: booking._id.toString(),
    });

    // Trigger Push Notifications
    const { sendPushNotification } = require('../services/notification.service');
    // Notify Owner
    sendPushNotification(
        booking.owner_id,
        'Payment Verified! 💰',
        `Payment for "${booking.product_title}" is secure. Please arrange the handover.`,
        { type: 'payment', booking_id: booking._id.toString() }
    );
    // Notify Renter
    sendPushNotification(
        booking.renter_id,
        'Payment Successful! ✅',
        `Your booking for "${booking.product_title}" is confirmed. Meet the owner for pickup.`,
        { type: 'payment', booking_id: booking._id.toString() }
    );

    logger.info('Payment verified', { booking_id: booking._id, paymentId: payment._id });

    successResponse(res, { message: 'Payment verified successfully', status: 'paid' });
}));

/**
 * POST /api/payments/release/:bookingId
 * Release payment to owner (Escrow logic)
 */
router.post('/release/:bookingId', verifyToken, asyncHandler(async (req, res) => {
    const { bookingId } = req.params;

    const booking = await Booking.findById(bookingId);

    if (!booking) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    if (booking.status !== 'completed') {
        return errorResponse(res, 'Payment can only be released after booking is completed', 'INVALID_STATUS', 400);
    }

    if (booking.paymentStatus === 'released') {
        return errorResponse(res, 'Payment already released', 'ALREADY_RELEASED', 400);
    }

    // Escrow logic: calculate owner amount
    const ownerAmount = booking.total_amount - (booking.commissionAmount || 0);
    
    // Simulate transfer
    booking.paymentStatus = 'released'; 
    
    await booking.save();

    logger.info('Payment released to owner', { bookingId, ownerAmount });

    successResponse(res, { 
        message: 'Payment released to owner successfully', 
        ownerAmount,
        commission: booking.commissionAmount 
    });
}));

/**
 * POST /api/payments/refund/:bookingId
 * Refund payment to renter
 */
router.post('/refund/:bookingId', verifyToken, asyncHandler(async (req, res) => {
    const { bookingId } = req.params;
    const { type = 'full' } = req.body; // 'full' or 'partial'

    const booking = await Booking.findById(bookingId);

    if (!booking) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    if (booking.paymentStatus !== 'paid') {
        return errorResponse(res, 'No verified payment to refund', 'NO_PAYMENT', 400);
    }

    // Logic: Owner cancels -> Full refund, Renter cancels -> Partial (depends on policy)
    let refundAmount = booking.total_amount;
    if (type === 'partial') {
        refundAmount = booking.deposit; // Just refund deposit for example
    }

    // In production, call Razorpay refund API
    // await createRefund({ paymentId: booking.razorpay_payment_id, amount: refundAmount * 100 });

    booking.paymentStatus = 'refunded';
    booking.status = 'cancelled';
    await booking.save();

    logger.info('Refund processed', { bookingId, refundAmount, type });

    successResponse(res, { message: 'Refund processed successfully', refundAmount });
}));

/**
 * GET /api/payments/:bookingId
 * Get payment details for a booking
 */
router.get('/:bookingId', verifyToken, asyncHandler(async (req, res) => {
    const { bookingId } = req.params;

    const booking = await Booking.findById(bookingId);

    if (!booking) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const payment = await Payment.findOne({ booking_id: bookingId });

    successResponse(res, {
        booking: {
            id: booking._id,
            status: booking.status,
            paymentStatus: booking.paymentStatus,
            total_amount: booking.total_amount,
            deposit: booking.deposit,
            commission: booking.commissionAmount
        },
        payment: payment ? payment.toJSON() : null
    });
}));

module.exports = router;
