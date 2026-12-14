const mongoose = require('mongoose');

const clubNormSchema = new mongoose.Schema(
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
    clubName: {
      type: String,
      required: true,
      trim: true,
    },
    nbTarget: {
      type: Number,
      required: true,
      min: 0,
    },
    protectionTarget: {
      type: Number,
      required: true,
      min: 0,
    },
    minNops: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { timestamps: true, collection: 'vishnu_club_norms' }
);

clubNormSchema.index({ userId: 1, financialYear: 1, nbTarget: 1 });

module.exports = mongoose.model('ClubNorm', clubNormSchema);
