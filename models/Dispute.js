const mongoose = require('mongoose');

const disputeSchema = new mongoose.Schema({
    booking_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    reporter_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true },
    evidence_images: [{ type: String }],
    status: { type: String, enum: ['open', 'resolved', 'closed'], default: 'open' },
    resolution_notes: { type: String },
    winner_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolved_at: { type: Date }
}, { timestamps: true });

disputeSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.booking_id = returnedObject.booking_id?.toString() || '';
        returnedObject.reporter_id = returnedObject.reporter_id?.toString() || '';
        if (returnedObject.winner_id) returnedObject.winner_id = returnedObject.winner_id.toString();
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('Dispute', disputeSchema);
