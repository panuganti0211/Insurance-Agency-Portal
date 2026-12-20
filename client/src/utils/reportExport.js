import * as XLSX from 'xlsx';
import { formatDateIn, formatIndianNumber } from './financialYear.js';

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

function buildMatrixSheetData(reportData, matrixRows, visibleClubs) {
  const titleRow = [
    `${reportData.fyTitle} - ${reportData.monthFullTitle} (Provisional)`,
  ];

  const groupHeader = ['IA NAME', 'IA CODE', 'NOP', 'MTD NB', 'YTD NB', 'YTD PROTECTION'];
  const subHeader = ['', '', "Policy's", 'PREMIUM', 'PREMIUM', 'PREMIUM'];
  const targetHeader = ['', '', '', '', '', ''];

  visibleClubs.forEach((club) => {
    groupHeader.push(club.clubName.toUpperCase(), '', '');
    subHeader.push('NB', 'PROTECTION', 'NOP');
    targetHeader.push(
      formatIndianNumber(club.nbTarget),
      formatIndianNumber(club.protectionTarget),
      club.minNops
    );
  });

  groupHeader.push('CLUBS ACHIEVED');
  subHeader.push('HIGHEST');
  targetHeader.push('');

  const dataRows = matrixRows.map((row) => {
    const clubMap = new Map(row.clubs.map((c) => [c._id, c]));
    const cells = [
      row.name,
      row.iaCode,
      row.nop,
      row.mtdNb,
      row.ytdNb,
      row.ytdProtection,
    ];

    visibleClubs.forEach((club) => {
      const status = clubMap.get(club._id);
      if (!status) {
        cells.push('', '', '');
      } else {
        cells.push(
          status.nbAchieved ? 'Achieved' : status.nbDelta,
          status.protectionAchieved ? 'Achieved' : status.protectionDelta,
          status.nopAchieved ? 'Achieved' : status.nopDelta
        );
      }
    });

    cells.push(row.highestClub);
    return cells;
  });

  const totals = matrixRows.reduce(
    (acc, r) => ({
      nop: acc.nop + r.nop,
      mtdNb: acc.mtdNb + r.mtdNb,
      ytdNb: acc.ytdNb + r.ytdNb,
      ytdProtection: acc.ytdProtection + r.ytdProtection,
    }),
    { nop: 0, mtdNb: 0, ytdNb: 0, ytdProtection: 0 }
  );

  const totalRow = [
    'TOTAL',
    '',
    totals.nop,
    totals.mtdNb,
    totals.ytdNb,
    totals.ytdProtection,
  ];
  visibleClubs.forEach(() => totalRow.push('', '', ''));
  totalRow.push('');

  return {
    aoa: [titleRow, groupHeader, subHeader, targetHeader, ...dataRows, totalRow],
    totalCols: groupHeader.length,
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
    'Protection (Protection Premium)',
    'No. Policies',
    'Premium (Total)',
    'Protection (Protection Premium)',
  ];

  const rows = matrixRows.map((row) => [
    row.name,
    row.iaCode,
    row.mtdNop || 0,
    row.mtdNb || 0,
    row.mtdProtection || 0,
    row.nop || 0,
    row.ytdNb || 0,
    row.ytdProtection || 0,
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
    totals.mtdNb,
    totals.mtdProtection,
    totals.nop,
    totals.ytdNb,
    totals.ytdProtection,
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
      biz.commissionAmount !== undefined && biz.commissionAmount !== null;
    if (hasAmt) {
      totalCommission += Number(biz.commissionAmount) || 0;
    }

    return [
      biz.lmId?.iaCode || '',
      biz.lmId?.name || '',
      biz.customerName,
      biz.policyName || biz.policyNumber || '',
      Number(biz.premium) || 0,
      hasPct ? Number(biz.commissionPercentage) : '',
      hasAmt ? Number(biz.commissionAmount) : '',
      biz.policyType,
      formatDateIn(biz.businessDate || biz.createdAt),
    ];
  });

  const totalRow = [
    'TOTAL',
    '',
    '',
    `${reportData.policiesReport.summary.totalNop} Policies`,
    reportData.policiesReport.summary.totalNb,
    '',
    Math.round(totalCommission * 100) / 100,
    '',
    '',
  ];

  return [titleRow, headerRow, ...rows, totalRow];
}

function appendMatrixSheet(wb, reportData, matrixRows, visibleClubs) {
  const matrix = buildMatrixSheetData(reportData, matrixRows, visibleClubs);
  const wsMatrix = XLSX.utils.aoa_to_sheet(matrix.aoa);

  const merges = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, matrix.totalCols - 1) } },
  ];
  visibleClubs.forEach((_, idx) => {
    const startCol = 6 + idx * 3;
    merges.push({ s: { r: 1, c: startCol }, e: { r: 1, c: startCol + 2 } });
  });
  wsMatrix['!merges'] = merges;

  wsMatrix['!cols'] = [
    { wch: 28 },
    { wch: 13 },
    { wch: 8 },
    { wch: 13 },
    { wch: 14 },
    { wch: 15 },
    ...visibleClubs.flatMap(() => [{ wch: 12 }, { wch: 13 }, { wch: 10 }]),
    { wch: 18 },
  ];

  XLSX.utils.book_append_sheet(wb, wsMatrix, 'LM Club Matrix');
}

function appendPremiumSheet(wb, reportData, matrixRows) {
  const premiumAoa = buildPremiumSheetData(reportData, matrixRows);
  const wsPremium = XLSX.utils.aoa_to_sheet(premiumAoa);
  wsPremium['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
    { s: { r: 1, c: 2 }, e: { r: 1, c: 4 } },
    { s: { r: 1, c: 5 }, e: { r: 1, c: 7 } },
  ];
  wsPremium['!cols'] = [
    { wch: 28 },
    { wch: 13 },
    { wch: 13 },
    { wch: 16 },
    { wch: 18 },
    { wch: 13 },
    { wch: 16 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPremium, 'LM Premium Reports');
}

function appendPoliciesSheet(wb, reportData) {
  const policiesAoa = buildPoliciesSheetData(reportData);
  const wsPolicies = XLSX.utils.aoa_to_sheet(policiesAoa);
  wsPolicies['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 8 } }];
  wsPolicies['!cols'] = [
    { wch: 13 },
    { wch: 28 },
    { wch: 26 },
    { wch: 28 },
    { wch: 16 },
    { wch: 11 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPolicies, 'Policies Report');
}

export function buildMbgSheetData(reportData, mbgRowsOverride) {
  const rows = Array.isArray(mbgRowsOverride)
    ? mbgRowsOverride
    : reportData?.mbgReport?.rows || [];
  const financialYear = reportData?.financialYear || '';

  const aoa = [
    [
      `MBG Qualification Report - FY ${financialYear} (${rows.length} LMs)`,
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
      row.totalPremium || 0,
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

function appendMbgSheet(wb, reportData, mbgRowsOverride) {
  const mbgAoa = buildMbgSheetData(reportData, mbgRowsOverride);
  const wsMbg = XLSX.utils.aoa_to_sheet(mbgAoa);
  wsMbg['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 12 } }];
  wsMbg['!cols'] = [
    { wch: 7 },
    { wch: 14 },
    { wch: 13 },
    { wch: 28 },
    { wch: 15 },
    { wch: 11 },
    { wch: 16 },
    { wch: 16 },
    { wch: 24 },
    { wch: 24 },
    { wch: 26 },
    { wch: 32 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMbg, 'MBG Qualification');
}

export function exportActiveExcel(
  activeTab,
  reportData,
  matrixRows,
  visibleClubs,
  mbgRowsOverride
) {
  const wb = XLSX.utils.book_new();
  const safePeriod = reportData.monthKey || reportData.financialYear;

  if (activeTab === 'matrix') {
    appendMatrixSheet(wb, reportData, matrixRows, visibleClubs);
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
  visibleClubs,
  mbgRowsOverride
) {
  const wb = XLSX.utils.book_new();
  appendMatrixSheet(wb, reportData, matrixRows, visibleClubs);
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
  visibleClubs,
  mbgRowsOverride
) {
  let aoa;
  let suffix;
  if (activeTab === 'matrix') {
    aoa = buildMatrixSheetData(reportData, matrixRows, visibleClubs).aoa;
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
