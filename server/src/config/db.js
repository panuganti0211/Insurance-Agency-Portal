const mongoose = require('mongoose');

/**
 * Connect to MongoDB using Mongoose.
 * @param {string} mongoUri
 */
async function connectDB(mongoUri) {
  if (!mongoUri) {
    throw new Error('MONGO_URI is required in environment variables');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(mongoUri);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
}

module.exports = connectDB;
