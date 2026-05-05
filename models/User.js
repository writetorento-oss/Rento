const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: function() { return !this.google_id; } },
    google_id: { type: String, unique: true, sparse: true },
    phone: { type: String, default: '' },
    // KYC fields
    kyc_status: { type: String, enum: ['not_submitted', 'pending', 'verified', 'rejected'], default: 'not_submitted' },
    kyc_id_type: { type: String, default: '' },
    kyc_id_number: { type: String, default: '' },
    kyc_image_url: { type: String, default: '' },
    kyc_submitted_at: { type: Date },
    // Profile
    rating: { type: Number, default: 0 },
    total_ratings: { type: Number, default: 0 },
    profile_image: { type: String, default: '' },
    // Trust Score System
    trust_score: { type: Number, default: 20, min: 0, max: 100 },
    total_transactions: { type: Number, default: 0 },
    completed_transactions: { type: Number, default: 0 },
    cancelled_transactions: { type: Number, default: 0 },
    is_kyc_verified: { type: Boolean, default: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    is_banned: { type: Boolean, default: false },
    fcmToken: { type: String, default: '' },
}, { timestamps: true });

userSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.uid = returnedObject._id.toString();
        if (returnedObject.createdAt) {
            returnedObject.created_at = returnedObject.createdAt.toISOString();
            delete returnedObject.createdAt;
        }
        delete returnedObject.updatedAt;
        delete returnedObject._id;
        delete returnedObject.__v;
        delete returnedObject.password;
    }
});

module.exports = mongoose.model('User', userSchema);
