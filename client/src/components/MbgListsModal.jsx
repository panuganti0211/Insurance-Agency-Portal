import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock3, Search, ShieldCheck, X } from 'lucide-react';
import { fetchMbgLms } from '../api/client.js';
import {
  formatCurrencyInr,
  formatFinancialYearLabel,
} from '../utils/financialYear.js';

const FILTER_OPTIONS = [
  { key: 'all', label: 'All LMs' },
  { key: 'qualified', label: 'Qualified' },
  { key: 'not_qualified', label: 'Not Qualified' },
  { key: 'pending', label: 'Pending' },
  { key: 'no_business', label: 'No Business' },
];

export function formatMbgRemainingSummary(row, norms) {
  if (!row || row.isMBGQualified) {
    return row?.qualificationMethodLabel || 'MBG Qualified';
  }

  const minPremium = norms?.minPremiumPerPolicy ?? 20000;
  const minProtPremium = norms?.minProtectionPremium ?? 10000;
  const operator = norms?.qualificationOperator === 'AND' ? 'AND' : 'OR';

  const parts = [];
  if (row.remainingEligiblePolicies > 0) {
    const plural = row.remainingEligiblePolicies === 1 ? 'policy' : 'policies';
    parts.push(
      `${row.remainingEligiblePolicies} more ${plural} with minimum ${formatCurrencyInr(
        minPremium
      )} premium`
    );
  }
  if (row.remainingProtectionPolicies > 0) {
    const plural =
      row.remainingProtectionPolicies === 1 ? 'policy' : 'policies';
    parts.push(
      `${row.remainingProtectionPolicies} Protection ${plural} with minimum ${formatCurrencyInr(
        minProtPremium
      )} premium`
    );
  }

  return parts.join(` ${operator} `);
}

export default function MbgListsModal({
  open,
  financialYear,
  initialStatus = 'all',
  refreshKey,
  onClose,
  onSelectLm,
}) {
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [payload, setPayload] = useState(null);

  useEffect(() => {
    if (open) {
      setStatusFilter(initialStatus || 'all');
      setSearch('');
    }
  }, [open, initialStatus]);

  useEffect(() => {
    if (!open) return undefined;

    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      fetchMbgLms({
        financialYear,
        status: statusFilter,
        search: search.trim(),
      })
        .then((res) => {
          if (active) setPayload(res);
        })
        .catch((err) => {
          if (active) setError(err?.message || 'Failed to load MBG LM list');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, financialYear, statusFilter, search, refreshKey]);

  if (!open) {
    return null;
  }

  const summary = payload?.summary || {};
  const norms = payload?.norms || {};
  const items = payload?.items || [];

  const getCountForFilter = (key) => {
    if (!payload?.summary) return null;
    if (key === 'all') return summary.totalLMs;
    if (key === 'qualified') return summary.qualifiedLMs;
    if (key === 'not_qualified') return summary.notQualifiedLMs;
    if (key === 'pending') return summary.pendingLMs;
    if (key === 'no_business') return summary.noBusinessLMs;
    return null;
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mbg-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="modal-card modal-wide mbg-list-modal">
        <div className="modal-header">
          <div>
            <h2 id="mbg-modal-title">
              <span className="mbg-title-inline">
                <ShieldCheck size={18} />
                MBG Qualification Directory
              </span>
            </h2>
            <p className="muted-copy" style={{ marginTop: 4 }}>
              {formatFinancialYearLabel(financialYear)} &middot; Rule: Any{' '}
              {norms.minPolicies ?? 2} policies (&ge;{' '}
              {formatCurrencyInr(norms.minPremiumPerPolicy ?? 20000)} each){' '}
              {norms.qualificationOperator || 'OR'}{' '}
              {norms.minProtectionPolicies ?? 1} Protection policy (&ge;{' '}
              {formatCurrencyInr(norms.minProtectionPremium ?? 10000)})
            </p>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close MBG list"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mbg-modal-toolbar">
          <div className="mbg-filter-pills" role="tablist">
            {FILTER_OPTIONS.map((opt) => {
              const count = getCountForFilter(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === opt.key}
                  className={`mbg-filter-pill ${
                    statusFilter === opt.key ? 'active' : ''
                  }`}
                  onClick={() => setStatusFilter(opt.key)}
                >
                  <span>{opt.label}</span>
                  {count !== null && (
                    <span className="mbg-pill-count">{count}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="search-input-wrap mbg-modal-search">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              className="search-input"
              placeholder="Search LM name or IA code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {error ? (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        ) : null}

        <div className="mbg-modal-body">
          {loading && !payload ? (
            <div className="skeleton-table" />
          ) : items.length === 0 ? (
            <div className="chart-empty">
              No Life Mitras match this MBG filter or search.
            </div>
          ) : (
            <>
              <div className="table-scroll desktop-only-table">
                <table className="data-table compact mbg-directory-table">
                  <thead>
                    <tr>
                      <th>IA Code</th>
                      <th>LM Name</th>
                      <th>Mobile</th>
                      <th className="num">NOP</th>
                      <th className="num">Total Premium</th>
                      <th className="num">Any Policy</th>
                      <th className="num">Protection</th>
                      <th>Qualification Method / Remaining</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => (
                      <tr key={row.lmId}>
                        <td>
                          <span className="code-badge">{row.iaCode}</span>
                        </td>
                        <td className="mbg-lm-cell">
                          <button
                            type="button"
                            className="inline-link-btn mbg-lm-link"
                            onClick={() => {
                              onClose();
                              onSelectLm(row.lmId);
                            }}
                          >
                            {row.name}
                          </button>
                        </td>
                        <td className="nowrap-cell">{row.mobileNumber || '—'}</td>
                        <td className="num nowrap-cell">{row.totalNop}</td>
                        <td className="num nowrap-cell">
                          {formatCurrencyInr(row.totalPremium)}
                        </td>
                        <td className="num nowrap-cell">
                          {row.eligiblePoliciesCount} / {norms.minPolicies ?? 2}
                        </td>
                        <td className="num nowrap-cell">
                          {row.eligibleProtectionPoliciesCount} /{' '}
                          {norms.minProtectionPolicies ?? 1}
                        </td>
                        <td className="mbg-method-cell">
                          {row.isMBGQualified ? (
                            <span className="mbg-method-qualified">
                              {row.qualificationMethodLabel}
                            </span>
                          ) : (
                            <span className="mbg-method-remaining">
                              {formatMbgRemainingSummary(row, norms)}
                            </span>
                          )}
                        </td>
                        <td className="nowrap-cell">
                          {row.isMBGQualified ? (
                            <span className="badge badge-green">
                              <CheckCircle2 size={12} />
                              <span>MBG Qualified</span>
                            </span>
                          ) : (
                            <div className="mbg-status-stack">
                              <span className="badge badge-amber">
                                <Clock3 size={12} />
                                <span>Not Qualified</span>
                              </span>
                              <span className="mbg-substatus-note">
                                {row.subStatus}
                              </span>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mobile-cards-list">
                {items.map((row) => (
                  <div key={row.lmId} className="mobile-entity-card">
                    <div className="mobile-entity-top">
                      <div>
                        <button
                          type="button"
                          className="inline-link-btn mbg-lm-link"
                          onClick={() => {
                            onClose();
                            onSelectLm(row.lmId);
                          }}
                        >
                          {row.name}
                        </button>
                        <div className="muted-copy mono" style={{ fontSize: 12 }}>
                          IA: {row.iaCode}
                          {row.mobileNumber ? ` · ${row.mobileNumber}` : ''}
                        </div>
                      </div>
                      {row.isMBGQualified ? (
                        <span className="badge badge-green">MBG Qualified</span>
                      ) : (
                        <span className="badge badge-amber">
                          Not Qualified ({row.subStatus})
                        </span>
                      )}
                    </div>

                    <div className="mobile-metrics-grid">
                      <div>
                        <span>NOP</span>
                        <strong>{row.totalNop}</strong>
                      </div>
                      <div>
                        <span>Premium</span>
                        <strong>{formatCurrencyInr(row.totalPremium)}</strong>
                      </div>
                      <div>
                        <span>Eligible</span>
                        <strong>
                          {row.eligiblePoliciesCount}/{norms.minPolicies ?? 2} |{' '}
                          P:{row.eligibleProtectionPoliciesCount}/
                          {norms.minProtectionPolicies ?? 1}
                        </strong>
                      </div>
                    </div>

                    <div className="mbg-mobile-note">
                      {row.isMBGQualified
                        ? row.qualificationMethodLabel
                        : formatMbgRemainingSummary(row, norms)}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
