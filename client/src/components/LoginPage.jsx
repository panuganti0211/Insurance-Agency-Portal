import React, { useState } from 'react';
import {
  forgotPassword,
  getGoogleLoginUrl,
  loginUser,
  resetPassword,
  signupUser,
} from '../api/client.js';

const ERROR_MESSAGES = {
  oauth_not_configured:
    'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env.',
  google_auth_failed:
    'Google sign-in could not be completed. Please try again.',
};

function getInitialToken() {
  if (window.location.pathname === '/reset-password') {
    return new URLSearchParams(window.location.search).get('token') || '';
  }
  return '';
}

export default function LoginPage({ authError, onAuthSuccess }) {
  const initialToken = getInitialToken();
  const [mode, setMode] = useState(initialToken ? 'reset' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState(initialToken);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [devResetUrl, setDevResetUrl] = useState('');

  const initialError = authError
    ? ERROR_MESSAGES[authError] || authError
    : '';
  const displayError = formError || initialError;

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setFormError('');
    setInfoMessage('');
    setDevResetUrl('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    setInfoMessage('');
    setDevResetUrl('');

    if (mode === 'forgot') {
      setSubmitting(true);
      try {
        const res = await forgotPassword(email);
        setInfoMessage(res.message || 'Password reset link sent.');
        if (res.devResetUrl) {
          setDevResetUrl(res.devResetUrl);
        }
      } catch (err) {
        setFormError(err.message || 'Could not process request');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (password.length < 6) {
        setFormError('New password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const res = await resetPassword({
          token: resetToken,
          newPassword: password,
        });
        window.history.replaceState({}, document.title, '/');
        setResetToken('');
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        setInfoMessage(
          res.message || 'Password reset successfully. You can now log in.'
        );
      } catch (err) {
        setFormError(err.message || 'Could not reset password');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const response =
        mode === 'signup'
          ? await signupUser({ name, email, password })
          : await loginUser({ email, password });

      if (window.location.search || window.location.pathname !== '/') {
        window.history.replaceState({}, document.title, '/');
      }

      onAuthSuccess(response.user);
    } catch (err) {
      setFormError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = getGoogleLoginUrl();
  };

  const openDevResetLink = () => {
    try {
      const parsed = new URL(devResetUrl);
      const tok = parsed.searchParams.get('token') || '';
      if (tok) {
        window.history.replaceState(
          {},
          document.title,
          `/reset-password?token=${encodeURIComponent(tok)}`
        );
        setResetToken(tok);
        switchMode('reset');
        return;
      }
    } catch {
      // Fallback to direct navigation
    }
    window.location.href = devResetUrl;
  };

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-label="Authentication">
        {(mode === 'login' || mode === 'signup') && (
          <div className="auth-tabs" role="tablist" aria-label="Auth mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Sign up
            </button>
          </div>
        )}

        <h1>
          {mode === 'login'
            ? 'Welcome back'
            : mode === 'signup'
              ? 'Create your account'
              : mode === 'forgot'
                ? 'Forgot password'
                : 'Reset password'}
        </h1>
        <p className="auth-subtitle">
          {mode === 'login'
            ? 'Enter your credentials or continue with Google.'
            : mode === 'signup'
              ? 'Sign up with your email or continue with Google.'
              : mode === 'forgot'
                ? 'Enter your account email to receive a password reset link.'
                : 'Choose a new password for your account.'}
        </p>

        {displayError && (
          <div className="alert alert-error mb-md" role="alert">
            {displayError}
          </div>
        )}

        {infoMessage && (
          <div className="alert alert-success mb-md" role="status">
            <p className="auth-alert-text">{infoMessage}</p>
            {devResetUrl && (
              <button
                type="button"
                className="btn-teal btn-reset-open"
                onClick={openDevResetLink}
              >
                Open Reset Password
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'signup' && (
            <label className="form-field">
              <span>Full name</span>
              <input
                type="text"
                required
                autoComplete="name"
                placeholder="Vishnu"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}

          {(mode === 'login' || mode === 'signup' || mode === 'forgot') && (
            <label className="form-field">
              <span>Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
          )}

          {(mode === 'login' || mode === 'signup' || mode === 'reset') && (
            <label className="form-field">
              <span>{mode === 'reset' ? 'New password' : 'Password'}</span>
              <input
                type="password"
                required
                minLength={6}
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                placeholder={
                  mode === 'login'
                    ? 'Enter your password'
                    : 'Minimum 6 characters'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}

          {mode === 'reset' && (
            <label className="form-field">
              <span>Confirm new password</span>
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
          )}

          {mode === 'login' && (
            <div className="auth-links-row">
              <button
                type="button"
                className="auth-text-link"
                onClick={() => switchMode('forgot')}
              >
                Forgot password?
              </button>
            </div>
          )}

          <button
            type="submit"
            className="btn-primary btn-full"
            disabled={submitting}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'signup'
                ? 'Sign up'
                : mode === 'forgot'
                  ? 'Send reset link'
                  : mode === 'reset'
                    ? 'Reset password'
                    : 'Log in'}
          </button>
        </form>

        {(mode === 'forgot' || mode === 'reset') && (
          <div className="auth-back-row">
            <button
              type="button"
              className="auth-text-link"
              onClick={() => {
                if (window.location.pathname !== '/') {
                  window.history.replaceState({}, document.title, '/');
                }
                switchMode('login');
              }}
            >
              &larr; Back to Log in
            </button>
          </div>
        )}

        {(mode === 'login' || mode === 'signup') &&
          (window.Capacitor?.isNativePlatform?.() ? (
            <p className="muted-text" style={{ marginTop: 14, textAlign: 'center', fontSize: '0.82rem' }}>
              Sign in with your email and password. If you signed up with Google on the web, open the website once and click <strong>Set Password</strong>.
            </p>
          ) : (
            <>
              <div className="auth-divider" aria-hidden="true">
                <span>or</span>
              </div>

              <button
                type="button"
                className="btn-google"
                onClick={handleGoogleLogin}
              >
                <svg
                  className="google-icon"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  width="20"
                  height="20"
                >
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.39 14.32a7.21 7.21 0 0 1 0-4.64V6.59H1.4a12 12 0 0 0 0 10.82l3.99-3.09Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.59l3.99 3.09A7.17 7.17 0 0 1 12 4.75Z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            </>
          ))}
      </section>
    </main>
  );
}
