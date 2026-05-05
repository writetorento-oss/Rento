/**
 * Return API Routes - Mongoose/MongoDB
 * POST /return-item - Initiate return
 * POST /confirm-return - Owner confirms return
 * GET /:bookingId - Get return status
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Return = require('../models/Return');
const Product = require('../models/Product');
const { updateTrustScore } = require('../utils/trustScore');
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

    const booking = await Booking.findById(booking_id);

    if (!booking) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    if (booking.renter_id.toString() !== req.user.uid) {
        return errorResponse(res, 'Only renter can initiate return', 'UNAUTHORIZED', 403);
    }

    const now = new Date();
    if (booking.status !== 'active') {
        return errorResponse(res, 'Booking not active', 'INVALID_STATUS', 400);
    }

    const returnData = new Return({
        booking_id: booking._id,
        product_id: booking.product_id,
        renter_id: req.user.uid,
        owner_id: booking.owner_id,
        return_images: return_images || [],
        status: 'return_pending',
        return_initiated_at: now
    });

    await returnData.save();

    booking.status = 'return_pending';
    booking.return_id = returnData._id;
    booking.return_pending_at = now;
    await booking.save();

    await Product.findByIdAndUpdate(booking.product_id, {
        status: 'return_pending'
    });

    logger.info('Return initiated', { bookingId: booking_id });

    successResponse(res, { return_id: returnData._id, message: 'Awaiting owner confirmation' });
}));

/**
 * POST /api/return/confirm-return
 * Owner confirms return
 */
router.post('/confirm-return', verifyToken, confirmReturnValidation, asyncHandler(async (req, res) => {
    const { booking_id, condition_notes, damage_observed, retain_deposit } = req.body;

    const booking = await Booking.findById(booking_id);

    if (!booking) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    if (booking.owner_id.toString() !== req.user.uid) {
        return errorResponse(res, 'Only owner can confirm', 'UNAUTHORIZED', 403);
    }

    if (booking.status !== 'return_pending') {
        return errorResponse(res, 'Booking must be awaiting return confirmation', 'INVALID_STATUS', 400);
    }

    if (!booking.return_id) {
        return errorResponse(res, 'Return has not been initiated by the renter', 'RETURN_NOT_INITIATED', 400);
    }

    const confirmedAt = new Date();

    let depositStatus;
    if (retain_deposit) {
        depositStatus = 'retained';
    } else if (booking.deposit > 0) {
        depositStatus = 'eligible_for_refund';
    } else {
        depositStatus = 'no_deposit';
    }

    booking.status = 'completed';
    booking.return_confirmed_at = confirmedAt;
    booking.condition_notes = condition_notes || null;
    booking.damage_observed = damage_observed || false;
    booking.deposit_retained = retain_deposit || false;
    await booking.save();

    if (booking.return_id) {
        await Return.findByIdAndUpdate(booking.return_id, {
            status: 'returned',
            confirmed_at: confirmedAt,
            condition_notes: condition_notes || null,
            damage_observed: damage_observed || false
        });
    }

    await Product.findByIdAndUpdate(booking.product_id, {
        status: 'available',
        returned_at: confirmedAt
    });

    logger.info('Return confirmed', { bookingId: booking_id, damage: damage_observed });

    // Update Trust Score for both Renter and Owner
    await updateTrustScore(booking.renter_id, 'BOOKING_COMPLETED', booking._id.toString());
    await updateTrustScore(booking.owner_id, 'BOOKING_COMPLETED', booking._id.toString());

    successResponse(res, {
        status: 'completed',
        deposit_status: depositStatus,
        deposit_to_refund: retain_deposit ? 0 : booking.deposit
    });
}));

/**
 * GET /api/return/:bookingId
 */
router.get('/:bookingId', verifyToken, asyncHandler(async (req, res) => {
    const { bookingId } = req.params;

    const booking = await Booking.findById(bookingId);

    if (!booking) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    if (booking.renter_id.toString() !== req.user.uid && booking.owner_id.toString() !== req.user.uid) {
        return errorResponse(res, 'Unauthorized', 'UNAUTHORIZED', 403);
    }

    let returnData = null;
    if (booking.return_id) {
        returnData = await Return.findById(booking.return_id);
    }

    successResponse(res, { booking: booking.toJSON(), return: returnData ? returnData.toJSON() : null });
}));

module.exports = router;
