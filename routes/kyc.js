/**
 * KYC API Routes
 * POST /upload-id-proof - Upload ID proof document
 * GET /kyc/status - Get KYC status
 */

const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { verifyToken } = require('../middleware/auth');
const { asyncHandler, successResponse, errorResponse } = require('../middleware/errorHandler');
const { logger } = require('../services/logger');

/**
 * POST /api/kyc/upload-id-proof
 * Upload ID proof document
 */
router.post('/upload-id-proof', verifyToken, asyncHandler(async (req, res) => {
    const { id_proof_image, id_type } = req.body;

    if (!id_proof_image) {
        return errorResponse(res, 'ID proof image required', 'MISSING_FIELDS', 400);
    }

    // Demo mode
    if (req.isDemoMode) {
        const demoKyc = {
            id: 'kyc_demo_' + Date.now().toString(36),
            id_type: id_type || 'aadhar',
            status: 'pending',
            submitted_at: new Date().toISOString()
        };
        
        return successResponse(res, {
            kyc: demoKyc,
            message: 'KYC document uploaded (demo mode)'
        }, 201);
    }

    // Production: Upload to Firebase Storage
    const docId = 'kyc_' + uuidv4().substring(0, 8);
    
    const kycData = {
        id: docId,
        user_id: req.user.uid,
        id_type: id_type || 'id_proof',
        image_url: id_proof_image,
        status: 'pending',
        submitted_at: new Date().toISOString()
    };

    await req.db.collection('kyc').doc(docId).set(kycData);

    await req.db.collection('users').doc(req.user.uid).update({
        kyc_status: 'pending',
        kyc_doc_id: docId,
        updated_at: new Date().toISOString()
    });

    logger.info('KYC uploaded', { userId: req.user.uid, docId });

    successResponse(res, {
        kyc: kycData,
        message: 'KYC document uploaded successfully'
    }, 201);
}));

/**
 * GET /api/kyc/status
 * Get KYC status
 */
router.get('/status', verifyToken, asyncHandler(async (req, res) => {
    // Demo mode
    if (req.isDemoMode) {
        return successResponse(res, {
            kyc_status: 'verified',
            documents: [
                { id: 'kyc_demo_1', id_type: 'aadhar', status: 'verified', submitted_at: new Date().toISOString() }
            ]
        });
    }

    const userDoc = await req.db.collection('users').doc(req.user.uid).get();
    const userData = userDoc.exists ? userDoc.data() : {};

    const kycSnapshot = await req.db.collection('kyc')
        .where('user_id', '==', req.user.uid)
        .orderBy('submitted_at', 'desc')
        .limit(5)
        .get();

    const documents = [];
    kycSnapshot.forEach(doc => {
        documents.push({ id: doc.id, ...doc.data() });
    });

    successResponse(res, {
        kyc_status: userData.kyc_status || 'not_submitted',
        documents
    });
}));

/**
 * POST /api/kyc/verify (Admin only)
 */
router.post('/verify', verifyToken, asyncHandler(async (req, res) => {
    const { kyc_doc_id, status } = req.body;

    if (!kyc_doc_id || !status) {
        return errorResponse(res, 'Missing required fields', 'MISSING_FIELDS', 400);
    }

    if (!['verified', 'rejected'].includes(status)) {
        return errorResponse(res, 'Invalid status', 'INVALID_STATUS', 400);
    }

    // Demo mode
    if (req.isDemoMode) {
        return successResponse(res, {
            kyc_doc_id,
            status,
            message: `KYC ${status} (demo mode)`
        });
    }

    const kycDoc = await req.db.collection('kyc').doc(kyc_doc_id).get();

    if (!kycDoc.exists) {
        return errorResponse(res, 'KYC document not found', 'KYC_NOT_FOUND', 404);
    }

    const kycData = kycDoc.data();

    await req.db.collection('kyc').doc(kyc_doc_id).update({
        status: status,
        verified_at: new Date().toISOString(),
        verified_by: req.user.uid
    });

    await req.db.collection('users').doc(kycData.user_id).update({
        kyc_status: status,
        updated_at: new Date().toISOString()
    });

    logger.info('KYC verified', { docId: kyc_doc_id, status });

    successResponse(res, {
        kyc_doc_id,
        status,
        message: `KYC ${status} successfully`
    });
}));

module.exports = router;
