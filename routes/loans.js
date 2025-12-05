const express = require('express');
const router = express.Router();
const Loan = require('../models/Loan');
const LoanRepayment = require('../models/LoanRepayment');
const Group = require('../models/Group');
const Transaction = require('../models/Transaction');
const auth = require('../middleware/auth');
const { calculateEMI, generateEMISchedule } = require('../utils/helpers');

// Request loan
router.post('/:groupId/request', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { requestedAmount, purpose, tenureMonths, documents } = req.body;

    if (!requestedAmount || requestedAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid requested amount is required.',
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
    const isMember = group.members.some(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );
    if (!isMember) {
      return res.status(403).json({
        success: false,
        message: 'You must be a group member to request a loan.',
      });
    }

    const loan = await Loan.create({
      groupId,
      memberId: req.user._id,
      requestedAmount,
      purpose,
      tenureMonths: tenureMonths || 12,
      documents: documents || [],
      status: 'REQUESTED',
    });

    res.json({
      success: true,
      loan: {
        id: loan._id,
        status: loan.status,
        requestedAmount: loan.requestedAmount,
      },
    });
  } catch (error) {
    console.error('Request loan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to request loan.',
    });
  }
});

// Approve loan
router.put('/:loanId/approve', auth, async (req, res) => {
  try {
    const { loanId } = req.params;
    const { approvedAmount, interestRate, tenureMonths, notes } = req.body;

    const loan = await Loan.findById(loanId).populate('groupId');
    if (!loan) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found.',
      });
    }

    const group = loan.groupId;
    const membership = group.members.find(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );

    // Check permissions (Treasurer or President)
    if (!membership || (membership.role !== 'TREASURER' && membership.role !== 'PRESIDENT')) {
      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'Only Treasurer or President can approve loans.',
        });
      }
    }

    const amount = approvedAmount || loan.requestedAmount;
    const rate = interestRate || 12;
    const tenure = tenureMonths || loan.tenureMonths || 12;

    const emiAmount = calculateEMI(amount, rate, tenure);
    const schedule = generateEMISchedule(amount, rate, tenure, new Date());

    loan.approvedAmount = amount;
    loan.interestRate = rate;
    loan.tenureMonths = tenure;
    loan.emiAmount = emiAmount;
    loan.schedule = schedule;
    loan.status = 'APPROVED';
    loan.remainingBalance = amount;
    await loan.save();

    res.json({
      success: true,
      loan: {
        id: loan._id,
        status: loan.status,
        approvedAmount: loan.approvedAmount,
        emiAmount: loan.emiAmount,
        schedule: loan.schedule,
      },
    });
  } catch (error) {
    console.error('Approve loan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve loan.',
    });
  }
});

// Disburse loan
router.put('/:loanId/disburse', auth, async (req, res) => {
  try {
    const { loanId } = req.params;
    const { disbursalDate, paymentMethod, paymentReference } = req.body;

    const loan = await Loan.findById(loanId).populate('groupId');
    if (!loan) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found.',
      });
    }

    if (loan.status !== 'APPROVED') {
      return res.status(400).json({
        success: false,
        message: 'Loan must be approved before disbursal.',
      });
    }

    const group = loan.groupId;
    const membership = group.members.find(
      m => m.userId.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );

    // Check permissions (Treasurer)
    if (!membership || membership.role !== 'TREASURER') {
      if (req.user.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          message: 'Only Treasurer can disburse loans.',
        });
      }
    }

    // Check if group has sufficient cash
    if (group.cashInHand < loan.approvedAmount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient cash in hand.',
      });
    }

    loan.disbursalDate = disbursalDate ? new Date(disbursalDate) : new Date();
    loan.status = 'DISBURSED';

    // Update schedule start date
    const startDate = loan.disbursalDate;
    loan.schedule = generateEMISchedule(
      loan.approvedAmount,
      loan.interestRate,
      loan.tenureMonths,
      startDate
    );

    await loan.save();

    // Create disbursal transaction
    await Transaction.create({
      groupId: group._id,
      type: 'LOAN_DISBURSAL',
      amount: loan.approvedAmount,
      date: loan.disbursalDate,
      memberId: loan.memberId,
      notes: `Loan disbursal - ${paymentMethod || 'CASH'}`,
      createdBy: req.user._id,
    });

    // Update group cash
    group.cashInHand = group.cashInHand - loan.approvedAmount;
    await group.save();

    res.json({
      success: true,
      loan: {
        id: loan._id,
        status: loan.status,
        disbursalDate: loan.disbursalDate,
      },
    });
  } catch (error) {
    console.error('Disburse loan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disburse loan.',
    });
  }
});

// Repay loan
router.post('/:loanId/repay', auth, async (req, res) => {
  try {
    const { loanId } = req.params;
    const { amount, paymentMethod, paymentDate } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid payment amount is required.',
      });
    }

    const loan = await Loan.findById(loanId).populate('groupId');
    if (!loan) {
      return res.status(404).json({
        success: false,
        message: 'Loan not found.',
      });
    }

    if (loan.status !== 'DISBURSED') {
      return res.status(400).json({
        success: false,
        message: 'Loan must be disbursed before repayment.',
      });
    }

    // Check if user is the borrower
    if (loan.memberId.toString() !== req.user._id.toString() && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'You can only repay your own loans.',
      });
    }

    // Create repayment record
    const repayment = await LoanRepayment.create({
      loanId: loan._id,
      amount,
      paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
      paymentMethod: paymentMethod || 'DUMMY_UPI',
      paymentReference: `DUMMY_${Date.now()}`,
    });

    // Update loan schedule
    let remainingAmount = amount;
    for (const emi of loan.schedule) {
      if (!emi.paid && remainingAmount > 0) {
        const payment = Math.min(emi.amount, remainingAmount);
        emi.paid = true;
        emi.paidDate = repayment.paymentDate;
        remainingAmount -= payment;
      }
    }

    loan.totalPaid = (loan.totalPaid || 0) + amount;
    loan.remainingBalance = Math.max(0, (loan.remainingBalance || loan.approvedAmount) - amount);

    // Check if loan is fully paid
    if (loan.remainingBalance <= 0) {
      loan.status = 'CLOSED';
    }

    await loan.save();

    // Create repayment transaction
    await Transaction.create({
      groupId: loan.groupId._id,
      type: 'LOAN_REPAYMENT',
      amount,
      date: repayment.paymentDate,
      memberId: loan.memberId,
      notes: `Loan repayment - ${repayment.paymentMethod}`,
      createdBy: req.user._id,
    });

    // Update group cash
    const group = loan.groupId;
    group.cashInHand = (group.cashInHand || 0) + amount;
    await group.save();

    res.json({
      success: true,
      repayment: {
        id: repayment._id,
        amount: repayment.amount,
        remainingBalance: loan.remainingBalance,
      },
    });
  } catch (error) {
    console.error('Repay loan error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process repayment.',
    });
  }
});

// Get loans
router.get('/:groupId', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const { status, memberId } = req.query;

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found.',
      });
    }

    const query = { groupId };
    if (status) {
      query.status = status;
    }
    if (memberId) {
      query.memberId = memberId;
    }

    const loans = await Loan.find(query)
      .populate('memberId', 'name phone')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      loans,
    });
  } catch (error) {
    console.error('Get loans error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch loans.',
    });
  }
});

// Get my loans
router.get('/:groupId/my-loans', auth, async (req, res) => {
  try {
    const { groupId } = req.params;
    const loans = await Loan.find({
      groupId,
      memberId: req.user._id,
    }).sort({ createdAt: -1 });

    res.json({
      success: true,
      loans,
    });
  } catch (error) {
    console.error('Get my loans error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch loans.',
    });
  }
});

module.exports = router;

