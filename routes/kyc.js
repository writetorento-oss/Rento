/**
 * KYC API Routes - Mongoose/MongoDB
 * POST /upload-id-proof - Submit KYC documents
 * GET /status - Get current KYC status
 */

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const KYC = require('../models/KYC');
const Notification = require('../models/Notification');
const { updateTrustScore } = require('../utils/trustScore');
const { verifyToken } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { logger } = require('../services/logger');

/**
 * POST /api/kyc/upload-id-proof
 */
router.post('/upload-id-proof', verifyToken, upload.single('kyc_image'), async (req, res) => {
    try {
        const { id_type, id_number, full_name } = req.body;

        if (!id_type) {
            return res.status(400).json({ error: 'ID type is required' });
        }

        let imageUrl = '';
        if (req.file) {
            imageUrl = `/uploads/${req.file.filename}`;
        } else if (req.body.id_proof_image) {
            imageUrl = req.body.id_proof_image;
        }

        const user = await User.findById(req.user.uid);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        if (user.kyc_status === 'verified' || user.is_kyc_verified) {
            return res.status(400).json({ error: 'KYC is already verified', code: 'ALREADY_VERIFIED' });
        }
        const existingPending = await KYC.findOne({ user_id: user._id, status: 'pending' }).lean();
        if (existingPending) {
            return res.status(409).json({
                error: 'A KYC submission is already under review',
                code: 'KYC_ALREADY_PENDING'
            });
        }
        if (!imageUrl) {
            return res.status(400).json({ error: 'ID proof image is required', code: 'MISSING_ID_IMAGE' });
        }

        const kycData = new KYC({
            user_id: user._id,
            id_type,
            id_number,
            image_url: imageUrl,
            status: 'pending',
            rejection_reason: ''
        });

        await kycData.save();

        user.kyc_status = 'pending';
        // Keep these on user for quick access if needed, or just use the model
        user.kyc_id_type = id_type;
        user.kyc_id_number = id_number;
        user.kyc_image_url = imageUrl;
        user.kyc_submitted_at = new Date();
        user.is_kyc_verified = false;
        if (full_name) user.name = full_name;
        await user.save();

        await Notification.create({
            user_id: user._id,
            title: 'KYC Submitted',
            body: 'Your ID verification has been submitted and is under review.',
            type: 'kyc'
        });

        logger.info('KYC uploaded', { userId: req.user.uid, idType: id_type });

        res.status(201).json({
            success: true,
            data: {
                kyc: kycData.toJSON(),
                message: 'KYC document uploaded successfully'
            }
        });
    } catch (error) {
        console.error('KYC upload error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/kyc/status
 */
router.get('/status', verifyToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.uid);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const kycDocs = await KYC.find({ user_id: req.user.uid }).sort({ submitted_at: -1 });

        res.json({
            success: true,
            data: {
                kyc_status: user.kyc_status,
                documents: kycDocs.map(d => d.toJSON())
            }
        });
    } catch (error) {
        console.error('KYC status error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/kyc/admin/all
 * Admin view to see all KYC submissions
 */
router.get('/admin/all', verifyToken, async (req, res) => {
    try {
        const User = require('../models/User');
        const requestingUser = await User.findById(req.user.uid).lean();
        if (!requestingUser || requestingUser.role !== 'admin') {
            return res.status(403).json({ error: 'Forbidden - Admin access only', code: 'ADMIN_ONLY' });
        }

        const kycDocs = await KYC.find().sort({ createdAt: -1 }).populate('user_id', 'name email');
        res.json({ success: true, data: { documents: kycDocs.map(d => d.toJSON()) } });
    } catch (error) {
        console.error('Admin KYC list error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * PATCH /api/kyc/admin/verify/:id
 * Admin approve/reject KYC
 */
router.patch('/admin/verify/:id', verifyToken, async (req, res) => {
    try {
        const User = require('../models/User');
        const requestingUser = await User.findById(req.user.uid).lean();
        if (!requestingUser || requestingUser.role !== 'admin') {
            return res.status(403).json({ error: 'Forbidden - Admin access only', code: 'ADMIN_ONLY' });
        }

        const { status, notes } = req.body;
        if (!['verified', 'rejected'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }
        if (status === 'rejected' && !notes?.trim()) {
            return res.status(400).json({ error: 'Rejection reason is required', code: 'REJECTION_REASON_REQUIRED' });
        }

        const kyc = await KYC.findById(req.params.id);
        if (!kyc) return res.status(404).json({ error: 'KYC record not found' });

        kyc.status = status;
        if (status === 'verified') {
            kyc.verified_at = new Date();
            kyc.verified_by = req.user.uid;
            kyc.rejection_reason = '';
        } else {
            kyc.rejection_reason = notes.trim();
            kyc.verified_at = null;
            kyc.verified_by = null;
        }
        await kyc.save();

        // Update User status
        const user = await User.findById(kyc.user_id);
        if (user) {
            user.kyc_status = status;
            user.is_kyc_verified = (status === 'verified');
            await user.save();

            // Notify user
            await Notification.create({
                user_id: user._id,
                title: status === 'verified' ? 'KYC Approved' : 'KYC Rejected',
                body: status === 'verified' 
                    ? 'Your account has been verified! You can now list and book products.' 
                    : `Your ID verification was rejected. Reason: ${notes.trim()}`,
                type: 'kyc'
            });

            // Update Trust Score
            if (status === 'verified') {
                await updateTrustScore(user._id, 'KYC_VERIFIED', kyc._id.toString());
            }
        }

        res.json({ success: true, message: `KYC status updated to ${status}` });
    } catch (error) {
        console.error('Admin KYC update error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
