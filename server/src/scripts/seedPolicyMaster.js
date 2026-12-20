require('dotenv').config({
  path: require('node:path').resolve(__dirname, '../../.env'),
});

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const PolicyMaster = require('../models/PolicyMaster');
const { DEFAULT_POLICIES } = require('../data/defaultPolicies');

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/vishnu_mern';

/**
 * Seeds the 21 confirmed policies idempotently without overwriting existing commission rates.
 */
async function seedPolicyMaster() {
  await PolicyMaster.syncIndexes();

  let inserted = 0;
  let alreadyExisted = 0;

  for (const policy of DEFAULT_POLICIES) {
    const result = await PolicyMaster.updateOne(
      { policyName: policy.policyName },
      {
        $setOnInsert: {
          policyName: policy.policyName,
          policyType: policy.policyType,
          commissionPercentage: policy.commissionPercentage,
          isActive: true,
        },
      },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      inserted += 1;
    } else {
      alreadyExisted += 1;
    }
  }

  const totalCount = await PolicyMaster.countDocuments();
  return { inserted, alreadyExisted, totalCount };
}

if (require.main === module) {
  (async () => {
    await connectDB(MONGO_URI);
    try {
      const summary = await seedPolicyMaster();
      console.log('Policy Master seed complete:', JSON.stringify(summary));
    } finally {
      await mongoose.disconnect();
    }
  })().catch((err) => {
    console.error('Policy Master seed failed:', err);
    process.exit(1);
  });
}

module.exports = { seedPolicyMaster };
