require('dotenv').config({
  path: require('node:path').resolve(__dirname, '../../.env'),
});

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Business = require('../models/Business');
const PolicyMaster = require('../models/PolicyMaster');
const { calculateCommissionAmount } = require('../utils/commission');

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/vishnu_mern';

const PREFIX_TO_POLICY_NAME = {
  '3Q': 'Smart Scholar Plus',
  '3G': 'Smart Platina Supreme',
  '4E': 'Smart Platina Advantage',
  '3W': 'Smart Swadhan Neo',
  '3M': 'Smart Fortune Builder',
  '2P': 'Smart Samriddhi',
  '3Y': 'Smart Platina Young Achiever',
};

const DEFAULT_BACKUP_DIR = path.join(
  os.tmpdir(),
  'vishnu_agency_backups'
);

function roundTotal(val) {
  return Math.round(Number(val || 0) * 100) / 100;
}

/**
 * Exports a JSON backup of vishnu_businesses and vishnu_policy_masters outside the repo.
 * @param {string} [backupDir]
 */
async function createBusinessesBackup(backupDir = DEFAULT_BACKUP_DIR) {
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `vishnu_businesses_backup_${stamp}.json`);

  const [businesses, policyMasters] = await Promise.all([
    Business.find({}).lean(),
    PolicyMaster.find({}).lean(),
  ]);

  const payload = {
    createdAt: new Date().toISOString(),
    businessCount: businesses.length,
    policyMasterCount: policyMasters.length,
    businesses,
    policyMasters,
  };

  fs.writeFileSync(backupPath, JSON.stringify(payload, null, 2), 'utf8');
  return { backupPath, businessCount: businesses.length };
}

/**
 * Runs a dry-run or live migration of vishnu_businesses against PolicyMaster.
 * Never creates duplicates, never deletes records, and never overwrites completed records.
 */
async function migrateBusinessesPolicyMaster({ apply = false } = {}) {
  const [businesses, policyMasters] = await Promise.all([
    Business.find({}).lean(),
    PolicyMaster.find({}).lean(),
  ]);

  const masterByName = new Map(
    policyMasters.map((pm) => [pm.policyName, pm])
  );

  const beforeCount = businesses.length;
  const beforeTotalPremium = roundTotal(
    businesses.reduce((sum, b) => sum + (Number(b.premium) || 0), 0)
  );

  const report = {
    mode: apply ? 'APPLY' : 'DRY_RUN',
    beforeCount,
    beforeTotalPremium,
    migratedCount: 0,
    alreadyMigratedCount: 0,
    unrecognizedRecords: [],
    policyTypeMismatches: [],
    missingPolicyMasters: [],
    afterCount: beforeCount,
    afterTotalPremium: beforeTotalPremium,
  };

  for (const biz of businesses) {
    const alreadyComplete =
      Boolean(biz.policyId) &&
      Boolean(biz.policyName) &&
      Number.isFinite(Number(biz.commissionPercentage)) &&
      Number.isFinite(Number(biz.commissionAmount));

    if (alreadyComplete) {
      report.alreadyMigratedCount += 1;
      continue;
    }

    const rawPolicyNumber = String(biz.policyNumber || '').trim().toUpperCase();
    const prefix = rawPolicyNumber.slice(0, 2);
    const mappedPolicyName = PREFIX_TO_POLICY_NAME[prefix];

    if (!mappedPolicyName) {
      report.unrecognizedRecords.push({
        businessId: biz._id.toString(),
        prefix: prefix || '(empty)',
        existingPolicyType: biz.policyType,
        premium: biz.premium,
      });
      continue;
    }

    const master = masterByName.get(mappedPolicyName);
    if (!master) {
      report.missingPolicyMasters.push({
        businessId: biz._id.toString(),
        prefix,
        mappedPolicyName,
      });
      continue;
    }

    if (biz.policyType !== master.policyType) {
      report.policyTypeMismatches.push({
        businessId: biz._id.toString(),
        prefix,
        policyName: master.policyName,
        preservedExistingPolicyType: biz.policyType,
        policyMasterType: master.policyType,
      });
    }

    const commissionPercentage = master.commissionPercentage;
    const commissionAmount = calculateCommissionAmount(
      biz.premium,
      commissionPercentage
    );

    if (apply) {
      await Business.updateOne(
        { _id: biz._id },
        {
          $set: {
            policyId: master._id,
            policyName: master.policyName,
            commissionPercentage,
            commissionAmount,
            // Preserve existing policyType as required when mismatch occurs
            policyType: biz.policyType,
          },
        }
      );
    }

    report.migratedCount += 1;
  }

  if (apply) {
    const postBusinesses = await Business.find({}).select('premium').lean();
    report.afterCount = postBusinesses.length;
    report.afterTotalPremium = roundTotal(
      postBusinesses.reduce((sum, b) => sum + (Number(b.premium) || 0), 0)
    );
  }

  return report;
}

if (require.main === module) {
  const args = new Set(process.argv.slice(2));
  const apply = args.has('--apply');
  const skipBackup = args.has('--no-backup');

  (async () => {
    await connectDB(MONGO_URI);
    try {
      let backupInfo = null;
      if (apply && !skipBackup) {
        backupInfo = await createBusinessesBackup();
      }
      const summary = await migrateBusinessesPolicyMaster({ apply });
      console.log(
        JSON.stringify(
          {
            ...(backupInfo ? { backup: backupInfo } : {}),
            ...summary,
          },
          null,
          2
        )
      );
    } finally {
      await mongoose.disconnect();
    }
  })().catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}

module.exports = {
  PREFIX_TO_POLICY_NAME,
  createBusinessesBackup,
  migrateBusinessesPolicyMaster,
};
