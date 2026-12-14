const mongoose = require('mongoose');

const lmRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    iaCode: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    mobileNumber: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true, collection: 'vishnu_lms' }
);

module.exports = mongoose.model('LmRecord', lmRecordSchema);
