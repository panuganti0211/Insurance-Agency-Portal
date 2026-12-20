const crypto = require('node:crypto');
const express = require('express');
const passport = require('passport');
const User = require('../models/User');
const { isGoogleOAuthConfigured } = require('../config/passport');
const { requireAuth } = require('../middleware/auth');
const { isMailerConfigured, sendPasswordResetEmail } = require('../utils/mailer');
const { hashPassword, verifyPassword } = require('../utils/password');
const { signSessionToken } = require('../utils/sessionToken');

const router = express.Router();

const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

function getClientUrl() {
  return (
    process.env.CLIENT_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    'http://localhost:5173'
  ).replace(/\/+$/, '');
}

function formatUser(user, hasPassword = false) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar || '',
    hasPassword,
  };
}

function establishSession(req, user) {
  return new Promise((resolve, reject) => {
    req.login(user, (err) => {
      if (err) {
        return reject(err);
      }
      if (req.session && typeof req.session.save === 'function') {
        return req.session.save((saveErr) => {
          if (saveErr) {
            return reject(saveErr);
          }
          return resolve();
        });
      }
      return resolve();
    });
  });
}

function getBearerSessionToken(req) {
  const secret = req.app?.locals?.sessionSecret || process.env.SESSION_SECRET;
  if (!req.sessionID || !secret) {
    return '';
  }
  return signSessionToken(req.sessionID, secret);
}

function hashResetToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

router.post('/signup', async (req, res, next) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ error: 'Name, email, and password are required' });
    }

    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters' });
    }

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return res
        .status(409)
        .json({ error: 'An account with this email already exists' });
    }

    const user = await User.create({
      name,
      email,
      passwordHash: hashPassword(password),
    });

    await establishSession(req, user);
    return res.status(201).json({
      user: formatUser(user, true),
      sessionToken: getBearerSessionToken(req),
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res
        .status(400)
        .json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.passwordHash) {
      return res.status(401).json({
        error:
          'This account uses Google Sign-In. Sign in with Google or use Forgot password to set one.',
      });
    }

    if (!verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    await establishSession(req, user);
    return res.json({
      user: formatUser(user, true),
      sessionToken: getBearerSessionToken(req),
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword =
      typeof req.body?.currentPassword === 'string'
        ? req.body.currentPassword
        : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!newPassword || newPassword.length < 6) {
      return res
        .status(400)
        .json({ error: 'New password must be at least 6 characters' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (user.passwordHash) {
      if (!currentPassword) {
        return res
          .status(400)
          .json({ error: 'Current password is required' });
      }
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        return res
          .status(401)
          .json({ error: 'Current password is incorrect' });
      }
    }

    user.passwordHash = hashPassword(newPassword);
    user.resetPasswordTokenHash = '';
    user.resetPasswordExpiresAt = null;
    await user.save();

    return res.json({
      success: true,
      hasPassword: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const genericMessage =
      'If an account with that email exists, a password reset link has been sent.';

    const user = await User.findOne({ email });
    if (!user) {
      return res.json({ message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordTokenHash = hashResetToken(rawToken);
    user.resetPasswordExpiresAt = new Date(Date.now() + RESET_TTL_MS);
    await user.save();

    const resetUrl = `${getClientUrl()}/reset-password?token=${rawToken}`;

    if (isMailerConfigured()) {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
      });
      return res.json({ message: genericMessage });
    }

    if (process.env.NODE_ENV !== 'production') {
      console.info(
        `[DEV Password Reset] Generated reset link for ${user.email}: ${resetUrl}`
      );
      return res.json({
        message:
          'SMTP is not configured in server/.env. Use the reset link below to set a new password.',
        devResetUrl: resetUrl,
      });
    }

    return res.json({ message: genericMessage });
  } catch (error) {
    return next(error);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const token =
      typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!token) {
      return res.status(400).json({ error: 'Reset token is required' });
    }

    if (!newPassword || newPassword.length < 6) {
      return res
        .status(400)
        .json({ error: 'New password must be at least 6 characters' });
    }

    const tokenHash = hashResetToken(token);
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordTokenHash');

    if (!user) {
      return res
        .status(400)
        .json({ error: 'Reset link is invalid or has expired' });
    }

    user.passwordHash = hashPassword(newPassword);
    user.resetPasswordTokenHash = '';
    user.resetPasswordExpiresAt = null;
    await user.save();

    return res.json({
      success: true,
      message: 'Password reset successfully. You can now log in.',
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/google', (req, res, next) => {
  if (!isGoogleOAuthConfigured()) {
    return res.redirect(`${getClientUrl()}/?authError=oauth_not_configured`);
  }

  return passport.authenticate('google', {
    scope: ['profile', 'email'],
    prompt: 'select_account',
  })(req, res, next);
});

router.get('/google/callback', (req, res, next) => {
  if (!isGoogleOAuthConfigured()) {
    return res.redirect(`${getClientUrl()}/?authError=oauth_not_configured`);
  }

  return passport.authenticate('google', {
    failureRedirect: `${getClientUrl()}/?authError=google_auth_failed`,
  })(req, res, () => {
    res.redirect(getClientUrl());
  });
});

router.get('/me', async (req, res, next) => {
  try {
    if (!req.isAuthenticated || !req.isAuthenticated() || !req.user) {
      return res.json({
        authenticated: false,
        oauthConfigured: isGoogleOAuthConfigured(),
        user: null,
      });
    }

    const doc = await User.findById(req.user._id).select('+passwordHash').lean();
    const hasPassword = Boolean(doc?.passwordHash);

    return res.json({
      authenticated: true,
      oauthConfigured: isGoogleOAuthConfigured(),
      user: formatUser(req.user, hasPassword),
      sessionToken: getBearerSessionToken(req),
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/logout', (req, res, next) => {
  const bearerSessionId = req._bearerSessionId;
  const sessionStore = req.app?.locals?.sessionStore;

  const finishLogout = () => {
    const cookieSecure = process.env.COOKIE_SECURE
      ? process.env.COOKIE_SECURE === 'true'
      : process.env.NODE_ENV === 'production';
    const cookieSameSite =
      process.env.COOKIE_SAME_SITE || (cookieSecure ? 'none' : 'lax');
    res.clearCookie('connect.sid', {
      httpOnly: true,
      sameSite: cookieSameSite,
      secure: cookieSecure,
    });
    return res.json({ success: true });
  };

  if (bearerSessionId && sessionStore) {
    return sessionStore.destroy(bearerSessionId, (destroyErr) => {
      if (destroyErr) {
        return next(destroyErr);
      }
      return finishLogout();
    });
  }

  return req.logout((err) => {
    if (err) {
      return next(err);
    }
    return req.session.destroy((destroyErr) => {
      if (destroyErr) {
        return next(destroyErr);
      }
      return finishLogout();
    });
  });
});

module.exports = router;
