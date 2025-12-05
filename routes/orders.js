const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Product = require('../models/Product');
const Group = require('../models/Group');
const auth = require('../middleware/auth');

// Get orders
router.get('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { status } = req.query;

    const query = { groupId };
    if (status) {
      query.status = status;
    }

    const orders = await Order.find(query)
      .populate('productId', 'title price photoUrl')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      orders,
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch orders.',
    });
  }
});

// Create order
router.post('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { productId, quantity, buyerContact, paymentMethod } = req.body;

    if (!productId || !quantity || quantity <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Product ID and valid quantity are required.',
      });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    if (product.stock < quantity) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient stock.',
      });
    }

    // Create order
    const order = await Order.create({
      groupId,
      productId,
      quantity,
      buyerContact,
      paymentMethod: paymentMethod || 'DUMMY_UPI',
      paymentStatus: 'PENDING',
      status: 'PENDING',
    });

    // Update product stock
    product.stock = product.stock - quantity;
    await product.save();

    // Simulate payment (dummy)
    if (paymentMethod === 'DUMMY_UPI') {
      // In a real app, this would be handled by a payment gateway
      setTimeout(async () => {
        order.paymentStatus = 'PAID';
        order.paymentReference = `DUMMY_${Date.now()}`;
        await order.save();
      }, 2000);
    }

    res.json({
      success: true,
      order: {
        id: order._id,
        status: order.status,
        paymentStatus: order.paymentStatus,
      },
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create order.',
    });
  }
});

// Accept order
router.put('/:orderId/accept', auth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId).populate('groupId');
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    const group = order.groupId;
    const membership = group.members.find(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );

    if (!membership || (membership.role !== 'TREASURER' && membership.role !== 'PRESIDENT')) {
      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'Only Treasurer or President can accept orders.',
        });
      }
    }

    order.status = 'ACCEPTED';
    await order.save();

    res.json({
      success: true,
      order,
    });
  } catch (error) {
    console.error('Accept order error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to accept order.',
    });
  }
});

// Fulfill order
router.put('/:orderId/fulfill', auth, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['PACKED', 'DISPATCHED', 'DELIVERED'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status.',
      });
    }

    const order = await Order.findById(req.params.orderId).populate('groupId');
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    const group = order.groupId;
    const membership = group.members.find(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );

    if (!membership || (membership.role !== 'TREASURER' && membership.role !== 'PRESIDENT')) {
      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'Only Treasurer or President can update order status.',
        });
      }
    }

    order.status = status;
    await order.save();

    res.json({
      success: true,
      order,
    });
  } catch (error) {
    console.error('Fulfill order error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update order status.',
    });
  }
});

module.exports = router;

