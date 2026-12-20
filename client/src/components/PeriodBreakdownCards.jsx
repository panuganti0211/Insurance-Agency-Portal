import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  Info,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import CustomSelect from './CustomSelect.jsx';
import {
  formatCurrencyInr,
  formatShortFyLabel,
  getFinancialYearOptions,
} from '../utils/financialYear.js';

const TYPE_META = [
  { key: 'ULIP', label: 'ULIP', color: '#0f2942' },
  { key: 'Non Par', label: 'Non Par', color: '#0d9488' },
  { key: 'Par', label: 'Par', color: '#2563eb' },
  { key: 'Protection', label: 'Protection', color: '#d97706' },
];

const EARNED_MONEY_TOOLTIP =
  'Calculated LM commission based on Policy Master rates, not verified payments.';

function EarnedMoneyTooltipButton() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handleOutside = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <span className="earned-tooltip-wrap" ref={wrapRef}>
      <button
        type="button"
        className="earned-info-btn"
        title={EARNED_MONEY_TOOLTIP}
        aria-label={EARNED_MONEY_TOOLTIP}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <Info size={13} />
      </button>
      {open && (
        <span className="earned-tooltip-popover" role="tooltip">
          {EARNED_MONEY_TOOLTIP}
        </span>
      )}
    </span>
  );
}

function BreakdownCard({
  title,
  subtitle,
  icon: Icon,
  accentClass,
  totalNb,
  totalNop,
  activationCount,
  activationExtra,
  activationSubtitle,
  earnedMoney,
  earnedMoneyIncomplete,
  byType,
  headerRight,
}) {
  return (
    <article className={`period-card ${accentClass}`}>
      <div className="period-card-header">
        <div className="period-title-row">
          <span className="period-icon-box">
            <Icon size={17} />
          </span>
          <div>
            <h3>{title}</h3>
            <span className="period-subtitle">{subtitle}</span>
          </div>
        </div>
        {headerRight}
      </div>

      <div className="period-total-row">
        <div>
          <span className="period-total-label">Total Business (Provisional)</span>
          <strong className="period-total-value">
            {formatCurrencyInr(totalNb)}
          </strong>
        </div>
        <span className="period-nop-pill">
          {totalNop} {totalNop === 1 ? 'Policy' : 'Policies'}
        </span>
      </div>

      {activationExtra ? (
        <div className="period-activation-split">
          <div className="period-activation-row">
            <div className="period-activation-left">
              <span className="period-activation-icon-box">
                <Users size={15} />
              </span>
              <div>
                <span className="period-activation-label">
                  LM Activation Count
                </span>
                <small className="period-activation-sub">
                  {activationSubtitle}
                </small>
              </div>
            </div>
            <strong className="period-activation-value">
              {activationCount ?? 0}
            </strong>
          </div>

          <div className="period-activation-row">
            <div className="period-activation-left">
              <span className="period-activation-icon-box">
                <TrendingUp size={15} />
              </span>
              <div>
                <span className="period-activation-label">Month On Month</span>
                <small className="period-activation-sub">
                  Activations / 12 months
                </small>
              </div>
            </div>
            <strong className="period-activation-value">
              {activationExtra} %
            </strong>
          </div>
        </div>
      ) : (
        <div className="period-activation-row">
          <div className="period-activation-left">
            <span className="period-activation-icon-box">
              <Users size={15} />
            </span>
            <div>
              <span className="period-activation-label">
                LM Activation Count
              </span>
              <small className="period-activation-sub">
                {activationSubtitle}
              </small>
            </div>
          </div>
          <strong className="period-activation-value">
            {activationCount ?? 0}
          </strong>
        </div>
      )}

      <div className="period-earned-row">
        <div className="period-activation-left">
          <span className="period-earned-icon-box">
            <Wallet size={15} />
          </span>
          <div>
            <div className="period-earned-label-row">
              <span className="period-activation-label">Earned Money</span>
              <EarnedMoneyTooltipButton />
            </div>
            <small className="period-activation-sub">
              {earnedMoneyIncomplete
                ? 'Incomplete: some policies lack commission mapping'
                : 'Calculated LM commission'}
            </small>
          </div>
        </div>
        <strong className="period-earned-value">
          {formatCurrencyInr(earnedMoney ?? 0)}
        </strong>
      </div>

      <div className="period-types-grid">
        {TYPE_META.map((item) => {
          const stats = (byType && byType[item.key]) || { premium: 0, nop: 0 };
          return (
            <div key={item.key} className="period-type-item">
              <div className="period-type-name">
                <span
                  className="legend-dot"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.label}</span>
              </div>
              <div className="period-type-stats">
                <strong>{formatCurrencyInr(stats.premium)}</strong>
                <small>
                  {stats.nop} {stats.nop === 1 ? 'policy' : 'policies'}
                </small>
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export default function PeriodBreakdownCards({
  periods,
  financialYear,
  onFinancialYearChange,
  monthlyOptions = [],
  onMonthChange,
}) {
  const [mobileTab, setMobileTab] = useState('mtd');
  const [breakdownOpen, setBreakdownOpen] = useState(false);

  if (!periods) {
    return null;
  }

  const { mtd, ytd } = periods;
  const isMtd = mobileTab === 'mtd';
  const activePeriod = isMtd ? mtd : ytd;
  const ytdActivationAvg = ((Number(ytd.activationCount) || 0) / 12).toFixed(2);
  const activeSubtitle = isMtd
    ? 'Unique writing LMs this month'
    : 'Cumulative monthly activations';
  const fyOptions = getFinancialYearOptions();
  const shortFy = formatShortFyLabel(financialYear || ytd.label).replace('-', '–');

  return (
    <>
      <section
        className="period-cards-grid"
        aria-label="MTD and YTD business breakdown"
      >
        <BreakdownCard
          title="MTD Business"
          subtitle={`Monthly summary (${mtd.label})`}
          icon={Calendar}
          accentClass="period-teal"
          totalNb={mtd.totalNb}
          totalNop={mtd.totalNop}
          activationCount={mtd.activationCount}
          activationSubtitle="Unique writing LMs this month"
          earnedMoney={mtd.earnedMoney}
          earnedMoneyIncomplete={mtd.earnedMoneyIncomplete}
          byType={mtd.byType}
          headerRight={
            monthlyOptions.length > 0 && onMonthChange ? (
              <CustomSelect
                size="sm"
                align="right"
                value={mtd.monthKey}
                options={monthlyOptions.map((m) => ({
                  value: m.key,
                  label: m.label,
                }))}
                onChange={onMonthChange}
                ariaLabel="Select month for MTD"
                className="period-month-custom"
              />
            ) : (
              <span className="fy-chip">{mtd.label}</span>
            )
          }
        />

        <BreakdownCard
          title="YTD Business"
          subtitle={`Financial Year (${ytd.label}: Apr 1 – Mar 31)`}
          icon={TrendingUp}
          accentClass="period-navy"
          totalNb={ytd.totalNb}
          totalNop={ytd.totalNop}
          activationCount={ytd.activationCount}
          activationExtra={ytdActivationAvg}
          activationSubtitle="Cumulative monthly activations"
          earnedMoney={ytd.earnedMoney}
          earnedMoneyIncomplete={ytd.earnedMoneyIncomplete}
          byType={ytd.byType}
          headerRight={<span className="fy-chip">{ytd.label}</span>}
        />
      </section>

      <section
        className={`mobile-business-overview period-card ${
          isMtd ? 'period-teal' : 'period-navy'
        }`}
        aria-label="Mobile business overview"
      >
        <div className="mobile-overview-header">
          <div className="period-title-row">
            <span className="period-icon-box">
              {isMtd ? <Calendar size={17} /> : <TrendingUp size={17} />}
            </span>
            <div>
              <h3>Business Overview</h3>
              <span className="period-subtitle">
                {isMtd
                  ? `Month: ${mtd.label}`
                  : `${shortFy} (Apr 1 – Mar 31)`}
              </span>
            </div>
          </div>

          <div
            className="segmented-tabs"
            role="tablist"
            aria-label="Business period"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isMtd}
              className={`segmented-tab-btn ${isMtd ? 'active' : ''}`}
              onClick={() => setMobileTab('mtd')}
            >
              MTD
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isMtd}
              className={`segmented-tab-btn ${!isMtd ? 'active' : ''}`}
              onClick={() => setMobileTab('ytd')}
            >
              YTD
            </button>
          </div>
        </div>

        <div className="mobile-overview-period-row">
          <span className="mobile-period-label">
            {isMtd ? 'Reporting Month' : 'Financial Year'}
          </span>

          {isMtd ? (
            monthlyOptions.length > 0 && onMonthChange ? (
              <CustomSelect
                size="sm"
                align="right"
                value={mtd.monthKey}
                options={monthlyOptions.map((m) => ({
                  value: m.key,
                  label: m.label,
                }))}
                onChange={onMonthChange}
                ariaLabel="Select month for MTD"
                className="period-month-custom"
              />
            ) : (
              <span className="fy-chip">{mtd.label}</span>
            )
          ) : onFinancialYearChange && financialYear ? (
            <CustomSelect
              size="sm"
              align="right"
              value={financialYear}
              triggerLabel={shortFy}
              options={fyOptions}
              onChange={onFinancialYearChange}
              ariaLabel="Select financial year for YTD"
              className="period-month-custom"
            />
          ) : (
            <span className="fy-chip">{shortFy}</span>
          )}
        </div>

        <div className="mobile-overview-total">
          <span className="period-total-label">
            {isMtd ? 'MTD Business' : 'YTD Business'} (Provisional)
          </span>
          <strong className="period-total-value">
            {formatCurrencyInr(activePeriod.totalNb)}
          </strong>
        </div>

        <div className="mobile-overview-stats">
          <div className="mobile-overview-stat-box">
            <span className="mobile-stat-title">Policies (NOP)</span>
            <strong className="mobile-stat-num">{activePeriod.totalNop}</strong>
            <small className="mobile-stat-sub">
              {activePeriod.totalNop === 1 ? 'Recorded policy' : 'Recorded policies'}
            </small>
          </div>

          <div className="mobile-overview-stat-box">
            <div className="mobile-stat-title-row">
              <Users size={14} className="mobile-stat-icon" />
              <span className="mobile-stat-title">LM Activation Count</span>
            </div>
            <strong className="mobile-stat-num teal">
              {activePeriod.activationCount ?? 0}
            </strong>
            <small className="mobile-stat-sub">{activeSubtitle}</small>
          </div>
        </div>

        {!isMtd && (
          <div className="period-activation-row mobile-mom-row">
            <div className="period-activation-left">
              <span className="period-activation-icon-box">
                <TrendingUp size={15} />
              </span>
              <div>
                <span className="period-activation-label">Month On Month</span>
                <small className="period-activation-sub">
                  Activations / 12 months
                </small>
              </div>
            </div>
            <strong className="period-activation-value">
              {ytdActivationAvg} %
            </strong>
          </div>
        )}

        <div className="period-earned-row mobile-earned-row">
          <div className="period-activation-left">
            <span className="period-earned-icon-box">
              <Wallet size={15} />
            </span>
            <div>
              <div className="period-earned-label-row">
                <span className="period-activation-label">Earned Money</span>
                <EarnedMoneyTooltipButton />
              </div>
              <small className="period-activation-sub">
                {activePeriod.earnedMoneyIncomplete
                  ? 'Incomplete: missing policy commission'
                  : 'Calculated LM commission'}
              </small>
            </div>
          </div>
          <strong className="period-earned-value">
            {formatCurrencyInr(activePeriod.earnedMoney ?? 0)}
          </strong>
        </div>

        <div className="mobile-breakdown-accordion">
          <button
            type="button"
            className="mobile-breakdown-toggle"
            aria-expanded={breakdownOpen}
            onClick={() => setBreakdownOpen((prev) => !prev)}
          >
            <span>Policy Type Breakdown</span>
            <span className="mobile-breakdown-meta">
              <span>{breakdownOpen ? 'Hide' : 'ULIP, Non Par, Par, Prot.'}</span>
              <ChevronDown
                size={16}
                className={`custom-select-chevron ${breakdownOpen ? 'rotated' : ''}`}
              />
            </span>
          </button>

          {breakdownOpen && (
            <div className="period-types-grid mobile-types-grid">
              {TYPE_META.map((item) => {
                const stats =
                  (activePeriod.byType && activePeriod.byType[item.key]) || {
                    premium: 0,
                    nop: 0,
                  };
                return (
                  <div key={item.key} className="period-type-item">
                    <div className="period-type-name">
                      <span
                        className="legend-dot"
                        style={{ backgroundColor: item.color }}
                      />
                      <span>{item.label}</span>
                    </div>
                    <div className="period-type-stats">
                      <strong>{formatCurrencyInr(stats.premium)}</strong>
                      <small>
                        {stats.nop} {stats.nop === 1 ? 'policy' : 'policies'}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
