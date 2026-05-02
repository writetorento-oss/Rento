const mongoose = require('mongoose');

const trustLogSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    score_change: { type: Number, required: true },
    reference_id: { type: String }, // bookingId, kycId, etc to prevent duplicates
    timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('TrustLog', trustLogSchema);
