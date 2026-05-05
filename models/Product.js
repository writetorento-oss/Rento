const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String },
    price_per_day: { type: Number, required: true },
    deposit: { type: Number, default: 0 },
    category: { 
        type: String, 
        required: true,
        enum: ["Electronics", "Vehicles", "Furniture", "Clothing", "Sports", "Books", "Tools", "Appliances", "Others"],
        trim: true
    },
    images: [{ type: String }],
    owner_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
        type: String,
        enum: ['available', 'unavailable', 'rented', 'return_pending', 'maintenance'],
        default: 'available'
    }
}, { timestamps: true });

// Convert to JSON format expected by frontend (e.g. id instead of _id)
productSchema.set('toJSON', {
    transform: (document, returnedObject) => {
        returnedObject.id = returnedObject._id.toString();
        delete returnedObject._id;
        delete returnedObject.__v;
    }
});

module.exports = mongoose.model('Product', productSchema);
