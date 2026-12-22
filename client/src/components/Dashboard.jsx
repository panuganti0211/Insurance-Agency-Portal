import React, { useEffect, useState } from 'react';
import {
  createBusiness,
  createLm,
  deleteBusiness,
  deleteClubNorm,
  deleteLm,
  fetchBusinesses,
  fetchClubNorms,
  fetchLms,
  updateBusiness,
  updateLm,
} from '../api/client.js';
import {
  formatFinancialYearLabel,
  formatIndianNumber,
  formatNbAmount,
  getCurrentFinancialYear,
} from '../utils/financialYear.js';
import CreateModal from './CreateModal.jsx';
import SettingsModal from './SettingsModal.jsx';

function formatPremium(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    return amount;
  }
  return (Math.round(numeric) || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  });
}

function formatBusinessDate(rawDate) {
  if (!rawDate) {
    return '';
  }
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function RecordSection({
  title,
  subtitle,
  emptyText,
  items,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  getTitle,
  getBadge,
  getMetaLines,
  onEdit,
  onDelete,
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="panel-subtitle">{subtitle}</p>}
        </div>
        <span className="count-pill">{items.length}</span>
      </div>

      {onSearchChange && (
        <div className="panel-search-wrap">
          <input
            type="search"
            className="panel-search-input"
            placeholder={searchPlaceholder || 'Search...'}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      )}

      {items.length === 0 ? (
        <p className="empty-state">{emptyText}</p>
      ) : (
        <ul className="record-list">
          {items.map((item) => {
            const label = getTitle(item);
            const badge = getBadge(item);
            const metaLines = getMetaLines(item);

            return (
              <li key={item._id} className="record-item">
                <div className="record-main">
                  <div className="record-title-row">
                    <strong>{label}</strong>
                    {badge && <span className="status-badge">{badge}</span>}
                  </div>
                  {metaLines.map((line, index) => (
                    <p key={index} className="record-meta">
                      {line}
                    </p>
                  ))}
                </div>
                <div className="row-actions">
                  {onEdit && (
                    <button
                      type="button"
                      className="btn-edit"
                      onClick={() => onEdit(item)}
                      aria-label={`Edit ${label}`}
                    >
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-delete"
                    onClick={() => onDelete(item._id)}
                    aria-label={`Delete ${label}`}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function Dashboard({ user, onLogout }) {
  const [lms, setLms] = useState([]);
  const [lmSearch, setLmSearch] = useState('');
  const [businesses, setBusinesses] = useState([]);
  const [bizSearch, setBizSearch] = useState('');
  const [selectedFy, setSelectedFy] = useState(() =>
    getCurrentFinancialYear()
  );
  const [clubNorms, setClubNorms] = useState([]);
  const [normsLoading, setNormsLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resourceModal, setResourceModal] = useState(null);
  const [clubNormsModal, setClubNormsModal] = useState({
    open: false,
    openAddForm: false,
    editNorm: null,
  });

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError('');
      try {
        const [lmRes, bizRes, normsRes] = await Promise.all([
          fetchLms(),
          fetchBusinesses(),
          fetchClubNorms(selectedFy),
        ]);
        if (active) {
          setLms(lmRes.items || []);
          setBusinesses(bizRes.items || []);
          setClubNorms(normsRes.items || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Failed to load dashboard data');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const handleFinancialYearChange = async (nextFy) => {
    setSelectedFy(nextFy);
    setNormsLoading(true);
    try {
      const res = await fetchClubNorms(nextFy);
      setClubNorms(res.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load club norms');
    } finally {
      setNormsLoading(false);
    }
  };

  const handleSaveResource = async (values) => {
    if (!resourceModal) {
      return;
    }

    const { mode, item: editingItem } = resourceModal;

    if (mode === 'lm') {
      if (editingItem) {
        const { item } = await updateLm(editingItem._id, values);
        setLms((prev) =>
          prev.map((row) => (row._id === editingItem._id ? item : row))
        );
        setBusinesses((prev) =>
          prev.map((biz) =>
            biz.lmId && biz.lmId._id === item._id
              ? {
                  ...biz,
                  lmId: {
                    _id: item._id,
                    iaCode: item.iaCode,
                    name: item.name,
                    mobileNumber: item.mobileNumber,
                  },
                }
              : biz
          )
        );
      } else {
        const { item } = await createLm(values);
        setLms((prev) => [item, ...prev]);
      }
      return;
    }

    if (mode === 'business') {
      const sortBusinesses = (list) =>
        [...list].sort(
          (a, b) =>
            new Date(b.businessDate || b.createdAt).getTime() -
            new Date(a.businessDate || a.createdAt).getTime()
        );

      if (editingItem) {
        const { item } = await updateBusiness(editingItem._id, values);
        setBusinesses((prev) =>
          sortBusinesses(
            prev.map((row) => (row._id === editingItem._id ? item : row))
          )
        );
      } else {
        const { item } = await createBusiness(values);
        setBusinesses((prev) => sortBusinesses([item, ...prev]));
      }
    }
  };

  const handleDeleteLm = async (id) => {
    setError('');
    try {
      await deleteLm(id);
      setLms((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(err.message || 'Could not delete LM record');
    }
  };

  const handleDeleteBusiness = async (id) => {
    setError('');
    try {
      await deleteBusiness(id);
      setBusinesses((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(err.message || 'Could not delete business record');
    }
  };

  const handleDeleteClubNorm = async (id) => {
    setError('');
    try {
      await deleteClubNorm(id);
      setClubNorms((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(err.message || 'Could not delete club norm');
    }
  };

  const filteredLms = lms.filter((lm) => {
    const query = lmSearch.trim().toLowerCase();
    if (!query) {
      return true;
    }
    return [lm.iaCode, lm.name, lm.mobileNumber].some((field) =>
      String(field || '')
        .toLowerCase()
        .includes(query)
    );
  });

  const filteredBusinesses = businesses.filter((biz) => {
    const query = bizSearch.trim().toLowerCase();
    if (!query) {
      return true;
    }
    return [
      biz.customerName,
      biz.policyNumber,
      biz.policyType,
      biz.mobileNumber,
      biz.lmId?.name,
      biz.lmId?.iaCode,
    ].some((field) =>
      String(field || '')
        .toLowerCase()
        .includes(query)
    );
  });

  return (
    <div className="dashboard-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="topbar-title">Dashboard</span>
        </div>

        <div className="user-menu">
          {user.avatar ? (
            <img
              src={user.avatar}
              alt={user.name}
              className="user-avatar"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="user-avatar-fallback" aria-hidden="true">
              {(user.name || user.email || 'U')[0].toUpperCase()}
            </div>
          )}
          <div className="user-info">
            <span className="user-name">{user.name}</span>
            <span className="user-email">{user.email}</span>
          </div>
          <button
            type="button"
            className="btn-gear"
            onClick={() =>
              setClubNormsModal({
                open: true,
                openAddForm: false,
                editNorm: null,
              })
            }
            aria-label="Settings"
            title="Settings"
          >
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
            </svg>
          </button>
          <button type="button" className="btn-secondary" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="dashboard-content">
        <section className="hero-card">
          <div>
            <h1>Welcome, {user.name.split(' ')[0]}</h1>
            <p className="hero-subtitle">
              Add a new LM, Business, or Club Norm below.
            </p>
          </div>

          <div className="action-buttons">
            <button
              type="button"
              className="btn-primary btn-lg"
              onClick={() => setResourceModal({ mode: 'lm', item: null })}
            >
              + New LM
            </button>
            <button
              type="button"
              className="btn-accent btn-lg"
              onClick={() => setResourceModal({ mode: 'business', item: null })}
            >
              + New Business
            </button>
            <button
              type="button"
              className="btn-norm btn-lg"
              onClick={() =>
                setClubNormsModal({
                  open: true,
                  openAddForm: true,
                  editNorm: null,
                })
              }
            >
              + Add Club Norms
            </button>
          </div>
        </section>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="loading-card">Loading your dashboard...</div>
        ) : (
          <div className="panels-grid">
            <RecordSection
              title="LMs"
              emptyText={
                lmSearch.trim()
                  ? `No LMs matching "${lmSearch.trim()}".`
                  : 'No LMs yet. Click "+ New LM" to add one.'
              }
              items={filteredLms}
              searchValue={lmSearch}
              onSearchChange={setLmSearch}
              searchPlaceholder="Search IA code, name, or mobile..."
              getTitle={(item) => item.name}
              getBadge={(item) => `IA: ${item.iaCode}`}
              getMetaLines={(item) =>
                item.mobileNumber ? [`Mobile: ${item.mobileNumber}`] : []
              }
              onEdit={(item) => setResourceModal({ mode: 'lm', item })}
              onDelete={handleDeleteLm}
            />

            <RecordSection
              title="Businesses"
              emptyText={
                bizSearch.trim()
                  ? `No businesses matching "${bizSearch.trim()}".`
                  : 'No businesses yet. Click "+ New Business" to add one.'
              }
              items={filteredBusinesses}
              searchValue={bizSearch}
              onSearchChange={setBizSearch}
              searchPlaceholder="Search customer, policy no, type, or LM..."
              getTitle={(item) => item.customerName}
              getBadge={(item) => item.policyType}
              getMetaLines={(item) => [
                `Policy No: ${item.policyNumber} • Premium: ${formatPremium(item.premium)}`,
                [
                  `Date: ${formatBusinessDate(item.businessDate || item.createdAt)}`,
                  item.mobileNumber ? `Mobile: ${item.mobileNumber}` : null,
                ]
                  .filter(Boolean)
                  .join(' • '),
                item.lmId
                  ? `LM: ${item.lmId.name} (${[
                      `IA: ${item.lmId.iaCode}`,
                      item.lmId.mobileNumber || null,
                    ]
                      .filter(Boolean)
                      .join(', ')})`
                  : null,
              ].filter(Boolean)}
              onEdit={(item) => setResourceModal({ mode: 'business', item })}
              onDelete={handleDeleteBusiness}
            />

            <RecordSection
              title="Club Norms"
              subtitle={formatFinancialYearLabel(selectedFy)}
              emptyText='No Club Norms yet. Click "+ Add Club Norms" to add or load defaults.'
              items={clubNorms}
              getTitle={(item) => item.clubName}
              getBadge={(item) => `NB: ${formatNbAmount(item.nbTarget)}`}
              getMetaLines={(item) => [
                `Protection: ${formatIndianNumber(item.protectionTarget)} • Min NOP's: ${item.minNops}`,
              ]}
              onEdit={(item) =>
                setClubNormsModal({
                  open: true,
                  openAddForm: true,
                  editNorm: item,
                })
              }
              onDelete={handleDeleteClubNorm}
            />
          </div>
        )}
      </main>

      {resourceModal && (
        <CreateModal
          mode={resourceModal.mode}
          lms={lms}
          initialItem={resourceModal.item}
          onClose={() => setResourceModal(null)}
          onSubmit={handleSaveResource}
        />
      )}

      {clubNormsModal.open && (
        <SettingsModal
          financialYear={selectedFy}
          onFinancialYearChange={handleFinancialYearChange}
          norms={clubNorms}
          loading={normsLoading}
          onNormsChange={setClubNorms}
          initialOpenForm={clubNormsModal.openAddForm}
          initialEditNorm={clubNormsModal.editNorm}
          onClose={() =>
            setClubNormsModal({
              open: false,
              openAddForm: false,
              editNorm: null,
            })
          }
        />
      )}
    </div>
  );
}
