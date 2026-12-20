const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');
const {
  getCurrentFinancialYear,
  isValidFinancialYear,
} = require('../services/analyticsService');
const { getAgencyMbgData, getLmMbgData } = require('../services/mbgService');

const router = express.Router();
router.use(requireAuth);

router.get('/summary', async (req, res, next) => {
  try {
    const requestedFy =
      typeof req.query.financialYear === 'string'
        ? req.query.financialYear.trim()
        : getCurrentFinancialYear();

    if (!isValidFinancialYear(requestedFy)) {
      return res.status(400).json({ error: 'Invalid financialYear parameter' });
    }

    const data = await getAgencyMbgData(req.user._id, requestedFy);
    return res.json({
      financialYear: data.financialYear,
      norms: data.norms,
      summary: data.summary,
      qualifiedPreview: data.qualifiedPreview,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/lms', async (req, res, next) => {
  try {
    const requestedFy =
      typeof req.query.financialYear === 'string'
        ? req.query.financialYear.trim()
        : getCurrentFinancialYear();

    if (!isValidFinancialYear(requestedFy)) {
      return res.status(400).json({ error: 'Invalid financialYear parameter' });
    }

    const search =
      typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status =
      typeof req.query.status === 'string' ? req.query.status.trim() : 'all';

    const data = await getAgencyMbgData(req.user._id, requestedFy, {
      search,
      status,
    });

    return res.json({
      financialYear: data.financialYear,
      norms: data.norms,
      summary: data.summary,
      items: data.items,
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/lms/:lmId', async (req, res, next) => {
  try {
    const { lmId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(lmId)) {
      return res.status(400).json({ error: 'Invalid LM ID' });
    }

    const requestedFy =
      typeof req.query.financialYear === 'string'
        ? req.query.financialYear.trim()
        : getCurrentFinancialYear();

    if (!isValidFinancialYear(requestedFy)) {
      return res.status(400).json({ error: 'Invalid financialYear parameter' });
    }

    const data = await getLmMbgData(req.user._id, lmId, requestedFy);
    if (!data) {
      return res.status(404).json({ error: 'LM not found' });
    }

    return res.json(data);
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
