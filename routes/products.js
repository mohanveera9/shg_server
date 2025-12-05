const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const Group = require('../models/Group');
const auth = require('../middleware/auth');

// Get products
router.get('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const products = await Product.find({ groupId })
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      products,
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch products.',
    });
  }
});

// Create product
router.post('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { title, description, price, stock, photoUrl } = req.body;

    if (!title || !price || price <= 0 || !stock || stock < 0 || !photoUrl) {
      return res.status(400).json({
        success: false,
        message: 'Title, price, stock, and photo are required.',
      });
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found.',
      });
    }

    // Check membership
    const membership = group.members.find(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );
    if (!membership || (membership.role !== 'TREASURER' && membership.role !== 'PRESIDENT')) {
      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'Only Treasurer or President can add products.',
        });
      }
    }

    const product = await Product.create({
      groupId,
      title,
      description,
      price,
      stock,
      photoUrl,
      createdBy: req.user._id,
    });

    res.json({
      success: true,
      product,
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create product.',
    });
  }
});

// Get product details
router.get('/:groupId/:productId', auth, async (req, res) => {
  try {
    const { productId } = req.params;
    const product = await Product.findById(productId)
      .populate('createdBy', 'name')
      .populate('groupId', 'name groupCode');

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    res.json({
      success: true,
      product,
    });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch product.',
    });
  }
});

module.exports = router;

