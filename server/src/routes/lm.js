const LmRecord = require('../models/LmRecord');
const Business = require('../models/Business');
const createResourceRouter = require('./createResourceRouter');

module.exports = createResourceRouter(
  LmRecord,
  (body) => {
    const iaCode = typeof body.iaCode === 'string' ? body.iaCode.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const mobileNumber =
      typeof body.mobileNumber === 'string' ? body.mobileNumber.trim() : '';

    if (!iaCode) {
      return { error: 'IA code is required' };
    }
    if (!name) {
      return { error: 'Name is required' };
    }

    return {
      data: {
        iaCode,
        name,
        mobileNumber,
      },
    };
  },
  {
    beforeDelete: async (id, req) => {
      const hasBusinesses = await Business.exists({
        userId: req.user._id,
        lmId: id,
      });
      if (hasBusinesses) {
        return {
          status: 409,
          error:
            'Cannot delete this LM because business records are linked to them.',
        };
      }
      return undefined;
    },
  }
);
