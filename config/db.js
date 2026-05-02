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
