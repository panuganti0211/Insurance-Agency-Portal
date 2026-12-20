import React, { useMemo, useState } from 'react';
import CustomDatePicker from './CustomDatePicker.jsx';
import SearchableLmSelect from './SearchableLmSelect.jsx';
import SearchablePolicySelect from './SearchablePolicySelect.jsx';
import { formatCurrencyInr } from '../utils/financialYear.js';

const MODAL_CONFIGS = {
  lm: {
    createHeading: 'New LM',
    editHeading: 'Edit LM',
    createLabel: 'Save LM',
    editLabel: 'Update LM',
    initialValues: {
      iaCode: '',
      name: '',
      mobileNumber: '',
    },
    fields: [
      {
        name: 'iaCode',
        label: 'IA Code',
        type: 'text',
        required: true,
        placeholder: 'e.g. IA-1042',
      },
      {
        name: 'name',
        label: 'Name',
        type: 'text',
        required: true,
        placeholder: 'Enter LM full name',
      },
      {
        name: 'mobileNumber',
        label: 'Mobile Number (optional)',
        type: 'tel',
        required: false,
        placeholder: 'e.g. 9876543210',
      },
    ],
  },
  business: {
    createHeading: 'New Business',
    editHeading: 'Edit Business',
    createLabel: 'Save Business',
    editLabel: 'Update Business',
    initialValues: {
      lmId: '',
      policyId: '',
      customerName: '',
      mobileNumber: '',
      premium: '',
      businessDate: '',
    },
    fields: [
      {
        name: 'lmId',
        label: 'LM',
        type: 'lm-select',
        required: true,
      },
      {
        name: 'policyId',
        label: 'Policy Name',
        type: 'policy-select',
        required: true,
      },
      {
        name: 'policyPreview',
        type: 'policy-readonly',
      },
      {
        name: 'customerName',
        label: 'Customer Name',
        type: 'text',
        required: true,
        placeholder: 'Enter customer name',
      },
      {
        name: 'mobileNumber',
        label: 'Mobile Number (optional)',
        type: 'tel',
        required: false,
        placeholder: 'e.g. 9876543210',
      },
      {
        name: 'premium',
        label: 'Premium',
        type: 'number',
        required: true,
        min: '0',
        step: 'any',
        placeholder: 'e.g. 100000',
      },
      {
        name: 'commissionPreview',
        type: 'commission-readonly',
      },
      {
        name: 'businessDate',
        label: 'Business Date (optional, defaults to today)',
        type: 'date',
        required: false,
      },
    ],
  },
};

function toDateInputValue(rawDate) {
  if (!rawDate) {
    return '';
  }
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return parsed.toISOString().slice(0, 10);
}

function getStartingValues(mode, config, initialItem, defaultLmId = '') {
  if (!initialItem) {
    if (mode === 'business' && defaultLmId) {
      return { ...config.initialValues, lmId: defaultLmId };
    }
    return config.initialValues;
  }

  if (mode === 'lm') {
    return {
      iaCode: initialItem.iaCode || '',
      name: initialItem.name || '',
      mobileNumber: initialItem.mobileNumber || '',
    };
  }

  return {
    lmId:
      typeof initialItem.lmId === 'object' && initialItem.lmId !== null
        ? initialItem.lmId._id || ''
        : initialItem.lmId || '',
    policyId:
      typeof initialItem.policyId === 'object' && initialItem.policyId !== null
        ? initialItem.policyId._id || ''
        : initialItem.policyId || '',
    customerName: initialItem.customerName || '',
    mobileNumber: initialItem.mobileNumber || '',
    premium:
      initialItem.premium !== undefined && initialItem.premium !== null
        ? String(initialItem.premium)
        : '',
    businessDate: toDateInputValue(
      initialItem.businessDate || initialItem.createdAt
    ),
  };
}

export default function CreateModal({
  mode,
  lms = [],
  policyMasters = [],
  initialItem = null,
  defaultLmId = '',
  onClose,
  onSubmit,
}) {
  const config = MODAL_CONFIGS[mode];
  const isEdit = Boolean(initialItem);
  const [formValues, setFormValues] = useState(() =>
    getStartingValues(mode, config, initialItem, defaultLmId)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const initialPolicyId =
    initialItem && mode === 'business'
      ? typeof initialItem.policyId === 'object' && initialItem.policyId !== null
        ? initialItem.policyId._id || ''
        : initialItem.policyId || ''
      : '';

  const selectedMasterPolicy = useMemo(() => {
    if (mode !== 'business' || !formValues.policyId) {
      return null;
    }
    return policyMasters.find((p) => p._id === formValues.policyId) || null;
  }, [mode, policyMasters, formValues.policyId]);

  const effectivePolicyMeta = useMemo(() => {
    if (mode !== 'business') {
      return { policyType: '', commissionPercentage: null, commissionAmount: null };
    }

    const keepingHistoricalPolicy =
      isEdit && initialPolicyId && formValues.policyId === initialPolicyId;

    let policyType = '';
    let commissionPercentage = null;

    if (keepingHistoricalPolicy) {
      policyType =
        initialItem.policyType || selectedMasterPolicy?.policyType || '';
      commissionPercentage = Number.isFinite(
        Number(initialItem.commissionPercentage)
      )
        ? Number(initialItem.commissionPercentage)
        : selectedMasterPolicy?.commissionPercentage ?? null;
    } else if (selectedMasterPolicy) {
      policyType = selectedMasterPolicy.policyType;
      commissionPercentage = selectedMasterPolicy.commissionPercentage;
    } else if (isEdit && !formValues.policyId) {
      policyType = initialItem.policyType || '';
      commissionPercentage = Number.isFinite(
        Number(initialItem.commissionPercentage)
      )
        ? Number(initialItem.commissionPercentage)
        : null;
    }

    const premiumNum = Number(formValues.premium);
    const hasValidPremium =
      formValues.premium !== '' &&
      Number.isFinite(premiumNum) &&
      premiumNum >= 0;

    const commissionAmount =
      hasValidPremium &&
      commissionPercentage !== null &&
      Number.isFinite(Number(commissionPercentage))
        ? Math.round(((premiumNum * Number(commissionPercentage)) / 100) * 100) /
          100
        : null;

    return { policyType, commissionPercentage, commissionAmount };
  }, [
    mode,
    isEdit,
    initialItem,
    initialPolicyId,
    formValues.policyId,
    formValues.premium,
    selectedMasterPolicy,
  ]);

  const handleChange = (name, value) => {
    setFormValues((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (mode === 'business') {
      if (!formValues.lmId) {
        setError('Please select an LM');
        return;
      }
      if (!formValues.policyId && !(isEdit && !initialPolicyId)) {
        setError('Please select a Policy Name');
        return;
      }
      const premiumNum = Number(formValues.premium);
      if (
        formValues.premium === '' ||
        !Number.isFinite(premiumNum) ||
        premiumNum < 0
      ) {
        setError('Please enter a valid non-negative premium');
        return;
      }
    }

    setSubmitting(true);
    try {
      await onSubmit(formValues);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save record');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="modal-title">
            {isEdit ? config.editHeading : config.createHeading}
          </h2>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            &times;
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="modal-form">
          {config.fields.map((field) => {
            if (field.type === 'policy-readonly') {
              return (
                <div key={field.name} className="policy-auto-grid">
                  <div className="form-field">
                    <label htmlFor="readonly-policy-type">Policy Type</label>
                    <input
                      id="readonly-policy-type"
                      type="text"
                      readOnly
                      className="readonly-input"
                      value={effectivePolicyMeta.policyType || 'Auto-filled'}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="readonly-commission-pct">
                      LM Commission (%)
                    </label>
                    <input
                      id="readonly-commission-pct"
                      type="text"
                      readOnly
                      className="readonly-input"
                      value={
                        effectivePolicyMeta.commissionPercentage !== null
                          ? `${effectivePolicyMeta.commissionPercentage}%`
                          : 'Auto-filled'
                      }
                    />
                  </div>
                </div>
              );
            }

            if (field.type === 'commission-readonly') {
              return (
                <div key={field.name} className="form-field">
                  <label htmlFor="readonly-commission-amount">
                    Commission Amount (Auto-calculated)
                  </label>
                  <input
                    id="readonly-commission-amount"
                    type="text"
                    readOnly
                    className="readonly-input readonly-highlight"
                    value={
                      effectivePolicyMeta.commissionAmount !== null
                        ? formatCurrencyInr(
                            effectivePolicyMeta.commissionAmount
                          )
                        : 'Enter premium to calculate'
                    }
                  />
                </div>
              );
            }

            return (
              <div key={field.name} className="form-field">
                <label htmlFor={`field-${field.name}`}>
                  {field.label}
                  {field.required ? ' *' : ''}
                </label>

                {field.type === 'lm-select' ? (
                  <SearchableLmSelect
                    lms={lms}
                    value={formValues[field.name]}
                    onChange={(lmId) => handleChange(field.name, lmId)}
                  />
                ) : field.type === 'policy-select' ? (
                  <SearchablePolicySelect
                    id={`field-${field.name}`}
                    policies={policyMasters}
                    value={formValues[field.name]}
                    onChange={(policyId) => handleChange(field.name, policyId)}
                  />
                ) : field.type === 'date' ? (
                  <CustomDatePicker
                    id={`field-${field.name}`}
                    value={formValues[field.name]}
                    onChange={(nextDate) => handleChange(field.name, nextDate)}
                  />
                ) : (
                  <input
                    id={`field-${field.name}`}
                    type={field.type}
                    required={field.required}
                    min={field.min}
                    step={field.step}
                    value={formValues[field.name]}
                    placeholder={field.placeholder}
                    onChange={(e) => handleChange(field.name, e.target.value)}
                  />
                )}
              </div>
            );
          })}

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={submitting}
            >
              {submitting
                ? 'Saving...'
                : isEdit
                  ? config.editLabel
                  : config.createLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
