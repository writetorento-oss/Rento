const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');

/**
 * POST /api/products
 * Create a new product listing with image upload
 */
router.post('/', verifyToken, upload.array('images', 5), async (req, res) => {
    try {
        const { title, description, price_per_day, deposit, category } = req.body;
        
        let imageUrls = [];
        if (req.files && req.files.length > 0) {
            imageUrls = req.files.map(file => `/uploads/${file.filename}`);
        } else if (req.body.images && Array.isArray(req.body.images)) {
            imageUrls = req.body.images; // fallback if sent as array of strings
        } else if (typeof req.body.images === 'string') {
            imageUrls = [req.body.images];
        }

        const product = new Product({
            title,
            description,
            price_per_day: parseFloat(price_per_day),
            deposit: parseFloat(deposit) || 0,
            category: category ? category.toLowerCase() : 'other',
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
 * GET /api/products
 * Get all products with optional filters
 */
router.get('/', optionalAuth, async (req, res) => {
    try {
        const { category, min_price, max_price, limit = 20, offset = 0 } = req.query;

        let query = {};
        
        if (category && category !== 'all') {
            query.category = category.toLowerCase();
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

        res.json({ success: true, products, count: products.length });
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
        const product = await Product.findById(req.params.id).populate('owner_id', 'name email');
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

module.exports = router;
