const express = require('express');
const router = express.Router();
const Transaction = require('../models/Transaction');
const Group = require('../models/Group');
const auth = require('../middleware/auth');

// Get transactions
router.get('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { type, startDate, endDate } = req.query;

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

    const query = { groupId };
    if (type) {
      query.type = type;
    }
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    const transactions = await Transaction.find(query)
      .populate('memberId', 'name phone')
      .populate('createdBy', 'name')
      .sort({ date: -1, createdAt: -1 });

    res.json({
      success: true,
      transactions,
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch transactions.',
    });
  }
});

// Create transaction
router.post('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { type, amount, date, category, memberId, notes, receiptUrl } = req.body;

    if (!type || !amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Type and valid amount are required.',
      });
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found.',
      });
    }

    // Check membership and permissions
    const membership = group.members.find(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );
    if (!membership && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    // Create transaction
    const transaction = await Transaction.create({
      groupId,
      type,
      amount,
      date: date ? new Date(date) : new Date(),
      category,
      memberId,
      notes,
      receiptUrl,
      createdBy: req.user._id,
    });

    // Update group balances based on transaction type
    if (type === 'INCOME') {
      group.cashInHand = (group.cashInHand || 0) + amount;
    } else if (type === 'EXPENSE') {
      group.cashInHand = Math.max(0, (group.cashInHand || 0) - amount);
    } else if (type === 'SAVINGS' && memberId) {
      const currentSavings = group.memberSavingsBalance.get(memberId.toString()) || 0;
      group.memberSavingsBalance.set(memberId.toString(), currentSavings + amount);
      group.groupTotalSavings = (group.groupTotalSavings || 0) + amount;
      group.cashInHand = (group.cashInHand || 0) + amount;
    } else if (type === 'LOAN_DISBURSAL') {
      group.cashInHand = Math.max(0, (group.cashInHand || 0) - amount);
    } else if (type === 'LOAN_REPAYMENT') {
      group.cashInHand = (group.cashInHand || 0) + amount;
    }

    await group.save();

    const updatedTransaction = await Transaction.findById(transaction._id)
      .populate('memberId', 'name phone')
      .populate('createdBy', 'name');

    res.json({
      success: true,
      transaction: updatedTransaction,
      updatedBalances: {
        cashInHand: group.cashInHand,
        groupTotalSavings: group.groupTotalSavings,
      },
    });
  } catch (error) {
    console.error('Create transaction error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create transaction.',
    });
  }
});

module.exports = router;

