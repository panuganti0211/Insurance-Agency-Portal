const mongoose = require('mongoose');

const QUALIFICATION_OPERATORS = ['OR', 'AND'];

const mbgNormSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    financialYear: {
      type: String,
      required: true,
      trim: true,
    },
    minPolicies: {
      type: Number,
      required: true,
      default: 2,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Minimum policies must be a positive whole number',
      },
    },
    minPremiumPerPolicy: {
      type: Number,
      required: true,
      default: 20000,
      validate: {
        validator: (val) => Number.isFinite(val) && val > 0,
        message: 'Minimum premium per policy must be greater than zero',
      },
    },
    minProtectionPolicies: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'Minimum Protection policies must be a positive whole number',
      },
    },
    minProtectionPremium: {
      type: Number,
      required: true,
      default: 10000,
      validate: {
        validator: (val) => Number.isFinite(val) && val > 0,
        message: 'Minimum Protection premium must be greater than zero',
      },
    },
    qualificationOperator: {
      type: String,
      enum: QUALIFICATION_OPERATORS,
      default: 'OR',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, collection: 'vishnu_mbg_norms' }
);

mbgNormSchema.index({ userId: 1, financialYear: 1 }, { unique: true });

module.exports = mongoose.model('MBGNorm', mbgNormSchema);
module.exports.QUALIFICATION_OPERATORS = QUALIFICATION_OPERATORS;
