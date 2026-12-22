import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  ChevronRight,
  Eye,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchAgencyAnalytics } from '../api/client.js';
import CustomSelect from '../components/CustomSelect.jsx';
import MbgListsModal from '../components/MbgListsModal.jsx';
import MonthlyPerformanceChart from '../components/MonthlyPerformanceChart.jsx';
import PeriodBreakdownCards from '../components/PeriodBreakdownCards.jsx';
import PolicyDistributionChart from '../components/PolicyDistributionChart.jsx';
import {
  formatCurrencyInr,
  formatFinancialYearLabel,
} from '../utils/financialYear.js';
import {
  getClubAppearance,
  getClubCellInlineStyle,
} from '../utils/clubAppearance.js';

const PAGE_SIZE = 15;

function SortIcon({ active, direction }) {
  if (!active) {
    return <ArrowUpDown size={14} className="sort-icon muted" />;
  }
  return direction === 'asc' ? (
    <ArrowUp size={14} className="sort-icon" />
  ) : (
    <ArrowDown size={14} className="sort-icon" />
  );
}

function TopLmTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const row = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{row.name}</div>
      <div className="chart-tooltip-row">
        <span>IA Code:</span>
        <strong>{row.iaCode}</strong>
      </div>
      <div className="chart-tooltip-row">
        <span>New Business:</span>
        <strong>{formatCurrencyInr(row.newBusiness)}</strong>
      </div>
      <div className="chart-tooltip-row">
        <span>NOP:</span>
        <strong>{row.nop}</strong>
      </div>
    </div>
  );
}

export default function AgencyDashboardPage({
  user,
  financialYear,
  onFinancialYearChange,
  refreshKey,
  onOpenNewLm,
  onOpenNewBusiness,
}) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newBusiness');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [mbgModalOpen, setMbgModalOpen] = useState(false);
  const [mbgModalStatus, setMbgModalStatus] = useState('all');

  useEffect(() => {
    setSelectedMonth('');
  }, [financialYear]);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await fetchAgencyAnalytics(financialYear, selectedMonth);
        if (active) {
          setData(res);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Failed to load agency dashboard');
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
  }, [financialYear, selectedMonth, refreshKey]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir(
        column === 'name' || column === 'iaCode' ? 'asc' : 'desc'
      );
    }
    setPage(1);
  };

  const filteredAndSortedLms = useMemo(() => {
    if (!data?.lmPerformance) {
      return [];
    }

    const q = search.trim().toLowerCase();
    const filtered = data.lmPerformance.filter((lm) => {
      if (statusFilter === 'with' && lm.nop === 0) {
        return false;
      }
      if (statusFilter === 'without' && lm.nop > 0) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        lm.name.toLowerCase().includes(q) ||
        lm.iaCode.toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'name' || sortBy === 'iaCode') {
        cmp = String(a[sortBy]).localeCompare(String(b[sortBy]));
      } else if (sortBy === 'currentClub' || sortBy === 'nextClub') {
        cmp = String(a[sortBy] || '').localeCompare(String(b[sortBy] || ''));
      } else {
        cmp = (Number(a[sortBy]) || 0) - (Number(b[sortBy]) || 0);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [data, search, statusFilter, sortBy, sortDir]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAndSortedLms.length / PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const pagedLms = filteredAndSortedLms.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const top5Lms = useMemo(() => {
    if (!data?.lmPerformance) {
      return [];
    }
    return [...data.lmPerformance]
      .sort((a, b) => (Number(b.newBusiness) || 0) - (Number(a.newBusiness) || 0))
      .slice(0, 5);
  }, [data]);

  if (loading && !data) {
    return (
      <div className="stack-lg">
        <div className="skeleton-grid">
          {Array.from({ length: 6 }).map((_, idx) => (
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

  const summary = data.summary;
  const mbgSummary = data.mbgSummary || {
    financialYear,
    totalLMs: summary.totalLms,
    qualifiedLMs: 0,
    notQualifiedLMs: summary.totalLms,
    pendingLMs: 0,
    noBusinessLMs: summary.totalLms,
    qualificationPercentage: 0,
    qualifiedPreview: [],
    norms: null,
  };
  const mbgNorms = mbgSummary.norms || {
    minPolicies: 2,
    minPremiumPerPolicy: 20000,
    minProtectionPolicies: 1,
    minProtectionPremium: 10000,
    qualificationOperator: 'OR',
  };
  const openMbgModal = (status) => {
    setMbgModalStatus(status);
    setMbgModalOpen(true);
  };
  const kpiCards = [
    { label: 'Total LMs', value: summary.totalLms, tone: 'navy' },
    {
      label: 'LMs with Business',
      value: summary.lmsWithBusiness,
      sub: `${summary.activationPercentage}% active`,
      tone: 'green',
    },
    {
      label: 'LMs without Business',
      value: summary.lmsWithoutBusiness,
      tone: 'amber',
    },
    {
      label: 'Total New Business (NB)',
      value: formatCurrencyInr(summary.totalNb),
      sub: 'Provisional recorded premium',
      tone: 'navy',
    },
    {
      label: 'Total NOP',
      value: summary.totalNop,
      sub: 'Recorded policies',
      tone: 'teal',
    },
    {
      label: 'Total Protection Business',
      value: formatCurrencyInr(summary.totalProtection),
      tone: 'amber',
    },
    {
      label: 'Total ULIP Business',
      value: formatCurrencyInr(summary.totalUlip),
      tone: 'navy',
    },
    {
      label: 'Total Par Business',
      value: formatCurrencyInr(summary.totalPar),
      tone: 'teal',
    },
    {
      label: 'Total Non-Par Business',
      value: formatCurrencyInr(summary.totalNonPar),
      tone: 'teal',
    },
  ];

  const activationColors = ['#0d9488', '#cbd5e1'];

  return (
    <div className="stack-lg">
      <section className="page-hero">
        <div>
          <div className="eyebrow-row">
            <span className="provisional-pill">
              Provisional Estimates (Recorded Premium)
            </span>
            <span className="fy-chip">
              {formatFinancialYearLabel(data.financialYear)}
            </span>
          </div>
          <h2>Welcome, {user.name.split(' ')[0]}</h2>
          <p className="muted-text">
            Agency-wide Life Mitra performance and provisional Regional Club
            tracking.
          </p>
        </div>

        <div className="hero-actions">
          <button
            type="button"
            className="btn-primary"
            onClick={onOpenNewLm}
          >
            <Plus size={16} />
            <span>New LM</span>
          </button>
          <button
            type="button"
            className="btn-teal"
            onClick={onOpenNewBusiness}
          >
            <Plus size={16} />
            <span>New Business</span>
          </button>
        </div>
      </section>

      {data.discrepancyNotes && data.discrepancyNotes.length > 0 && (
        <div className="alert alert-warn" role="status">
          <strong>Club Norm Confirmation Needed:</strong>{' '}
          {data.discrepancyNotes.join(' ')}{' '}
          <button
            type="button"
            className="inline-link-btn"
            onClick={() => navigate('/club-norms')}
          >
            Review Club Norms
          </button>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <PeriodBreakdownCards
        periods={data.periods}
        financialYear={financialYear}
        onFinancialYearChange={onFinancialYearChange}
        monthlyOptions={data.charts.monthlyPerformance}
        onMonthChange={setSelectedMonth}
      />

      <section className="mobile-lm-summary-card" aria-label="Life Mitra Overview">
        <div className="mobile-lm-summary-head">
          <h3>Life Mitra Overview</h3>
          <span className="badge badge-green">
            {summary.activationPercentage}% active
          </span>
        </div>

        <div className="mobile-lm-summary-grid">
          <div className="mobile-lm-stat">
            <span>Total LMs</span>
            <strong>{summary.totalLms}</strong>
          </div>
          <div className="mobile-lm-stat">
            <span>With Business</span>
            <strong className="text-green">{summary.lmsWithBusiness}</strong>
          </div>
          <div className="mobile-lm-stat">
            <span>Without Business</span>
            <strong className="text-amber">{summary.lmsWithoutBusiness}</strong>
          </div>
        </div>

        <div className="mobile-lm-progress">
          <div className="mobile-lm-progress-meta">
            <span>Activation Rate</span>
            <span>
              {summary.lmsWithBusiness} of {summary.totalLms} LMs
            </span>
          </div>
          <div
            className="progress-track"
            role="progressbar"
            aria-valuenow={summary.activationPercentage}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="progress-fill complete"
              style={{
                width: `${Math.min(100, summary.activationPercentage)}%`,
                backgroundColor: 'var(--teal)',
              }}
            />
          </div>
        </div>
      </section>

      <section className="kpi-grid" aria-label="Agency summary metrics">
        {kpiCards.map((card) => (
          <div key={card.label} className={`kpi-card tone-${card.tone}`}>
            <span className="kpi-label">{card.label}</span>
            <strong className="kpi-value">{card.value}</strong>
            {card.sub && <span className="kpi-sub">{card.sub}</span>}
          </div>
        ))}
      </section>

      <section
        className="section-card mbg-agency-card"
        aria-label="MBG Qualification Overview"
      >
        <div className="section-head mbg-agency-head">
          <div>
            <h3>
              <span className="mbg-title-inline">
                <ShieldCheck size={18} />
                MBG Qualification ({financialYear})
              </span>
            </h3>
            <p className="muted-copy">
              Rule: Any {mbgNorms.minPolicies} policies (&ge;{' '}
              {formatCurrencyInr(mbgNorms.minPremiumPerPolicy)} each){' '}
              {mbgNorms.qualificationOperator}{' '}
              {mbgNorms.minProtectionPolicies} Protection policy (&ge;{' '}
              {formatCurrencyInr(mbgNorms.minProtectionPremium)})
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => openMbgModal('all')}
          >
            View All ({mbgSummary.totalLMs})
          </button>
        </div>

        <div className="mbg-summary-row">
          <div className="mbg-stat-tile">
            <span>Total LMs</span>
            <strong>{mbgSummary.totalLMs}</strong>
          </div>

          <button
            type="button"
            className="mbg-stat-tile mbg-stat-btn mbg-tile-green"
            onClick={() => openMbgModal('qualified')}
          >
            <span>MBG Qualified</span>
            <strong>{mbgSummary.qualifiedLMs}</strong>
            <span className="mbg-tile-hint">Click to view list</span>
          </button>

          <button
            type="button"
            className="mbg-stat-tile mbg-stat-btn mbg-tile-amber"
            onClick={() => openMbgModal('not_qualified')}
          >
            <span>Not Qualified</span>
            <strong>{mbgSummary.notQualifiedLMs}</strong>
            <span className="mbg-tile-hint">
              {mbgSummary.pendingLMs} Pending &middot; {mbgSummary.noBusinessLMs}{' '}
              No Business
            </span>
          </button>

          <div className="mbg-progress-tile">
            <div className="mbg-progress-top">
              <span>Qualification Rate</span>
              <strong>{mbgSummary.qualificationPercentage}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={mbgSummary.qualificationPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="progress-fill complete"
                style={{
                  width: `${Math.min(100, mbgSummary.qualificationPercentage)}%`,
                }}
              />
            </div>
            <span className="mbg-tile-hint">
              {mbgSummary.qualifiedLMs} of {mbgSummary.totalLMs} LMs qualified
            </span>
          </div>
        </div>

        {mbgSummary.qualifiedPreview && mbgSummary.qualifiedPreview.length > 0 && (
          <div className="mbg-preview-strip">
            <div className="mbg-preview-head">
              <span>Qualified LMs Preview</span>
              {mbgSummary.qualifiedLMs > mbgSummary.qualifiedPreview.length && (
                <button
                  type="button"
                  className="inline-link-btn"
                  onClick={() => openMbgModal('qualified')}
                >
                  View All ({mbgSummary.qualifiedLMs})
                </button>
              )}
            </div>
            <div className="mbg-preview-chips">
              {mbgSummary.qualifiedPreview.map((lm) => (
                <button
                  key={lm.lmId}
                  type="button"
                  className="mbg-preview-chip"
                  onClick={() => navigate(`/lms/${lm.lmId}`)}
                >
                  <span className="mbg-chip-name">{lm.name}</span>
                  <span className="mbg-chip-meta">
                    {lm.qualificationMethod === 'BOTH'
                      ? 'Both'
                      : lm.qualificationMethod === 'TWO_POLICIES'
                        ? `${lm.eligiblePoliciesCount} Policies`
                        : 'Protection'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <MbgListsModal
        open={mbgModalOpen}
        financialYear={financialYear}
        initialStatus={mbgModalStatus}
        refreshKey={refreshKey}
        onClose={() => setMbgModalOpen(false)}
        onSelectLm={(lmId) => navigate(`/lms/${lmId}`)}
      />

      <section className="charts-grid-2">
        <MonthlyPerformanceChart data={data.charts.monthlyPerformance} />
        <PolicyDistributionChart data={data.charts.policyDistribution} />
      </section>

      <section className="charts-grid-3">
        <section className="chart-card mobile-hide-activation-chart">
          <div className="chart-header">
            <h3>Top 10 Performing LMs</h3>
            <span className="chart-subtitle">By recorded NB</span>
          </div>

          {data.charts.topLms.length === 0 ? (
            <div className="chart-empty">
              No LM business recorded in this financial year.
            </div>
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={data.charts.topLms}
                  layout="vertical"
                  margin={{ top: 6, right: 18, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    tickFormatter={(v) =>
                      v >= 100000 ? `${(v / 100000).toFixed(0)}L` : v
                    }
                    tick={{ fill: '#475569', fontSize: 11 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fill: '#0f172a', fontSize: 11 }}
                  />
                  <Tooltip content={<TopLmTooltip />} />
                  <Bar
                    dataKey="newBusiness"
                    fill="#0d9488"
                    radius={[0, 6, 6, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="chart-card mobile-hide-activation-chart">
          <div className="chart-header">
            <h3>LM Business Activation</h3>
            <span className="chart-subtitle">
              {summary.lmsWithBusiness} of {summary.totalLms} active
            </span>
          </div>

          <div className="activation-chart-wrap">
            <div className="activation-ring">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={data.charts.activationDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={78}
                    startAngle={90}
                    endAngle={-270}
                  >
                    {data.charts.activationDistribution.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={activationColors[idx % activationColors.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="activation-center">
                <strong>{summary.activationPercentage}%</strong>
                <span>Activated</span>
              </div>
            </div>

            <div className="activation-stats">
              <div className="activation-stat-row">
                <span className="dot dot-teal" />
                <span>With Business</span>
                <strong>{summary.lmsWithBusiness}</strong>
              </div>
              <div className="activation-stat-row">
                <span className="dot dot-slate" />
                <span>Without Business</span>
                <strong>{summary.lmsWithoutBusiness}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="chart-card mobile-hide-activation-chart">
          <div className="chart-header">
            <h3>Club-wise Qualification Summary</h3>
            <span className="chart-subtitle">Provisional LM count</span>
          </div>

          {data.charts.clubSummary.length === 0 ? (
            <div className="chart-empty">No club norms configured.</div>
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={data.charts.clubSummary}
                  margin={{ top: 10, right: 12, left: 0, bottom: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="clubName"
                    tick={{ fill: '#475569', fontSize: 10 }}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                    height={52}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#475569', fontSize: 12 }}
                    width={32}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="lmCount"
                    name="LMs"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  >
                    {data.charts.clubSummary.map((entry) => (
                      <Cell
                        key={entry.clubName}
                        fill={getClubAppearance(entry.clubName).accent}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </section>

      <section className="table-card">
        <div className="table-toolbar desktop-lm-toolbar">
          <div>
            <h3>LM Performance Table</h3>
            <span className="muted-text">
              Click any Life Mitra to open their individual performance &amp;
              club tracker.
            </span>
          </div>

          <div className="table-controls">
            <div className="search-input-wrap">
              <Search size={16} className="search-icon" />
              <input
                type="search"
                className="search-input"
                placeholder="Search LM name or IA code..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <CustomSelect
              value={statusFilter}
              options={[
                { value: 'all', label: `All LMs (${summary.totalLms})` },
                {
                  value: 'with',
                  label: `With Business (${summary.lmsWithBusiness})`,
                },
                {
                  value: 'without',
                  label: `Without Business (${summary.lmsWithoutBusiness})`,
                },
              ]}
              onChange={(nextVal) => {
                setStatusFilter(nextVal);
                setPage(1);
              }}
              ariaLabel="Filter LMs by business status"
              align="right"
              className="toolbar-custom-select"
            />
          </div>
        </div>

        <div className="mobile-top-lms-header">
          <div>
            <h3>Top 5 Performing LMs</h3>
            <span className="muted-text">Ranked by YTD recorded premium</span>
          </div>
          <button
            type="button"
            className="mobile-view-all-btn"
            onClick={() => navigate('/lms')}
          >
            <span>View All ({summary.totalLms})</span>
            <ChevronRight size={15} />
          </button>
        </div>

        <div className="desktop-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>
                  <button
                    type="button"
                    className="sort-btn"
                    onClick={() => handleSort('name')}
                  >
                    LM Name{' '}
                    <SortIcon active={sortBy === 'name'} direction={sortDir} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="sort-btn"
                    onClick={() => handleSort('iaCode')}
                  >
                    IA Code{' '}
                    <SortIcon
                      active={sortBy === 'iaCode'}
                      direction={sortDir}
                    />
                  </button>
                </th>
                <th className="num-col">
                  <button
                    type="button"
                    className="sort-btn"
                    onClick={() => handleSort('newBusiness')}
                  >
                    New Business{' '}
                    <SortIcon
                      active={sortBy === 'newBusiness'}
                      direction={sortDir}
                    />
                  </button>
                </th>
                <th className="num-col">
                  <button
                    type="button"
                    className="sort-btn"
                    onClick={() => handleSort('protectionBusiness')}
                  >
                    Protection{' '}
                    <SortIcon
                      active={sortBy === 'protectionBusiness'}
                      direction={sortDir}
                    />
                  </button>
                </th>
                <th className="num-col">
                  <button
                    type="button"
                    className="sort-btn"
                    onClick={() => handleSort('nop')}
                  >
                    NOP{' '}
                    <SortIcon active={sortBy === 'nop'} direction={sortDir} />
                  </button>
                </th>
                <th className="present-club-header">
                  <button
                    type="button"
                    className="sort-btn present-club-sort-btn"
                    onClick={() => handleSort('currentClub')}
                  >
                    Present Club{' '}
                    <SortIcon
                      active={sortBy === 'currentClub'}
                      direction={sortDir}
                    />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="sort-btn"
                    onClick={() => handleSort('nextClub')}
                  >
                    Target Club{' '}
                    <SortIcon
                      active={sortBy === 'nextClub'}
                      direction={sortDir}
                    />
                  </button>
                </th>
                <th className="action-col">Action</th>
              </tr>
            </thead>
            <tbody>
              {pagedLms.length === 0 ? (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No LMs match your search or filter.
                  </td>
                </tr>
              ) : (
                pagedLms.map((lm) => (
                  <tr
                    key={lm._id}
                    className="clickable-row"
                    onClick={() => navigate(`/lms/${lm._id}`)}
                  >
                    <td>
                      <strong>{lm.name}</strong>
                    </td>
                    <td>
                      <span className="code-badge">{lm.iaCode}</span>
                    </td>
                    <td className="num-col">
                      {formatCurrencyInr(lm.newBusiness)}
                    </td>
                    <td className="num-col">
                      {formatCurrencyInr(lm.protectionBusiness)}
                    </td>
                    <td className="num-col">{lm.nop}</td>
                    <td
                      className={`present-club-cell ${
                        getClubAppearance(lm.currentClub).isQualified
                          ? 'is-achieved'
                          : 'is-unqualified'
                      }`}
                      style={getClubCellInlineStyle(lm.currentClub)}
                    >
                      {getClubAppearance(lm.currentClub).isQualified ? (
                        <span className="present-club-content">
                          <Award size={14} aria-hidden="true" />
                          <span>{lm.currentClub}</span>
                        </span>
                      ) : (
                        <span>NO</span>
                      )}
                    </td>
                    <td>
                      {lm.nextClub ? (
                        <span className="badge badge-amber">{lm.nextClub}</span>
                      ) : lm.highestClubAchieved ? (
                        <span className="badge badge-green">
                          Highest Club Achieved
                        </span>
                      ) : (
                        <span className="badge badge-muted">NO</span>
                      )}
                    </td>
                    <td
                      className="action-col"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="btn-view"
                        onClick={() => navigate(`/lms/${lm._id}`)}
                      >
                        <Eye size={14} />
                        <span>View Dashboard</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mobile-compact-list">
          {top5Lms.length === 0 ? (
            <p className="table-empty">No LMs available.</p>
          ) : (
            top5Lms.map((lm, index) => (
              <button
                key={lm._id}
                type="button"
                className="mobile-top-lm-row"
                onClick={() => navigate(`/lms/${lm._id}`)}
              >
                <div className="mobile-top-lm-left">
                  <span className="mobile-rank-pill">{index + 1}</span>
                  <div className="mobile-top-lm-info">
                    <strong>{lm.name}</strong>
                    <span>
                      {lm.nop} {lm.nop === 1 ? 'policy' : 'policies'}
                    </span>
                  </div>
                </div>
                <div className="mobile-top-lm-right">
                  <strong>{formatCurrencyInr(lm.newBusiness)}</strong>
                  <ChevronRight size={16} className="mobile-row-chevron" />
                </div>
              </button>
            ))
          )}
        </div>

        {totalPages > 1 && (
          <div className="pagination-bar desktop-only-pagination">
            <span className="muted-text">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(
                currentPage * PAGE_SIZE,
                filteredAndSortedLms.length
              )}{' '}
              of {filteredAndSortedLms.length} LMs
            </span>
            <div className="pagination-buttons">
              <button
                type="button"
                className="btn-secondary"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="page-indicator">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                className="btn-secondary"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
