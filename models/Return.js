const mongoose = require('mongoose');

const returnSchema = new mongoose.Schema({
    booking_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    renter_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    owner_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    return_images: [{ type: String }],
    status: { type: String, enum: ['return_pending', 'returned', 'rejected'], default: 'return_pending' },
    return_initiated_at: { type: Date, default: Date.now },
    confirmed_at: { type: Date },
    condition_notes: { type: String },
    damage_observed: { type: Boolean, default: false },
}, { timestamps: true });

returnSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.booking_id = returnedObject.booking_id?.toString() || '';
        returnedObject.product_id = returnedObject.product_id?.toString() || '';
        returnedObject.renter_id = returnedObject.renter_id?.toString() || '';
        returnedObject.owner_id = returnedObject.owner_id?.toString() || '';
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('Return', returnSchema);
