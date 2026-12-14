import React, { useState } from 'react';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { changePassword } from '../api/client.js';

export default function ChangePasswordModal({
  user,
  onClose,
  onPasswordUpdated,
}) {
  const hasPassword = Boolean(user?.hasPassword);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await changePassword({
        currentPassword: hasPassword ? currentPassword : '',
        newPassword,
      });
      setSuccess(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onPasswordUpdated();
    } catch (err) {
      setError(err.message || 'Could not update password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="modal-card modal-confirm">
        <div className="modal-header">
          <div className="modal-title-with-icon">
            {success ? (
              <CheckCircle2
                size={18}
                className="modal-title-icon"
                style={{ color: 'var(--green)' }}
              />
            ) : (
              <KeyRound size={18} className="modal-title-icon" />
            )}
            <h2 id="change-password-title">
              {success
                ? 'Password Updated'
                : hasPassword
                  ? 'Change Password'
                  : 'Set Password'}
            </h2>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close dialog"
          >
            &times;
          </button>
        </div>

        {success ? (
          <div>
            <div className="alert alert-success mb-md" role="status">
              {success}
            </div>
            <p className="muted-text mb-md">
              You can use this password the next time you sign in with your
              email.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-primary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {!hasPassword && (
              <p className="muted-text mb-md">
                Your account currently uses Google Sign-In. Set a password if
                you also want to log in with your email.
              </p>
            )}

            {error && (
              <div className="alert alert-error mb-md" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="modal-form">
              {hasPassword && (
                <label className="form-field">
                  <span>Current Password *</span>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </label>
              )}

              <label className="form-field">
                <span>New Password *</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </label>

              <label className="form-field">
                <span>Confirm New Password *</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={onClose}
                  disabled={submitting}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={submitting}
                >
                  {submitting
                    ? 'Saving...'
                    : hasPassword
                      ? 'Update Password'
                      : 'Set Password'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
