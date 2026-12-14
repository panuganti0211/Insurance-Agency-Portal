const mongoose = require('mongoose');

const POLICY_TYPES = ['Non Par', 'Par', 'ULIP', 'Protection'];

const businessSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    lmId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LmRecord',
      required: true,
    },
    policyType: {
      type: String,
      enum: POLICY_TYPES,
      required: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    policyNumber: {
      type: String,
      required: true,
      trim: true,
    },
    mobileNumber: {
      type: String,
      default: '',
      trim: true,
    },
    premium: {
      type: Number,
      required: true,
      min: 0,
    },
    businessDate: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true, collection: 'vishnu_businesses' }
);

businessSchema.index({ userId: 1, businessDate: -1 });
businessSchema.index({ userId: 1, lmId: 1, businessDate: -1 });

module.exports = mongoose.model('Business', businessSchema);
module.exports.POLICY_TYPES = POLICY_TYPES;
