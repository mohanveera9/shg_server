const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  groupCode: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
  },
  village: {
    type: String,
    trim: true,
  },
  block: {
    type: String,
    trim: true,
  },
  district: {
    type: String,
    trim: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  members: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['MEMBER', 'TREASURER', 'PRESIDENT'],
      default: 'MEMBER',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'PENDING'],
      default: 'ACTIVE',
    },
  }],
  researchConsent: {
    type: Boolean,
    default: false,
  },
  memberSavingsBalance: {
    type: Map,
    of: Number,
    default: {},
  },
  groupTotalSavings: {
    type: Number,
    default: 0,
  },
  cashInHand: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Group', groupSchema);

