const express = require('express');
const MBGNorm = require('../models/MBGNorm');
const { QUALIFICATION_OPERATORS } = MBGNorm;
const { requireAuth } = require('../middleware/auth');
const {
  getCurrentFinancialYear,
  isValidFinancialYear,
} = require('../services/analyticsService');
const { ensureMbgNormForUserFy } = require('../services/mbgService');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const requestedFy =
      typeof req.query.financialYear === 'string'
        ? req.query.financialYear.trim()
        : getCurrentFinancialYear();

    if (!isValidFinancialYear(requestedFy)) {
      return res.status(400).json({ error: 'Invalid financialYear parameter' });
    }

    const item = await ensureMbgNormForUserFy(req.user._id, requestedFy);
    return res.json({ financialYear: requestedFy, item });
  } catch (error) {
    return next(error);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const financialYear =
      typeof body.financialYear === 'string'
        ? body.financialYear.trim()
        : getCurrentFinancialYear();

    if (!isValidFinancialYear(financialYear)) {
      return res
        .status(400)
        .json({ error: 'Financial year must be in YYYY-YYYY format (Apr 1 to Mar 31)' });
    }

    const minPolicies = Number(body.minPolicies);
    const minPremiumPerPolicy = Number(body.minPremiumPerPolicy);
    const minProtectionPolicies = Number(body.minProtectionPolicies);
    const minProtectionPremium = Number(body.minProtectionPremium);
    const qualificationOperator =
      typeof body.qualificationOperator === 'string'
        ? body.qualificationOperator.trim().toUpperCase()
        : 'OR';
    const isActive =
      typeof body.isActive === 'boolean' ? body.isActive : true;

    if (
      !Number.isFinite(minPolicies) ||
      minPolicies < 1 ||
      !Number.isInteger(minPolicies)
    ) {
      return res
        .status(400)
        .json({ error: 'Minimum policies must be a positive whole number' });
    }

    if (!Number.isFinite(minPremiumPerPolicy) || minPremiumPerPolicy <= 0) {
      return res.status(400).json({
        error: 'Minimum premium per policy must be greater than zero',
      });
    }

    if (
      !Number.isFinite(minProtectionPolicies) ||
      minProtectionPolicies < 1 ||
      !Number.isInteger(minProtectionPolicies)
    ) {
      return res.status(400).json({
        error: 'Minimum Protection policies must be a positive whole number',
      });
    }

    if (!Number.isFinite(minProtectionPremium) || minProtectionPremium <= 0) {
      return res.status(400).json({
        error: 'Minimum Protection premium must be greater than zero',
      });
    }

    if (!QUALIFICATION_OPERATORS.includes(qualificationOperator)) {
      return res
        .status(400)
        .json({ error: 'Qualification operator must be OR or AND' });
    }

    const updated = await MBGNorm.findOneAndUpdate(
      { userId: req.user._id, financialYear },
      {
        $set: {
          minPolicies,
          minPremiumPerPolicy,
          minProtectionPolicies,
          minProtectionPremium,
          qualificationOperator,
          isActive,
        },
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();

    return res.json({ financialYear, item: updated });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
