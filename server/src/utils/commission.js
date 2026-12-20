/**
 * Calculates commission amount rounded to two decimal places.
 * @param {number} premium
 * @param {number} commissionPercentage
 * @returns {number}
 */
function calculateCommissionAmount(premium, commissionPercentage) {
  const safePremium = Number(premium);
  const safePct = Number(commissionPercentage);
  if (!Number.isFinite(safePremium) || !Number.isFinite(safePct)) {
    return 0;
  }
  return Math.round(((safePremium * safePct) / 100) * 100) / 100;
}

module.exports = { calculateCommissionAmount };
