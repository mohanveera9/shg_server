const express = require('express');
const router = express.Router();
const Transaction = require('../models/Transaction');
const Loan = require('../models/Loan');
const Group = require('../models/Group');
const Order = require('../models/Order');
const auth = require('../middleware/auth');

// Get reports
router.get('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { startDate, endDate } = req.query;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found.',
      });
    }

    // Check membership
    const isMember = group.members.some(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );
    if (!isMember && req.user.role !== 'ADMIN' && req.user.role !== 'FIELD_OFFICER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    const dateQuery = {};
    if (startDate || endDate) {
      dateQuery.date = {};
      if (startDate) dateQuery.date.$gte = new Date(startDate);
      if (endDate) dateQuery.date.$lte = new Date(endDate);
    }

    // Calculate income and expense
    const incomeTransactions = await Transaction.find({
      groupId,
      type: 'INCOME',
      ...dateQuery,
    });
    const expenseTransactions = await Transaction.find({
      groupId,
      type: 'EXPENSE',
      ...dateQuery,
    });

    const income = incomeTransactions.reduce((sum, t) => sum + t.amount, 0);
    const expense = expenseTransactions.reduce((sum, t) => sum + t.amount, 0);

    // Get savings by member
    const savingsTransactions = await Transaction.find({
      groupId,
      type: 'SAVINGS',
      ...dateQuery,
    }).populate('memberId', 'name phone');

    const savingsByMember = {};
    savingsTransactions.forEach(t => {
      if (t.memberId) {
        const memberId = t.memberId._id.toString();
        if (!savingsByMember[memberId]) {
          savingsByMember[memberId] = {
            memberId: t.memberId._id,
            name: t.memberId.name,
            phone: t.memberId.phone,
            amount: 0,
          };
        }
        savingsByMember[memberId].amount += t.amount;
      }
    });

    // Get outstanding loans
    const outstandingLoans = await Loan.countDocuments({
      groupId,
      status: 'DISBURSED',
      remainingBalance: { $gt: 0 },
    });

    // Get top products
    const topProductsAgg = await Order.aggregate([
      {
        $match: {
          groupId: group._id,
          status: 'DELIVERED',
          ...(dateQuery.date ? {
            createdAt: dateQuery.date,
          } : {}),
        },
      },
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $group: {
          _id: '$productId',
          productName: { $first: '$product.title' },
          totalSales: { $sum: '$quantity' },
          totalRevenue: { $sum: { $multiply: ['$quantity', '$product.price'] } },
        },
      },
      { $sort: { totalSales: -1 } },
      { $limit: 5 },
    ]);

    const topProducts = topProductsAgg.map((agg) => ({
      name: agg.productName || 'Unknown',
      sales: agg.totalSales,
      revenue: agg.totalRevenue || 0,
    }));

    res.json({
      success: true,
      income,
      expense,
      savingsByMember: Object.values(savingsByMember),
      outstandingLoans,
      topProducts,
    });
  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate reports.',
    });
  }
});

// Export reports (placeholder)
router.post('/:groupId/export', auth, async (req, res) => {
  try {
    const { format, startDate, endDate } = req.body;

    // This is a placeholder - in production, you would generate CSV/PDF files
    res.json({
      success: true,
      message: `Export functionality for ${format} format will be implemented.`,
      downloadUrl: null,
    });
  } catch (error) {
    console.error('Export reports error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export reports.',
    });
  }
});

module.exports = router;

