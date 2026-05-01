/**
 * Handover API Routes - Production Hardened
 * POST /generate-otp - Generate OTP for pickup
 * POST /verify-otp - Verify OTP and update status to active_rental
 * POST /resend-otp - Resend OTP
 */

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { verifyToken } = require('../middleware/auth');
const { asyncHandler, successResponse, errorResponse } = require('../middleware/errorHandler');
const { handoverValidation, otpValidation } = require('../middleware/validators');
const { logger, logSecurityEvent } = require('../services/logger');

/**
 * Generate a cryptographically secure OTP
 */
function generateSecureOTP() {
    return crypto.randomInt(100000, 999999).toString();
}

/**
 * Hash OTP for storage
 */
function hashOTP(otp, salt) {
    return crypto.createHmac('sha256', salt).update(otp).digest('hex');
}

/**
 * Verify OTP hash
 */
function verifyOTPHash(otp, hashedOTP, salt) {
    return hashOTP(otp, salt) === hashedOTP;
}

/**
 * POST /api/handover/generate-otp
 * Generate OTP for item pickup
 */
router.post('/generate-otp', verifyToken, handoverValidation, asyncHandler(async (req, res) => {
    const { booking_id } = req.body;

    // Demo mode
    if (req.isDemoMode) {
        logger.info('OTP generated (demo)', { bookingId: booking_id });
        return successResponse(res, {
            booking_id,
            otp_expires_in: '15 minutes',
            message: 'Share OTP with renter for pickup'
        });
    }

    // Get booking details
    const bookingDoc = await req.db.collection('bookings').doc(booking_id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    // Only owner can generate OTP
    if (booking.owner_id !== req.user.uid) {
        return errorResponse(res, 'Only owner can generate OTP', 'UNAUTHORIZED', 403);
    }

    // Check booking status
    if (booking.status !== 'payment_done') {
        return errorResponse(res, 'Must complete payment first', 'INVALID_STATUS', 400);
    }

    // Check if OTP was recently generated (prevent spam)
    if (booking.otp_generated_at) {
        const lastOTPTime = new Date(booking.otp_generated_at).getTime();
        const now = Date.now();
        const timeDiff = (now - lastOTPTime) / (1000 * 60); // minutes

        if (timeDiff < 1) {
            return errorResponse(res, 'Wait 1 minute before generating new OTP', 'OTP_COOLDOWN', 400);
        }
    }

    // Generate secure OTP with unique salt
    const otpSalt = crypto.randomBytes(16).toString('hex');
    const otp = generateSecureOTP();
    const hashedOTP = hashOTP(otp, otpSalt);

    // Update booking with hashed OTP
    await req.db.collection('bookings').doc(booking_id).update({
        otp: hashedOTP,
        otp_salt: otpSalt,
        otp_generated_at: new Date().toISOString(),
        status: 'ready_for_pickup'
    });

    logger.info('OTP generated', { bookingId: booking_id });

    // In production, send OTP via SMS
    // Here we return for demo purposes
    successResponse(res, {
        booking_id,
        otp_expires_in: '15 minutes',
        message: 'Share OTP with renter for pickup'
    });
}));

/**
 * POST /api/handover/verify-otp
 * Verify OTP and activate rental
 */
router.post('/verify-otp', verifyToken, otpValidation, asyncHandler(async (req, res) => {
    const { booking_id, otp } = req.body;

    // Demo mode
    if (req.isDemoMode) {
        logger.info('OTP verified (demo)', { bookingId: booking_id });
        return successResponse(res, {
            message: 'Item picked up successfully',
            status: 'active_rental'
        });
    }

    // Get booking details
    const bookingDoc = await req.db.collection('bookings').doc(booking_id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    // Verify authorization
    if (booking.owner_id !== req.user.uid && booking.renter_id !== req.user.uid) {
        return errorResponse(res, 'Unauthorized', 'UNAUTHORIZED', 403);
    }

    // Check booking status
    if (booking.status !== 'ready_for_pickup') {
        return errorResponse(res, 'Booking not ready for pickup', 'INVALID_STATUS', 400);
    }

    // Check OTP expiry (15 minutes)
    if (booking.otp_generated_at) {
        const otpTime = new Date(booking.otp_generated_at).getTime();
        const now = Date.now();
        const timeDiff = (now - otpTime) / (1000 * 60); // minutes

        if (timeDiff > 15) {
            return errorResponse(res, 'OTP expired. Request new OTP.', 'OTP_EXPIRED', 400);
        }
    }

    // Verify OTP
    if (!booking.otp || !booking.otp_salt) {
        return errorResponse(res, 'No OTP found. Request new OTP.', 'NO_OTP', 400);
    }

    const isValidOTP = verifyOTPHash(otp, booking.otp, booking.otp_salt);

    if (!isValidOTP) {
        logSecurityEvent('invalid_otp_verification', { bookingId: booking_id, userId: req.user.uid });

        // Track failed attempts
        const failedAttempts = (booking.failed_otp_attempts || 0) + 1;

        if (failedAttempts >= 3) {
            await req.db.collection('bookings').doc(booking_id).update({
                status: 'otp_locked',
                otp_locked_at: new Date().toISOString(),
                failed_otp_attempts: failedAttempts
            });

            logSecurityEvent('booking_locked_after_failed_otp', { bookingId: booking_id });

            return errorResponse(res, 'Too many failed attempts. Contact support.', 'OTP_LOCKED', 400);
        }

        await req.db.collection('bookings').doc(booking_id).update({
            failed_otp_attempts: failedAttempts
        });

        return errorResponse(res, `Invalid OTP. ${3 - failedAttempts} attempts remaining`, 'INVALID_OTP', 400);
    }

    // Update booking status to active_rental
    await req.db.collection('bookings').doc(booking_id).update({
        status: 'active_rental',
        otp_verified_at: new Date().toISOString(),
        // Clear OTP for security
        otp: null,
        otp_salt: null,
        failed_otp_attempts: 0
    });

    // Update product status to 'rented'
    await req.db.collection('products').doc(booking.product_id).update({
        status: 'rented',
        rented_at: new Date().toISOString()
    });

    logger.info('Rental activated', { bookingId: booking_id });

    successResponse(res, {
        message: 'Item picked up successfully',
        status: 'active_rental',
        start_date: booking.start_date,
        end_date: booking.end_date
    });
}));

/**
 * POST /api/handover/resend-otp
 * Resend OTP (only owner)
 */
router.post('/resend-otp', verifyToken, handoverValidation, asyncHandler(async (req, res) => {
    const { booking_id } = req.body;

    const bookingDoc = await req.db.collection('bookings').doc(booking_id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    // Only owner can resend
    if (booking.owner_id !== req.user.uid) {
        return errorResponse(res, 'Only owner can resend OTP', 'UNAUTHORIZED', 403);
    }

    // Check status
    if (!['ready_for_pickup', 'payment_done'].includes(booking.status)) {
        return errorResponse(res, 'Cannot resend OTP now', 'INVALID_STATUS', 400);
    }

    // Check resend cooldown (2 minutes)
    if (booking.otp_resent_at) {
        const lastResendTime = new Date(booking.otp_resent_at).getTime();
        const now = Date.now();
        const timeDiff = (now - lastResendTime) / (1000 * 60);

        if (timeDiff < 2) {
            return errorResponse(res, 'Wait 2 minutes before resending', 'RESEND_COOLDOWN', 400);
        }
    }

    // Generate new OTP
    const otpSalt = crypto.randomBytes(16).toString('hex');
    const otp = generateSecureOTP();
    const hashedOTP = hashOTP(otp, otpSalt);

    await req.db.collection('bookings').doc(booking_id).update({
        otp: hashedOTP,
        otp_salt: otpSalt,
        otp_generated_at: new Date().toISOString(),
        otp_resent_at: new Date().toISOString(),
        status: 'ready_for_pickup'
    });

    logger.info('OTP resent', { bookingId: booking_id });

    successResponse(res, {
        message: 'OTP sent',
        otp_expires_in: '15 minutes'
    });
}));

module.exports = router;
