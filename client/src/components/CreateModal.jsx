import React, { useState } from 'react';
import CustomDatePicker from './CustomDatePicker.jsx';
import CustomSelect from './CustomSelect.jsx';
import SearchableLmSelect from './SearchableLmSelect.jsx';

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
      policyType: 'Non Par',
      customerName: '',
      policyNumber: '',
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
        name: 'policyType',
        label: 'Policy Type',
        type: 'select',
        required: true,
        options: ['Non Par', 'Par', 'ULIP', 'Protection'],
      },
      {
        name: 'customerName',
        label: 'Customer Name',
        type: 'text',
        required: true,
        placeholder: 'Enter customer name',
      },
      {
        name: 'policyNumber',
        label: 'Policy Number',
        type: 'text',
        required: true,
        placeholder: 'e.g. POL-2026-001',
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
        placeholder: 'e.g. 25000',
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
    policyType: initialItem.policyType || 'Non Par',
    customerName: initialItem.customerName || '',
    policyNumber: initialItem.policyNumber || '',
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

  const handleChange = (name, value) => {
    setFormValues((prev) => {
      const next = { ...prev, [name]: value };
      if (mode === 'business' && name === 'policyNumber') {
        const prefix = String(value || '').trim().slice(0, 2).toUpperCase();
        if (prefix === '3Q') {
          next.policyType = 'ULIP';
        } else if (prefix === '3W') {
          next.policyType = 'Protection';
        }
      }
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (mode === 'business' && !formValues.lmId) {
      setError('Please select an LM');
      return;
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
          {config.fields.map((field) => (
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
              ) : field.type === 'date' ? (
                <CustomDatePicker
                  id={`field-${field.name}`}
                  value={formValues[field.name]}
                  onChange={(nextDate) => handleChange(field.name, nextDate)}
                />
              ) : field.type === 'select' ? (
                <CustomSelect
                  id={`field-${field.name}`}
                  value={formValues[field.name]}
                  options={field.options}
                  onChange={(nextVal) => handleChange(field.name, nextVal)}
                  ariaLabel={field.label}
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
          ))}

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
