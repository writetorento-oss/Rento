const mongoose = require('mongoose');

/**
 * Connects to MongoDB Atlas using URI from .env
 */
const connectDB = async () => {
    try {
        const uri = process.env.MONGO_URI;
        
        if (!uri) {
            console.error('❌ ERROR: MONGO_URI is not defined in .env file');
            process.exit(1);
        }

        const conn = await mongoose.connect(uri, {
            // Modern Mongoose handles these options by default, 
            // but we keep them for explicit production safety
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
        });

        console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
        
        // Create indexes for performance if they do not already exist
        const User = require('../models/User');
        const Booking = require('../models/Booking');
        const Payment = require('../models/Payment');
        const Product = require('../models/Product');
        const Notification = require('../models/Notification');
        const Message = require('../models/Message');
        const Rating = require('../models/Rating');

        try {
            await Promise.all([
                User.collection.createIndex({ email: 1 }, { unique: true, background: true }),
                // Bookings: renter/owner list views + overlap check
                Booking.collection.createIndex({ renter_id: 1, createdAt: -1 }, { background: true }),
                Booking.collection.createIndex({ owner_id: 1, status: 1 }, { background: true }),
                Booking.collection.createIndex({ product_id: 1, status: 1, start_date: 1, end_date: 1 }, { background: true }),
                // Products: browse + owner view
                Product.collection.createIndex({ owner_id: 1, status: 1 }, { background: true }),
                Product.collection.createIndex({ category: 1, status: 1, createdAt: -1 }, { background: true }),
                Product.collection.createIndex({ price_per_day: 1 }, { background: true }),
                // Payments
                Payment.collection.createIndex({ booking_id: 1 }, { background: true }),
                // Notifications: user feed + unread count
                Notification.collection.createIndex({ user_id: 1, createdAt: -1 }, { background: true }),
                Notification.collection.createIndex({ user_id: 1, read: 1 }, { background: true }),
                // Chat: conversation fetch + unread
                Message.collection.createIndex({ sender_id: 1, receiver_id: 1, createdAt: -1 }, { background: true }),
                Message.collection.createIndex({ receiver_id: 1, is_read: 1 }, { background: true }),
                // Ratings: user profile + duplicate check
                Rating.collection.createIndex({ rated_user: 1, createdAt: -1 }, { background: true }),
                Rating.collection.createIndex({ booking_id: 1, rated_by: 1 }, { unique: true, background: true }),
            ]);
            console.log('✅ Database indexes created successfully');
        } catch (indexError) {
            console.warn('⚠️ Database index creation warning:', indexError.message);
        }
        
        return conn;
    } catch (error) {
        console.error(`❌ MongoDB Connection Error: ${error.message}`);
        
        // Detailed debugging tips
        if (error.message.includes('ECONNREFUSED')) {
            console.log('💡 Tip: Connection refused. Check your internet or if the MongoDB port is blocked.');
        } else if (error.message.includes('Authentication failed')) {
            console.log('💡 Tip: Wrong username or password. Check your .env file.');
        } else if (error.message.includes('querySrv ENOTFOUND')) {
            console.log('💡 Tip: Invalid MONGO_URI format. Check for typos in the hostname.');
        }
        
        process.exit(1);
    }
};

module.exports = connectDB;
