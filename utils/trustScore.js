const User = require('../models/User');
const TrustLog = require('../models/TrustLog');

const IMPACTS = {
    'BOOKING_COMPLETED': 10,
    'GOOD_RATING': 5,
    'KYC_VERIFIED': 20,
    'BOOKING_CANCELLED': -10,
    'COMPLAINT': -20
};

/**
 * Updates a user's trust score based on an action.
 * @param {string} userId - The user ID
 * @param {string} action - Action type from IMPACTS
 * @param {string} referenceId - Optional ID (bookingId, etc) to prevent duplicates
 */
async function updateTrustScore(userId, action, referenceId = null) {
    try {
        const scoreChange = IMPACTS[action];
        if (!scoreChange) return;

        // Check for duplicate update if referenceId is provided
        if (referenceId) {
            const existingLog = await TrustLog.findOne({ user_id: userId, action, reference_id: referenceId });
            if (existingLog) return; // Already scored
        }

        const user = await User.findById(userId);
        if (!user) return;

        // Update score with bounds 0-100
        let newScore = (user.trust_score || 20) + scoreChange;
        newScore = Math.max(0, Math.min(100, newScore));

        // Update transaction counters
        const updates = { trust_score: newScore };
        
        if (action === 'BOOKING_COMPLETED') {
            updates.completed_transactions = (user.completed_transactions || 0) + 1;
            updates.total_transactions = (user.total_transactions || 0) + 1;
        } else if (action === 'BOOKING_CANCELLED') {
            updates.cancelled_transactions = (user.cancelled_transactions || 0) + 1;
            updates.total_transactions = (user.total_transactions || 0) + 1;
        } else if (action === 'KYC_VERIFIED') {
            updates.is_kyc_verified = true;
        }

        await User.findByIdAndUpdate(userId, { $set: updates });

        // Log the change
        await TrustLog.create({
            user_id: userId,
            action,
            score_change: scoreChange,
            reference_id: referenceId
        });

        console.log(`✅ Trust Score Updated for ${userId}: ${action} (${scoreChange}) -> New Score: ${newScore}`);
    } catch (error) {
        console.error('❌ Error updating trust score:', error);
    }
}

module.exports = { updateTrustScore };
