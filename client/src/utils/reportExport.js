import XLSX from 'xlsx-js-style';
import { formatDateIn } from './financialYear.js';
import { getClubAppearance } from './clubAppearance.js';

const BORDER_THIN = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const BORDER_TOTAL = {
  top: { style: 'medium', color: { rgb: '0F2942' } },
  bottom: { style: 'double', color: { rgb: '0F2942' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const INR_NUM_FMT = '#,##,##0';
const INR_DEC_FMT = INR_NUM_FMT;

function toWholeRupees(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return 0;
  }
  const rounded = Math.round(num);
  return rounded === 0 ? 0 : rounded;
}

const STYLE_TITLE = {
  font: { name: 'Calibri', sz: 13, bold: true, color: { rgb: 'FFFFFF' } },
  fill: { fgColor: { rgb: '0F2942' } },
  alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  border: BORDER_THIN,
};

function headerStyle(bgHex = '1E3A5F', textHex = 'FFFFFF') {
  return {
    font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: textHex } },
    fill: { fgColor: { rgb: bgHex } },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    border: BORDER_THIN,
  };
}

function dataCellStyle({
  isEven = false,
  bold = false,
  bgHex = null,
  textHex = '0F172A',
  numFmt = null,
} = {}) {
  const style = {
    font: { name: 'Calibri', sz: 10, bold, color: { rgb: textHex } },
    fill: { fgColor: { rgb: bgHex || (isEven ? 'F8FAFC' : 'FFFFFF') } },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: false },
    border: BORDER_THIN,
  };
  if (numFmt) {
    style.numFmt = numFmt;
  }
  return style;
}

function totalCellStyle({ numFmt = null } = {}) {
  const style = {
    font: { name: 'Calibri', sz: 10.5, bold: true, color: { rgb: '0F2942' } },
    fill: { fgColor: { rgb: 'E2E8F0' } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: BORDER_TOTAL,
  };
  if (numFmt) {
    style.numFmt = numFmt;
  }
  return style;
}

function ensureCell(ws, r, c) {
  const addr = XLSX.utils.encode_cell({ r, c });
  if (!ws[addr]) {
    ws[addr] = { t: 's', v: '' };
  }
  return ws[addr];
}

function styleRange(ws, startR, endR, startC, endC, styleObj) {
  for (let r = startR; r <= endR; r += 1) {
    for (let c = startC; c <= endC; c += 1) {
      const cell = ensureCell(ws, r, c);
      cell.s = styleObj;
    }
  }
}

function csvCell(val) {
  const str = String(val ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function getNextClubFallback(row, clubNorms) {
  if (row.nextClub) {
    return row.nextClub;
  }
  const clubs = [...(row.clubs || [])].sort(
    (a, b) => (Number(a.nbTarget) || 0) - (Number(b.nbTarget) || 0)
  );
  if (clubs.length > 0) {
    const eligible = clubs.filter(
      (c) =>
        (Number(row.ytdNb) || 0) >= (Number(c.nbTarget) || 0) &&
        (Number(row.nop) || 0) >= (Number(c.minNops) || 0)
    );
    const highestEligible = eligible.at(-1) || null;
    if (!highestEligible) {
      return clubs[0];
    }
    if (!highestEligible.qualified) {
      return highestEligible;
    }
    return clubs[clubs.indexOf(highestEligible) + 1] || null;
  }
  if (Array.isArray(clubNorms) && clubNorms.length > 0 && row.highestClub === 'NO') {
    const firstNorm = [...clubNorms].sort(
      (a, b) => (Number(a.nbTarget) || 0) - (Number(b.nbTarget) || 0)
    )[0];
    return {
      clubName: firstNorm.clubName,
      nbAchieved: (row.ytdNb || 0) >= firstNorm.nbTarget,
      nbDelta: Math.min(0, (row.ytdNb || 0) - firstNorm.nbTarget),
      protectionAchieved: (row.ytdProtection || 0) >= firstNorm.protectionTarget,
      protectionDelta: Math.min(
        0,
        (row.ytdProtection || 0) - firstNorm.protectionTarget
      ),
      nopAchieved: (row.nop || 0) >= firstNorm.minNops,
      nopDelta: Math.min(0, (row.nop || 0) - firstNorm.minNops),
    };
  }
  return null;
}

export function buildMatrixSheetData(reportData, matrixRows) {
  const titleRow = [
    `${reportData.monthFullTitle} — ${reportData.fyTitle} (Provisional)`,
  ];

  const groupHeader = [
    'IA NAME',
    'IA CODE',
    'NOP',
    'YTD NB',
    'YTD PROTECTION',
    'CLUB',
    'REQUIRED / SHORTFALL FOR TARGET CLUB',
    '',
    '',
    '',
  ];

  const subHeader = [
    '',
    '',
    'Policies',
    'Premium',
    'Premium',
    'PRESENT CLUB\n(Achievement)',
    'Target Club',
    'NB Shortfall',
    'Protection Shortfall',
    'Min NOP Shortfall',
  ];

  const clubNorms = reportData?.clubNorms || [];
  const dataRows = matrixRows.map((row) => {
    const nextClub = getNextClubFallback(row, clubNorms);
    return [
      row.name,
      row.iaCode,
      row.nop || 0,
      toWholeRupees(row.ytdNb),
      toWholeRupees(row.ytdProtection),
      row.highestClub || 'NO',
      nextClub
        ? nextClub.clubName
        : row.highestClubAchieved
          ? 'Highest Club Achieved'
          : 'NO',
      nextClub
        ? nextClub.nbAchieved
          ? 'Achieved'
          : toWholeRupees(nextClub.nbDelta)
        : 'Achieved',
      nextClub
        ? nextClub.protectionAchieved
          ? 'Achieved'
          : toWholeRupees(nextClub.protectionDelta)
        : 'Achieved',
      nextClub
        ? nextClub.nopAchieved
          ? 'Achieved'
          : nextClub.nopDelta
        : 'Achieved',
    ];
  });

  const totals = matrixRows.reduce(
    (acc, r) => ({
      nop: acc.nop + (r.nop || 0),
      ytdNb: acc.ytdNb + (r.ytdNb || 0),
      ytdProtection: acc.ytdProtection + (r.ytdProtection || 0),
    }),
    { nop: 0, ytdNb: 0, ytdProtection: 0 }
  );

  const totalRow = [
    `TOTAL (${matrixRows.length} LMs)`,
    '',
    totals.nop,
    toWholeRupees(totals.ytdNb),
    toWholeRupees(totals.ytdProtection),
    '',
    '',
    '',
    '',
    '',
  ];

  return {
    aoa: [titleRow, groupHeader, subHeader, ...dataRows, totalRow],
    totalCols: 10,
  };
}

function buildPremiumSheetData(reportData, matrixRows) {
  const titleRow = [
    `LM Premium Reports — ${reportData.fyTitle} | MTD: ${reportData.monthFullTitle} (Provisional)`,
  ];
  const groupRow = [
    'IA NAME',
    'IA CODE',
    `MTD (${reportData.monthLabel})`,
    '',
    '',
    `YTD (${reportData.financialYear})`,
    '',
    '',
  ];
  const subRow = [
    '',
    '',
    'No. Policies',
    'Premium (Total)',
    'Protection Premium',
    'No. Policies',
    'Premium (Total)',
    'Protection Premium',
  ];

  const rows = matrixRows.map((row) => [
    row.name,
    row.iaCode,
    row.mtdNop || 0,
    toWholeRupees(row.mtdNb),
    toWholeRupees(row.mtdProtection),
    row.nop || 0,
    toWholeRupees(row.ytdNb),
    toWholeRupees(row.ytdProtection),
  ]);

  const totals = matrixRows.reduce(
    (acc, r) => ({
      mtdNop: acc.mtdNop + (r.mtdNop || 0),
      mtdNb: acc.mtdNb + (r.mtdNb || 0),
      mtdProtection: acc.mtdProtection + (r.mtdProtection || 0),
      nop: acc.nop + (r.nop || 0),
      ytdNb: acc.ytdNb + (r.ytdNb || 0),
      ytdProtection: acc.ytdProtection + (r.ytdProtection || 0),
    }),
    {
      mtdNop: 0,
      mtdNb: 0,
      mtdProtection: 0,
      nop: 0,
      ytdNb: 0,
      ytdProtection: 0,
    }
  );

  const totalRow = [
    `TOTAL (${matrixRows.length} LMs)`,
    '',
    totals.mtdNop,
    toWholeRupees(totals.mtdNb),
    toWholeRupees(totals.mtdProtection),
    totals.nop,
    toWholeRupees(totals.ytdNb),
    toWholeRupees(totals.ytdProtection),
  ];

  return [titleRow, groupRow, subRow, ...rows, totalRow];
}

function buildPoliciesSheetData(reportData) {
  const titleRow = [
    `Policies Report — ${reportData.periodLabel} (${reportData.fyTitle}) [Provisional]`,
  ];
  const headerRow = [
    'IA Code',
    'LM Name',
    'Customer Name',
    'Policy Name',
    'Premium (INR)',
    'Comm. (%)',
    'Commission (INR)',
    'Policy Type',
    'Business Date',
  ];

  let totalCommission = 0;
  const rows = reportData.policiesReport.items.map((biz) => {
    const hasPct =
      biz.commissionPercentage !== undefined &&
      biz.commissionPercentage !== null;
    const hasAmt =
      biz.commissionAmount !== undefined &&
      biz.commissionAmount !== null;
    if (hasAmt) {
      totalCommission += Number(biz.commissionAmount) || 0;
    }

    return [
      biz.lmId?.iaCode || '',
      biz.lmId?.name || '',
      biz.customerName,
      biz.policyName || biz.policyNumber || '',
      toWholeRupees(biz.premium),
      hasPct ? Number(biz.commissionPercentage) : '',
      hasAmt ? toWholeRupees(biz.commissionAmount) : '',
      biz.policyType,
      formatDateIn(biz.businessDate || biz.createdAt),
    ];
  });

  const totalRow = [
    'TOTAL',
    '',
    '',
    `${reportData.policiesReport.summary.totalNop} Policies`,
    toWholeRupees(reportData.policiesReport.summary.totalNb),
    '',
    toWholeRupees(totalCommission),
    '',
    '',
  ];

  return [titleRow, headerRow, ...rows, totalRow];
}

export function buildMbgSheetData(reportData, mbgRowsOverride) {
  const rows = Array.isArray(mbgRowsOverride)
    ? mbgRowsOverride
    : reportData?.mbgReport?.rows || [];
  const financialYear = reportData?.financialYear || '';

  const aoa = [
    [
      `MBG Qualification Report — FY ${financialYear} (${rows.length} LMs)`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ],
    [
      'S.No.',
      'Financial Year',
      'IA Code',
      'LM Name',
      'Mobile Number',
      'Total NOP',
      'Total Premium',
      'Eligible Policies',
      'Eligible Protection Policies',
      'Remaining Eligible Policies',
      'Remaining Protection Policies',
      'Qualification Method',
      'MBG Status',
    ],
  ];

  rows.forEach((row, index) => {
    aoa.push([
      index + 1,
      row.financialYear || financialYear,
      row.iaCode || '',
      row.name || '',
      row.mobileNumber || '',
      row.totalNop || 0,
      toWholeRupees(row.totalPremium),
      row.eligiblePoliciesCount || 0,
      row.eligibleProtectionPoliciesCount || 0,
      row.remainingEligiblePolicies || 0,
      row.remainingProtectionPolicies || 0,
      row.qualificationMethodLabel || 'Not Qualified',
      row.isMBGQualified ? 'MBG Qualified' : `Not Qualified (${row.subStatus})`,
    ]);
  });

  return aoa;
}

function appendMatrixSheet(wb, reportData, matrixRows) {
  const matrix = buildMatrixSheetData(reportData, matrixRows);
  const ws = XLSX.utils.aoa_to_sheet(matrix.aoa);

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 9 } },
    { s: { r: 1, c: 0 }, e: { r: 2, c: 0 } },
    { s: { r: 1, c: 1 }, e: { r: 2, c: 1 } },
    { s: { r: 1, c: 6 }, e: { r: 1, c: 9 } },
  ];

  ws['!cols'] = [
    { wch: 28 },
    { wch: 14 },
    { wch: 11 },
    { wch: 15 },
    { wch: 16 },
    { wch: 19 },
    { wch: 19 },
    { wch: 15 },
    { wch: 18 },
    { wch: 16 },
  ];

  const rowCount = matrix.aoa.length;
  ws['!rows'] = [
    { hpt: 28 },
    { hpt: 22 },
    { hpt: 28 },
    ...Array.from({ length: Math.max(0, rowCount - 4) }, () => ({ hpt: 20 })),
    { hpt: 23 },
  ];

  const presentHeaderStyle = {
    ...headerStyle('134E4A', 'FFFFFF'),
    border: {
      top: { style: 'thin', color: { rgb: 'CBD5E1' } },
      bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
      left: { style: 'medium', color: { rgb: '0F3F3C' } },
      right: { style: 'medium', color: { rgb: '0F3F3C' } },
    },
  };

  styleRange(ws, 0, 0, 0, 9, STYLE_TITLE);
  styleRange(ws, 1, 2, 0, 4, headerStyle('1E3A5F', 'FFFFFF'));
  styleRange(ws, 1, 1, 6, 9, headerStyle('0D9488', 'FFFFFF'));
  styleRange(ws, 2, 2, 2, 4, headerStyle('F1F5F9', '0F2942'));
  styleRange(ws, 2, 2, 6, 9, headerStyle('F1F5F9', '0F2942'));
  styleRange(ws, 1, 2, 5, 5, presentHeaderStyle);

  for (let r = 3; r < rowCount - 1; r += 1) {
    const isEven = (r - 3) % 2 === 1;
    ensureCell(ws, r, 0).s = dataCellStyle({ isEven, bold: true });
    ensureCell(ws, r, 1).s = dataCellStyle({ isEven });
    ensureCell(ws, r, 2).s = dataCellStyle({
      isEven,
      bold: true,
      numFmt: INR_NUM_FMT,
    });
    ensureCell(ws, r, 3).s = dataCellStyle({
      isEven,
      bold: true,
      numFmt: INR_DEC_FMT,
    });
    ensureCell(ws, r, 4).s = dataCellStyle({
      isEven,
      numFmt: INR_DEC_FMT,
    });

    const presentCell = ensureCell(ws, r, 5);
    const clubStyle = getClubAppearance(presentCell.v);
    presentCell.s = {
      ...dataCellStyle({
        isEven,
        bold: clubStyle.isQualified,
        bgHex: clubStyle.bgHex,
        textHex: clubStyle.textHex,
      }),
      border: {
        top: { style: 'thin', color: { rgb: 'CBD5E1' } },
        bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
        left: { style: 'medium', color: { rgb: '94A3B8' } },
        right: { style: 'medium', color: { rgb: '94A3B8' } },
      },
    };

    ensureCell(ws, r, 6).s = dataCellStyle({
      isEven,
      align: 'center',
      bold: true,
      textHex: '0F2942',
    });

    for (let c = 7; c <= 9; c += 1) {
      const cell = ensureCell(ws, r, c);
      const isAchieved = cell.v === 'Achieved';
      cell.s = dataCellStyle({
        isEven,
        align: isAchieved ? 'center' : 'right',
        bold: true,
        bgHex: isAchieved ? 'DCFCE7' : 'FEF2F2',
        textHex: isAchieved ? '15803D' : 'B91C1C',
        numFmt: isAchieved ? null : INR_NUM_FMT,
      });
    }
  }

  const totalIdx = rowCount - 1;
  styleRange(ws, totalIdx, totalIdx, 0, 9, totalCellStyle());
  ensureCell(ws, totalIdx, 2).s = totalCellStyle({
    align: 'right',
    numFmt: INR_NUM_FMT,
  });
  ensureCell(ws, totalIdx, 3).s = totalCellStyle({
    align: 'right',
    numFmt: INR_DEC_FMT,
  });
  ensureCell(ws, totalIdx, 4).s = totalCellStyle({
    align: 'right',
    numFmt: INR_DEC_FMT,
  });

  XLSX.utils.book_append_sheet(wb, ws, 'LM Club Matrix');
}

function appendPremiumSheet(wb, reportData, matrixRows) {
  const premiumAoa = buildPremiumSheetData(reportData, matrixRows);
  const ws = XLSX.utils.aoa_to_sheet(premiumAoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
    { s: { r: 1, c: 0 }, e: { r: 2, c: 0 } },
    { s: { r: 1, c: 1 }, e: { r: 2, c: 1 } },
    { s: { r: 1, c: 2 }, e: { r: 1, c: 4 } },
    { s: { r: 1, c: 5 }, e: { r: 1, c: 7 } },
  ];
  ws['!cols'] = [
    { wch: 28 },
    { wch: 14 },
    { wch: 14 },
    { wch: 18 },
    { wch: 20 },
    { wch: 14 },
    { wch: 18 },
    { wch: 20 },
  ];

  const rowCount = premiumAoa.length;
  ws['!rows'] = [
    { hpt: 28 },
    { hpt: 22 },
    { hpt: 22 },
    ...Array.from({ length: Math.max(0, rowCount - 4) }, () => ({ hpt: 20 })),
    { hpt: 23 },
  ];

  styleRange(ws, 0, 0, 0, 7, STYLE_TITLE);
  styleRange(ws, 1, 2, 0, 1, headerStyle('1E3A5F', 'FFFFFF'));
  styleRange(ws, 1, 1, 2, 4, headerStyle('0D9488', 'FFFFFF'));
  styleRange(ws, 1, 1, 5, 7, headerStyle('0F2942', 'FFFFFF'));
  styleRange(ws, 2, 2, 2, 7, headerStyle('F1F5F9', '0F2942'));

  for (let r = 3; r < rowCount - 1; r += 1) {
    const isEven = (r - 3) % 2 === 1;
    ensureCell(ws, r, 0).s = dataCellStyle({ isEven, bold: true });
    ensureCell(ws, r, 1).s = dataCellStyle({ isEven, align: 'center' });
    ensureCell(ws, r, 2).s = dataCellStyle({
      isEven,
      align: 'right',
      numFmt: INR_NUM_FMT,
    });
    ensureCell(ws, r, 3).s = dataCellStyle({
      isEven,
      align: 'right',
      bold: true,
      numFmt: INR_DEC_FMT,
    });
    ensureCell(ws, r, 4).s = dataCellStyle({
      isEven,
      align: 'right',
      numFmt: INR_DEC_FMT,
    });
    ensureCell(ws, r, 5).s = dataCellStyle({
      isEven,
      align: 'right',
      bold: true,
      numFmt: INR_NUM_FMT,
    });
    ensureCell(ws, r, 6).s = dataCellStyle({
      isEven,
      align: 'right',
      bold: true,
      numFmt: INR_DEC_FMT,
    });
    ensureCell(ws, r, 7).s = dataCellStyle({
      isEven,
      align: 'right',
      numFmt: INR_DEC_FMT,
    });
  }

  const totalIdx = rowCount - 1;
  styleRange(ws, totalIdx, totalIdx, 0, 7, totalCellStyle());
  [2, 5].forEach((c) => {
    ensureCell(ws, totalIdx, c).s = totalCellStyle({
      align: 'right',
      numFmt: INR_NUM_FMT,
    });
  });
  [3, 4, 6, 7].forEach((c) => {
    ensureCell(ws, totalIdx, c).s = totalCellStyle({
      align: 'right',
      numFmt: INR_DEC_FMT,
    });
  });

  XLSX.utils.book_append_sheet(wb, ws, 'LM Premium Reports');
}

function appendPoliciesSheet(wb, reportData) {
  const policiesAoa = buildPoliciesSheetData(reportData);
  const ws = XLSX.utils.aoa_to_sheet(policiesAoa);
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }];
  ws['!cols'] = [
    { wch: 14 },
    { wch: 28 },
    { wch: 26 },
    { wch: 28 },
    { wch: 16 },
    { wch: 12 },
    { wch: 16 },
    { wch: 14 },
    { wch: 15 },
  ];

  const rowCount = policiesAoa.length;
  ws['!rows'] = [
    { hpt: 28 },
    { hpt: 23 },
    ...Array.from({ length: Math.max(0, rowCount - 3) }, () => ({ hpt: 20 })),
    { hpt: 23 },
  ];

  styleRange(ws, 0, 0, 0, 8, STYLE_TITLE);
  styleRange(ws, 1, 1, 0, 8, headerStyle('1E3A5F', 'FFFFFF'));

  for (let r = 2; r < rowCount - 1; r += 1) {
    const isEven = (r - 2) % 2 === 1;
    ensureCell(ws, r, 0).s = dataCellStyle({ isEven, align: 'center' });
    ensureCell(ws, r, 1).s = dataCellStyle({ isEven, bold: true });
    ensureCell(ws, r, 2).s = dataCellStyle({ isEven });
    ensureCell(ws, r, 3).s = dataCellStyle({ isEven });
    ensureCell(ws, r, 4).s = dataCellStyle({
      isEven,
      align: 'right',
      bold: true,
      numFmt: INR_DEC_FMT,
    });
    ensureCell(ws, r, 5).s = dataCellStyle({
      isEven,
      align: 'right',
      numFmt: '0.##',
    });
    ensureCell(ws, r, 6).s = dataCellStyle({
      isEven,
      align: 'right',
      numFmt: INR_DEC_FMT,
    });
    ensureCell(ws, r, 7).s = dataCellStyle({ isEven, align: 'center' });
    ensureCell(ws, r, 8).s = dataCellStyle({ isEven, align: 'center' });
  }

  const totalIdx = rowCount - 1;
  styleRange(ws, totalIdx, totalIdx, 0, 8, totalCellStyle());
  ensureCell(ws, totalIdx, 4).s = totalCellStyle({
    align: 'right',
    numFmt: INR_DEC_FMT,
  });
  ensureCell(ws, totalIdx, 6).s = totalCellStyle({
    align: 'right',
    numFmt: INR_DEC_FMT,
  });

  XLSX.utils.book_append_sheet(wb, ws, 'Policies Report');
}

function appendMbgSheet(wb, reportData, mbgRowsOverride) {
  const mbgAoa = buildMbgSheetData(reportData, mbgRowsOverride);
  const ws = XLSX.utils.aoa_to_sheet(mbgAoa);
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 12 } }];
  ws['!cols'] = [
    { wch: 8 },
    { wch: 15 },
    { wch: 14 },
    { wch: 28 },
    { wch: 16 },
    { wch: 12 },
    { wch: 16 },
    { wch: 16 },
    { wch: 22 },
    { wch: 22 },
    { wch: 24 },
    { wch: 32 },
    { wch: 24 },
  ];

  const rowCount = mbgAoa.length;
  ws['!rows'] = [
    { hpt: 28 },
    { hpt: 24 },
    ...Array.from({ length: Math.max(0, rowCount - 2) }, () => ({ hpt: 20 })),
  ];

  styleRange(ws, 0, 0, 0, 12, STYLE_TITLE);
  styleRange(ws, 1, 1, 0, 12, headerStyle('1E3A5F', 'FFFFFF'));

  for (let r = 2; r < rowCount; r += 1) {
    const isEven = (r - 2) % 2 === 1;
    ensureCell(ws, r, 0).s = dataCellStyle({ isEven, align: 'center' });
    ensureCell(ws, r, 1).s = dataCellStyle({ isEven, align: 'center' });
    ensureCell(ws, r, 2).s = dataCellStyle({ isEven, align: 'center' });
    ensureCell(ws, r, 3).s = dataCellStyle({ isEven, bold: true });
    ensureCell(ws, r, 4).s = dataCellStyle({ isEven, align: 'center' });
    ensureCell(ws, r, 5).s = dataCellStyle({
      isEven,
      align: 'right',
      numFmt: INR_NUM_FMT,
    });
    ensureCell(ws, r, 6).s = dataCellStyle({
      isEven,
      align: 'right',
      bold: true,
      numFmt: INR_DEC_FMT,
    });
    [7, 8, 9, 10].forEach((c) => {
      ensureCell(ws, r, c).s = dataCellStyle({
        isEven,
        align: 'right',
        numFmt: INR_NUM_FMT,
      });
    });

    const statusCell = ensureCell(ws, r, 12);
    const qualified = statusCell.v === 'MBG Qualified';
    ensureCell(ws, r, 11).s = dataCellStyle({
      isEven,
      textHex: qualified ? '15803D' : '475569',
    });
    statusCell.s = dataCellStyle({
      isEven,
      align: 'center',
      bold: true,
      bgHex: qualified ? 'DCFCE7' : 'FEF3C7',
      textHex: qualified ? '15803D' : 'B45309',
    });
  }

  XLSX.utils.book_append_sheet(wb, ws, 'MBG Qualification');
}

export function exportActiveExcel(
  activeTab,
  reportData,
  matrixRows,
  _visibleClubs,
  mbgRowsOverride
) {
  const wb = XLSX.utils.book_new();
  const safePeriod = reportData.monthKey || reportData.financialYear;

  if (activeTab === 'matrix') {
    appendMatrixSheet(wb, reportData, matrixRows);
    XLSX.writeFile(
      wb,
      `LM_Club_Matrix_${reportData.financialYear}_${safePeriod}.xlsx`
    );
  } else if (activeTab === 'premium') {
    appendPremiumSheet(wb, reportData, matrixRows);
    XLSX.writeFile(
      wb,
      `LM_Premium_Reports_${reportData.financialYear}_${safePeriod}.xlsx`
    );
  } else if (activeTab === 'mbg') {
    appendMbgSheet(wb, reportData, mbgRowsOverride);
    XLSX.writeFile(
      wb,
      `MBG_Qualification_Report_${reportData.financialYear}.xlsx`
    );
  } else {
    appendPoliciesSheet(wb, reportData);
    XLSX.writeFile(wb, `Policies_Report_${reportData.financialYear}.xlsx`);
  }
}

export function exportCombinedExcel(
  reportData,
  matrixRows,
  _visibleClubs,
  mbgRowsOverride
) {
  const wb = XLSX.utils.book_new();
  appendMatrixSheet(wb, reportData, matrixRows);
  appendPremiumSheet(wb, reportData, matrixRows);
  appendPoliciesSheet(wb, reportData);
  appendMbgSheet(wb, reportData, mbgRowsOverride);

  const safePeriod = reportData.monthKey || reportData.financialYear;
  XLSX.writeFile(
    wb,
    `Agency_All_Reports_${reportData.financialYear}_${safePeriod}.xlsx`
  );
}

export function exportActiveCsv(
  activeTab,
  reportData,
  matrixRows,
  _visibleClubs,
  mbgRowsOverride
) {
  let aoa;
  let suffix;
  if (activeTab === 'matrix') {
    aoa = buildMatrixSheetData(reportData, matrixRows).aoa;
    suffix = 'LM_Club_Matrix';
  } else if (activeTab === 'premium') {
    aoa = buildPremiumSheetData(reportData, matrixRows);
    suffix = 'LM_Premium_Reports';
  } else if (activeTab === 'mbg') {
    aoa = buildMbgSheetData(reportData, mbgRowsOverride);
    suffix = 'MBG_Qualification';
  } else {
    aoa = buildPoliciesSheetData(reportData);
    suffix = 'Policies';
  }

  const csv = aoa.map((row) => row.map(csvCell).join(',')).join('\r\n');
  downloadBlob(
    csv,
    `${suffix}_${reportData.financialYear}.csv`,
    'text/csv;charset=utf-8;'
  );
}
