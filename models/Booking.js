const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    product_title: { type: String, required: true },
    renter_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    owner_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    start_date: { type: Date, required: true },
    end_date: { type: Date, required: true },
    days: { type: Number, required: true },
    rental_amount: { type: Number, required: true },
    deposit: { type: Number, default: 0 },
    total_amount: { type: Number, required: true },
    status: {
        type: String,
        enum: ['requested', 'approved', 'paid', 'active', 'return_pending', 'completed', 'cancelled', 'rejected', 'expired'],
        default: 'requested'
    },
    paymentStatus: {
        type: String,
        enum: ['pending', 'paid', 'refunded', 'released'],
        default: 'pending'
    },
    paymentId: { type: String },
    orderId: { type: String },
    razorpay_payment_id: { type: String },
    razorpay_order_id: { type: String },
    razorpay_signature: { type: String },
    depositAmount: { type: Number },
    commissionAmount: { type: Number },
    expires_at: { type: Date },
    approved_at: { type: Date },
    rejected_at: { type: Date },
    owner_rejection_reason: { type: String },
    cancelled_at: { type: Date },
    // OTP Fields
    otp: { type: String },
    otp_salt: { type: String },
    otp_generated_at: { type: Date },
    otp_resent_at: { type: Date },
    otp_verified_at: { type: Date },
    otp_locked_at: { type: Date },
    failed_otp_attempts: { type: Number, default: 0 },
    // Return Fields
    return_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Return' },
    return_pending_at: { type: Date },
    return_confirmed_at: { type: Date },
    condition_notes: { type: String },
    damage_observed: { type: Boolean, default: false },
    deposit_retained: { type: Boolean, default: false }
}, { timestamps: true });

bookingSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.product_id = returnedObject.product_id?.toString() || '';
        returnedObject.renter_id = returnedObject.renter_id?.toString() || '';
        returnedObject.owner_id = returnedObject.owner_id?.toString() || '';
        
        if (returnedObject.paymentId) returnedObject.paymentId = returnedObject.paymentId.toString();
        if (returnedObject.return_id) returnedObject.return_id = returnedObject.return_id.toString();
        
        if (returnedObject.start_date) returnedObject.start_date = returnedObject.start_date.toISOString();
        if (returnedObject.end_date) returnedObject.end_date = returnedObject.end_date.toISOString();
        if (returnedObject.expires_at) returnedObject.expires_at = returnedObject.expires_at.toISOString();
        if (returnedObject.cancelled_at) returnedObject.cancelled_at = returnedObject.cancelled_at.toISOString();
        
        if (returnedObject.createdAt) {
            returnedObject.created_at = returnedObject.createdAt.toISOString();
            delete returnedObject.createdAt;
        }
        delete returnedObject.updatedAt;
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('Booking', bookingSchema);
