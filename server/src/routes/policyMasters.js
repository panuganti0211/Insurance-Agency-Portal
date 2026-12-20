const express = require('express');
const { requireAuth } = require('../middleware/auth');
const PolicyMaster = require('../models/PolicyMaster');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (_req, res, next) => {
  try {
    const items = await PolicyMaster.find({ isActive: true })
      .select('_id policyName policyType commissionPercentage')
      .sort({ policyName: 1 })
      .lean();

    return res.json({ items });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
