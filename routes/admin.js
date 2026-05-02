const express = require('express');
const router = express.Router();
const User = require('../models/User');
const KYC = require('../models/KYC');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const Dispute = require('../models/Dispute');
const Notification = require('../models/Notification');
const { verifyAdmin } = require('../middleware/auth');
const { asyncHandler, successResponse, errorResponse } = require('../middleware/errorHandler');
const { logger } = require('../services/logger');

// Apply admin protection to all routes in this file
router.use(verifyAdmin);

/**
 * GET /api/admin/users
 * List all users
 */
router.get('/users', asyncHandler(async (req, res) => {
    const { role, is_banned, search } = req.query;
    let query = {};
    if (role) query.role = role;
    if (is_banned !== undefined) query.is_banned = is_banned === 'true';
    if (search) {
        query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } }
        ];
    }

    const users = await User.find(query).sort({ createdAt: -1 });
    successResponse(res, { users: users.map(u => u.toJSON()) });
}));

/**
 * PUT /api/admin/users/:id/ban
 * Ban/Unban a user
 */
router.put('/users/:id/ban', asyncHandler(async (req, res) => {
    const { ban } = req.body; // true to ban, false to unban
    const user = await User.findById(req.params.id);
    
    if (!user) return errorResponse(res, 'User not found', 'USER_NOT_FOUND', 404);
    
    user.is_banned = ban;
    await user.save();
    
    logger.info(`User ${ban ? 'banned' : 'unbanned'}`, { adminId: req.user.uid, targetId: user._id });
    successResponse(res, { message: `User ${ban ? 'banned' : 'unbanned'} successfully` });
}));

/**
 * GET /api/admin/kyc
 * List KYC submissions
 */
router.get('/kyc', asyncHandler(async (req, res) => {
    const { status } = req.query;
    let query = {};
    if (status) query.status = status;

    const kycDocs = await KYC.find(query).sort({ createdAt: -1 }).populate('user_id', 'name email');
    successResponse(res, { documents: kycDocs.map(d => d.toJSON()) });
}));

/**
 * PATCH /api/admin/kyc/:id/verify
 * Approve/Reject KYC
 */
router.patch('/kyc/:id/verify', asyncHandler(async (req, res) => {
    const { status, notes } = req.body;
    if (!['verified', 'rejected'].includes(status)) {
        return errorResponse(res, 'Invalid status', 'INVALID_STATUS', 400);
    }

    const kyc = await KYC.findById(req.params.id);
    if (!kyc) return errorResponse(res, 'KYC not found', 'KYC_NOT_FOUND', 404);

    kyc.status = status;
    if (notes) kyc.notes = notes;
    await kyc.save();

    const user = await User.findById(kyc.user_id);
    if (user) {
        user.kyc_status = status;
        user.is_kyc_verified = (status === 'verified');
        await user.save();

        if (status === 'verified') {
            const { updateTrustScore } = require('../utils/trustScore');
            await updateTrustScore(user._id, 'KYC_VERIFIED', user._id.toString());
        }

        await Notification.create({
            user_id: user._id,
            title: status === 'verified' ? 'KYC Approved' : 'KYC Rejected',
            body: status === 'verified' 
                ? 'Your account has been verified!' 
                : `Your ID verification was rejected. Reason: ${notes || 'Information mismatch'}`,
            type: 'kyc'
        });

        // Trigger Push Notification
        const { sendPushNotification } = require('../services/notification.service');
        sendPushNotification(
            user._id,
            status === 'verified' ? 'Identity Verified! 🛡️' : 'KYC Update Required ⚠️',
            status === 'verified' 
                ? 'Your Rento profile is now verified. Start renting today!' 
                : `Your verification was rejected: ${notes || 'Information mismatch'}. Please try again.`,
            { type: 'kyc', status }
        );
    }

    successResponse(res, { message: `KYC updated to ${status}` });
}));

/**
 * GET /api/admin/bookings
 * List all bookings
 */
router.get('/bookings', asyncHandler(async (req, res) => {
    const bookings = await Booking.find().sort({ createdAt: -1 })
        .populate('renter_id', 'name email')
        .populate('owner_id', 'name email');
    successResponse(res, { bookings: bookings.map(b => b.toJSON()) });
}));

/**
 * GET /api/admin/payments
 * List all payments
 */
router.get('/payments', asyncHandler(async (req, res) => {
    const payments = await Payment.find().sort({ createdAt: -1 })
        .populate({
            path: 'booking_id',
            select: 'total_amount depositAmount commissionAmount status paymentStatus'
        });
    successResponse(res, { payments: payments.map(p => p.toJSON()) });
}));

/**
 * GET /api/admin/disputes
 * List all disputes
 */
router.get('/disputes', asyncHandler(async (req, res) => {
    const disputes = await Dispute.find().sort({ createdAt: -1 })
        .populate('booking_id')
        .populate('reporter_id', 'name email');
    successResponse(res, { disputes: disputes.map(d => d.toJSON()) });
}));

/**
 * PUT /api/admin/disputes/:id/resolve
 * Resolve a dispute
 */
router.put('/disputes/:id/resolve', asyncHandler(async (req, res) => {
    const { status, winner_id, notes } = req.body;
    const dispute = await Dispute.findById(req.params.id);
    
    if (!dispute) return errorResponse(res, 'Dispute not found', 'DISPUTE_NOT_FOUND', 404);
    
    dispute.status = status;
    dispute.winner_id = winner_id;
    dispute.resolution_notes = notes;
    dispute.resolved_at = new Date();
    await dispute.save();
    
    successResponse(res, { message: 'Dispute resolved successfully' });
}));

module.exports = router;
