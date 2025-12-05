const mongoose = require('mongoose');

const loanSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
    index: true,
  },
  memberId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  requestedAmount: {
    type: Number,
    required: true,
    min: 0,
  },
  approvedAmount: {
    type: Number,
    min: 0,
  },
  purpose: {
    type: String,
    trim: true,
  },
  tenureMonths: {
    type: Number,
    min: 1,
  },
  interestRate: {
    type: Number,
    min: 0,
    max: 100,
  },
  emiAmount: {
    type: Number,
    min: 0,
  },
  status: {
    type: String,
    enum: ['REQUESTED', 'APPROVED', 'DISBURSED', 'CLOSED', 'REJECTED'],
    default: 'REQUESTED',
  },
  disbursalDate: {
    type: Date,
  },
  documents: [{
    type: String,
  }],
  schedule: [{
    dueDate: {
      type: Date,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    paid: {
      type: Boolean,
      default: false,
    },
    paidDate: {
      type: Date,
    },
  }],
  totalPaid: {
    type: Number,
    default: 0,
  },
  remainingBalance: {
    type: Number,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

loanSchema.index({ groupId: 1, status: 1 });
loanSchema.index({ memberId: 1 });

module.exports = mongoose.model('Loan', loanSchema);

