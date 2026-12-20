import React from 'react';
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import {
  formatCurrencyInr,
  formatFinancialYearLabel,
} from '../utils/financialYear.js';

export default function LmMbgCard({ mbg }) {
  if (!mbg) {
    return null;
  }

  const norms = mbg.norms || {
    minPolicies: 2,
    minPremiumPerPolicy: 20000,
    minProtectionPolicies: 1,
    minProtectionPremium: 10000,
    qualificationOperator: 'OR',
  };

  const opt1Percent = Math.min(
    100,
    Math.round(
      ((mbg.eligiblePoliciesCount || 0) / Math.max(1, norms.minPolicies)) * 100
    )
  );
  const opt2Percent = Math.min(
    100,
    Math.round(
      ((mbg.eligibleProtectionPoliciesCount || 0) /
        Math.max(1, norms.minProtectionPolicies)) *
        100
    )
  );

  return (
    <section
      className="section-card mbg-lm-card"
      aria-label="MBG Qualification"
    >
      <div className="section-header mbg-lm-header">
        <div>
          <h3>
            <span className="mbg-title-inline">
              <ShieldCheck size={18} />
              MBG Qualification
            </span>
          </h3>
          <p className="muted-text">
            {formatFinancialYearLabel(mbg.financialYear)} &middot; Qualifies if{' '}
            {norms.qualificationOperator === 'AND'
              ? 'both options are met'
              : 'either Option 1 OR Option 2 is met'}
            .
          </p>
        </div>

        <div className="mbg-lm-status-wrap">
          {mbg.isMBGQualified ? (
            <span className="badge badge-green mbg-badge-lg">
              <CheckCircle2 size={15} />
              <span>MBG Qualified</span>
            </span>
          ) : (
            <span className="badge badge-amber mbg-badge-lg">
              <Clock size={15} />
              <span>
                {mbg.subStatus === 'No Business'
                  ? 'Not Qualified (No Business)'
                  : 'Not Qualified'}
              </span>
            </span>
          )}
          {mbg.isMBGQualified ? (
            <span className="mbg-method-pill">
              {mbg.qualificationMethodLabel}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mbg-options-grid">
        <div
          className={`mbg-option-box ${
            mbg.condition1Satisfied ? 'option-done' : ''
          }`}
        >
          <div className="mbg-option-head">
            <div>
              <span className="mbg-option-tag">Option 1</span>
              <h4>Any {norms.minPolicies} Policies</h4>
            </div>
            <span
              className={`status-pill ${
                mbg.condition1Satisfied ? 'qualified' : 'pending'
              }`}
            >
              {mbg.condition1Satisfied ? 'Satisfied' : 'In Progress'}
            </span>
          </div>

          <p className="mbg-option-rule">
            Minimum {norms.minPolicies} policies &middot; Min{' '}
            {formatCurrencyInr(norms.minPremiumPerPolicy)} per policy (any type)
          </p>

          <div className="mbg-option-progress">
            <div className="club-metric-top">
              <span>
                {mbg.eligiblePoliciesCount} / {norms.minPolicies} eligible
                policies
              </span>
              <strong>{opt1Percent}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={opt1Percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`progress-fill ${
                  mbg.condition1Satisfied ? 'complete' : ''
                }`}
                style={{ width: `${opt1Percent}%` }}
              />
            </div>
            <div className="mbg-remaining-line">
              {mbg.condition1Satisfied ? (
                <span className="text-green">Option 1 requirement met.</span>
              ) : (
                <span>
                  {mbg.remainingEligiblePolicies} more eligible{' '}
                  {mbg.remainingEligiblePolicies === 1 ? 'policy' : 'policies'}{' '}
                  required (&ge; {formatCurrencyInr(norms.minPremiumPerPolicy)}{' '}
                  each).
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mbg-operator-divider" aria-hidden="true">
          <span>{norms.qualificationOperator || 'OR'}</span>
        </div>

        <div
          className={`mbg-option-box ${
            mbg.condition2Satisfied ? 'option-done' : ''
          }`}
        >
          <div className="mbg-option-head">
            <div>
              <span className="mbg-option-tag">Option 2</span>
              <h4>Protection Policy</h4>
            </div>
            <span
              className={`status-pill ${
                mbg.condition2Satisfied ? 'qualified' : 'pending'
              }`}
            >
              {mbg.condition2Satisfied ? 'Satisfied' : 'In Progress'}
            </span>
          </div>

          <p className="mbg-option-rule">
            Minimum {norms.minProtectionPolicies} Protection{' '}
            {norms.minProtectionPolicies === 1 ? 'policy' : 'policies'} &middot;
            Min {formatCurrencyInr(norms.minProtectionPremium)} premium
          </p>

          <div className="mbg-option-progress">
            <div className="club-metric-top">
              <span>
                {mbg.eligibleProtectionPoliciesCount} /{' '}
                {norms.minProtectionPolicies} eligible Protection{' '}
                {norms.minProtectionPolicies === 1 ? 'policy' : 'policies'}
              </span>
              <strong>{opt2Percent}%</strong>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-valuenow={opt2Percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`progress-fill ${
                  mbg.condition2Satisfied ? 'complete' : ''
                }`}
                style={{ width: `${opt2Percent}%` }}
              />
            </div>
            <div className="mbg-remaining-line">
              {mbg.condition2Satisfied ? (
                <span className="text-green">Option 2 requirement met.</span>
              ) : mbg.isMBGQualified && norms.qualificationOperator === 'OR' ? (
                <span className="muted-text">
                  Not required — already qualified via Option 1.
                </span>
              ) : (
                <span>
                  {mbg.remainingProtectionPolicies} more Protection{' '}
                  {mbg.remainingProtectionPolicies === 1
                    ? 'policy'
                    : 'policies'}{' '}
                  required (&ge; {formatCurrencyInr(norms.minProtectionPremium)}
                  ).
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
