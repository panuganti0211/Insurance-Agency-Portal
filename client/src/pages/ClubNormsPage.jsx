import React, { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  createClubNorm,
  deleteClubNorm,
  seedDefaultClubNorms,
  updateClubNorm,
} from '../api/client.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import MbgNormsConfigCard from '../components/MbgNormsConfigCard.jsx';
import {
  formatCurrencyInr,
  formatFinancialYearLabel,
  formatIndianNumber,
  formatNbAmount,
} from '../utils/financialYear.js';

const EMPTY_FORM = {
  clubName: '',
  nbTarget: '',
  protectionTarget: '',
  minNops: '',
};

export default function ClubNormsPage({
  financialYear,
  norms,
  loading,
  onNormsChange,
  onChanged,
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formValues, setFormValues] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const risingStar = norms.find(
    (n) => n.clubName.toLowerCase() === 'rising star club'
  );
  const hasRisingStarDiscrepancy =
    risingStar && risingStar.protectionTarget === 2000;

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

  const handleSave = async (event) => {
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
      onChanged();
    } catch (err) {
      setError(err.message || 'Failed to save club norm');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) {
      return;
    }
    setSaving(true);
    setError('');
    try {
      await deleteClubNorm(confirmDelete._id);
      onNormsChange((prev) =>
        prev.filter((row) => row._id !== confirmDelete._id)
      );
      if (editingId === confirmDelete._id) {
        closeForm();
      }
      setConfirmDelete(null);
      onChanged();
    } catch (err) {
      setError(err.message || 'Failed to delete club norm');
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await seedDefaultClubNorms(financialYear);
      onNormsChange(res.items || []);
      onChanged();
    } catch (err) {
      setError(err.message || 'Could not load default norms');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack-lg">
      <section className="page-hero">
        <div>
          <h2>Regional Club Qualification Norms</h2>
          <p className="muted-text">
            Active Financial Year:{' '}
            <strong>{formatFinancialYearLabel(financialYear)}</strong>. Changes
            immediately recalculate club qualification across dashboards.
          </p>
        </div>

        <div className="hero-actions">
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
            <Plus size={16} />
            <span>Add Club Norms</span>
          </button>
        </div>
      </section>

      {hasRisingStarDiscrepancy && (
        <div className="alert alert-warn" role="status">
          <strong>Confirmation Notice:</strong> Rising Star Club Protection
          target is currently <strong>₹2,000</strong> in MongoDB, while the
          standard default is <strong>₹20,000</strong>. Click <strong>Edit</strong>{' '}
          if you want to update it.
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {formOpen && (
        <div
          className="norm-sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) {
              closeForm();
            }
          }}
        >
          <form
            onSubmit={handleSave}
            className="section-card stack-md norm-sheet-card"
          >
            <div className="norm-form-header">
              <h3>{editingId ? 'Edit Club Norm' : 'Add Club Norm'}</h3>
              <span className="fy-chip">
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
                <label htmlFor="norm-nb">NB Target (in ₹) *</label>
                <input
                  id="norm-nb"
                  type="number"
                  min="0"
                  step="1"
                  required
                  placeholder="e.g. 200000"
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
                <label htmlFor="norm-protection">Protection Target (in ₹) *</label>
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
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingId ? 'Update Norm' : 'Save Norm'}
              </button>
            </div>
          </form>
        </div>
      )}

      <section className="table-card">
        {loading ? (
          <div className="table-empty">Loading club norms...</div>
        ) : norms.length === 0 ? (
          <div className="empty-box">
            No Club Norms configured for {formatFinancialYearLabel(financialYear)}
            . Click <strong>+ Add Club Norms</strong> or{' '}
            <strong>Load Default Norms</strong>.
          </div>
        ) : (
          <>
            <div className="desktop-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Regional Club</th>
                    <th className="num-col">Required NB</th>
                    <th className="num-col">Required Protection</th>
                    <th className="num-col">Min NOP&apos;s</th>
                    <th className="action-col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {norms.map((norm) => (
                    <tr key={norm._id}>
                      <td>
                        <strong>{norm.clubName}</strong>
                      </td>
                      <td className="num-col">
                        {formatNbAmount(norm.nbTarget)} (
                        {formatCurrencyInr(norm.nbTarget)})
                      </td>
                      <td className="num-col">
                        {formatCurrencyInr(norm.protectionTarget)}
                      </td>
                      <td className="num-col">{norm.minNops}</td>
                      <td className="action-col">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn-edit"
                            onClick={() => openEditForm(norm)}
                          >
                            <Pencil size={14} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => setConfirmDelete(norm)}
                          >
                            <Trash2 size={14} />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-cards-list">
              {norms.map((norm) => (
                <div key={norm._id} className="mobile-entity-card">
                  <div className="mobile-entity-top">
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
                        onClick={() => setConfirmDelete(norm)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <div className="mobile-metrics-grid">
                    <div>
                      <span>NB</span>
                      <strong>{formatNbAmount(norm.nbTarget)}</strong>
                    </div>
                    <div>
                      <span>Protection</span>
                      <strong>
                        {formatIndianNumber(norm.protectionTarget)}
                      </strong>
                    </div>
                    <div>
                      <span>Min NOP</span>
                      <strong>{norm.minNops}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <MbgNormsConfigCard
        financialYear={financialYear}
        onChanged={onChanged}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Club Norm"
        message={
          confirmDelete
            ? `Delete "${confirmDelete.clubName}" for ${financialYear}?`
            : ''
        }
        busy={saving}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
