/**
 * Ratings API Routes
 * POST /rate-user - Rate user after booking completion
 * GET /user/:userId - Get ratings for user
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { asyncHandler, successResponse, errorResponse } = require('../middleware/errorHandler');
const { logger } = require('../services/logger');

// In-memory demo store
const demoRatings = [];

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

    // Demo mode
    if (req.isDemoMode) {
        const demoRating = {
            id: 'rate_' + Date.now().toString(36),
            booking_id,
            rated_by: 'demo_user',
            rated_user: 'demo_owner',
            rating: ratingValue,
            review: review || null,
            role: 'renter',
            created_at: new Date().toISOString()
        };
        
        demoRatings.push(demoRating);
        
        return successResponse(res, {
            rating: demoRating,
            message: 'Rating submitted (demo mode)'
        }, 201);
    }

    const bookingDoc = await req.db.collection('bookings').doc(booking_id).get();

    if (!bookingDoc.exists) {
        return errorResponse(res, 'Booking not found', 'BOOKING_NOT_FOUND', 404);
    }

    const booking = bookingDoc.data();

    const isRenter = booking.renter_id === req.user.uid;
    const isOwner = booking.owner_id === req.user.uid;

    if (!isRenter && !isOwner) {
        return errorResponse(res, 'Only participants can rate', 'UNAUTHORIZED', 403);
    }

    if (!['completed', 'returned'].includes(booking.status)) {
        return errorResponse(res, 'Booking must be completed', 'INVALID_STATUS', 400);
    }

    const userToRate = isRenter ? booking.owner_id : booking.renter_id;

    // Check if already rated
    const existingRatingQuery = await req.db.collection('ratings')
        .where('booking_id', '==', booking_id)
        .where('rated_by', '==', req.user.uid)
        .get();

    if (!existingRatingQuery.empty) {
        return errorResponse(res, 'Already rated', 'ALREADY_RATED', 400);
    }

    const ratingId = 'rate_' + uuidv4().substring(0, 8);
    const ratingData = {
        id: ratingId,
        booking_id,
        product_id: booking.product_id,
        rated_by: req.user.uid,
        rated_user: userToRate,
        rating: ratingValue,
        review: review?.trim() || null,
        role: isRenter ? 'renter' : 'owner',
        created_at: new Date().toISOString()
    };

    await req.db.collection('ratings').doc(ratingId).set(ratingData);

    // Update user average rating
    const ratingsSnapshot = await req.db.collection('ratings')
        .where('rated_user', '==', userToRate)
        .get();

    let totalRating = 0;
    let count = 0;
    ratingsSnapshot.forEach(doc => {
        totalRating += doc.data().rating;
        count++;
    });

    const averageRating = Math.round((totalRating / count) * 10) / 10;

    await req.db.collection('users').doc(userToRate).update({
        rating: averageRating,
        total_ratings: count
    });

    logger.info('Rating submitted', { ratingId, userToRate, rating: ratingValue });

    successResponse(res, { rating: ratingData }, 201);
}));

/**
 * GET /api/ratings/user/:userId
 * Get ratings for a user
 */
router.get('/user/:userId', optionalAuth, asyncHandler(async (req, res) => {
    const { userId } = req.params;

    // Demo mode check FIRST
    if (!req.db) {
        return successResponse(res, {
            user: {
                id: userId,
                rating: 4.5,
                total_ratings: 10
            },
            ratings: [
                { id: 'rate_1', rating: 5, role: 'renter' },
                { id: 'rate_2', rating: 4, role: 'renter' }
            ],
            count: 2
        });
    }

    const userDoc = await req.db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
        return errorResponse(res, 'User not found', 'USER_NOT_FOUND', 404);
    }

    const ratingsSnapshot = await req.db.collection('ratings')
        .where('rated_user', '==', userId)
        .orderBy('created_at', 'desc')
        .limit(50)
        .get();

    const ratings = [];
    ratingsSnapshot.forEach(doc => {
        const r = doc.data();
        ratings.push({
            id: doc.id,
            rating: r.rating,
            role: r.role,
            created_at: r.created_at
        });
    });

    const userData = userDoc.data();

    successResponse(res, {
        user: {
            id: userDoc.id,
            rating: userData.rating || null,
            total_ratings: userData.total_ratings || 0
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

    // Demo mode
    if (req.isDemoMode) {
        return successResponse(res, {
            booking_id: bookingId,
            ratings: [
                { id: 'rate_demo', rating: 5, review: 'Great experience!' }
            ],
            count: 1
        });
    }

    const ratingsSnapshot = await req.db.collection('ratings')
        .where('booking_id', '==', bookingId)
        .get();

    const ratings = [];
    ratingsSnapshot.forEach(doc => {
        ratings.push({ id: doc.id, ...doc.data() });
    });

    successResponse(res, { booking_id: bookingId, ratings, count: ratings.length });
}));

module.exports = router;
