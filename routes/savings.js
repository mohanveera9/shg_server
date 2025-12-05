const express = require('express');
const router = express.Router();
const Group = require('../models/Group');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');

// Get savings
router.get('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const group = await Group.findById(groupId)
      .populate('members.userId', 'name phone');

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found.',
      });
    }

    // Check membership
    const isMember = group.members.some(
      m => m.userId._id.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );
    if (!isMember && req.user.role !== 'ADMIN' && req.user.role !== 'FIELD_OFFICER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    // Format member savings
    const memberSavings = group.members
      .filter(m => m.status === 'ACTIVE')
      .map(m => {
        const userId = m.userId._id || m.userId;
        return {
          memberId: userId,
          name: m.userId.name || 'Unknown',
          phone: m.userId.phone || '',
          savings: group.memberSavingsBalance.get(userId.toString()) || 0,
        };
      });

    res.json({
      success: true,
      memberSavings,
      groupTotalSavings: group.groupTotalSavings || 0,
    });
  } catch (error) {
    console.error('Get savings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch savings.',
    });
  }
});

// Add savings
router.post('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { memberId, amount, date } = req.body;

    if (!memberId || !amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Member ID and valid amount are required.',
      });
    }

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found.',
      });
    }

    // Check permissions (Treasurer or President)
    const membership = group.members.find(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );
    if (!membership || (membership.role !== 'TREASURER' && membership.role !== 'PRESIDENT')) {
      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'Only Treasurer or President can add savings.',
        });
      }
    }

    // Create savings transaction
    const transaction = await Transaction.create({
      groupId,
      type: 'SAVINGS',
      amount,
      date: date ? new Date(date) : new Date(),
      memberId,
      createdBy: req.user._id,
    });

    // Update savings balance
    const currentSavings = group.memberSavingsBalance.get(memberId.toString()) || 0;
    group.memberSavingsBalance.set(memberId.toString(), currentSavings + amount);
    group.groupTotalSavings = (group.groupTotalSavings || 0) + amount;
    group.cashInHand = (group.cashInHand || 0) + amount;
    await group.save();

    res.json({
      success: true,
      memberSavings: group.memberSavingsBalance.get(memberId.toString()),
      groupTotalSavings: group.groupTotalSavings,
    });
  } catch (error) {
    console.error('Add savings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add savings.',
    });
  }
});

module.exports = router;

