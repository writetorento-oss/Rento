const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema({
    booking_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    rated_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rated_user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    review: { type: String },
    role: { type: String, enum: ['renter', 'owner'], required: true },
}, { timestamps: true });

ratingSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.booking_id = returnedObject.booking_id?.toString() || '';
        returnedObject.product_id = returnedObject.product_id?.toString() || '';
        returnedObject.rated_by = returnedObject.rated_by?.toString() || '';
        returnedObject.rated_user = returnedObject.rated_user?.toString() || '';
        if (returnedObject.createdAt) {
            returnedObject.created_at = returnedObject.createdAt.toISOString();
            delete returnedObject.createdAt;
        }
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('Rating', ratingSchema);
