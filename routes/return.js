/**
 * Return API Routes - Production Hardened
 * POST /return-item - Initiate return
 * POST /confirm-return - Owner confirms return
 * GET /:bookingId - Get return status
 * POST /complete - Complete booking after return
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { verifyToken } = require('../middleware/auth');
const { asyncHandler, successResponse, errorResponse } = require('../middleware/errorHandler');
const { returnValidation, confirmReturnValidation } = require('../middleware/validators');
const { logger } = require('../services/logger');

/**
 * POST /api/return/return-item
 * Initiate item return
 */
router.post('/return-item', verifyToken, returnValidation, asyncHandler(async (req, res) => {
    const { booking_id, return_images } = req.body;

    // Demo mode
    if (req.isDemoMode) {
        const demoReturnId = 'ret_demo_' + Date.now().toString(36);
        logger.info('Return initiated (demo)', { bookingId: booking_id });
        return successResponse(res, { return_id: demoReturnId, message: 'Awaiting owner confirmation' });
    }

    const bookingDoc = await req.db.collection('bookings').doc(booking_id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    // Only renter can initiate return
    if (booking.renter_id !== req.user.uid) {
        return errorResponse(res, 'Only renter can initiate return', 'UNAUTHORIZED', 403);
    }

    // Check rental period
    const now = new Date();
    const endDate = new Date(booking.end_date);

    // Allow early return but track it
    if (now < endDate && booking.status !== 'active_rental') {
        return errorResponse(res, 'Rental not active', 'INVALID_STATUS', 400);
    }

    // Check booking status
    if (!['active_rental', 'return_pending'].includes(booking.status)) {
        return errorResponse(res, 'Booking not active', 'INVALID_STATUS', 400);
    }

    const returnId = 'ret_' + uuidv4().substring(0, 8);
    const returnData = {
        id: returnId,
        booking_id,
        product_id: booking.product_id,
        renter_id: req.user.uid,
        owner_id: booking.owner_id,
        return_images: return_images || [],
        status: 'return_pending',
        return_initiated_at: now.toISOString()
    };

    await req.db.collection('returns').doc(returnId).set(returnData);

    // Update booking and product status
    await req.db.collection('bookings').doc(booking_id).update({
        status: 'return_pending',
        return_pending_at: now.toISOString(),
        return_id: returnId
    });

    await req.db.collection('products').doc(booking.product_id).update({
        status: 'return_pending'
    });

    logger.info('Return initiated', { bookingId: booking_id });

    successResponse(res, { return_id: returnId, message: 'Awaiting owner confirmation' });
}));

/**
 * POST /api/return/confirm-return
 * Owner confirms return
 */
router.post('/confirm-return', verifyToken, confirmReturnValidation, asyncHandler(async (req, res) => {
    const { booking_id, condition_notes, damage_observed, retain_deposit } = req.body;

    // Demo mode
    if (req.isDemoMode) {
        logger.info('Return confirmed (demo)', { bookingId: booking_id });
        return successResponse(res, {
            status: 'returned',
            deposit_status: 'eligible_for_refund',
            deposit_to_refund: 5000
        });
    }

    const bookingDoc = await req.db.collection('bookings').doc(booking_id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    // Only owner can confirm
    if (booking.owner_id !== req.user.uid) {
        return errorResponse(res, 'Only owner can confirm', 'UNAUTHORIZED', 403);
    }

    // Check status
    if (booking.status !== 'return_pending') {
        return errorResponse(res, 'Return not pending', 'INVALID_STATUS', 400);
    }

    const confirmedAt = new Date().toISOString();

    // Calculate deposit status
    let depositStatus;
    if (retain_deposit) {
        depositStatus = 'retained';
    } else if (booking.deposit > 0) {
        depositStatus = 'eligible_for_refund';
    } else {
        depositStatus = 'no_deposit';
    }

    await req.db.collection('bookings').doc(booking_id).update({
        status: 'returned',
        return_confirmed_at: confirmedAt,
        condition_notes: condition_notes || null,
        damage_observed: damage_observed || false,
        deposit_retained: retain_deposit || false
    });

    if (booking.return_id) {
        await req.db.collection('returns').doc(booking.return_id).update({
            status: 'returned',
            confirmed_at: confirmedAt,
            condition_notes: condition_notes || null,
            damage_observed: damage_observed || false
        });
    }

    // Update product status to available
    await req.db.collection('products').doc(booking.product_id).update({
        status: 'available',
        returned_at: confirmedAt,
        current_booking_id: null
    });

    logger.info('Return confirmed', { bookingId: booking_id, damage: damage_observed });

    successResponse(res, {
        status: 'returned',
        deposit_status: depositStatus,
        deposit_to_refund: retain_deposit ? 0 : booking.deposit
    });
}));

/**
 * GET /api/return/:bookingId
 * Get return status
 */
router.get('/:bookingId', verifyToken, asyncHandler(async (req, res) => {
    const { bookingId } = req.params;

    // Demo mode
    if (req.isDemoMode) {
        return successResponse(res, {
            booking: { id: bookingId, status: 'active_rental', return_id: null },
            return: null
        });
    }

    const bookingDoc = await req.db.collection('bookings').doc(bookingId).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    if (booking.renter_id !== req.user.uid && booking.owner_id !== req.user.uid) {
        return errorResponse(res, 'Unauthorized', 'UNAUTHORIZED', 403);
    }

    let returnData = null;
    if (booking.return_id) {
        const returnDoc = await req.db.collection('returns').doc(booking.return_id).get();
        if (returnDoc.exists) {
            returnData = { id: returnDoc.id, ...returnDoc.data() };
        }
    }

    successResponse(res, { booking, return: returnData });
}));

module.exports = router;
