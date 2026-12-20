const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const User = require('../models/User');

/**
 * Checks whether Google OAuth credentials are configured with real values.
 */
function isGoogleOAuthConfigured() {
  const clientId = process.env.GOOGLE_CLIENT_ID || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';
  return (
    Boolean(clientId) &&
    Boolean(clientSecret) &&
    !clientId.startsWith('your_google_oauth_client_id') &&
    !clientSecret.startsWith('your_google_oauth_client_secret')
  );
}

/**
 * Configure Passport Google OAuth 2.0 strategy and session serialization.
 */
function configurePassport() {
  passport.serializeUser((user, done) => {
    done(null, user._id.toString());
  });

  passport.deserializeUser(async (id, done) => {
    try {
      const user = await User.findById(id).select('-__v').lean();
      done(null, user || null);
    } catch (error) {
      done(error, null);
    }
  });

  if (!isGoogleOAuthConfigured()) {
    console.warn(
      'Google OAuth credentials are not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env.'
    );
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL:
          process.env.GOOGLE_CALLBACK_URL ||
          (process.env.RENDER_EXTERNAL_URL
            ? `${process.env.RENDER_EXTERNAL_URL.replace(/\/+$/, '')}/auth/google/callback`
            : 'http://localhost:5000/auth/google/callback'),
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const emailObj =
            profile.emails && profile.emails.length > 0
              ? profile.emails[0]
              : null;
          const email = emailObj ? emailObj.value.toLowerCase() : '';

          if (!email) {
            return done(new Error('No email address returned from Google OAuth'));
          }

          const avatar =
            profile.photos && profile.photos.length > 0
              ? profile.photos[0].value
              : '';

          const user = await User.findOneAndUpdate(
            { $or: [{ googleId: profile.id }, { email }] },
            {
              googleId: profile.id,
              name: profile.displayName || email.split('@')[0],
              email,
              avatar,
            },
            { new: true, upsert: true, setDefaultsOnInsert: true }
          );

          return done(null, user);
        } catch (error) {
          return done(error, null);
        }
      }
    )
  );
}

module.exports = {
  configurePassport,
  isGoogleOAuthConfigured,
};
