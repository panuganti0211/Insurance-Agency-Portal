import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ChevronDown,
  Clock,
  Pencil,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { fetchLmAnalytics } from '../api/client.js';
import MonthlyPerformanceChart from '../components/MonthlyPerformanceChart.jsx';
import PeriodBreakdownCards from '../components/PeriodBreakdownCards.jsx';
import PolicyDistributionChart from '../components/PolicyDistributionChart.jsx';
import SearchableLmSelect from '../components/SearchableLmSelect.jsx';
import {
  formatCurrencyInr,
  formatDateIn,
  formatFinancialYearLabel,
} from '../utils/financialYear.js';

function ProgressMetric({ label, achievedText, requiredText, remainingText, percent }) {
  const isComplete = percent >= 100;
  return (
    <div className="club-metric">
      <div className="club-metric-top">
        <span>{label}</span>
        <strong>
          {achievedText} / {requiredText}
        </strong>
      </div>
      <div className="progress-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div
          className={`progress-fill ${isComplete ? 'complete' : 'pending'}`}
          style={{ width: `${Math.min(100, percent)}%` }}
        />
      </div>
      <div className="club-metric-bottom">
        <span>{percent}%</span>
        <span className={isComplete ? 'text-green' : 'text-amber'}>
          {isComplete ? 'Target met' : `Remaining: ${remainingText}`}
        </span>
      </div>
    </div>
  );
}

export default function LmDashboardPage({
  lms,
  financialYear,
  onFinancialYearChange,
  refreshKey,
  onAddBusinessForLm,
  onEditBusiness,
  onDeleteBusiness,
}) {
  const { lmId } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedClubs, setExpandedClubs] = useState({});
  const [expandedBizIds, setExpandedBizIds] = useState({});

  useEffect(() => {
    setSelectedMonth('');
  }, [financialYear, lmId]);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await fetchLmAnalytics(lmId, financialYear, selectedMonth);
        if (active) {
          setData(res);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Failed to load LM performance');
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
  }, [lmId, financialYear, selectedMonth, refreshKey]);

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
      <div className="stack-md">
        <button
          type="button"
          className="btn-secondary self-start"
          onClick={() => navigate('/')}
        >
          <ArrowLeft size={16} />
          <span>Back to Dashboard</span>
        </button>
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      </div>
    );
  }

  const { lm, summary, charts, clubTracker, businesses } = data;
  const highestClubId = clubTracker.currentClub?._id;
  const nextClubId = clubTracker.nextClub?._id;
  const focusClub =
    clubTracker.nextClub || clubTracker.currentClub || clubTracker.clubs[0];

  const personalKpis = [
    {
      label: 'Total New Business',
      value: formatCurrencyInr(summary.totalNb),
      sub: 'Provisional recorded premium',
      tone: 'navy',
    },
    { label: 'Total NOP', value: summary.totalNop, tone: 'teal' },
    {
      label: 'Protection Business',
      value: formatCurrencyInr(summary.protectionBusiness),
      tone: 'amber',
    },
    {
      label: 'ULIP Business',
      value: formatCurrencyInr(summary.ulipBusiness),
      tone: 'navy',
    },
    {
      label: 'Par Business',
      value: formatCurrencyInr(summary.parBusiness),
      tone: 'teal',
    },
    {
      label: 'Non-Par Business',
      value: formatCurrencyInr(summary.nonParBusiness),
      tone: 'teal',
    },
  ];

  return (
    <div className="stack-lg">
      <section className="lm-switcher-bar">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => navigate('/')}
        >
          <ArrowLeft size={16} />
          <span>Agency Dashboard</span>
        </button>

        <div className="lm-switcher-control">
          <span className="lm-switcher-label">Switch Life Mitra</span>
          <SearchableLmSelect
            lms={lms}
            value={lm._id}
            onChange={(nextLmId) => {
              if (nextLmId && nextLmId !== lm._id) {
                navigate(`/lms/${nextLmId}`);
              }
            }}
          />
        </div>

        <button
          type="button"
          className="btn-teal"
          onClick={() => onAddBusinessForLm(lm._id)}
        >
          <Plus size={16} />
          <span>New Business</span>
        </button>
      </section>

      <section className="lm-profile-card">
        <div className="lm-profile-main">
          <div className="lm-avatar-lg">
            {lm.name.replace(/^IA\s+/i, '').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="eyebrow-row">
              <span className="code-badge">IA Code: {lm.iaCode}</span>
              <span className="fy-chip">
                {formatFinancialYearLabel(data.financialYear)}
              </span>
              <span className="provisional-pill">Provisional Qualification</span>
            </div>
            <h2>{lm.name}</h2>
            <p className="muted-text lm-contact-line">
              <Phone size={14} />
              <span>{lm.mobileNumber || 'Mobile number not provided'}</span>
            </p>
          </div>
        </div>

        <div className="lm-club-highlights">
          <div className="highlight-box highlight-green">
            <span>Present Club</span>
            <strong>
              {clubTracker.currentClub ? clubTracker.currentClub.clubName : 'NO'}
            </strong>
          </div>
          <div className="highlight-box highlight-amber">
            <span>Target Club</span>
            <strong>
              {clubTracker.nextClub
                ? clubTracker.nextClub.clubName
                : clubTracker.highestClubAchieved
                  ? 'Highest Club Achieved'
                  : 'None'}
            </strong>
          </div>
        </div>
      </section>

      {data.discrepancyNotes && data.discrepancyNotes.length > 0 && (
        <div className="alert alert-warn" role="status">
          <strong>Club Norm Note:</strong> {data.discrepancyNotes.join(' ')}
        </div>
      )}

      <PeriodBreakdownCards
        periods={data.periods}
        financialYear={financialYear}
        onFinancialYearChange={onFinancialYearChange}
        monthlyOptions={charts.monthlyPerformance}
        onMonthChange={setSelectedMonth}
      />

      <section className="kpi-grid" aria-label="LM summary metrics">
        {personalKpis.map((card) => (
          <div key={card.label} className={`kpi-card tone-${card.tone}`}>
            <span className="kpi-label">{card.label}</span>
            <strong className="kpi-value">{card.value}</strong>
            {card.sub && <span className="kpi-sub">{card.sub}</span>}
          </div>
        ))}
      </section>

      <section className="charts-grid-2">
        <MonthlyPerformanceChart
          data={charts.monthlyPerformance}
          title="LM Monthly Business Performance"
        />
        <PolicyDistributionChart data={charts.policyDistribution} />
      </section>

      <section className="section-card">
        <div className="section-header">
          <div>
            <h3>Club Qualification Tracker</h3>
            <p className="muted-text">
              Loaded dynamically from configured MongoDB Club Norms for{' '}
              {formatFinancialYearLabel(data.financialYear)}. Provisional until
              official insurer weightage rules are configured.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate('/club-norms')}
          >
            <Award size={16} />
            <span>Manage Club Norms</span>
          </button>
        </div>

        {clubTracker.clubs.length === 0 ? (
          <div className="empty-box">
            No Club Norms configured for {data.financialYear}. Go to Club Norms
            to configure tiers.
          </div>
        ) : (
          <>
            {focusClub && (
              <div className="mobile-club-focus">
                <div className="mobile-club-focus-head">
                  <div>
                    <span className="mobile-stat-title">
                      {clubTracker.nextClub
                        ? `Target Club: ${focusClub.clubName}`
                        : clubTracker.highestClubAchieved
                          ? `Highest Club Achieved (${focusClub.clubName})`
                          : focusClub.clubName}
                    </span>
                  </div>
                  <span
                    className={`status-pill ${
                      focusClub.qualified ? 'qualified' : 'pending'
                    }`}
                  >
                    {focusClub.qualified ? 'Qualified' : 'In Progress'}
                  </span>
                </div>
                <div className="club-metrics-stack">
                  <ProgressMetric
                    label="NB Progress"
                    achievedText={formatCurrencyInr(focusClub.nbAchieved)}
                    requiredText={formatCurrencyInr(focusClub.nbTarget)}
                    remainingText={formatCurrencyInr(focusClub.remainingNb)}
                    percent={focusClub.nbProgress}
                  />
                  <ProgressMetric
                    label="Protection Progress"
                    achievedText={formatCurrencyInr(
                      focusClub.protectionAchieved
                    )}
                    requiredText={formatCurrencyInr(
                      focusClub.protectionTarget
                    )}
                    remainingText={formatCurrencyInr(
                      focusClub.remainingProtection
                    )}
                    percent={focusClub.protectionProgress}
                  />
                  <ProgressMetric
                    label="NOP Progress"
                    achievedText={String(focusClub.nopAchieved)}
                    requiredText={String(focusClub.minNops)}
                    remainingText={`${focusClub.remainingNop} ${
                      focusClub.remainingNop === 1 ? 'policy' : 'policies'
                    }`}
                    percent={focusClub.nopProgress}
                  />
                </div>
              </div>
            )}

            <div className="club-tracker-grid">
              {clubTracker.clubs.map((club) => {
                const isHighest = club._id === highestClubId;
                const isNext = club._id === nextClubId;
                const isClubExpanded = Boolean(expandedClubs[club._id]);

                return (
                  <article
                    key={club._id}
                    className={`club-card ${
                      isHighest
                        ? 'club-card-highest'
                        : isNext
                          ? 'club-card-next'
                          : ''
                    } ${isClubExpanded ? 'mobile-club-open' : ''}`}
                  >
                    <button
                      type="button"
                      className="club-card-mobile-toggle"
                      aria-expanded={isClubExpanded}
                      onClick={() =>
                        setExpandedClubs((prev) => ({
                          ...prev,
                          [club._id]: !prev[club._id],
                        }))
                      }
                    >
                      <div className="club-card-header-inner">
                        <h4>{club.clubName}</h4>
                        <div className="club-tags">
                          {isHighest && (
                            <span className="badge badge-green">
                              Highest Qualifying
                            </span>
                          )}
                          {isNext && (
                            <span className="badge badge-amber">
                              Target Club
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="club-mobile-right">
                        <span
                          className={`status-pill ${
                            club.qualified ? 'qualified' : 'pending'
                          }`}
                        >
                          {club.qualified ? (
                            <>
                              <CheckCircle2 size={14} />
                              <span>Qualified</span>
                            </>
                          ) : (
                            <>
                              <Clock size={14} />
                              <span>Pending</span>
                            </>
                          )}
                        </span>
                        <ChevronDown
                          size={16}
                          className={`club-accordion-chevron custom-select-chevron ${
                            isClubExpanded ? 'rotated' : ''
                          }`}
                        />
                      </div>
                    </button>

                    <div className="club-metrics-stack">
                      <ProgressMetric
                        label="New Business (NB)"
                        achievedText={formatCurrencyInr(club.nbAchieved)}
                        requiredText={formatCurrencyInr(club.nbTarget)}
                        remainingText={formatCurrencyInr(club.remainingNb)}
                        percent={club.nbProgress}
                      />
                      <ProgressMetric
                        label="Protection"
                        achievedText={formatCurrencyInr(
                          club.protectionAchieved
                        )}
                        requiredText={formatCurrencyInr(club.protectionTarget)}
                        remainingText={formatCurrencyInr(
                          club.remainingProtection
                        )}
                        percent={club.protectionProgress}
                      />
                      <ProgressMetric
                        label="Minimum NOP"
                        achievedText={String(club.nopAchieved)}
                        requiredText={String(club.minNops)}
                        remainingText={`${club.remainingNop} ${
                          club.remainingNop === 1 ? 'policy' : 'policies'
                        }`}
                        percent={club.nopProgress}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      <section className="table-card">
        <div className="table-toolbar">
          <div>
            <h3>Individual Business Records ({businesses.length})</h3>
            <span className="muted-text">
              Policies recorded for {lm.name} in {data.financialYear}.
            </span>
          </div>
        </div>

        <div className="desktop-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Policy Name</th>
                <th>Customer Name</th>
                <th>Policy Type</th>
                <th className="num-col">Premium</th>
                <th className="num-col">Comm. %</th>
                <th className="num-col">Commission</th>
                <th>Business Date</th>
                <th>Mobile</th>
                <th className="action-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {businesses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="table-empty">
                    No business records for {lm.name} in {data.financialYear}.
                  </td>
                </tr>
              ) : (
                businesses.map((biz) => {
                  const hasCommissionPct =
                    biz.commissionPercentage !== undefined &&
                    biz.commissionPercentage !== null;
                  const hasCommissionAmt =
                    biz.commissionAmount !== undefined &&
                    biz.commissionAmount !== null;
                  const policyLabel =
                    biz.policyName || biz.policyNumber || '—';

                  return (
                    <tr key={biz._id}>
                      <td>
                        <strong>{policyLabel}</strong>
                      </td>
                      <td>{biz.customerName}</td>
                      <td>
                        <span className="badge badge-navy">
                          {biz.policyType}
                        </span>
                      </td>
                      <td className="num-col">
                        {formatCurrencyInr(biz.premium)}
                      </td>
                      <td className="num-col">
                        {hasCommissionPct ? `${biz.commissionPercentage}%` : '—'}
                      </td>
                      <td className="num-col">
                        {hasCommissionAmt
                          ? formatCurrencyInr(biz.commissionAmount)
                          : '—'}
                      </td>
                      <td>{formatDateIn(biz.businessDate || biz.createdAt)}</td>
                      <td>{biz.mobileNumber || '—'}</td>
                      <td className="action-col">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-edit"
                            onClick={() => onEditBusiness(biz)}
                            aria-label={`Edit ${policyLabel}`}
                          >
                            <Pencil size={14} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => onDeleteBusiness(biz)}
                            aria-label={`Delete ${policyLabel}`}
                          >
                            <Trash2 size={14} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="mobile-compact-list">
          {businesses.length === 0 ? (
            <p className="table-empty">
              No business records for {lm.name} in {data.financialYear}.
            </p>
          ) : (
            businesses.map((biz) => {
              const isExpanded = Boolean(expandedBizIds[biz._id]);
              const hasCommissionPct =
                biz.commissionPercentage !== undefined &&
                biz.commissionPercentage !== null;
              const hasCommissionAmt =
                biz.commissionAmount !== undefined &&
                biz.commissionAmount !== null;
              const policyLabel = biz.policyName || biz.policyNumber || '—';

              return (
                <div key={biz._id} className="mobile-expand-card">
                  <button
                    type="button"
                    className="mobile-expand-summary"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedBizIds((prev) => ({
                        ...prev,
                        [biz._id]: !prev[biz._id],
                      }))
                    }
                  >
                    <div className="mobile-expand-left">
                      <strong className="mobile-list-title">
                        {biz.customerName}
                      </strong>
                      <div className="mobile-list-meta">
                        <span className="policy-name-pill">{policyLabel}</span>
                        <span className="badge badge-navy">
                          {biz.policyType}
                        </span>
                        <span>
                          {formatDateIn(biz.businessDate || biz.createdAt)}
                        </span>
                      </div>
                    </div>
                    <div className="mobile-expand-right">
                      <strong className="mobile-amount-text">
                        {formatCurrencyInr(biz.premium)}
                      </strong>
                      <ChevronDown
                        size={16}
                        className={`custom-select-chevron ${
                          isExpanded ? 'rotated' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="mobile-expand-details">
                      <div className="mobile-detail-rows">
                        <div className="mobile-detail-row">
                          <span>LM Commission</span>
                          <strong>
                            {hasCommissionPct
                              ? `${biz.commissionPercentage}%`
                              : '—'}
                            {hasCommissionAmt
                              ? ` (${formatCurrencyInr(biz.commissionAmount)})`
                              : ''}
                          </strong>
                        </div>
                        <div className="mobile-detail-row">
                          <span>Mobile</span>
                          <strong>{biz.mobileNumber || '—'}</strong>
                        </div>
                      </div>
                      <div className="mobile-detail-actions">
                        <button
                          type="button"
                          className="btn-edit"
                          onClick={() => onEditBusiness(biz)}
                        >
                          <Pencil size={14} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          className="btn-delete"
                          onClick={() => onDeleteBusiness(biz)}
                        >
                          <Trash2 size={14} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
