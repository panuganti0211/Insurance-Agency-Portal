import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { fetchReportsData } from '../api/client.js';
import CustomDatePicker from '../components/CustomDatePicker.jsx';
import CustomSelect from '../components/CustomSelect.jsx';
import SearchableLmSelect from '../components/SearchableLmSelect.jsx';
import {
  formatCurrencyInr,
  formatDateIn,
  formatIndianNumber,
} from '../utils/financialYear.js';
import {
  exportActiveCsv,
  exportActiveExcel,
  exportCombinedExcel,
} from '../utils/reportExport.js';

function getTodayIsoInIst() {
  const shifted = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getFyStartIso(fy) {
  const startYear = String(fy || '').split('-')[0] || '2026';
  return `${startYear}-04-01`;
}

export default function ReportsPage({ lms, financialYear, refreshKey }) {
  const [activeTab, setActiveTab] = useState('matrix');
  const [periodMode, setPeriodMode] = useState('monthly');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [startDate, setStartDate] = useState(() =>
    getFyStartIso(financialYear)
  );
  const [endDate, setEndDate] = useState(() => getTodayIsoInIst());
  const [selectedLmId, setSelectedLmId] = useState('');
  const [policyType, setPolicyType] = useState('all');

  const [matrixFilter, setMatrixFilter] = useState('all');
  const [matrixSearch, setMatrixSearch] = useState('');
  const [clubView, setClubView] = useState('all');
  const [mbgStatusFilter, setMbgStatusFilter] = useState('all');
  const [mbgSearch, setMbgSearch] = useState('');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef(null);

  useEffect(() => {
    if (!exportMenuOpen) {
      return undefined;
    }
    const handleOutside = (event) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(event.target)
      ) {
        setExportMenuOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    setSelectedMonth('');
    setStartDate(getFyStartIso(financialYear));
  }, [financialYear]);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await fetchReportsData({
          financialYear,
          periodMode,
          month: selectedMonth,
          startDate: periodMode === 'custom' ? startDate : '',
          endDate: periodMode === 'custom' ? endDate : '',
          lmId: selectedLmId,
          policyType,
        });
        if (active) {
          setData(res);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Failed to load reports');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [
    financialYear,
    periodMode,
    selectedMonth,
    startDate,
    endDate,
    selectedLmId,
    policyType,
    refreshKey,
  ]);

  const visibleClubs = useMemo(() => {
    if (!data?.clubNorms) {
      return [];
    }
    if (clubView === 'core3') {
      const coreNames = new Set(['bsm club', 'dsm club', 'dy.rm club']);
      const filtered = data.clubNorms.filter((c) =>
        coreNames.has(c.clubName.toLowerCase())
      );
      return filtered.length > 0 ? filtered : data.clubNorms;
    }
    return data.clubNorms;
  }, [data, clubView]);

  const filteredMatrixRows = useMemo(() => {
    if (!data?.clubMatrix?.rows) {
      return [];
    }
    const q = matrixSearch.trim().toLowerCase();
    return data.clubMatrix.rows.filter((row) => {
      if (matrixFilter === 'with' && row.nop === 0) {
        return false;
      }
      if (matrixFilter === 'without' && row.nop > 0) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        row.name.toLowerCase().includes(q) ||
        row.iaCode.toLowerCase().includes(q)
      );
    });
  }, [data, matrixFilter, matrixSearch]);

  const matrixTotals = useMemo(
    () =>
      filteredMatrixRows.reduce(
        (acc, r) => ({
          nop: acc.nop + r.nop,
          mtdNop: acc.mtdNop + (r.mtdNop || 0),
          mtdNb: acc.mtdNb + r.mtdNb,
          mtdProtection: acc.mtdProtection + (r.mtdProtection || 0),
          ytdNb: acc.ytdNb + r.ytdNb,
          ytdProtection: acc.ytdProtection + r.ytdProtection,
        }),
        {
          nop: 0,
          mtdNop: 0,
          mtdNb: 0,
          mtdProtection: 0,
          ytdNb: 0,
          ytdProtection: 0,
        }
      ),
    [filteredMatrixRows]
  );

  const filteredMbgRows = useMemo(() => {
    const rows = data?.mbgReport?.rows || [];
    const q = mbgSearch.trim().toLowerCase();

    return rows.filter((row) => {
      if (mbgStatusFilter === 'qualified' && !row.isMBGQualified) {
        return false;
      }
      if (mbgStatusFilter === 'not_qualified' && row.isMBGQualified) {
        return false;
      }
      if (mbgStatusFilter === 'pending' && row.statusFilterKey !== 'pending') {
        return false;
      }
      if (
        mbgStatusFilter === 'no_business' &&
        row.statusFilterKey !== 'no_business'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(row.name || '')
          .toLowerCase()
          .includes(q) ||
        String(row.iaCode || '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [data, mbgStatusFilter, mbgSearch]);

  if (loading && !data) {
    return (
      <div className="stack-lg">
        <div className="skeleton-grid">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="skeleton-card" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="alert alert-error" role="alert">
        {error}
      </div>
    );
  }

  const monthOptions = (data.months || []).map((m) => ({
    value: m.key,
    label: m.label,
  }));

  const policies = data.policiesReport.items;
  const policiesSummary = data.policiesReport.summary;
  const mbgReport = data.mbgReport || {
    financialYear: data.financialYear,
    norms: {},
    summary: {
      totalLMs: 0,
      qualifiedLMs: 0,
      notQualifiedLMs: 0,
      pendingLMs: 0,
      noBusinessLMs: 0,
      qualificationPercentage: 0,
    },
    rows: [],
  };

  return (
    <div className="stack-lg">
      <section className="page-hero no-print">
        <div>
          <div className="eyebrow-row">
            <span className="provisional-pill">
              Provisional (Recorded Premium)
            </span>
            <span className="fy-chip">{data.fyTitle}</span>
          </div>
          <h2>Reports &amp; Exports</h2>
          <p className="muted-text">
            LM Club Qualification Matrix &amp; Filterable Policies Register
            (Monthly, Financial Year, or Custom Date Range).
          </p>
        </div>

        <div className="hero-actions desktop-export-actions">
          <button
            type="button"
            className="btn-teal"
            onClick={() =>
              exportActiveExcel(
                activeTab,
                data,
                filteredMatrixRows,
                visibleClubs,
                filteredMbgRows
              )
            }
          >
            <FileSpreadsheet size={16} />
            <span>Download Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              exportCombinedExcel(
                data,
                filteredMatrixRows,
                visibleClubs,
                filteredMbgRows
              )
            }
            title="Download all 4 reports as separate sheets in one Excel file"
          >
            <FileSpreadsheet size={16} />
            <span>All Reports (.xlsx)</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              exportActiveCsv(
                activeTab,
                data,
                filteredMatrixRows,
                visibleClubs,
                filteredMbgRows
              )
            }
          >
            <Download size={16} />
            <span>CSV</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => window.print()}
          >
            <Printer size={16} />
            <span>Print / PDF</span>
          </button>
        </div>

        <div className="mobile-export-wrap" ref={exportMenuRef}>
          <button
            type="button"
            className="btn-teal mobile-export-btn"
            aria-haspopup="menu"
            aria-expanded={exportMenuOpen}
            onClick={() => setExportMenuOpen((prev) => !prev)}
          >
            <Download size={16} />
            <span>Export</span>
            <ChevronDown
              size={15}
              className={`custom-select-chevron ${exportMenuOpen ? 'rotated' : ''}`}
            />
          </button>

          {exportMenuOpen && (
            <div className="export-menu-dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                className="overflow-menu-item"
                onClick={() => {
                  setExportMenuOpen(false);
                  exportActiveExcel(
                    activeTab,
                    data,
                    filteredMatrixRows,
                    visibleClubs,
                    filteredMbgRows
                  );
                }}
              >
                <FileSpreadsheet size={15} />
                <span>Download Excel</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="overflow-menu-item"
                onClick={() => {
                  setExportMenuOpen(false);
                  exportCombinedExcel(
                    data,
                    filteredMatrixRows,
                    visibleClubs,
                    filteredMbgRows
                  );
                }}
              >
                <FileSpreadsheet size={15} />
                <span>All Reports Excel</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="overflow-menu-item"
                onClick={() => {
                  setExportMenuOpen(false);
                  exportActiveCsv(
                    activeTab,
                    data,
                    filteredMatrixRows,
                    visibleClubs,
                    filteredMbgRows
                  );
                }}
              >
                <Download size={15} />
                <span>CSV</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="overflow-menu-item"
                onClick={() => {
                  setExportMenuOpen(false);
                  window.print();
                }}
              >
                <Printer size={15} />
                <span>Print / PDF</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {data.discrepancyNotes && data.discrepancyNotes.length > 0 && (
        <div className="alert alert-warn no-print" role="status">
          <strong>Club Norm Note:</strong> {data.discrepancyNotes.join(' ')}
        </div>
      )}

      {error && (
        <div className="alert alert-error no-print" role="alert">
          {error}
        </div>
      )}

      <div className="report-tabs-bar no-print" role="tablist" aria-label="Report type">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'matrix'}
          className={`report-tab-btn ${activeTab === 'matrix' ? 'active' : ''}`}
          onClick={() => setActiveTab('matrix')}
        >
          <FileSpreadsheet size={16} className="report-tab-icon" />
          <span className="tab-label-desktop">
            LM Club Matrix ({filteredMatrixRows.length})
          </span>
          <span className="tab-label-mobile">
            Club Matrix ({filteredMatrixRows.length})
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'premium'}
          className={`report-tab-btn ${activeTab === 'premium' ? 'active' : ''}`}
          onClick={() => setActiveTab('premium')}
        >
          <BarChart3 size={16} className="report-tab-icon" />
          <span className="tab-label-desktop">
            LM Premium Reports ({filteredMatrixRows.length})
          </span>
          <span className="tab-label-mobile">
            LM Premium ({filteredMatrixRows.length})
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'policies'}
          className={`report-tab-btn ${activeTab === 'policies' ? 'active' : ''}`}
          onClick={() => setActiveTab('policies')}
        >
          <FileText size={16} className="report-tab-icon" />
          <span className="tab-label-desktop">
            Policies Report ({policies.length})
          </span>
          <span className="tab-label-mobile">
            Policies ({policies.length})
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'mbg'}
          className={`report-tab-btn ${activeTab === 'mbg' ? 'active' : ''}`}
          onClick={() => setActiveTab('mbg')}
        >
          <ShieldCheck size={16} className="report-tab-icon" />
          <span className="tab-label-desktop">
            MBG Qualification ({filteredMbgRows.length})
          </span>
          <span className="tab-label-mobile">
            MBG ({filteredMbgRows.length})
          </span>
        </button>
      </div>

      {activeTab === 'matrix' ? (
        <section className="table-card report-sheet">
          <div className="print-only-header">
            <h2>
              {data.fyTitle} - {data.monthFullTitle}
            </h2>
            <p>
              Provisional Regional Club Qualification Matrix (based on recorded
              premium)
            </p>
          </div>

          <div className="report-banner-header">
            <strong>
              {data.fyTitle} &mdash; {data.monthFullTitle}
            </strong>
          </div>

          <div className="table-toolbar no-print">
            <div className="search-input-wrap wide">
              <Search size={16} className="search-icon" />
              <input
                type="search"
                className="search-input"
                placeholder="Search IA name or IA code..."
                value={matrixSearch}
                onChange={(e) => setMatrixSearch(e.target.value)}
              />
            </div>

            <div className="table-controls">
              <CustomSelect
                size="sm"
                value={data.monthKey}
                options={monthOptions}
                onChange={setSelectedMonth}
                ariaLabel="MTD Month"
                align="right"
                className="period-month-custom"
              />

              <CustomSelect
                value={matrixFilter}
                options={[
                  { value: 'all', label: 'All LMs' },
                  { value: 'with', label: 'With Business' },
                  { value: 'without', label: 'Zero Business' },
                ]}
                onChange={setMatrixFilter}
                ariaLabel="Filter LMs"
                align="right"
                className="toolbar-custom-select"
              />

              <CustomSelect
                value={clubView}
                options={[
                  { value: 'all', label: 'All Configured Clubs' },
                  { value: 'core3', label: 'BSM, DSM & Dy.RM Only' },
                ]}
                onChange={setClubView}
                ariaLabel="Club columns"
                align="right"
                className="toolbar-custom-select"
              />
            </div>
          </div>

          <div className="report-table-scroll sticky-first-col">
            <table className="matrix-table">
              <thead>
                <tr className="matrix-group-row">
                  <th rowSpan={2}>IA NAME</th>
                  <th rowSpan={2} className="num-col">
                    NOP
                    <small>Policies</small>
                  </th>
                  <th rowSpan={2} className="num-col">
                    MTD
                    <small>{data.monthLabel}</small>
                  </th>
                  <th rowSpan={2} className="num-col">
                    YTD
                    <small>NB</small>
                  </th>
                  <th rowSpan={2} className="num-col">
                    YTD
                    <small>PROTECTION</small>
                  </th>
                  {visibleClubs.map((club) => (
                    <th key={club._id} colSpan={3} className="club-group-th">
                      {club.clubName.toUpperCase()}
                    </th>
                  ))}
                  <th rowSpan={2}>CLUBS ACHIEVED</th>
                </tr>
                <tr className="matrix-sub-row">
                  {visibleClubs.map((club) => (
                    <React.Fragment key={club._id}>
                      <th className="num-col">
                        NB
                        <small>{formatIndianNumber(club.nbTarget)}</small>
                      </th>
                      <th className="num-col">
                        PROT.
                        <small>
                          {formatIndianNumber(club.protectionTarget)}
                        </small>
                      </th>
                      <th className="num-col">
                        NOP
                        <small>{club.minNops}</small>
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredMatrixRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6 + visibleClubs.length * 3}
                      className="table-empty"
                    >
                      No LMs match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredMatrixRows.map((row) => {
                    const cellMap = new Map(row.clubs.map((c) => [c._id, c]));
                    return (
                      <tr key={row.lmId}>
                        <td>
                          <Link
                            to={`/lms/${row.lmId}`}
                            className="table-link matrix-lm-link"
                          >
                            <strong>{row.name}</strong>
                            <small>{row.iaCode}</small>
                          </Link>
                        </td>
                        <td className="num-col">
                          <strong>{row.nop}</strong>
                        </td>
                        <td className="num-col">
                          {formatIndianNumber(row.mtdNb)}
                        </td>
                        <td className="num-col">
                          <strong>{formatIndianNumber(row.ytdNb)}</strong>
                        </td>
                        <td className="num-col">
                          {formatIndianNumber(row.ytdProtection)}
                        </td>
                        {visibleClubs.map((club) => {
                          const c = cellMap.get(club._id);
                          if (!c) {
                            return (
                              <React.Fragment key={club._id}>
                                <td>—</td>
                                <td>—</td>
                                <td>—</td>
                              </React.Fragment>
                            );
                          }
                          return (
                            <React.Fragment key={club._id}>
                              <td
                                className={`num-col ${
                                  c.nbAchieved
                                    ? 'cell-achieved'
                                    : 'cell-shortfall'
                                }`}
                              >
                                {c.nbAchieved
                                  ? 'Achieved'
                                  : formatIndianNumber(c.nbDelta)}
                              </td>
                              <td
                                className={`num-col ${
                                  c.protectionAchieved
                                    ? 'cell-achieved'
                                    : 'cell-shortfall'
                                }`}
                              >
                                {c.protectionAchieved
                                  ? 'Achieved'
                                  : formatIndianNumber(c.protectionDelta)}
                              </td>
                              <td
                                className={`num-col ${
                                  c.nopAchieved
                                    ? 'cell-achieved'
                                    : 'cell-shortfall'
                                }`}
                              >
                                {c.nopAchieved ? 'Achieved' : c.nopDelta}
                              </td>
                            </React.Fragment>
                          );
                        })}
                        <td>
                          <span
                            className={`badge ${
                              row.highestClub !== 'NO'
                                ? 'badge-green'
                                : 'badge-muted'
                            }`}
                          >
                            {row.highestClub}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="matrix-total-row">
                  <td>TOTAL ({filteredMatrixRows.length} LMs)</td>
                  <td className="num-col">{matrixTotals.nop}</td>
                  <td className="num-col">
                    {formatCurrencyInr(matrixTotals.mtdNb)}
                  </td>
                  <td className="num-col">
                    {formatCurrencyInr(matrixTotals.ytdNb)}
                  </td>
                  <td className="num-col">
                    {formatCurrencyInr(matrixTotals.ytdProtection)}
                  </td>
                  <td colSpan={visibleClubs.length * 3 + 1} />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      ) : activeTab === 'premium' ? (
        <section className="table-card report-sheet">
          <div className="print-only-header">
            <h2>
              LM Premium Reports &mdash; {data.fyTitle} ({data.monthFullTitle})
            </h2>
            <p>
              Provisional figures based on recorded premium (MTD &amp; YTD)
            </p>
          </div>

          <div className="report-banner-header">
            <strong>
              LM Premium Reports &mdash; {data.fyTitle} (MTD: {data.monthFullTitle})
            </strong>
          </div>

          <div className="table-toolbar no-print">
            <div className="search-input-wrap wide">
              <Search size={16} className="search-icon" />
              <input
                type="search"
                className="search-input"
                placeholder="Search IA name or IA code..."
                value={matrixSearch}
                onChange={(e) => setMatrixSearch(e.target.value)}
              />
            </div>

            <div className="table-controls">
              <CustomSelect
                size="sm"
                value={data.monthKey}
                options={monthOptions}
                onChange={setSelectedMonth}
                ariaLabel="MTD Month"
                align="right"
                className="period-month-custom"
              />

              <CustomSelect
                value={matrixFilter}
                options={[
                  { value: 'all', label: 'All LMs' },
                  { value: 'with', label: 'With Business' },
                  { value: 'without', label: 'Zero Business' },
                ]}
                onChange={setMatrixFilter}
                ariaLabel="Filter LMs"
                align="right"
                className="toolbar-custom-select"
              />
            </div>
          </div>

          <div className="report-summary-strip">
            <div className="strip-stat">
              <span>MTD Policies ({data.monthLabel})</span>
              <strong>{matrixTotals.mtdNop}</strong>
            </div>
            <div className="strip-stat">
              <span>MTD Premium</span>
              <strong>{formatCurrencyInr(matrixTotals.mtdNb)}</strong>
            </div>
            <div className="strip-stat">
              <span>MTD Protection</span>
              <strong>{formatCurrencyInr(matrixTotals.mtdProtection)}</strong>
            </div>
            <div className="strip-stat">
              <span>YTD Policies</span>
              <strong>{matrixTotals.nop}</strong>
            </div>
            <div className="strip-stat">
              <span>YTD Premium</span>
              <strong>{formatCurrencyInr(matrixTotals.ytdNb)}</strong>
            </div>
            <div className="strip-stat">
              <span>YTD Protection</span>
              <strong>{formatCurrencyInr(matrixTotals.ytdProtection)}</strong>
            </div>
          </div>

          <div className="report-table-scroll sticky-first-col">
            <table className="matrix-table">
              <thead>
                <tr className="matrix-group-row">
                  <th rowSpan={2}>IA NAME</th>
                  <th rowSpan={2}>IA CODE</th>
                  <th colSpan={3} className="club-group-th">
                    MTD ({data.monthLabel})
                  </th>
                  <th colSpan={3}>YTD ({data.financialYear})</th>
                </tr>
                <tr className="matrix-sub-row">
                  <th className="num-col">No. Policies</th>
                  <th className="num-col">Premium (Total)</th>
                  <th className="num-col">Protection</th>
                  <th className="num-col">No. Policies</th>
                  <th className="num-col">Premium (Total)</th>
                  <th className="num-col">Protection</th>
                </tr>
              </thead>
              <tbody>
                {filteredMatrixRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="table-empty">
                      No LMs match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredMatrixRows.map((row) => (
                    <tr key={row.lmId}>
                      <td>
                        <Link
                          to={`/lms/${row.lmId}`}
                          className="table-link matrix-lm-link"
                        >
                          <strong>{row.name}</strong>
                        </Link>
                      </td>
                      <td>
                        <span className="code-badge">{row.iaCode}</span>
                      </td>
                      <td className="num-col">{row.mtdNop || 0}</td>
                      <td className="num-col">
                        <strong>{formatCurrencyInr(row.mtdNb)}</strong>
                      </td>
                      <td className="num-col">
                        {formatCurrencyInr(row.mtdProtection || 0)}
                      </td>
                      <td className="num-col">
                        <strong>{row.nop}</strong>
                      </td>
                      <td className="num-col">
                        <strong>{formatCurrencyInr(row.ytdNb)}</strong>
                      </td>
                      <td className="num-col">
                        {formatCurrencyInr(row.ytdProtection)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="matrix-total-row">
                  <td colSpan={2}>
                    TOTAL ({filteredMatrixRows.length} LMs)
                  </td>
                  <td className="num-col">{matrixTotals.mtdNop}</td>
                  <td className="num-col">
                    {formatCurrencyInr(matrixTotals.mtdNb)}
                  </td>
                  <td className="num-col">
                    {formatCurrencyInr(matrixTotals.mtdProtection)}
                  </td>
                  <td className="num-col">{matrixTotals.nop}</td>
                  <td className="num-col">
                    {formatCurrencyInr(matrixTotals.ytdNb)}
                  </td>
                  <td className="num-col">
                    {formatCurrencyInr(matrixTotals.ytdProtection)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      ) : activeTab === 'policies' ? (
        <section className="table-card report-sheet">
          <div className="print-only-header">
            <h2>
              Policies Report &mdash; {data.periodLabel} ({data.fyTitle})
            </h2>
            <p>Provisional figures based on recorded premium</p>
          </div>

          <div className="policies-filter-panel no-print">
            <div className="period-mode-group" role="group" aria-label="Period mode">
              {[
                { key: 'monthly', label: 'Monthly' },
                { key: 'yearly', label: 'Yearly (FY)' },
                { key: 'custom', label: 'Custom Date Range' },
              ].map((m) => (
                <button
                  key={m.key}
                  type="button"
                  className={`btn-toggle ${periodMode === m.key ? 'active' : ''}`}
                  onClick={() => setPeriodMode(m.key)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="policies-filter-inputs">
              {periodMode === 'monthly' && (
                <div className="filter-field-sm">
                  <CustomSelect
                    value={data.monthKey}
                    options={monthOptions}
                    onChange={setSelectedMonth}
                    ariaLabel="Select month"
                  />
                </div>
              )}

              {periodMode === 'custom' && (
                <>
                  <div className="filter-field-date">
                    <CustomDatePicker
                      value={startDate}
                      onChange={setStartDate}
                      placeholder="From date"
                      direction="down"
                    />
                  </div>
                  <div className="filter-field-date">
                    <CustomDatePicker
                      value={endDate}
                      onChange={setEndDate}
                      placeholder="To date"
                      direction="down"
                    />
                  </div>
                </>
              )}

              <div className="filter-field-lm">
                <SearchableLmSelect
                  lms={lms}
                  value={selectedLmId}
                  onChange={setSelectedLmId}
                />
                {selectedLmId && (
                  <button
                    type="button"
                    className="btn-clear-lm"
                    onClick={() => setSelectedLmId('')}
                    aria-label="Show all LMs"
                    title="Show all LMs"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <CustomSelect
                value={policyType}
                options={[
                  { value: 'all', label: 'All Policy Types' },
                  { value: 'ULIP', label: 'ULIP' },
                  { value: 'Non Par', label: 'Non Par' },
                  { value: 'Par', label: 'Par' },
                  { value: 'Protection', label: 'Protection' },
                ]}
                onChange={setPolicyType}
                ariaLabel="Policy type filter"
                align="right"
                className="toolbar-custom-select"
              />
            </div>
          </div>

          <div className="report-summary-strip">
            <div className="strip-stat">
              <span>Period</span>
              <strong>{data.periodLabel}</strong>
            </div>
            <div className="strip-stat">
              <span>Policies (NOP)</span>
              <strong>{policiesSummary.totalNop}</strong>
            </div>
            <div className="strip-stat">
              <span>Total Premium</span>
              <strong>{formatCurrencyInr(policiesSummary.totalNb)}</strong>
            </div>
            <div className="strip-stat">
              <span>ULIP</span>
              <strong>
                {formatCurrencyInr(policiesSummary.byType.ULIP?.premium || 0)}
              </strong>
            </div>
            <div className="strip-stat">
              <span>Non Par</span>
              <strong>
                {formatCurrencyInr(
                  policiesSummary.byType['Non Par']?.premium || 0
                )}
              </strong>
            </div>
            <div className="strip-stat">
              <span>Protection</span>
              <strong>
                {formatCurrencyInr(
                  policiesSummary.byType.Protection?.premium || 0
                )}
              </strong>
            </div>
          </div>

          <div className="report-table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>IA Code</th>
                  <th>LM Name</th>
                  <th>Customer Name</th>
                  <th>Policy Name</th>
                  <th className="num-col">Premium</th>
                  <th className="num-col">Comm. %</th>
                  <th className="num-col">Commission</th>
                  <th>Policy Type</th>
                  <th>Business Date</th>
                </tr>
              </thead>
              <tbody>
                {policies.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="table-empty">
                      No policies found for the selected period and filters.
                    </td>
                  </tr>
                ) : (
                  policies.map((biz) => {
                    const hasCommissionPct =
                      biz.commissionPercentage !== undefined &&
                      biz.commissionPercentage !== null;
                    const hasCommissionAmt =
                      biz.commissionAmount !== undefined &&
                      biz.commissionAmount !== null;

                    return (
                      <tr key={biz._id}>
                        <td>{biz.lmId?.iaCode || '—'}</td>
                        <td>
                          {biz.lmId ? (
                            <Link
                              to={`/lms/${biz.lmId._id}`}
                              className="table-link"
                            >
                              {biz.lmId.name}
                            </Link>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <strong>{biz.customerName}</strong>
                        </td>
                        <td>
                          {biz.policyName || biz.policyNumber || '—'}
                        </td>
                        <td className="num-col">
                          {formatCurrencyInr(biz.premium)}
                        </td>
                        <td className="num-col">
                          {hasCommissionPct
                            ? `${biz.commissionPercentage}%`
                            : '—'}
                        </td>
                        <td className="num-col">
                          {hasCommissionAmt
                            ? formatCurrencyInr(biz.commissionAmount)
                            : '—'}
                        </td>
                        <td>
                          <span className="badge badge-navy">
                            {biz.policyType}
                          </span>
                        </td>
                        <td>
                          {formatDateIn(biz.businessDate || biz.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {policies.length > 0 && (
                <tfoot>
                  <tr className="matrix-total-row">
                    <td colSpan={4}>
                      TOTAL ({policiesSummary.totalNop}{' '}
                      {policiesSummary.totalNop === 1 ? 'Policy' : 'Policies'})
                    </td>
                    <td className="num-col">
                      {formatCurrencyInr(policiesSummary.totalNb)}
                    </td>
                    <td />
                    <td className="num-col">
                      {formatCurrencyInr(
                        policies.reduce(
                          (sum, biz) =>
                            sum + (Number(biz.commissionAmount) || 0),
                          0
                        )
                      )}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
      ) : (
        <section className="table-card report-sheet">
          <div className="print-only-header">
            <h2>
              MBG Qualification Report &mdash; {data.fyTitle}
            </h2>
            <p>
              Minimum Business Guarantee Tracking (FY {data.financialYear})
            </p>
          </div>

          <div className="report-banner-header">
            <strong>
              MBG Qualification Report &mdash; {data.fyTitle}
            </strong>
          </div>

          <div className="table-toolbar no-print">
            <div className="search-input-wrap wide">
              <Search size={16} className="search-icon" />
              <input
                type="search"
                className="search-input"
                placeholder="Search LM name or IA code..."
                value={mbgSearch}
                onChange={(e) => setMbgSearch(e.target.value)}
              />
            </div>

            <div className="mbg-filter-pills" role="group" aria-label="MBG Status Filter">
              {[
                { key: 'all', label: 'All LMs', count: mbgReport.summary.totalLMs },
                {
                  key: 'qualified',
                  label: 'Qualified',
                  count: mbgReport.summary.qualifiedLMs,
                },
                {
                  key: 'not_qualified',
                  label: 'Not Qualified',
                  count: mbgReport.summary.notQualifiedLMs,
                },
                {
                  key: 'pending',
                  label: 'Pending',
                  count: mbgReport.summary.pendingLMs,
                },
                {
                  key: 'no_business',
                  label: 'No Business',
                  count: mbgReport.summary.noBusinessLMs,
                },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  className={`mbg-filter-pill ${
                    mbgStatusFilter === opt.key ? 'active' : ''
                  }`}
                  onClick={() => setMbgStatusFilter(opt.key)}
                >
                  <span>{opt.label}</span>
                  <span className="mbg-pill-count">{opt.count}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="report-summary-strip">
            <div className="strip-stat">
              <span>Total LMs</span>
              <strong>{mbgReport.summary.totalLMs}</strong>
            </div>
            <div className="strip-stat">
              <span>MBG Qualified</span>
              <strong className="text-green">
                {mbgReport.summary.qualifiedLMs}
              </strong>
            </div>
            <div className="strip-stat">
              <span>Not Qualified</span>
              <strong className="text-amber">
                {mbgReport.summary.notQualifiedLMs}
              </strong>
            </div>
            <div className="strip-stat">
              <span>Pending</span>
              <strong>{mbgReport.summary.pendingLMs}</strong>
            </div>
            <div className="strip-stat">
              <span>No Business</span>
              <strong>{mbgReport.summary.noBusinessLMs}</strong>
            </div>
            <div className="strip-stat">
              <span>Qualification Rate</span>
              <strong>{mbgReport.summary.qualificationPercentage}%</strong>
            </div>
          </div>

          <div className="report-table-scroll">
            <table className="data-table mbg-report-table">
              <thead>
                <tr>
                  <th className="num-col">S.No.</th>
                  <th>Financial Year</th>
                  <th>IA Code</th>
                  <th>LM Name</th>
                  <th>Mobile Number</th>
                  <th className="num-col">Total NOP</th>
                  <th className="num-col">Total Premium</th>
                  <th className="num-col">Eligible Policies</th>
                  <th className="num-col">Eligible Protection</th>
                  <th className="num-col">Remaining Eligible</th>
                  <th className="num-col">Remaining Protection</th>
                  <th>Qualification Method</th>
                  <th>MBG Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredMbgRows.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="table-empty">
                      No Life Mitras match the current MBG filter.
                    </td>
                  </tr>
                ) : (
                  filteredMbgRows.map((row, index) => (
                    <tr key={row.lmId}>
                      <td className="num-col">{index + 1}</td>
                      <td className="nowrap-cell">
                        {row.financialYear || data.financialYear}
                      </td>
                      <td>
                        <span className="code-badge">{row.iaCode}</span>
                      </td>
                      <td className="nowrap-cell">
                        <Link to={`/lms/${row.lmId}`} className="table-link">
                          <strong>{row.name}</strong>
                        </Link>
                      </td>
                      <td className="nowrap-cell">{row.mobileNumber || '—'}</td>
                      <td className="num-col">{row.totalNop}</td>
                      <td className="num-col nowrap-cell">
                        <strong>{formatCurrencyInr(row.totalPremium)}</strong>
                      </td>
                      <td className="num-col">{row.eligiblePoliciesCount}</td>
                      <td className="num-col">
                        {row.eligibleProtectionPoliciesCount}
                      </td>
                      <td className="num-col">
                        {row.remainingEligiblePolicies}
                      </td>
                      <td className="num-col">
                        {row.remainingProtectionPolicies}
                      </td>
                      <td className="mbg-report-method-cell">
                        {row.qualificationMethodLabel}
                      </td>
                      <td className="nowrap-cell">
                        {row.isMBGQualified ? (
                          <span className="badge badge-green">
                            MBG Qualified
                          </span>
                        ) : (
                          <span className="badge badge-amber">
                            Not Qualified ({row.subStatus})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
