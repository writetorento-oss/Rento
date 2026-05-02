const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
    booking_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    razorpay_payment_id: { type: String, required: true },
    razorpay_order_id: { type: String, required: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'completed', 'failed', 'refunded'], default: 'pending' },
    paid_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verified_at: { type: Date },
}, { timestamps: true });

paymentSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.booking_id = returnedObject.booking_id?.toString() || '';
        returnedObject.paid_by = returnedObject.paid_by?.toString() || '';
        if (returnedObject.createdAt) {
            returnedObject.created_at = returnedObject.createdAt.toISOString();
            delete returnedObject.createdAt;
        }
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('Payment', paymentSchema);
