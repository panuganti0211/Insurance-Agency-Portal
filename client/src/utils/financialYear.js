/**
 * Returns the Financial Year string (Apr 1 - Mar 31), e.g. "2026-2027".
 * Uses Asia/Kolkata offset (+05:30) consistently.
 * @param {Date} [date]
 */
export function getCurrentFinancialYear(date = new Date()) {
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  const shifted = new Date(istMs);
  const month = shifted.getUTCMonth(); // 0 = Jan, 3 = Apr
  const year = shifted.getUTCFullYear();
  const startYear = month >= 3 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

/**
 * Formats "2026-2027" into "FY 2026-27 (Apr 1, 2026 – Mar 31, 2027)".
 * @param {string} fy
 */
export function formatFinancialYearLabel(fy) {
  const [startStr, endStr] = String(fy).split('-');
  if (!startStr || !endStr) {
    return fy;
  }
  return `FY ${startStr}-${endStr.slice(-2)} (Apr 1, ${startStr} – Mar 31, ${endStr})`;
}

/**
 * Short FY label like "FY 2026-27".
 * @param {string} fy
 */
export function formatShortFyLabel(fy) {
  const [startStr, endStr] = String(fy).split('-');
  if (!startStr || !endStr) {
    return fy;
  }
  return `FY ${startStr}-${endStr.slice(-2)}`;
}

/**
 * Builds selectable Financial Year options around the current FY.
 * @param {Date} [date]
 */
export function getFinancialYearOptions(date = new Date()) {
  const current = getCurrentFinancialYear(date);
  const currentStart = Number(current.split('-')[0]);
  const options = [];

  for (let offset = -2; offset <= 2; offset += 1) {
    const startYear = currentStart + offset;
    const value = `${startYear}-${startYear + 1}`;
    options.push({
      value,
      label: formatFinancialYearLabel(value),
    });
  }

  return options;
}

/**
 * Formats INR currency using Indian numbering system in whole rupees without paisa (e.g. "₹14,20,828").
 * @param {number} amount
 */
export function formatCurrencyInr(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) {
    return '₹0';
  }
  const rounded = Math.round(value) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(rounded);
}

/**
 * Formats NB amounts like 200000 as "2 Lakhs" when exact, or INR otherwise.
 * @param {number} amount
 */
export function formatNbAmount(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) {
    return String(amount);
  }
  if (value >= 100000 && value % 100000 === 0) {
    const lakhs = value / 100000;
    return `${lakhs} ${lakhs === 1 ? 'Lakh' : 'Lakhs'}`;
  }
  return formatCurrencyInr(value);
}

/**
 * Formats whole rupee numbers using Indian digit grouping without decimals (e.g. 1,50,000).
 * @param {number} amount
 */
export function formatIndianNumber(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) {
    return String(amount);
  }
  const rounded = Math.round(value) || 0;
  return rounded.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

/**
 * Formats a date in Asia/Kolkata locale (DD MMM YYYY).
 * @param {string|Date} rawDate
 */
export function formatDateIn(rawDate) {
  if (!rawDate) {
    return '—';
  }
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  return parsed.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
