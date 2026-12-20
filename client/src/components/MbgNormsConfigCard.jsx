import React, { useEffect, useState } from 'react';
import { RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { fetchMbgNorms, updateMbgNorms } from '../api/client.js';
import {
  formatCurrencyInr,
  formatFinancialYearLabel,
} from '../utils/financialYear.js';

const DEFAULT_MBG_FORM = {
  minPolicies: '2',
  minPremiumPerPolicy: '20000',
  minProtectionPolicies: '1',
  minProtectionPremium: '10000',
  qualificationOperator: 'OR',
};

export default function MbgNormsConfigCard({ financialYear, onChanged }) {
  const [formValues, setFormValues] = useState(DEFAULT_MBG_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSuccessMsg('');

    fetchMbgNorms(financialYear)
      .then((res) => {
        if (!active || !res?.item) return;
        setFormValues({
          minPolicies: String(res.item.minPolicies ?? 2),
          minPremiumPerPolicy: String(res.item.minPremiumPerPolicy ?? 20000),
          minProtectionPolicies: String(res.item.minProtectionPolicies ?? 1),
          minProtectionPremium: String(res.item.minProtectionPremium ?? 10000),
          qualificationOperator:
            res.item.qualificationOperator === 'AND' ? 'AND' : 'OR',
        });
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Failed to load MBG norms');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [financialYear]);

  const handleResetDefaults = () => {
    setFormValues(DEFAULT_MBG_FORM);
    setError('');
    setSuccessMsg('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMsg('');

    const minPolicies = Number(formValues.minPolicies);
    const minPremiumPerPolicy = Number(formValues.minPremiumPerPolicy);
    const minProtectionPolicies = Number(formValues.minProtectionPolicies);
    const minProtectionPremium = Number(formValues.minProtectionPremium);

    if (!Number.isInteger(minPolicies) || minPolicies < 1) {
      setError('Minimum Policies must be a positive whole number.');
      return;
    }
    if (!Number.isFinite(minPremiumPerPolicy) || minPremiumPerPolicy <= 0) {
      setError('Minimum Premium Per Policy must be a positive amount.');
      return;
    }
    if (
      !Number.isInteger(minProtectionPolicies) ||
      minProtectionPolicies < 1
    ) {
      setError('Minimum Protection Policies must be a positive whole number.');
      return;
    }
    if (!Number.isFinite(minProtectionPremium) || minProtectionPremium <= 0) {
      setError('Minimum Protection Premium must be a positive amount.');
      return;
    }

    setSaving(true);
    try {
      const res = await updateMbgNorms({
        financialYear,
        minPolicies,
        minPremiumPerPolicy,
        minProtectionPolicies,
        minProtectionPremium,
        qualificationOperator:
          formValues.qualificationOperator === 'AND' ? 'AND' : 'OR',
      });

      if (res?.item) {
        setFormValues({
          minPolicies: String(res.item.minPolicies),
          minPremiumPerPolicy: String(res.item.minPremiumPerPolicy),
          minProtectionPolicies: String(res.item.minProtectionPolicies),
          minProtectionPremium: String(res.item.minProtectionPremium),
          qualificationOperator: res.item.qualificationOperator,
        });
      }
      setSuccessMsg(
        `MBG norms updated for FY ${financialYear}. All LM qualifications recalculated.`
      );
      onChanged?.();
    } catch (err) {
      setError(err?.message || 'Failed to save MBG norms');
    } finally {
      setSaving(false);
    }
  };

  const rulePreview = `Any ${Number(formValues.minPolicies) || 0} policies (each >= ${formatCurrencyInr(
    Number(formValues.minPremiumPerPolicy) || 0
  )}) ${formValues.qualificationOperator} ${
    Number(formValues.minProtectionPolicies) || 0
  } Protection policy (each >= ${formatCurrencyInr(
    Number(formValues.minProtectionPremium) || 0
  )})`;

  return (
    <section className="section-card">
      <div className="section-head">
        <div>
          <h3>
            <span className="mbg-title-inline">
              <ShieldCheck size={18} />
              MBG Norms Configuration
            </span>
          </h3>
          <p className="muted-copy">
            Minimum Business Guarantee rules for{' '}
            <strong>{formatFinancialYearLabel(financialYear)}</strong>. Policies
            from other financial years are never carried forward.
          </p>
        </div>
        <span className="status-badge">FY {financialYear}</span>
      </div>

      <div className="mbg-rule-banner">
        <strong>Active Rule:</strong> {rulePreview}
      </div>

      {error ? (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>
          {error}
        </div>
      ) : null}

      {successMsg ? (
        <div className="alert alert-success" role="status" style={{ marginBottom: 14 }}>
          {successMsg}
        </div>
      ) : null}

      {loading ? (
        <div className="skeleton-card" />
      ) : (
        <form className="mbg-config-form" onSubmit={handleSave}>
          <div className="mbg-config-grid">
            <div className="form-field">
              <label htmlFor="mbg-min-policies">Minimum Policies (Any Type)</label>
              <input
                id="mbg-min-policies"
                type="number"
                min="1"
                step="1"
                value={formValues.minPolicies}
                onChange={(e) =>
                  setFormValues((prev) => ({
                    ...prev,
                    minPolicies: e.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="mbg-min-premium">
                Min Premium Per Policy (INR)
              </label>
              <input
                id="mbg-min-premium"
                type="number"
                min="1"
                step="1"
                value={formValues.minPremiumPerPolicy}
                onChange={(e) =>
                  setFormValues((prev) => ({
                    ...prev,
                    minPremiumPerPolicy: e.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="mbg-min-protection-policies">
                Minimum Protection Policies
              </label>
              <input
                id="mbg-min-protection-policies"
                type="number"
                min="1"
                step="1"
                value={formValues.minProtectionPolicies}
                onChange={(e) =>
                  setFormValues((prev) => ({
                    ...prev,
                    minProtectionPolicies: e.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="mbg-min-protection-premium">
                Min Protection Premium (INR)
              </label>
              <input
                id="mbg-min-protection-premium"
                type="number"
                min="1"
                step="1"
                value={formValues.minProtectionPremium}
                onChange={(e) =>
                  setFormValues((prev) => ({
                    ...prev,
                    minProtectionPremium: e.target.value,
                  }))
                }
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="mbg-operator">Qualification Condition</label>
              <div
                id="mbg-operator"
                className="mbg-operator-toggle"
                role="group"
                aria-label="MBG Qualification Condition"
              >
                <button
                  type="button"
                  className={`mbg-op-btn ${
                    formValues.qualificationOperator === 'OR' ? 'active' : ''
                  }`}
                  onClick={() =>
                    setFormValues((prev) => ({
                      ...prev,
                      qualificationOperator: 'OR',
                    }))
                  }
                >
                  OR (Either Condition)
                </button>
                <button
                  type="button"
                  className={`mbg-op-btn ${
                    formValues.qualificationOperator === 'AND' ? 'active' : ''
                  }`}
                  onClick={() =>
                    setFormValues((prev) => ({
                      ...prev,
                      qualificationOperator: 'AND',
                    }))
                  }
                >
                  AND (Both Required)
                </button>
              </div>
            </div>
          </div>

          <div className="mbg-config-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={handleResetDefaults}
              disabled={saving}
            >
              <RotateCcw size={15} />
              <span>Reset Defaults</span>
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              <Save size={15} />
              <span>{saving ? 'Saving...' : 'Save MBG Norms'}</span>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
