const mongoose = require('mongoose');

const supportSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true },
    sender: { type: String, enum: ['user', 'admin'], default: 'user' },
    reply: { type: String },
    status: { type: String, enum: ['open', 'in_progress', 'resolved', 'closed'], default: 'open' },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'low' }
}, { timestamps: true });

supportSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        returnedObject.user_id = returnedObject.user_id?.toString() || '';
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('Support', supportSchema);
