const LmRecord = require('../models/LmRecord');
const Business = require('../models/Business');
const ClubNorm = require('../models/ClubNorm');
const {
  ensureMbgNormForUserFy,
  buildMbgAgencyResult,
  evaluateLmMbgQualification,
} = require('./mbgService');

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const MONTH_FULL_NAMES = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
];
const POLICY_TYPES = ['ULIP', 'Non Par', 'Par', 'Protection'];

function roundAmount(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function getIstParts(date = new Date()) {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(), // 0-indexed
    day: shifted.getUTCDate(),
  };
}

function getReportingEndCutoff(fyStart, fyEnd, now = new Date()) {
  if (now < fyStart) {
    return now;
  }
  if (now > fyEnd) {
    return fyEnd;
  }
  const { year, month, day } = getIstParts(now);
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const endOfTodayIst = new Date(`${year}-${mm}-${dd}T23:59:59.999+05:30`);
  return endOfTodayIst < fyEnd ? endOfTodayIst : fyEnd;
}

function getCurrentFinancialYear(date = new Date()) {
  const { year, month } = getIstParts(date);
  const startYear = month >= 3 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

function isValidFinancialYear(fy) {
  if (typeof fy !== 'string') {
    return false;
  }
  const match = /^(\d{4})-(\d{4})$/.exec(fy.trim());
  if (!match) {
    return false;
  }
  return Number(match[2]) === Number(match[1]) + 1;
}

function getFinancialYearRange(financialYear) {
  const fy =
    financialYear && isValidFinancialYear(financialYear)
      ? financialYear.trim()
      : getCurrentFinancialYear();

  const [startYear, endYear] = fy.split('-').map(Number);
  const startDate = new Date(`${startYear}-04-01T00:00:00.000+05:30`);
  const endDate = new Date(`${endYear}-03-31T23:59:59.999+05:30`);

  const months = [];
  for (let i = 0; i < 12; i += 1) {
    const monthIndex = (3 + i) % 12; // Apr (3) .. Mar (2)
    const yr = monthIndex >= 3 ? startYear : endYear;
    const key = `${yr}-${String(monthIndex + 1).padStart(2, '0')}`;
    months.push({
      key,
      label: `${MONTH_NAMES[monthIndex]} ${String(yr).slice(-2)}`,
      shortLabel: MONTH_NAMES[monthIndex],
      premium: 0,
      nop: 0,
      protection: 0,
      ulip: 0,
      par: 0,
      nonPar: 0,
    });
  }

  return { financialYear: fy, startDate, endDate, months };
}

function createEmptyMetrics() {
  return {
    totalNb: 0,
    totalNop: 0,
    protectionBusiness: 0,
    ulipBusiness: 0,
    parBusiness: 0,
    nonParBusiness: 0,
    latestBusinessDate: null,
  };
}

function accumulateBusiness(metrics, biz) {
  const premium = Number(biz.premium) || 0;
  metrics.totalNb = roundAmount(metrics.totalNb + premium);
  metrics.totalNop += 1;

  if (biz.policyType === 'Protection') {
    metrics.protectionBusiness = roundAmount(
      metrics.protectionBusiness + premium
    );
  } else if (biz.policyType === 'ULIP') {
    metrics.ulipBusiness = roundAmount(metrics.ulipBusiness + premium);
  } else if (biz.policyType === 'Par') {
    metrics.parBusiness = roundAmount(metrics.parBusiness + premium);
  } else if (biz.policyType === 'Non Par') {
    metrics.nonParBusiness = roundAmount(metrics.nonParBusiness + premium);
  }

  const effectiveDate = biz.businessDate || biz.createdAt;
  if (
    effectiveDate &&
    (!metrics.latestBusinessDate ||
      new Date(effectiveDate) > new Date(metrics.latestBusinessDate))
  ) {
    metrics.latestBusinessDate = effectiveDate;
  }
}

function buildMonthlySeries(businesses, baseMonths) {
  const map = new Map(baseMonths.map((m) => [m.key, { ...m }]));

  for (const biz of businesses) {
    const effectiveDate = new Date(biz.businessDate || biz.createdAt);
    if (Number.isNaN(effectiveDate.getTime())) {
      continue;
    }
    const { year, month } = getIstParts(effectiveDate);
    const key = `${year}-${String(month + 1).padStart(2, '0')}`;
    const bucket = map.get(key);
    if (!bucket) {
      continue;
    }

    const premium = Number(biz.premium) || 0;
    bucket.premium = roundAmount(bucket.premium + premium);
    bucket.nop += 1;

    if (biz.policyType === 'Protection') {
      bucket.protection = roundAmount(bucket.protection + premium);
    } else if (biz.policyType === 'ULIP') {
      bucket.ulip = roundAmount(bucket.ulip + premium);
    } else if (biz.policyType === 'Par') {
      bucket.par = roundAmount(bucket.par + premium);
    } else if (biz.policyType === 'Non Par') {
      bucket.nonPar = roundAmount(bucket.nonPar + premium);
    }
  }

  return Array.from(map.values());
}

function buildPolicyDistribution(metrics) {
  const rows = [
    { policyType: 'ULIP', premium: metrics.ulipBusiness },
    { policyType: 'Non Par', premium: metrics.nonParBusiness },
    { policyType: 'Par', premium: metrics.parBusiness },
    { policyType: 'Protection', premium: metrics.protectionBusiness },
  ];

  const counts = {
    ULIP: 0,
    'Non Par': 0,
    Par: 0,
    Protection: 0,
  };

  return { rows, counts };
}

function computePolicyDistribution(businesses) {
  const byType = new Map(
    POLICY_TYPES.map((type) => [
      type,
      { policyType: type, count: 0, premium: 0 },
    ])
  );

  let totalPremium = 0;
  for (const biz of businesses) {
    const entry = byType.get(biz.policyType);
    if (!entry) {
      continue;
    }
    const premium = Number(biz.premium) || 0;
    entry.count += 1;
    entry.premium = roundAmount(entry.premium + premium);
    totalPremium = roundAmount(totalPremium + premium);
  }

  return Array.from(byType.values()).map((entry) => ({
    ...entry,
    percentage:
      totalPremium > 0
        ? roundAmount((entry.premium / totalPremium) * 100)
        : 0,
  }));
}

function evaluateClubs(metrics, clubNorms) {
  const sortedNorms = [...clubNorms].sort(
    (a, b) => (Number(a.nbTarget) || 0) - (Number(b.nbTarget) || 0)
  );

  const clubs = sortedNorms.map((norm) => {
    const nbTarget = Number(norm.nbTarget) || 0;
    const protectionTarget = Number(norm.protectionTarget) || 0;
    const minNops = Number(norm.minNops) || 0;

    const nbAchieved = metrics.totalNb;
    const protectionAchieved = metrics.protectionBusiness;
    const nopAchieved = metrics.totalNop;

    const remainingNb = roundAmount(Math.max(0, nbTarget - nbAchieved));
    const remainingProtection = roundAmount(
      Math.max(0, protectionTarget - protectionAchieved)
    );
    const remainingNop = Math.max(0, minNops - nopAchieved);

    const nbProgress =
      nbTarget > 0
        ? Math.min(100, roundAmount((nbAchieved / nbTarget) * 100))
        : 100;
    const protectionProgress =
      protectionTarget > 0
        ? Math.min(
            100,
            roundAmount((protectionAchieved / protectionTarget) * 100)
          )
        : 100;
    const nopProgress =
      minNops > 0
        ? Math.min(100, roundAmount((nopAchieved / minNops) * 100))
        : 100;

    const targetEligible = nbAchieved >= nbTarget && nopAchieved >= minNops;
    const qualified = targetEligible && protectionAchieved >= protectionTarget;

    return {
      _id: norm._id,
      clubName: norm.clubName,
      nbTarget,
      protectionTarget,
      minNops,
      nbAchieved,
      protectionAchieved,
      nopAchieved,
      nbProgress,
      protectionProgress,
      nopProgress,
      remainingNb,
      remainingProtection,
      remainingNop,
      targetEligible,
      qualified,
    };
  });

  const currentClub = clubs.filter((club) => club.qualified).at(-1) || null;
  const highestEligibleClub =
    clubs.filter((club) => club.targetEligible).at(-1) || null;

  let targetClub = null;
  if (!highestEligibleClub) {
    targetClub = clubs[0] || null;
  } else if (!highestEligibleClub.qualified) {
    targetClub = highestEligibleClub;
  } else {
    const index = clubs.indexOf(highestEligibleClub);
    targetClub = clubs[index + 1] || null;
  }

  const highestClubAchieved =
    clubs.length > 0 && Boolean(clubs[clubs.length - 1]?.qualified);

  return {
    clubs,
    currentClub,
    nextClub: targetClub,
    targetClub,
    highestClubAchieved,
  };
}

function computePeriodBreakdown(businesses) {
  const byType = {};
  for (const type of POLICY_TYPES) {
    byType[type] = { premium: 0, nop: 0 };
  }

  let totalNb = 0;
  let totalNop = 0;

  for (const biz of businesses) {
    const premium = Number(biz.premium) || 0;
    totalNb = roundAmount(totalNb + premium);
    totalNop += 1;

    if (byType[biz.policyType]) {
      byType[biz.policyType].premium = roundAmount(
        byType[biz.policyType].premium + premium
      );
      byType[biz.policyType].nop += 1;
    }
  }

  return {
    totalNb,
    totalNop,
    byType,
  };
}

function resolveValidIaCode(biz, lmIaCodeMap) {
  if (!biz || !biz.lmId || !lmIaCodeMap) {
    return null;
  }
  const lmKey =
    typeof biz.lmId === 'object' && biz.lmId._id
      ? biz.lmId._id.toString()
      : biz.lmId.toString();
  const iaCode = lmIaCodeMap.get(lmKey);
  if (typeof iaCode !== 'string') {
    return null;
  }
  const trimmed = iaCode.trim();
  return trimmed || null;
}

function computeEarnedMoneyStats(businesses, reportingCutoff) {
  let total = 0;
  let missingCount = 0;

  for (const biz of businesses) {
    if (biz.businessDate) {
      const bizDate = new Date(biz.businessDate);
      if (
        Number.isNaN(bizDate.getTime()) ||
        (reportingCutoff && bizDate > reportingCutoff)
      ) {
        continue;
      }
    }

    const amt = Number(biz.commissionAmount);
    const hasResolvedMapping =
      Boolean(biz.policyId) &&
      biz.commissionAmount !== null &&
      biz.commissionAmount !== undefined &&
      Number.isFinite(amt) &&
      amt >= 0;

    if (!hasResolvedMapping) {
      missingCount += 1;
      continue;
    }

    total = roundAmount(total + amt);
  }

  return {
    earnedMoney: total,
    earnedMoneyIncomplete: missingCount > 0,
    missingCommissionCount: missingCount,
  };
}

function buildMtdAndYtd(
  businesses,
  financialYear,
  months,
  requestedMonth,
  lmIaCodeMap,
  reportingCutoff
) {
  const { year: nowYear, month: nowMonth } = getIstParts(new Date());
  const currentMonthKey = `${nowYear}-${String(nowMonth + 1).padStart(2, '0')}`;
  const validKeys = new Set(months.map((m) => m.key));

  let activeMonthKey = months[months.length - 1].key;
  if (requestedMonth && validKeys.has(requestedMonth)) {
    activeMonthKey = requestedMonth;
  } else if (validKeys.has(currentMonthKey)) {
    activeMonthKey = currentMonthKey;
  }

  const activeMonthMeta =
    months.find((m) => m.key === activeMonthKey) || months[0];

  const mtdBusinesses = businesses.filter((biz) => {
    const effectiveDate = new Date(biz.businessDate || biz.createdAt);
    if (Number.isNaN(effectiveDate.getTime())) {
      return false;
    }
    const { year, month } = getIstParts(effectiveDate);
    const key = `${year}-${String(month + 1).padStart(2, '0')}`;
    return key === activeMonthKey;
  });

  // MTD Activation Count: unique valid IA codes in the selected month up to reportingCutoff
  const mtdUniqueIaCodes = new Set();
  for (const biz of mtdBusinesses) {
    if (!biz.businessDate) {
      continue;
    }
    const bizDate = new Date(biz.businessDate);
    if (
      Number.isNaN(bizDate.getTime()) ||
      (reportingCutoff && bizDate > reportingCutoff)
    ) {
      continue;
    }
    const iaCode = resolveValidIaCode(biz, lmIaCodeMap);
    if (iaCode) {
      mtdUniqueIaCodes.add(iaCode);
    }
  }

  // YTD Activation Count: sum of unique valid IA codes per (year, month) in the FY up to reportingCutoff
  const monthlyIaGroups = new Map();
  for (const biz of businesses) {
    if (!biz.businessDate) {
      continue;
    }
    const bizDate = new Date(biz.businessDate);
    if (
      Number.isNaN(bizDate.getTime()) ||
      (reportingCutoff && bizDate > reportingCutoff)
    ) {
      continue;
    }
    const iaCode = resolveValidIaCode(biz, lmIaCodeMap);
    if (!iaCode) {
      continue;
    }
    const { year, month } = getIstParts(bizDate);
    const ymKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    if (!monthlyIaGroups.has(ymKey)) {
      monthlyIaGroups.set(ymKey, new Set());
    }
    monthlyIaGroups.get(ymKey).add(iaCode);
  }

  let ytdActivationCount = 0;
  for (const iaSet of monthlyIaGroups.values()) {
    ytdActivationCount += iaSet.size;
  }

  const mtdEarnedStats = computeEarnedMoneyStats(mtdBusinesses, reportingCutoff);
  const ytdEarnedStats = computeEarnedMoneyStats(businesses, reportingCutoff);

  return {
    mtd: {
      monthKey: activeMonthKey,
      label: activeMonthMeta.label,
      activationCount: mtdUniqueIaCodes.size,
      ...mtdEarnedStats,
      ...computePeriodBreakdown(mtdBusinesses),
    },
    ytd: {
      financialYear,
      label: `FY ${financialYear.slice(0, 4)}-${financialYear.slice(-2)}`,
      activationCount: ytdActivationCount,
      ...ytdEarnedStats,
      ...computePeriodBreakdown(businesses),
    },
  };
}

function findNormDiscrepancies(clubNorms) {
  const notes = [];
  const risingStar = clubNorms.find(
    (n) => n.clubName.toLowerCase() === 'rising star club'
  );
  if (risingStar && risingStar.protectionTarget === 2000) {
    notes.push(
      'Rising Star Club Protection target is currently configured as ₹2,000 in MongoDB (standard code default is ₹20,000).'
    );
  }
  return notes;
}

async function getAgencyDashboardData(userId, requestedFy, requestedMonth) {
  const { financialYear, startDate, endDate, months } =
    getFinancialYearRange(requestedFy);

  const [lms, businesses, clubNorms, mbgNorms] = await Promise.all([
    LmRecord.find({ userId }).sort({ name: 1 }).lean(),
    Business.find({
      userId,
      businessDate: { $gte: startDate, $lte: endDate },
    })
      .sort({ businessDate: -1, createdAt: -1 })
      .lean(),
    ClubNorm.find({ userId, financialYear })
      .sort({ nbTarget: 1, createdAt: 1 })
      .lean(),
    ensureMbgNormForUserFy(userId, financialYear),
  ]);

  const agencyMetrics = createEmptyMetrics();
  const lmMetricsMap = new Map();
  const lmIaCodeMap = new Map();

  for (const lm of lms) {
    const idStr = lm._id.toString();
    lmMetricsMap.set(idStr, createEmptyMetrics());
    if (lm.iaCode) {
      lmIaCodeMap.set(idStr, lm.iaCode);
    }
  }

  for (const biz of businesses) {
    accumulateBusiness(agencyMetrics, biz);
    const key = biz.lmId ? biz.lmId.toString() : '';
    if (lmMetricsMap.has(key)) {
      accumulateBusiness(lmMetricsMap.get(key), biz);
    }
  }

  const clubCountMap = new Map(
    clubNorms.map((norm) => [norm.clubName, 0])
  );
  let notQualifiedCount = 0;
  let lmsWithBusiness = 0;

  const lmPerformance = lms.map((lm) => {
    const metrics = lmMetricsMap.get(lm._id.toString()) || createEmptyMetrics();
    if (metrics.totalNop > 0) {
      lmsWithBusiness += 1;
    }

    const { currentClub, nextClub, highestClubAchieved } = evaluateClubs(
      metrics,
      clubNorms
    );
    if (currentClub) {
      clubCountMap.set(
        currentClub.clubName,
        (clubCountMap.get(currentClub.clubName) || 0) + 1
      );
    } else {
      notQualifiedCount += 1;
    }

    return {
      _id: lm._id,
      name: lm.name,
      iaCode: lm.iaCode,
      mobileNumber: lm.mobileNumber || '',
      newBusiness: metrics.totalNb,
      protectionBusiness: metrics.protectionBusiness,
      ulipBusiness: metrics.ulipBusiness,
      parBusiness: metrics.parBusiness,
      nonParBusiness: metrics.nonParBusiness,
      nop: metrics.totalNop,
      latestBusinessDate: metrics.latestBusinessDate,
      currentClub: currentClub ? currentClub.clubName : null,
      nextClub: nextClub ? nextClub.clubName : null,
      highestClubAchieved,
      remainingToNextClub: nextClub
        ? {
            nb: nextClub.remainingNb,
            protection: nextClub.remainingProtection,
            nop: nextClub.remainingNop,
          }
        : null,
    };
  });

  lmPerformance.sort((a, b) => {
    if (b.newBusiness !== a.newBusiness) {
      return b.newBusiness - a.newBusiness;
    }
    if (b.nop !== a.nop) {
      return b.nop - a.nop;
    }
    return a.name.localeCompare(b.name);
  });

  const totalLms = lms.length;
  const lmsWithoutBusiness = Math.max(0, totalLms - lmsWithBusiness);
  const activationPercentage =
    totalLms > 0 ? roundAmount((lmsWithBusiness / totalLms) * 100) : 0;

  const topLms = lmPerformance
    .filter((lm) => lm.nop > 0)
    .slice(0, 10)
    .map((lm) => ({
      _id: lm._id,
      name: lm.name,
      iaCode: lm.iaCode,
      newBusiness: lm.newBusiness,
      protectionBusiness: lm.protectionBusiness,
      nop: lm.nop,
    }));

  const clubSummary = [
    ...clubNorms.map((norm) => ({
      clubName: norm.clubName,
      lmCount: clubCountMap.get(norm.clubName) || 0,
    })),
    {
      clubName: 'Not Qualified Yet',
      lmCount: notQualifiedCount,
    },
  ];

  const reportingCutoff = getReportingEndCutoff(startDate, endDate);
  const periods = buildMtdAndYtd(
    businesses,
    financialYear,
    months,
    requestedMonth,
    lmIaCodeMap,
    reportingCutoff
  );

  const mbgResult = buildMbgAgencyResult(
    lms,
    businesses,
    mbgNorms,
    financialYear
  );

  return {
    financialYear,
    isProvisional: true,
    discrepancyNotes: findNormDiscrepancies(clubNorms),
    mtdEarnedMoney: periods.mtd.earnedMoney,
    ytdEarnedMoney: periods.ytd.earnedMoney,
    mtdEarnedMoneyIncomplete: periods.mtd.earnedMoneyIncomplete,
    ytdEarnedMoneyIncomplete: periods.ytd.earnedMoneyIncomplete,
    periods,
    mbgSummary: {
      ...mbgResult.summary,
      norms: mbgResult.norms,
      qualifiedPreview: mbgResult.items
        .filter((item) => item.isMBGQualified)
        .slice(0, 6),
    },
    summary: {
      totalLms,
      lmsWithBusiness,
      lmsWithoutBusiness,
      activationPercentage,
      totalNb: agencyMetrics.totalNb,
      totalNop: agencyMetrics.totalNop,
      totalProtection: agencyMetrics.protectionBusiness,
      totalUlip: agencyMetrics.ulipBusiness,
      totalPar: agencyMetrics.parBusiness,
      totalNonPar: agencyMetrics.nonParBusiness,
    },
    charts: {
      monthlyPerformance: buildMonthlySeries(businesses, months),
      policyDistribution: computePolicyDistribution(businesses),
      topLms,
      activationDistribution: [
        { name: 'With Business', value: lmsWithBusiness },
        { name: 'Without Business', value: lmsWithoutBusiness },
      ],
      clubSummary,
    },
    lmPerformance,
  };
}

async function getIndividualLmDashboardData(
  userId,
  lmId,
  requestedFy,
  requestedMonth
) {
  const lm = await LmRecord.findOne({ _id: lmId, userId }).lean();
  if (!lm) {
    return null;
  }

  const { financialYear, startDate, endDate, months } =
    getFinancialYearRange(requestedFy);

  const [businesses, clubNorms, mbgNorms] = await Promise.all([
    Business.find({
      userId,
      lmId: lm._id,
      businessDate: { $gte: startDate, $lte: endDate },
    })
      .sort({ businessDate: -1, createdAt: -1 })
      .lean(),
    ClubNorm.find({ userId, financialYear })
      .sort({ nbTarget: 1, createdAt: 1 })
      .lean(),
    ensureMbgNormForUserFy(userId, financialYear),
  ]);

  const metrics = createEmptyMetrics();
  for (const biz of businesses) {
    accumulateBusiness(metrics, biz);
  }

  const { clubs, currentClub, nextClub, highestClubAchieved } = evaluateClubs(
    metrics,
    clubNorms
  );
  const lmIaCodeMap = new Map(
    lm.iaCode ? [[lm._id.toString(), lm.iaCode]] : []
  );

  const reportingCutoff = getReportingEndCutoff(startDate, endDate);
  const periods = buildMtdAndYtd(
    businesses,
    financialYear,
    months,
    requestedMonth,
    lmIaCodeMap,
    reportingCutoff
  );

  return {
    financialYear,
    isProvisional: true,
    discrepancyNotes: findNormDiscrepancies(clubNorms),
    mtdEarnedMoney: periods.mtd.earnedMoney,
    ytdEarnedMoney: periods.ytd.earnedMoney,
    mtdEarnedMoneyIncomplete: periods.mtd.earnedMoneyIncomplete,
    ytdEarnedMoneyIncomplete: periods.ytd.earnedMoneyIncomplete,
    periods,
    lm: {
      _id: lm._id,
      name: lm.name,
      iaCode: lm.iaCode,
      mobileNumber: lm.mobileNumber || '',
    },
    summary: {
      totalNb: metrics.totalNb,
      totalNop: metrics.totalNop,
      protectionBusiness: metrics.protectionBusiness,
      ulipBusiness: metrics.ulipBusiness,
      parBusiness: metrics.parBusiness,
      nonParBusiness: metrics.nonParBusiness,
      latestBusinessDate: metrics.latestBusinessDate,
    },
    charts: {
      monthlyPerformance: buildMonthlySeries(businesses, months),
      policyDistribution: computePolicyDistribution(businesses),
    },
    clubTracker: {
      currentClub,
      nextClub,
      targetClub: nextClub,
      highestClubAchieved,
      clubs,
    },
    mbg: {
      financialYear,
      norms: {
        _id: mbgNorms._id,
        financialYear,
        minPolicies: mbgNorms.minPolicies,
        minPremiumPerPolicy: mbgNorms.minPremiumPerPolicy,
        minProtectionPolicies: mbgNorms.minProtectionPolicies,
        minProtectionPremium: mbgNorms.minProtectionPremium,
        qualificationOperator: mbgNorms.qualificationOperator,
        isActive: mbgNorms.isActive !== false,
      },
      ...evaluateLmMbgQualification(lm, businesses, mbgNorms),
    },
    businesses: businesses.map((biz) => ({
      ...biz,
      lmId: {
        _id: lm._id,
        iaCode: lm.iaCode,
        name: lm.name,
        mobileNumber: lm.mobileNumber || '',
      },
    })),
  };
}

function getMonthBoundsInIst(monthKey) {
  const [yr, mo] = monthKey.split('-').map(Number);
  const lastDay = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
  const mm = String(mo).padStart(2, '0');
  const dd = String(lastDay).padStart(2, '0');
  return {
    startDate: new Date(`${yr}-${mm}-01T00:00:00.000+05:30`),
    endDate: new Date(`${yr}-${mm}-${dd}T23:59:59.999+05:30`),
    fullTitle: `${MONTH_FULL_NAMES[mo - 1]} ${yr}`,
  };
}

async function getReportsData(userId, options = {}) {
  const { financialYear, startDate: fyStart, endDate: fyEnd, months } =
    getFinancialYearRange(options.financialYear);

  const periodMode = ['monthly', 'yearly', 'custom'].includes(
    options.periodMode
  )
    ? options.periodMode
    : 'monthly';

  const { year: nowYear, month: nowMonth } = getIstParts(new Date());
  const currentMonthKey = `${nowYear}-${String(nowMonth + 1).padStart(2, '0')}`;
  const validKeys = new Set(months.map((m) => m.key));

  let activeMonthKey = months[months.length - 1].key;
  if (options.month && validKeys.has(options.month)) {
    activeMonthKey = options.month;
  } else if (validKeys.has(currentMonthKey)) {
    activeMonthKey = currentMonthKey;
  }

  const activeMonthMeta =
    months.find((m) => m.key === activeMonthKey) || months[0];
  const monthBounds = getMonthBoundsInIst(activeMonthKey);

  // Determine date range for Policies Report
  let policyStart = fyStart;
  let policyEnd = fyEnd;
  let periodLabel = `${financialYear.slice(0, 4)}(April) to ${financialYear.slice(5)}(March)`;

  if (periodMode === 'monthly') {
    policyStart = monthBounds.startDate;
    policyEnd = monthBounds.endDate;
    periodLabel = monthBounds.fullTitle;
  } else if (periodMode === 'custom') {
    const startStr =
      typeof options.startDate === 'string' ? options.startDate.trim() : '';
    const endStr =
      typeof options.endDate === 'string' ? options.endDate.trim() : '';
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(startStr) &&
      /^\d{4}-\d{2}-\d{2}$/.test(endStr)
    ) {
      policyStart = new Date(`${startStr}T00:00:00.000+05:30`);
      policyEnd = new Date(`${endStr}T23:59:59.999+05:30`);
      if (policyStart > policyEnd) {
        const tmp = policyStart;
        policyStart = policyEnd;
        policyEnd = tmp;
        periodLabel = `${endStr} to ${startStr}`;
      } else {
        periodLabel = `${startStr} to ${endStr}`;
      }
    }
  }

  const policyQuery = {
    userId,
    businessDate: { $gte: policyStart, $lte: policyEnd },
  };
  if (options.lmId) {
    policyQuery.lmId = options.lmId;
  }
  if (options.policyType && POLICY_TYPES.includes(options.policyType)) {
    policyQuery.policyType = options.policyType;
  }

  const [lms, fyBusinesses, clubNorms, filteredPolicies, mbgNorms] =
    await Promise.all([
      LmRecord.find({ userId }).sort({ name: 1 }).lean(),
      Business.find({
        userId,
        businessDate: { $gte: fyStart, $lte: fyEnd },
      }).lean(),
      ClubNorm.find({ userId, financialYear })
        .sort({ nbTarget: 1, createdAt: 1 })
        .lean(),
      Business.find(policyQuery)
        .populate('lmId', 'iaCode name mobileNumber')
        .sort({ businessDate: -1, createdAt: -1 })
        .lean(),
      ensureMbgNormForUserFy(userId, financialYear),
    ]);

  const lmYtdMap = new Map();
  const lmMtdMap = new Map();
  for (const lm of lms) {
    const idStr = lm._id.toString();
    lmYtdMap.set(idStr, createEmptyMetrics());
    lmMtdMap.set(idStr, createEmptyMetrics());
  }

  for (const biz of fyBusinesses) {
    const key = biz.lmId ? biz.lmId.toString() : '';
    if (!lmYtdMap.has(key)) {
      continue;
    }
    accumulateBusiness(lmYtdMap.get(key), biz);

    const effDate = new Date(biz.businessDate || biz.createdAt);
    if (!Number.isNaN(effDate.getTime())) {
      const { year, month } = getIstParts(effDate);
      const bizMonthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
      if (bizMonthKey === activeMonthKey) {
        accumulateBusiness(lmMtdMap.get(key), biz);
      }
    }
  }

  const totals = {
    nop: 0,
    mtdNop: 0,
    mtdNb: 0,
    mtdProtection: 0,
    ytdNb: 0,
    ytdProtection: 0,
    ytdUlip: 0,
    ytdNonPar: 0,
    ytdPar: 0,
  };

  const matrixRows = lms.map((lm) => {
    const idStr = lm._id.toString();
    const ytd = lmYtdMap.get(idStr) || createEmptyMetrics();
    const mtd = lmMtdMap.get(idStr) || createEmptyMetrics();

    totals.nop += ytd.totalNop;
    totals.mtdNop += mtd.totalNop;
    totals.mtdNb = roundAmount(totals.mtdNb + mtd.totalNb);
    totals.mtdProtection = roundAmount(
      totals.mtdProtection + mtd.protectionBusiness
    );
    totals.ytdNb = roundAmount(totals.ytdNb + ytd.totalNb);
    totals.ytdProtection = roundAmount(
      totals.ytdProtection + ytd.protectionBusiness
    );
    totals.ytdUlip = roundAmount(totals.ytdUlip + ytd.ulipBusiness);
    totals.ytdNonPar = roundAmount(totals.ytdNonPar + ytd.nonParBusiness);
    totals.ytdPar = roundAmount(totals.ytdPar + ytd.parBusiness);

    const { clubs, currentClub, nextClub, highestClubAchieved } = evaluateClubs(
      ytd,
      clubNorms
    );

    const clubCells = clubs.map((club) => ({
      _id: club._id,
      clubName: club.clubName,
      nbTarget: club.nbTarget,
      protectionTarget: club.protectionTarget,
      minNops: club.minNops,
      nbAchieved: club.remainingNb === 0,
      nbDelta: club.remainingNb === 0 ? 0 : -club.remainingNb,
      protectionAchieved: club.remainingProtection === 0,
      protectionDelta:
        club.remainingProtection === 0 ? 0 : -club.remainingProtection,
      nopAchieved: club.remainingNop === 0,
      nopDelta: club.remainingNop === 0 ? 0 : -club.remainingNop,
      targetEligible: club.targetEligible,
      qualified: club.qualified,
    }));

    return {
      lmId: lm._id,
      iaCode: lm.iaCode,
      name: lm.name,
      mobileNumber: lm.mobileNumber || '',
      nop: ytd.totalNop,
      mtdNop: mtd.totalNop,
      mtdNb: mtd.totalNb,
      mtdProtection: mtd.protectionBusiness,
      ytdNb: ytd.totalNb,
      ytdProtection: ytd.protectionBusiness,
      ytdUlip: ytd.ulipBusiness,
      ytdNonPar: ytd.nonParBusiness,
      ytdPar: ytd.parBusiness,
      clubs: clubCells,
      highestClub: currentClub ? currentClub.clubName : 'NO',
      highestClubAchieved,
      nextClub: nextClub
        ? {
            clubName: nextClub.clubName,
            nbTarget: nextClub.nbTarget,
            protectionTarget: nextClub.protectionTarget,
            minNops: nextClub.minNops,
            nbAchieved: nextClub.remainingNb === 0,
            nbDelta: nextClub.remainingNb === 0 ? 0 : -nextClub.remainingNb,
            protectionAchieved: nextClub.remainingProtection === 0,
            protectionDelta:
              nextClub.remainingProtection === 0
                ? 0
                : -nextClub.remainingProtection,
            nopAchieved: nextClub.remainingNop === 0,
            nopDelta: nextClub.remainingNop === 0 ? 0 : -nextClub.remainingNop,
          }
        : null,
    };
  });

  matrixRows.sort((a, b) => {
    if (b.ytdNb !== a.ytdNb) {
      return b.ytdNb - a.ytdNb;
    }
    if (b.nop !== a.nop) {
      return b.nop - a.nop;
    }
    return a.name.localeCompare(b.name);
  });

  const mbgResult = buildMbgAgencyResult(
    lms,
    fyBusinesses,
    mbgNorms,
    financialYear
  );

  return {
    financialYear,
    fyTitle: `${financialYear.slice(0, 4)}(April) to ${financialYear.slice(5)}(March)`,
    monthKey: activeMonthKey,
    monthLabel: activeMonthMeta.label,
    monthFullTitle: monthBounds.fullTitle,
    months: months.map((m) => ({ key: m.key, label: m.label })),
    periodMode,
    periodLabel,
    isProvisional: true,
    discrepancyNotes: findNormDiscrepancies(clubNorms),
    clubNorms,
    clubMatrix: {
      rows: matrixRows,
      totals,
    },
    mbgReport: {
      financialYear,
      norms: mbgResult.norms,
      summary: mbgResult.summary,
      rows: mbgResult.items,
    },
    policiesReport: {
      items: filteredPolicies,
      summary: computePeriodBreakdown(filteredPolicies),
    },
  };
}

module.exports = {
  getCurrentFinancialYear,
  isValidFinancialYear,
  getFinancialYearRange,
  buildMtdAndYtd,
  evaluateClubs,
  getAgencyDashboardData,
  getIndividualLmDashboardData,
  getReportsData,
};
