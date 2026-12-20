const mongoose = require('mongoose');

const POLICY_TYPES = ['ULIP', 'Non Par', 'Par', 'Protection'];

const policyMasterSchema = new mongoose.Schema(
  {
    policyName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    policyType: {
      type: String,
      required: true,
      enum: POLICY_TYPES,
    },
    commissionPercentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true, collection: 'vishnu_policy_masters' }
);

policyMasterSchema.index({ isActive: 1, policyName: 1 });

module.exports = mongoose.model('PolicyMaster', policyMasterSchema);
module.exports.POLICY_TYPES = POLICY_TYPES;
