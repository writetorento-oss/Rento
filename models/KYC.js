const mongoose = require('mongoose');

const kycSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    id_type: { type: String, required: true },
    id_number: { type: String },
    image_url: { type: String, required: true },
    status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending' },
    submitted_at: { type: Date, default: Date.now },
    verified_at: { type: Date },
    verified_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rejection_reason: { type: String }
}, { timestamps: true });

kycSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.user_id = returnedObject.user_id?.toString() || '';
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('KYC', kycSchema);
