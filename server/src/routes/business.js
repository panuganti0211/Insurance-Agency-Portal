const mongoose = require('mongoose');
const Business = require('../models/Business');
const LmRecord = require('../models/LmRecord');
const createResourceRouter = require('./createResourceRouter');

const { POLICY_TYPES } = Business;

function parseOptionalBusinessDate(rawDate) {
  if (rawDate === undefined || rawDate === null || rawDate === '') {
    return { date: new Date() };
  }

  const value = typeof rawDate === 'string' ? rawDate.trim() : rawDate;
  if (!value) {
    return { date: new Date() };
  }

  const parsed =
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00.000Z`)
      : new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return { error: 'Business date is invalid' };
  }

  return { date: parsed };
}

module.exports = createResourceRouter(
  Business,
  async (body, req) => {
    const lmId = typeof body.lmId === 'string' ? body.lmId.trim() : '';
    const rawPolicyType =
      typeof body.policyType === 'string' ? body.policyType.trim() : '';
    const policyType =
      rawPolicyType === 'Traditional' ? 'Non Par' : rawPolicyType;
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const policyNumber =
      typeof body.policyNumber === 'string' ? body.policyNumber.trim() : '';
    const mobileNumber =
      typeof body.mobileNumber === 'string' ? body.mobileNumber.trim() : '';
    const premiumValue = Number(body.premium);

    if (!lmId || !mongoose.Types.ObjectId.isValid(lmId)) {
      return { error: 'Please select a valid LM' };
    }

    const ownedLm = await LmRecord.findOne({
      _id: lmId,
      userId: req.user._id,
    })
      .select('_id')
      .lean();

    if (!ownedLm) {
      return { error: 'Selected LM was not found' };
    }

    if (!POLICY_TYPES.includes(policyType)) {
      return {
        error: `Policy type must be one of: ${POLICY_TYPES.join(', ')}`,
      };
    }

    if (!customerName) {
      return { error: 'Customer name is required' };
    }

    if (!policyNumber) {
      return { error: 'Policy number is required' };
    }

    if (
      body.premium === '' ||
      body.premium === null ||
      body.premium === undefined ||
      !Number.isFinite(premiumValue) ||
      premiumValue < 0
    ) {
      return { error: 'Premium must be a valid non-negative number' };
    }

    const parsedDate = parseOptionalBusinessDate(body.businessDate);
    if (parsedDate.error) {
      return { error: parsedDate.error };
    }

    return {
      data: {
        lmId,
        policyType,
        customerName,
        policyNumber,
        mobileNumber,
        premium: premiumValue,
        businessDate: parsedDate.date,
      },
    };
  },
  {
    populate: {
      path: 'lmId',
      select: 'iaCode name mobileNumber',
    },
    sort: { businessDate: -1, createdAt: -1 },
  }
);
