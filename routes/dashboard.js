const express = require('express');
const router = express.Router();
const Group = require('../models/Group');
const Transaction = require('../models/Transaction');
const Loan = require('../models/Loan');
const Product = require('../models/Product');
const Order = require('../models/Order');
const auth = require('../middleware/auth');

// Get dashboard data
router.get('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const group = await Group.findById(groupId);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found.',
      });
    }

    // Check if user is a member
    const membership = group.members.find(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );

    if (!membership && req.user.role !== 'ADMIN' && req.user.role !== 'FIELD_OFFICER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    const userRole = membership ? membership.role : req.user.role;

    // Get today's date range
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Count today's tasks (pending loans, pending orders, etc.)
    const pendingLoans = await Loan.countDocuments({
      groupId,
      status: 'REQUESTED',
    });
    const pendingOrders = await Order.countDocuments({
      groupId,
      status: 'PENDING',
    });
    const todayTasks = pendingLoans + pendingOrders;

    // Get cash in hand (from group)
    const cashInHand = group.cashInHand || 0;

    // Get group savings
    const groupSavings = group.groupTotalSavings || 0;

    // Count due loans
    const dueLoans = await Loan.countDocuments({
      groupId,
      status: 'DISBURSED',
      schedule: {
        $elemMatch: {
          paid: false,
          dueDate: { $lte: new Date() },
        },
      },
    });

    // Get top product (by sales)
    const topProductAggregation = await Order.aggregate([
      { $match: { groupId: group._id, status: 'DELIVERED' } },
      { $group: { _id: '$productId', totalSales: { $sum: '$quantity' } } },
      { $sort: { totalSales: -1 } },
      { $limit: 1 },
    ]);

    let topProduct = null;
    if (topProductAggregation.length > 0) {
      const product = await Product.findById(topProductAggregation[0]._id);
      if (product) {
        topProduct = {
          name: product.title,
          sales: topProductAggregation[0].totalSales,
        };
      }
    }

    res.json({
      success: true,
      groupName: group.name,
      todayTasks,
      cashInHand,
      groupSavings,
      dueLoans,
      topProduct,
      userRole,
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard data.',
    });
  }
});

module.exports = router;

