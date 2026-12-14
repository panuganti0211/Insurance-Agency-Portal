const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    googleId: {
      type: String,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      default: '',
      select: false,
    },
    resetPasswordTokenHash: {
      type: String,
      default: '',
      select: false,
    },
    resetPasswordExpiresAt: {
      type: Date,
      default: null,
    },
    avatar: {
      type: String,
      default: '',
    },
    defaultLmsSeeded: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true, collection: 'vishnu_users' }
);

userSchema.index(
  { googleId: 1 },
  {
    unique: true,
    partialFilterExpression: { googleId: { $type: 'string' } },
  }
);

module.exports = mongoose.model('User', userSchema);
