const mongoose = require('mongoose');
const Business = require('../models/Business');
const LmRecord = require('../models/LmRecord');
const PolicyMaster = require('../models/PolicyMaster');
const { calculateCommissionAmount } = require('../utils/commission');
const createResourceRouter = require('./createResourceRouter');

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
  async (body, req, existing = null) => {
    const lmId = typeof body.lmId === 'string' ? body.lmId.trim() : '';
    const policyIdInput =
      typeof body.policyId === 'string' ? body.policyId.trim() : '';
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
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

    if (!customerName) {
      return { error: 'Customer name is required' };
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

    const existingPolicyId = existing?.policyId
      ? existing.policyId.toString()
      : '';

    let resolvedPolicyFields;

    if (!existing) {
      // Create flow: policyId is mandatory and must point to an active PolicyMaster
      if (!policyIdInput || !mongoose.Types.ObjectId.isValid(policyIdInput)) {
        return { error: 'Please select a valid policy' };
      }

      const policyMaster = await PolicyMaster.findById(policyIdInput).lean();
      if (!policyMaster || !policyMaster.isActive) {
        return { error: 'Selected policy was not found or is inactive' };
      }

      resolvedPolicyFields = {
        policyId: policyMaster._id,
        policyName: policyMaster.policyName,
        policyType: policyMaster.policyType,
        commissionPercentage: policyMaster.commissionPercentage,
        commissionAmount: calculateCommissionAmount(
          premiumValue,
          policyMaster.commissionPercentage
        ),
        policyNumber: '',
      };
    } else if (policyIdInput) {
      if (!mongoose.Types.ObjectId.isValid(policyIdInput)) {
        return { error: 'Please select a valid policy' };
      }

      const policyChanged = policyIdInput !== existingPolicyId;
      if (policyChanged) {
        // Policy changed (or newly mapped from legacy unmapped record): load active PolicyMaster
        const policyMaster = await PolicyMaster.findById(policyIdInput).lean();
        if (!policyMaster || !policyMaster.isActive) {
          return { error: 'Selected policy was not found or is inactive' };
        }

        resolvedPolicyFields = {
          policyId: policyMaster._id,
          policyName: policyMaster.policyName,
          policyType: policyMaster.policyType,
          commissionPercentage: policyMaster.commissionPercentage,
          commissionAmount: calculateCommissionAmount(
            premiumValue,
            policyMaster.commissionPercentage
          ),
        };
      } else {
        // Same policy retained: preserve historical commissionPercentage snapshot
        const storedPct = Number(existing.commissionPercentage);
        const hasStoredPct = Number.isFinite(storedPct);
        const premiumChanged = Number(existing.premium) !== premiumValue;

        resolvedPolicyFields = {
          policyId: existing.policyId,
          policyName: existing.policyName || '',
          policyType: existing.policyType,
          ...(hasStoredPct
            ? {
                commissionPercentage: storedPct,
                commissionAmount: premiumChanged
                  ? calculateCommissionAmount(premiumValue, storedPct)
                  : Number.isFinite(Number(existing.commissionAmount))
                    ? Number(existing.commissionAmount)
                    : calculateCommissionAmount(premiumValue, storedPct),
              }
            : {}),
        };
      }
    } else if (!existingPolicyId) {
      // Editing an unmapped legacy record without assigning a new policyId yet
      resolvedPolicyFields = {
        policyType: existing.policyType,
        policyName: existing.policyName || '',
      };
    } else {
      return { error: 'Please select a valid policy' };
    }

    return {
      data: {
        lmId,
        customerName,
        mobileNumber,
        premium: premiumValue,
        businessDate: parsedDate.date,
        ...resolvedPolicyFields,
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
