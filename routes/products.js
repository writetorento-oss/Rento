const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const User = require('../models/User');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { logger } = require('../services/logger');

async function ensureVerifiedOwner(userId) {
    const user = await User.findById(userId).select('kyc_status is_kyc_verified is_banned');
    if (!user) {
        return { ok: false, status: 404, body: { error: 'User not found', code: 'USER_NOT_FOUND' } };
    }
    if (user.is_banned) {
        return { ok: false, status: 403, body: { error: 'Account is banned', code: 'ACCOUNT_BANNED' } };
    }
    if (!(user.is_kyc_verified || user.kyc_status === 'verified')) {
        return {
            ok: false,
            status: 403,
            body: {
                error: 'Complete KYC verification before listing items',
                code: 'KYC_REQUIRED'
            }
        };
    }
    return { ok: true };
}

/**
 * POST /api/products
 * Create a new product listing with image upload
 */
router.post('/', verifyToken, upload.array('images', 5), async (req, res) => {
    logger.info('Product creation request received', { body: req.body, user: req.user.uid });
    try {
        const ownerCheck = await ensureVerifiedOwner(req.user.uid);
        if (!ownerCheck.ok) {
            return res.status(ownerCheck.status).json(ownerCheck.body);
        }

        const { title, description, price_per_day, deposit, category } = req.body;
        
        if (!title || !price_per_day) {
            return res.status(400).json({ error: 'Title and price per day are required' });
        }

        const pricePerDay = parseFloat(price_per_day);
        const securityDeposit = parseFloat(deposit) || 0;

        if (pricePerDay <= 0) {
            return res.status(400).json({ error: 'Price per day must be greater than 0' });
        }

        let imageUrls = [];
        if (req.files && req.files.length > 0) {
            imageUrls = req.files.map(file => `/uploads/${file.filename}`);
        } else if (req.body.images && Array.isArray(req.body.images)) {
            imageUrls = req.body.images;
        } else if (typeof req.body.images === 'string') {
            imageUrls = [req.body.images];
        }

        const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
        const normalizedCategory = category ? capitalize(category.trim()) : 'Others';

        const product = new Product({
            title,
            description,
            price_per_day: pricePerDay,
            deposit: securityDeposit,
            category: normalizedCategory,
            images: imageUrls,
            owner_id: req.user.uid
        });

        await product.save();
        res.status(201).json({ success: true, product });
    } catch (error) {
        console.error('Error creating product:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/products/my
 * Get current user's products (owner view)
 * MUST be defined before /:id to avoid route conflict
 */
router.get('/my', verifyToken, async (req, res) => {
    try {
        const { limit = 50, offset = 0 } = req.query;

        const products = await Product.find({ owner_id: req.user.uid })
            .sort({ createdAt: -1 })
            .skip(parseInt(offset))
            .limit(Math.min(parseInt(limit), 100));

        res.json({ success: true, products: products.map(p => p.toJSON()), count: products.length });
    } catch (error) {
        console.error('Error fetching my products:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/products
 * Get all products with optional filters
 */
router.get('/', optionalAuth, async (req, res) => {
    try {
        const { category, min_price, max_price, limit = 20, offset = 0 } = req.query;

        let query = { status: 'available' };
        
        if (category && category.toLowerCase() !== 'all') {
            const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
            query.category = capitalize(category.trim());
        }

        if (min_price || max_price) {
            query.price_per_day = {};
            if (min_price) query.price_per_day.$gte = parseFloat(min_price);
            if (max_price) query.price_per_day.$lte = parseFloat(max_price);
        }

        const products = await Product.find(query)
            .sort({ createdAt: -1 })
            .skip(parseInt(offset))
            .limit(parseInt(limit));

        res.json({ success: true, products: products.map(p => p.toJSON()), count: products.length });
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * GET /api/products/:id
 * Get single product by ID
 */
router.get('/:id', optionalAuth, async (req, res) => {
    try {
        const product = await Product.findById(req.params.id).populate('owner_id', 'name email trust_score is_kyc_verified createdAt');
        if (!product) {
            return res.status(404).json({ error: 'Product not found', code: 'PRODUCT_NOT_FOUND' });
        }
        res.json({ success: true, product });
    } catch (error) {
        if (error.kind === 'ObjectId') {
            return res.status(404).json({ error: 'Product not found', code: 'PRODUCT_NOT_FOUND' });
        }
        console.error('Error fetching product details:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * PUT /api/products/:id
 * Update a product (owner only)
 */
router.put('/:id', verifyToken, upload.array('images', 5), async (req, res) => {
    try {
        const ownerCheck = await ensureVerifiedOwner(req.user.uid);
        if (!ownerCheck.ok) {
            return res.status(ownerCheck.status).json(ownerCheck.body);
        }

        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ error: 'Product not found', code: 'PRODUCT_NOT_FOUND' });
        }

        if (product.owner_id.toString() !== req.user.uid) {
            return res.status(403).json({ error: 'Only the owner can edit this product' });
        }

        const { title, description, price_per_day, deposit, category, status } = req.body;

        if (title) product.title = title;
        if (description) product.description = description;
        if (price_per_day) product.price_per_day = parseFloat(price_per_day);
        if (deposit !== undefined) product.deposit = parseFloat(deposit) || 0;
        if (category) {
            const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
            product.category = capitalize(category.trim());
        }
        if (status && ['available', 'unavailable', 'rented', 'return_pending', 'maintenance'].includes(status)) {
            product.status = status;
        }

        // Handle new images if uploaded
        if (req.files && req.files.length > 0) {
            const newImages = req.files.map(file => `/uploads/${file.filename}`);
            product.images = newImages;
        }

        await product.save();

        logger.info('Product updated', { productId: req.params.id, userId: req.user.uid });

        res.json({ success: true, product, message: 'Product updated successfully' });
    } catch (error) {
        if (error.kind === 'ObjectId') {
            return res.status(404).json({ error: 'Product not found', code: 'PRODUCT_NOT_FOUND' });
        }
        console.error('Error updating product:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

/**
 * DELETE /api/products/:id
 * Delete a product (owner only)
 */
router.delete('/:id', verifyToken, async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ error: 'Product not found', code: 'PRODUCT_NOT_FOUND' });
        }

        if (product.owner_id.toString() !== req.user.uid) {
            return res.status(403).json({ error: 'Only the owner can delete this product' });
        }

        await Product.findByIdAndDelete(req.params.id);

        logger.info('Product deleted', { productId: req.params.id, userId: req.user.uid });

        res.json({ success: true, message: 'Product deleted successfully' });
    } catch (error) {
        if (error.kind === 'ObjectId') {
            return res.status(404).json({ error: 'Product not found', code: 'PRODUCT_NOT_FOUND' });
        }
        console.error('Error deleting product:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
