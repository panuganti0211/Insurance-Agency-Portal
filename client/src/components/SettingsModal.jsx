import React, { useEffect, useState } from 'react';
import CustomSelect from './CustomSelect.jsx';
import {
  createClubNorm,
  deleteClubNorm,
  seedDefaultClubNorms,
  updateClubNorm,
} from '../api/client.js';
import {
  formatFinancialYearLabel,
  formatIndianNumber,
  formatNbAmount,
  getFinancialYearOptions,
} from '../utils/financialYear.js';

const EMPTY_FORM = {
  clubName: '',
  nbTarget: '',
  protectionTarget: '',
  minNops: '',
};

export default function SettingsModal({
  financialYear,
  onFinancialYearChange,
  norms,
  loading,
  onNormsChange,
  initialOpenForm = false,
  initialEditNorm = null,
  onClose,
}) {
  const fyOptions = getFinancialYearOptions();

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(
    Boolean(initialOpenForm || initialEditNorm)
  );
  const [editingId, setEditingId] = useState(
    initialEditNorm ? initialEditNorm._id : null
  );
  const [formValues, setFormValues] = useState(() =>
    initialEditNorm
      ? {
          clubName: initialEditNorm.clubName,
          nbTarget: String(initialEditNorm.nbTarget),
          protectionTarget: String(initialEditNorm.protectionTarget),
          minNops: String(initialEditNorm.minNops),
        }
      : EMPTY_FORM
  );

  useEffect(() => {
    if (initialEditNorm) {
      setEditingId(initialEditNorm._id);
      setFormValues({
        clubName: initialEditNorm.clubName,
        nbTarget: String(initialEditNorm.nbTarget),
        protectionTarget: String(initialEditNorm.protectionTarget),
        minNops: String(initialEditNorm.minNops),
      });
      setFormOpen(true);
    }
  }, [initialEditNorm]);

  const openAddForm = () => {
    setEditingId(null);
    setFormValues(EMPTY_FORM);
    setError('');
    setFormOpen(true);
  };

  const openEditForm = (norm) => {
    setEditingId(norm._id);
    setFormValues({
      clubName: norm.clubName,
      nbTarget: String(norm.nbTarget),
      protectionTarget: String(norm.protectionTarget),
      minNops: String(norm.minNops),
    });
    setError('');
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setFormValues(EMPTY_FORM);
  };

  const handleSaveNorm = async (event) => {
    event.preventDefault();
    setError('');
    setSaving(true);

    const payload = {
      financialYear,
      clubName: formValues.clubName.trim(),
      nbTarget: Number(formValues.nbTarget),
      protectionTarget: Number(formValues.protectionTarget),
      minNops: Number(formValues.minNops),
    };

    try {
      if (editingId) {
        const { item } = await updateClubNorm(editingId, payload);
        onNormsChange((prev) =>
          prev
            .map((row) => (row._id === editingId ? item : row))
            .sort((a, b) => a.nbTarget - b.nbTarget)
        );
      } else {
        const { item } = await createClubNorm(payload);
        onNormsChange((prev) =>
          [...prev, item].sort((a, b) => a.nbTarget - b.nbTarget)
        );
      }
      closeForm();
    } catch (err) {
      setError(err.message || 'Failed to save club norm');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNorm = async (id) => {
    setError('');
    try {
      await deleteClubNorm(id);
      onNormsChange((prev) => prev.filter((row) => row._id !== id));
      if (editingId === id) {
        closeForm();
      }
    } catch (err) {
      setError(err.message || 'Could not delete club norm');
    }
  };

  const handleSeedDefaults = async () => {
    setError('');
    setSaving(true);
    try {
      const res = await seedDefaultClubNorms(financialYear);
      onNormsChange(res.items || []);
    } catch (err) {
      setError(err.message || 'Could not load default club norms');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div className="modal-card modal-wide">
        <div className="modal-header">
          <div className="settings-title-wrap">
            <h2 id="settings-modal-title">
              Settings &mdash; Regional Club Qualification Norms
            </h2>
          </div>

          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            disabled={saving}
            aria-label="Close settings"
          >
            &times;
          </button>
        </div>

        <div className="club-norms-wrap">
          <div className="club-norms-toolbar">
            <div className="form-field fy-select-field">
              <label htmlFor="fy-select">Financial Year (Apr 1 – Mar 31)</label>
              <CustomSelect
                id="fy-select"
                value={financialYear}
                options={fyOptions}
                onChange={(nextFy) => {
                  closeForm();
                  onFinancialYearChange(nextFy);
                }}
                ariaLabel="Financial Year"
              />
            </div>

            <div className="club-norms-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleSeedDefaults}
                disabled={saving}
              >
                Load Default Norms
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={openAddForm}
                disabled={saving}
              >
                + Add Club Norms
              </button>
            </div>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {formOpen && (
            <form onSubmit={handleSaveNorm} className="norm-form-card">
              <div className="norm-form-header">
                <strong>
                  {editingId ? 'Edit Club Norm' : 'Add Club Norm'}
                </strong>
                <span className="fy-pill">
                  {formatFinancialYearLabel(financialYear)}
                </span>
              </div>

              <div className="norm-form-grid">
                <div className="form-field">
                  <label htmlFor="norm-club-name">Regional Club *</label>
                  <input
                    id="norm-club-name"
                    type="text"
                    required
                    placeholder="e.g. Rising Star Club"
                    value={formValues.clubName}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        clubName: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="norm-nb">NB (in ₹) *</label>
                  <input
                    id="norm-nb"
                    type="number"
                    min="0"
                    step="1"
                    required
                    placeholder="e.g. 200000 for 2 Lakhs"
                    value={formValues.nbTarget}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        nbTarget: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="norm-protection">Protection (in ₹) *</label>
                  <input
                    id="norm-protection"
                    type="number"
                    min="0"
                    step="1"
                    required
                    placeholder="e.g. 20000"
                    value={formValues.protectionTarget}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        protectionTarget: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="norm-nops">Min NOP&apos;s *</label>
                  <input
                    id="norm-nops"
                    type="number"
                    min="0"
                    step="1"
                    required
                    placeholder="e.g. 2"
                    value={formValues.minNops}
                    onChange={(e) =>
                      setFormValues((prev) => ({
                        ...prev,
                        minNops: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Update Norm'
                      : 'Save Norm'}
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="loading-card">Loading club norms...</div>
          ) : norms.length === 0 ? (
            <div className="empty-norms-box">
              <p>
                No club norms configured for{' '}
                <strong>{formatFinancialYearLabel(financialYear)}</strong>.
              </p>
              <p className="empty-norms-hint">
                Click <strong>+ Add Club Norms</strong> to add one manually, or{' '}
                <strong>Load Default Norms</strong> to populate Rising Star
                through RD Club.
              </p>
            </div>
          ) : (
            <>
              <div className="norms-table-wrap">
                <table className="norms-table">
                  <thead>
                    <tr>
                      <th>Regional Club</th>
                      <th>NB</th>
                      <th>Protection</th>
                      <th>Min NOP&apos;s</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {norms.map((norm) => (
                      <tr key={norm._id}>
                        <td>
                          <strong>{norm.clubName}</strong>
                        </td>
                        <td>{formatNbAmount(norm.nbTarget)}</td>
                        <td>{formatIndianNumber(norm.protectionTarget)}</td>
                        <td>{norm.minNops}</td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="btn-edit"
                              onClick={() => openEditForm(norm)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-delete"
                              onClick={() => handleDeleteNorm(norm._id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="norms-mobile-cards">
                {norms.map((norm) => (
                  <div key={norm._id} className="norm-mobile-card">
                    <div className="norm-mobile-top">
                      <strong>{norm.clubName}</strong>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-edit"
                          onClick={() => openEditForm(norm)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-delete"
                          onClick={() => handleDeleteNorm(norm._id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    <div className="norm-mobile-metrics">
                      <span>NB: {formatNbAmount(norm.nbTarget)}</span>
                      <span>
                        Protection: {formatIndianNumber(norm.protectionTarget)}
                      </span>
                      <span>Min NOP&apos;s: {norm.minNops}</span>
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
