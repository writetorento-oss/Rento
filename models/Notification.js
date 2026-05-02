const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    type: { type: String, enum: ['booking', 'payment', 'support', 'kyc', 'general'], default: 'general' },
    related_id: { type: String, default: '' },
    read: { type: Boolean, default: false },
}, { timestamps: true });

notificationSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.user_id = returnedObject.user_id?.toString() || '';
        if (returnedObject.createdAt) {
            returnedObject.created_at = returnedObject.createdAt.toISOString();
            delete returnedObject.createdAt;
        }
        delete returnedObject.updatedAt;
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('Notification', notificationSchema);
