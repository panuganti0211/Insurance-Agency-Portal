const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const {
  getAgencyDashboardData,
  getCurrentFinancialYear,
  getIndividualLmDashboardData,
  getReportsData,
  isValidFinancialYear,
} = require('../services/analyticsService');

const router = express.Router();
router.use(requireAuth);

router.get('/agency', async (req, res, next) => {
  try {
    const requestedFy =
      typeof req.query.financialYear === 'string'
        ? req.query.financialYear.trim()
        : getCurrentFinancialYear();
    const requestedMonth =
      typeof req.query.month === 'string' ? req.query.month.trim() : '';

    if (!isValidFinancialYear(requestedFy)) {
      return res.status(400).json({ error: 'Invalid financialYear parameter' });
    }

    const data = await getAgencyDashboardData(
      req.user._id,
      requestedFy,
      requestedMonth
    );
    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/lm/:lmId', async (req, res, next) => {
  try {
    const { lmId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(lmId)) {
      return res.status(400).json({ error: 'Invalid LM ID' });
    }

    const requestedFy =
      typeof req.query.financialYear === 'string'
        ? req.query.financialYear.trim()
        : getCurrentFinancialYear();
    const requestedMonth =
      typeof req.query.month === 'string' ? req.query.month.trim() : '';

    if (!isValidFinancialYear(requestedFy)) {
      return res.status(400).json({ error: 'Invalid financialYear parameter' });
    }

    const data = await getIndividualLmDashboardData(
      req.user._id,
      lmId,
      requestedFy,
      requestedMonth
    );

    if (!data) {
      return res.status(404).json({ error: 'LM not found' });
    }

    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const requestedFy =
      typeof req.query.financialYear === 'string'
        ? req.query.financialYear.trim()
        : getCurrentFinancialYear();

    if (!isValidFinancialYear(requestedFy)) {
      return res.status(400).json({ error: 'Invalid financialYear parameter' });
    }

    const lmId =
      typeof req.query.lmId === 'string' ? req.query.lmId.trim() : '';
    if (lmId && !mongoose.Types.ObjectId.isValid(lmId)) {
      return res.status(400).json({ error: 'Invalid lmId parameter' });
    }

    const data = await getReportsData(req.user._id, {
      financialYear: requestedFy,
      periodMode:
        typeof req.query.periodMode === 'string'
          ? req.query.periodMode.trim()
          : 'monthly',
      month:
        typeof req.query.month === 'string' ? req.query.month.trim() : '',
      startDate:
        typeof req.query.startDate === 'string'
          ? req.query.startDate.trim()
          : '',
      endDate:
        typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '',
      lmId,
      policyType:
        typeof req.query.policyType === 'string'
          ? req.query.policyType.trim()
          : 'all',
    });

    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
