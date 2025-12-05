const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
    index: true,
  },
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
  },
  buyerContact: {
    type: String,
    trim: true,
  },
  status: {
    type: String,
    enum: ['PENDING', 'ACCEPTED', 'PACKED', 'DISPATCHED', 'DELIVERED', 'CANCELLED'],
    default: 'PENDING',
  },
  paymentStatus: {
    type: String,
    enum: ['PENDING', 'PAID'],
    default: 'PENDING',
  },
  paymentMethod: {
    type: String,
    enum: ['DUMMY_UPI', 'CASH_ON_DELIVERY'],
  },
  paymentReference: {
    type: String,
    trim: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

orderSchema.index({ groupId: 1, status: 1 });
orderSchema.index({ groupId: 1, createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);

