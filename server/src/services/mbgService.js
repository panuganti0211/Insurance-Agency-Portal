const MBGNorm = require('../models/MBGNorm');
const LmRecord = require('../models/LmRecord');
const Business = require('../models/Business');

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const DEFAULT_MBG_NORM = {
  minPolicies: 2,
  minPremiumPerPolicy: 20000,
  minProtectionPolicies: 1,
  minProtectionPremium: 10000,
  qualificationOperator: 'OR',
  isActive: true,
};

function roundValue(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function getCurrentFinancialYearIst(date = new Date()) {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth();
  const startYear = month >= 3 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

function isValidFinancialYearFormat(fy) {
  if (typeof fy !== 'string') {
    return false;
  }
  const match = /^(\d{4})-(\d{4})$/.exec(fy.trim());
  if (!match) {
    return false;
  }
  return Number(match[2]) === Number(match[1]) + 1;
}

function getFinancialYearBoundsIst(requestedFy) {
  const financialYear = isValidFinancialYearFormat(requestedFy)
    ? requestedFy.trim()
    : getCurrentFinancialYearIst();
  const [startYear, endYear] = financialYear.split('-').map(Number);

  return {
    financialYear,
    startDate: new Date(`${startYear}-04-01T00:00:00.000+05:30`),
    endDate: new Date(`${endYear}-03-31T23:59:59.999+05:30`),
  };
}

/**
 * Ensures default MBG norms exist for the given manager and financial year without overwriting customized values.
 */
async function ensureMbgNormForUserFy(userId, requestedFy) {
  const financialYear = isValidFinancialYearFormat(requestedFy)
    ? requestedFy.trim()
    : getCurrentFinancialYearIst();

  const existing = await MBGNorm.findOne({ userId, financialYear }).lean();
  if (existing) {
    return existing;
  }

  try {
    const created = await MBGNorm.findOneAndUpdate(
      { userId, financialYear },
      {
        $setOnInsert: {
          userId,
          financialYear,
          ...DEFAULT_MBG_NORM,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    return created;
  } catch (err) {
    if (err && err.code === 11000) {
      return MBGNorm.findOne({ userId, financialYear }).lean();
    }
    throw err;
  }
}

function formatMethodLabel(method, norms) {
  if (method === 'BOTH') {
    return 'Qualified through both conditions';
  }
  if (method === 'TWO_POLICIES') {
    return `Qualified through ${norms.minPolicies} eligible policies`;
  }
  if (method === 'PROTECTION') {
    return 'Qualified through Protection policy';
  }
  return 'Not Qualified';
}

/**
 * Evaluates MBG qualification for a single LM given their financial year businesses and MBG norm thresholds.
 * Each distinct Business document is counted once per condition.
 */
function evaluateLmMbgQualification(lm, businesses = [], rawNorms = DEFAULT_MBG_NORM) {
  const norms = {
    minPolicies: Number(rawNorms?.minPolicies) || DEFAULT_MBG_NORM.minPolicies,
    minPremiumPerPolicy:
      Number(rawNorms?.minPremiumPerPolicy) ||
      DEFAULT_MBG_NORM.minPremiumPerPolicy,
    minProtectionPolicies:
      Number(rawNorms?.minProtectionPolicies) ||
      DEFAULT_MBG_NORM.minProtectionPolicies,
    minProtectionPremium:
      Number(rawNorms?.minProtectionPremium) ||
      DEFAULT_MBG_NORM.minProtectionPremium,
    qualificationOperator:
      rawNorms?.qualificationOperator === 'AND' ? 'AND' : 'OR',
  };

  // Deduplicate distinct business policies by _id when present
  const seenIds = new Set();
  const uniqueBusinesses = [];
  for (let i = 0; i < businesses.length; i += 1) {
    const biz = businesses[i];
    if (!biz) continue;
    const key = biz._id ? biz._id.toString() : `idx-${i}`;
    if (seenIds.has(key)) continue;
    seenIds.add(key);
    uniqueBusinesses.push(biz);
  }

  const eligiblePolicies = uniqueBusinesses.filter(
    (business) => Number(business.premium) >= norms.minPremiumPerPolicy
  );

  const eligibleProtectionPolicies = uniqueBusinesses.filter(
    (business) =>
      business.policyType === 'Protection' &&
      Number(business.premium) >= norms.minProtectionPremium
  );

  const condition1 = eligiblePolicies.length >= norms.minPolicies;
  const condition2 =
    eligibleProtectionPolicies.length >= norms.minProtectionPolicies;

  const isMBGQualified =
    norms.qualificationOperator === 'AND'
      ? condition1 && condition2
      : condition1 || condition2;

  let qualificationMethod = 'NONE';
  if (isMBGQualified) {
    if (condition1 && condition2) {
      qualificationMethod = 'BOTH';
    } else if (condition1) {
      qualificationMethod = 'TWO_POLICIES';
    } else if (condition2) {
      qualificationMethod = 'PROTECTION';
    }
  }

  const totalNop = uniqueBusinesses.length;
  const totalPremium = roundValue(
    uniqueBusinesses.reduce((sum, b) => sum + (Number(b.premium) || 0), 0)
  );

  const eligiblePoliciesCount = eligiblePolicies.length;
  const eligibleProtectionPoliciesCount = eligibleProtectionPolicies.length;
  const remainingEligiblePolicies = Math.max(
    0,
    norms.minPolicies - eligiblePoliciesCount
  );
  const remainingProtectionPolicies = Math.max(
    0,
    norms.minProtectionPolicies - eligibleProtectionPoliciesCount
  );

  const hasBusiness = totalNop > 0;
  const status = isMBGQualified ? 'MBG Qualified' : 'Not Qualified';
  const subStatus = isMBGQualified
    ? 'Qualified'
    : hasBusiness
      ? 'Pending'
      : 'No Business';
  const statusFilterKey = isMBGQualified
    ? 'qualified'
    : hasBusiness
      ? 'pending'
      : 'no_business';

  const eligibleIds = new Set(
    eligiblePolicies.map((b, idx) => (b._id ? b._id.toString() : `c1-${idx}`))
  );
  const eligibleProtIds = new Set(
    eligibleProtectionPolicies.map((b, idx) =>
      b._id ? b._id.toString() : `c2-${idx}`
    )
  );

  const eligibleBusinessRecords = uniqueBusinesses
    .filter((b, idx) => {
      const id1 = b._id ? b._id.toString() : `c1-${idx}`;
      const id2 = b._id ? b._id.toString() : `c2-${idx}`;
      return eligibleIds.has(id1) || eligibleProtIds.has(id2);
    })
    .map((b) => ({
      _id: b._id,
      policyName: b.policyName || b.policyNumber || '',
      policyType: b.policyType,
      customerName: b.customerName,
      premium: Number(b.premium) || 0,
      businessDate: b.businessDate || b.createdAt,
      qualifiesAnyPolicy: Number(b.premium) >= norms.minPremiumPerPolicy,
      qualifiesProtection:
        b.policyType === 'Protection' &&
        Number(b.premium) >= norms.minProtectionPremium,
    }));

  return {
    lmId: lm._id,
    iaCode: lm.iaCode,
    name: lm.name,
    mobileNumber: lm.mobileNumber || '',
    totalNop,
    totalPremium,
    eligiblePoliciesCount,
    eligibleProtectionPoliciesCount,
    remainingEligiblePolicies,
    remainingProtectionPolicies,
    condition1Satisfied: condition1,
    condition2Satisfied: condition2,
    isMBGQualified,
    status,
    subStatus,
    statusFilterKey,
    qualificationMethod,
    qualificationMethodLabel: formatMethodLabel(qualificationMethod, norms),
    eligibleBusinesses: eligibleBusinessRecords,
  };
}

function buildMbgAgencyResult(lms, businesses, norms, financialYear) {
  const byLm = new Map();
  for (const lm of lms) {
    byLm.set(lm._id.toString(), []);
  }

  for (const biz of businesses) {
    const key = biz.lmId ? biz.lmId.toString() : '';
    if (byLm.has(key)) {
      byLm.get(key).push(biz);
    }
  }

  let qualifiedLMs = 0;
  let pendingLMs = 0;
  let noBusinessLMs = 0;

  const items = lms.map((lm) => {
    const evalResult = evaluateLmMbgQualification(
      lm,
      byLm.get(lm._id.toString()) || [],
      norms
    );

    if (evalResult.isMBGQualified) {
      qualifiedLMs += 1;
    } else if (evalResult.totalNop > 0) {
      pendingLMs += 1;
    } else {
      noBusinessLMs += 1;
    }

    return {
      financialYear,
      ...evalResult,
    };
  });

  // Sort qualified first, then by eligible policies / total premium / name
  items.sort((a, b) => {
    if (a.isMBGQualified !== b.isMBGQualified) {
      return a.isMBGQualified ? -1 : 1;
    }
    if (b.eligiblePoliciesCount !== a.eligiblePoliciesCount) {
      return b.eligiblePoliciesCount - a.eligiblePoliciesCount;
    }
    if (b.totalPremium !== a.totalPremium) {
      return b.totalPremium - a.totalPremium;
    }
    return a.name.localeCompare(b.name);
  });

  const totalLMs = lms.length;
  const notQualifiedLMs = pendingLMs + noBusinessLMs;
  const qualificationPercentage =
    totalLMs > 0 ? roundValue((qualifiedLMs / totalLMs) * 100) : 0;

  return {
    financialYear,
    norms: {
      _id: norms._id,
      financialYear,
      minPolicies: norms.minPolicies,
      minPremiumPerPolicy: norms.minPremiumPerPolicy,
      minProtectionPolicies: norms.minProtectionPolicies,
      minProtectionPremium: norms.minProtectionPremium,
      qualificationOperator: norms.qualificationOperator,
      isActive: norms.isActive !== false,
    },
    summary: {
      financialYear,
      totalLMs,
      qualifiedLMs,
      notQualifiedLMs,
      pendingLMs,
      noBusinessLMs,
      qualificationPercentage,
    },
    items,
  };
}

function filterMbgItems(items, { search = '', status = 'all' } = {}) {
  const q = String(search || '').trim().toLowerCase();
  const statusKey = String(status || 'all').trim().toLowerCase();

  return items.filter((item) => {
    if (statusKey === 'qualified' && !item.isMBGQualified) {
      return false;
    }
    if (statusKey === 'not_qualified' && item.isMBGQualified) {
      return false;
    }
    if (statusKey === 'pending' && item.statusFilterKey !== 'pending') {
      return false;
    }
    if (statusKey === 'no_business' && item.statusFilterKey !== 'no_business') {
      return false;
    }
    if (!q) {
      return true;
    }
    return (
      String(item.name || '').toLowerCase().includes(q) ||
      String(item.iaCode || '').toLowerCase().includes(q)
    );
  });
}

async function getAgencyMbgData(userId, requestedFy, filters = {}) {
  const { financialYear, startDate, endDate } =
    getFinancialYearBoundsIst(requestedFy);

  const [norms, lms, businesses] = await Promise.all([
    ensureMbgNormForUserFy(userId, financialYear),
    LmRecord.find({ userId }).sort({ name: 1 }).lean(),
    Business.find({
      userId,
      businessDate: { $gte: startDate, $lte: endDate },
    })
      .sort({ businessDate: -1, createdAt: -1 })
      .lean(),
  ]);

  const fullResult = buildMbgAgencyResult(lms, businesses, norms, financialYear);
  const filteredItems = filterMbgItems(fullResult.items, filters);

  return {
    financialYear,
    norms: fullResult.norms,
    summary: fullResult.summary,
    qualifiedPreview: fullResult.items
      .filter((row) => row.isMBGQualified)
      .slice(0, 5),
    items: filteredItems,
  };
}

async function getLmMbgData(userId, lmId, requestedFy) {
  const lm = await LmRecord.findOne({ _id: lmId, userId }).lean();
  if (!lm) {
    return null;
  }

  const { financialYear, startDate, endDate } =
    getFinancialYearBoundsIst(requestedFy);

  const [norms, businesses] = await Promise.all([
    ensureMbgNormForUserFy(userId, financialYear),
    Business.find({
      userId,
      lmId: lm._id,
      businessDate: { $gte: startDate, $lte: endDate },
    })
      .sort({ businessDate: -1, createdAt: -1 })
      .lean(),
  ]);

  const evalResult = evaluateLmMbgQualification(lm, businesses, norms);

  return {
    financialYear,
    norms: {
      _id: norms._id,
      financialYear,
      minPolicies: norms.minPolicies,
      minPremiumPerPolicy: norms.minPremiumPerPolicy,
      minProtectionPolicies: norms.minProtectionPolicies,
      minProtectionPremium: norms.minProtectionPremium,
      qualificationOperator: norms.qualificationOperator,
      isActive: norms.isActive !== false,
    },
    item: {
      financialYear,
      ...evalResult,
    },
  };
}

module.exports = {
  DEFAULT_MBG_NORM,
  ensureMbgNormForUserFy,
  evaluateLmMbgQualification,
  buildMbgAgencyResult,
  filterMbgItems,
  getAgencyMbgData,
  getLmMbgData,
};
