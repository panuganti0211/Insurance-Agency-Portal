const express = require('express');
const mongoose = require('mongoose');
const ClubNorm = require('../models/ClubNorm');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const DEFAULT_REGIONAL_NORMS = [
  { clubName: 'Rising Star Club', nbTarget: 200000, protectionTarget: 20000, minNops: 2 },
  { clubName: 'BSM Club', nbTarget: 300000, protectionTarget: 30000, minNops: 5 },
  { clubName: 'DSM Club', nbTarget: 500000, protectionTarget: 50000, minNops: 5 },
  { clubName: 'Dy.RM Club', nbTarget: 800000, protectionTarget: 80000, minNops: 8 },
  { clubName: 'RM Club', nbTarget: 1500000, protectionTarget: 150000, minNops: 8 },
  { clubName: 'RD Club', nbTarget: 2500000, protectionTarget: 250000, minNops: 8 },
];

function getCurrentFinancialYear(date = new Date()) {
  const month = date.getMonth();
  const year = date.getFullYear();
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

function parseClubNormBody(body = {}) {
  const financialYear =
    typeof body.financialYear === 'string' ? body.financialYear.trim() : '';
  const clubName =
    typeof body.clubName === 'string' ? body.clubName.trim() : '';
  const nbTarget = Number(body.nbTarget);
  const protectionTarget = Number(body.protectionTarget);
  const minNops = Number(body.minNops);

  if (!isValidFinancialYear(financialYear)) {
    return { error: 'Financial year must be in YYYY-YYYY format (Apr 1 to Mar 31)' };
  }
  if (!clubName) {
    return { error: 'Regional Club name is required' };
  }
  if (!Number.isFinite(nbTarget) || nbTarget < 0) {
    return { error: 'NB target must be a valid non-negative number' };
  }
  if (!Number.isFinite(protectionTarget) || protectionTarget < 0) {
    return { error: 'Protection target must be a valid non-negative number' };
  }
  if (!Number.isFinite(minNops) || minNops < 0 || !Number.isInteger(minNops)) {
    return { error: "Min NOP's must be a non-negative whole number" };
  }

  return {
    data: {
      financialYear,
      clubName,
      nbTarget,
      protectionTarget,
      minNops,
    },
  };
}

router.get('/', async (req, res, next) => {
  try {
    const requestedFy =
      typeof req.query.financialYear === 'string'
        ? req.query.financialYear.trim()
        : getCurrentFinancialYear();

    if (!isValidFinancialYear(requestedFy)) {
      return res.status(400).json({ error: 'Invalid financialYear parameter' });
    }

    const items = await ClubNorm.find({
      userId: req.user._id,
      financialYear: requestedFy,
    })
      .sort({ nbTarget: 1, createdAt: 1 })
      .lean();

    return res.json({ financialYear: requestedFy, items });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = parseClubNormBody(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const created = await ClubNorm.create({
      ...parsed.data,
      userId: req.user._id,
    });

    return res.status(201).json({ item: created });
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid norm ID' });
    }

    const parsed = parseClubNormBody(req.body);
    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const updated = await ClubNorm.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      parsed.data,
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ error: 'Club norm not found' });
    }

    return res.json({ item: updated });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid norm ID' });
    }

    const deleted = await ClubNorm.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Club norm not found' });
    }

    return res.json({ deletedId: id });
  } catch (error) {
    return next(error);
  }
});

router.post('/seed-defaults', async (req, res, next) => {
  try {
    const financialYear =
      typeof req.body?.financialYear === 'string'
        ? req.body.financialYear.trim()
        : getCurrentFinancialYear();

    if (!isValidFinancialYear(financialYear)) {
      return res.status(400).json({ error: 'Invalid financialYear' });
    }

    const existing = await ClubNorm.find({
      userId: req.user._id,
      financialYear,
    })
      .select('clubName')
      .lean();

    const existingNames = new Set(
      existing.map((doc) => doc.clubName.toLowerCase())
    );

    const toInsert = DEFAULT_REGIONAL_NORMS.filter(
      (norm) => !existingNames.has(norm.clubName.toLowerCase())
    ).map((norm) => ({
      ...norm,
      financialYear,
      userId: req.user._id,
    }));

    if (toInsert.length > 0) {
      await ClubNorm.insertMany(toInsert);
    }

    const items = await ClubNorm.find({
      userId: req.user._id,
      financialYear,
    })
      .sort({ nbTarget: 1, createdAt: 1 })
      .lean();

    return res.status(201).json({ financialYear, items });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
