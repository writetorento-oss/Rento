const mongoose = require('mongoose');

const supportMessageSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true },
    sender: { type: String, enum: ['user', 'admin'], default: 'user' },
}, { timestamps: true });

supportMessageSchema.set('toJSON', {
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

module.exports = mongoose.model('SupportMessage', supportMessageSchema);
