/**
 * Ratings API Routes - Mongoose/MongoDB
 * POST /rate-user - Rate user after booking completion
 * GET /user/:userId - Get ratings for user
 */

const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Rating = require('../models/Rating');
const User = require('../models/User');
const { updateTrustScore } = require('../utils/trustScore');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { asyncHandler, successResponse, errorResponse } = require('../middleware/errorHandler');
const { logger } = require('../services/logger');

/**
 * POST /api/ratings/rate-user
 * Rate a user after booking completion
 */
router.post('/rate-user', verifyToken, asyncHandler(async (req, res) => {
    const { booking_id, rating, review } = req.body;
    const ratingValue = parseInt(rating);

    // Validation
    if (!booking_id || !rating) {
        return errorResponse(res, 'Booking ID and rating required', 'MISSING_FIELDS', 400);
    }

    if (ratingValue < 1 || ratingValue > 5) {
        return errorResponse(res, 'Rating must be 1-5', 'INVALID_RATING', 400);
    }

    const booking = await Booking.findById(booking_id);

    if (!booking) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const isRenter = booking.renter_id.toString() === req.user.uid;
    const isOwner = booking.owner_id.toString() === req.user.uid;

    if (!isRenter && !isOwner) {
        return errorResponse(res, 'Only participants can rate', 'UNAUTHORIZED', 403);
    }

    if (!['completed', 'returned'].includes(booking.status)) {
        return errorResponse(res, 'Booking must be completed', 'INVALID_STATUS', 400);
    }

    const userToRate = isRenter ? booking.owner_id : booking.renter_id;

    // Check if already rated
    const existingRating = await Rating.findOne({
        booking_id: booking._id,
        rated_by: req.user.uid
    });

    if (existingRating) {
        return errorResponse(res, 'Already rated', 'ALREADY_RATED', 400);
    }

    const ratingData = new Rating({
        booking_id: booking._id,
        product_id: booking.product_id,
        rated_by: req.user.uid,
        rated_user: userToRate,
        rating: ratingValue,
        review: review?.trim() || null,
        role: isRenter ? 'renter' : 'owner'
    });

    await ratingData.save();

    // Update user average rating
    const ratingsSnapshot = await Rating.find({ rated_user: userToRate });

    let totalRating = 0;
    let count = ratingsSnapshot.length;
    ratingsSnapshot.forEach(r => {
        totalRating += r.rating;
    });

    const averageRating = Math.round((totalRating / count) * 10) / 10;

    await User.findByIdAndUpdate(userToRate, {
        rating: averageRating,
        total_ratings: count
    });

    logger.info('Rating submitted', { ratingId: ratingData._id, userToRate, rating: ratingValue });

    // Update Trust Score for good ratings (4 and 5 stars)
    if (ratingValue >= 4) {
        await updateTrustScore(userToRate, 'GOOD_RATING', ratingData._id.toString());
    }

    successResponse(res, { rating: ratingData.toJSON() }, 201);
}));

/**
 * GET /api/ratings/user/:userId
 * Get ratings for a user
 */
router.get('/user/:userId', optionalAuth, asyncHandler(async (req, res) => {
    const { userId } = req.params;

    const user = await User.findById(userId);

    if (!user) {
        return errorResponse(res, 'User not found', 'USER_NOT_FOUND', 404);
    }

    const ratingsSnapshot = await Rating.find({ rated_user: userId })
        .sort({ createdAt: -1 })
        .limit(50);

    const ratings = ratingsSnapshot.map(r => ({
        id: r._id.toString(),
        rating: r.rating,
        role: r.role,
        created_at: r.createdAt
    }));

    successResponse(res, {
        user: {
            id: user._id.toString(),
            rating: user.rating || null,
            total_ratings: user.total_ratings || 0
        },
        ratings,
        count: ratings.length
    });
}));

/**
 * GET /api/ratings/booking/:bookingId
 * Get ratings for a booking
 */
router.get('/booking/:bookingId', optionalAuth, asyncHandler(async (req, res) => {
    const { bookingId } = req.params;

    const ratingsSnapshot = await Rating.find({ booking_id: bookingId });

    const ratings = ratingsSnapshot.map(r => r.toJSON());

    successResponse(res, { booking_id: bookingId, ratings, count: ratings.length });
}));

module.exports = router;
