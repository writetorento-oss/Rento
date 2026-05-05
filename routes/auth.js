const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { OAuth2Client } = require('google-auth-library');
const admin = require('firebase-admin');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const JWT_SECRET = process.env.JWT_SECRET || 'supersecret_rento_key';

// Initialise Firebase Admin once (no service-account file needed for token verification)
if (!admin.apps.length) {
    admin.initializeApp({ projectId: 'rento-22' });
}

// @route   POST /api/auth/google
router.post('/google', async (req, res) => {
    try {
        const { idToken } = req.body;

        if (!idToken) {
            return res.status(400).json({ error: 'ID Token is required' });
        }

        const ticket = await client.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID
        });

        const payload = ticket.getPayload();
        const { sub: googleId, email, name, picture } = payload;

        let user = await User.findOne({ $or: [{ google_id: googleId }, { email }] });

        if (!user) {
            const newUser = new User({
                name,
                email,
                google_id: googleId,
                profile_image: picture
            });
            user = await newUser.save();
        } else if (!user.google_id) {
            // Link existing email-based account to Google
            const updateDoc = await User.findById(user._id);
            updateDoc.google_id = googleId;
            user = await updateDoc.save();
        }

        const token = jwt.sign(
            { userId: user._id, email: user.email },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            success: true,
            token,
            user: user
        });
    } catch (err) {
        console.error('Google Auth Error:', err);
        res.status(400).json({ error: 'Invalid Google token' });
    }
});

// @route   POST /api/auth/firebase
// Verifies a Firebase ID token (used by Flutter web Google Sign-In)
router.post('/firebase', async (req, res) => {
    try {
        const { idToken } = req.body;
        if (!idToken) return res.status(400).json({ error: 'ID Token is required' });

        const decoded = await admin.auth().verifyIdToken(idToken);
        const { uid: firebaseUid, email, name, picture } = decoded;

        let user = await User.findOne({ $or: [{ google_id: firebaseUid }, { email }] });

        if (!user) {
            user = await new User({
                name: name || email.split('@')[0],
                email,
                google_id: firebaseUid,
                profile_image: picture || ''
            }).save();
        } else if (!user.google_id) {
            user.google_id = firebaseUid;
            await user.save();
        }

        const token = jwt.sign(
            { userId: user._id, email: user.email },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({ success: true, token, user: user.toJSON() });
    } catch (err) {
        console.error('Firebase Auth Error:', err.message);
        res.status(400).json({ error: 'Invalid Firebase token' });
    }
});

// @route   POST /api/auth/register
router.post('/register', async (req, res) => {
    try {
        const { name, email, password, phone } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({ error: 'Please enter all fields' });
        }

        // Check for existing user
        const userExists = await User.findOne({ email }).lean();
        if (userExists) {
            return res.status(400).json({ error: 'User already exists' });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create new user
        const user = new User({
            name,
            email,
            password: hashedPassword,
            phone
        });

        const savedUser = await user.save();

        // Sign token
        const token = jwt.sign(
            { userId: savedUser._id, email: savedUser.email },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.status(201).json({
            success: true,
            token,
            user: savedUser.toJSON()
        });
    } catch (err) {
        console.error('Register error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// @route   POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Please enter all fields' });
        }

        // Check for existing user
        const user = await User.findOne({ email }); // No lean here because we need password for bcrypt if it's there, but actually toJSON handles it.
        // Wait, User.findOne({email}) without lean returns the Mongoose document.
        if (!user) {
            return res.status(400).json({ error: 'User does not exist' });
        }

        // Validate password
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: 'Invalid credentials' });
        }

        // Sign token
        const token = jwt.sign(
            { userId: user._id, email: user.email },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            success: true,
            token,
            user: user.toJSON()
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
