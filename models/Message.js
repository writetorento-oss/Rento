const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    sender_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    receiver_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    message: { type: String, required: true, trim: true },
    is_read: { type: Boolean, default: false },
}, { timestamps: true });

// Normalize for frontend
messageSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.sender_id = returnedObject.sender_id.toString();
        returnedObject.receiver_id = returnedObject.receiver_id.toString();
        if (returnedObject.product_id) returnedObject.product_id = returnedObject.product_id.toString();
        
        if (returnedObject.createdAt) {
            returnedObject.created_at = returnedObject.createdAt.toISOString();
            delete returnedObject.createdAt;
        }
        delete returnedObject.updatedAt;
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('Message', messageSchema);
