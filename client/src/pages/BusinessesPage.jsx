import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import CustomSelect from '../components/CustomSelect.jsx';
import {
  formatCurrencyInr,
  formatDateIn,
  formatShortFyLabel,
} from '../utils/financialYear.js';

function isWithinFinancialYear(rawDate, fy) {
  if (!rawDate || !fy) {
    return true;
  }
  const [startYear, endYear] = fy.split('-').map(Number);
  const start = new Date(`${startYear}-04-01T00:00:00.000+05:30`).getTime();
  const end = new Date(`${endYear}-03-31T23:59:59.999+05:30`).getTime();
  const ts = new Date(rawDate).getTime();
  return ts >= start && ts <= end;
}

export default function BusinessesPage({
  businesses,
  financialYear,
  loading,
  onNewBusiness,
  onEditBusiness,
  onDeleteBusiness,
}) {
  const [search, setSearch] = useState('');
  const [policyTypeFilter, setPolicyTypeFilter] = useState('all');
  const [fyOnly, setFyOnly] = useState(true);
  const [expandedIds, setExpandedIds] = useState({});

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredBusinesses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return businesses.filter((biz) => {
      if (
        fyOnly &&
        !isWithinFinancialYear(biz.businessDate || biz.createdAt, financialYear)
      ) {
        return false;
      }
      if (policyTypeFilter !== 'all' && biz.policyType !== policyTypeFilter) {
        return false;
      }
      if (!q) {
        return true;
      }
      return [
        biz.customerName,
        biz.policyName,
        biz.policyNumber,
        biz.policyType,
        biz.mobileNumber,
        biz.lmId?.name,
        biz.lmId?.iaCode,
      ].some((val) =>
        String(val || '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [businesses, fyOnly, financialYear, policyTypeFilter, search]);

  const totalFilteredPremium = useMemo(
    () =>
      filteredBusinesses.reduce(
        (sum, biz) => sum + (Number(biz.premium) || 0),
        0
      ),
    [filteredBusinesses]
  );

  return (
    <div className="stack-lg">
      <section className="page-hero">
        <div>
          <h2>Businesses ({filteredBusinesses.length})</h2>
          <p className="muted-text">
            Total shown premium (provisional):{' '}
            <strong>{formatCurrencyInr(totalFilteredPremium)}</strong>
          </p>
        </div>
        <button type="button" className="btn-teal" onClick={onNewBusiness}>
          <Plus size={16} />
          <span>New Business</span>
        </button>
      </section>

      <section className="table-card">
        <div className="table-toolbar">
          <div className="search-input-wrap wide">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              className="search-input"
              placeholder="Search customer, policy name, or LM..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="table-controls">
            <CustomSelect
              value={policyTypeFilter}
              options={[
                { value: 'all', label: 'All Policy Types' },
                { value: 'ULIP', label: 'ULIP' },
                { value: 'Non Par', label: 'Non Par' },
                { value: 'Par', label: 'Par' },
                { value: 'Protection', label: 'Protection' },
              ]}
              onChange={setPolicyTypeFilter}
              ariaLabel="Filter by policy type"
              align="right"
              className="toolbar-custom-select"
            />

            <button
              type="button"
              className={`btn-toggle ${fyOnly ? 'active' : ''}`}
              onClick={() => setFyOnly((prev) => !prev)}
            >
              {fyOnly
                ? `Only ${formatShortFyLabel(financialYear)}`
                : 'All Financial Years'}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="table-empty">Loading businesses...</div>
        ) : (
          <>
            <div className="desktop-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Policy Name</th>
                    <th>Customer Name</th>
                    <th>LM</th>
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
                  {filteredBusinesses.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="table-empty">
                        No business records match your filters.
                      </td>
                    </tr>
                  ) : (
                    filteredBusinesses.map((biz) => {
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
                            {biz.lmId ? (
                              <Link
                                to={`/lms/${biz.lmId._id}`}
                                className="table-link"
                              >
                                {biz.lmId.name} ({biz.lmId.iaCode})
                              </Link>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <span className="badge badge-navy">
                              {biz.policyType}
                            </span>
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
                            {formatDateIn(biz.businessDate || biz.createdAt)}
                          </td>
                          <td>{biz.mobileNumber || '—'}</td>
                          <td className="action-col">
                            <div className="row-actions">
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
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="mobile-compact-list">
              {filteredBusinesses.length === 0 ? (
                <p className="table-empty">
                  No business records match your filters.
                </p>
              ) : (
                filteredBusinesses.map((biz) => {
                  const isExpanded = Boolean(expandedIds[biz._id]);
                  const hasCommissionPct =
                    biz.commissionPercentage !== undefined &&
                    biz.commissionPercentage !== null;
                  const hasCommissionAmt =
                    biz.commissionAmount !== undefined &&
                    biz.commissionAmount !== null;
                  const policyLabel =
                    biz.policyName || biz.policyNumber || '—';

                  return (
                    <div key={biz._id} className="mobile-expand-card">
                      <button
                        type="button"
                        className="mobile-expand-summary"
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpand(biz._id)}
                      >
                        <div className="mobile-expand-left">
                          <strong className="mobile-list-title">
                            {biz.customerName}
                          </strong>
                          <div className="mobile-list-meta">
                            <span className="policy-name-pill">
                              {policyLabel}
                            </span>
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
                              <span>Life Mitra</span>
                              {biz.lmId ? (
                                <Link
                                  to={`/lms/${biz.lmId._id}`}
                                  className="table-link"
                                >
                                  {biz.lmId.name} ({biz.lmId.iaCode})
                                </Link>
                              ) : (
                                <strong>—</strong>
                              )}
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
          </>
        )}
      </section>
    </div>
  );
}
