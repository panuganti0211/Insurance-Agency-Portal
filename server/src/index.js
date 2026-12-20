require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const passport = require('passport');

const connectDB = require('./config/db');
const { configurePassport } = require('./config/passport');
const User = require('./models/User');
const authRoutes = require('./routes/auth');
const lmRoutes = require('./routes/lm');
const businessRoutes = require('./routes/business');
const clubNormRoutes = require('./routes/clubNorms');
const policyMasterRoutes = require('./routes/policyMasters');
const analyticsRoutes = require('./routes/analytics');

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/vishnu_mern';
const SESSION_SECRET =
  process.env.SESSION_SECRET || 'dev_secret_change_in_production';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function buildAllowedOrigins() {
  const configured = `${CLIENT_URL},${process.env.ALLOWED_ORIGINS || ''}`
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return new Set([
    ...configured,
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);
}

async function startServer() {
  await connectDB(MONGO_URI);
  await User.syncIndexes();
  configurePassport();

  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = buildAllowedOrigins();
  const cookieSecure = process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : IS_PRODUCTION;
  const cookieSameSite =
    process.env.COOKIE_SAME_SITE || (cookieSecure ? 'none' : 'lax');

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
    })
  );
  app.use(express.json());

  app.use(
    session({
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      proxy: true,
      store: MongoStore.create({
        mongoUrl: MONGO_URI,
        collectionName: 'vishnu_sessions',
      }),
      cookie: {
        httpOnly: true,
        sameSite: cookieSameSite,
        secure: cookieSecure,
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
      },
    })
  );

  app.use(passport.initialize());
  app.use(passport.session());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/auth', authRoutes);
  app.use('/api/lms', lmRoutes);
  app.use('/api/businesses', businessRoutes);
  app.use('/api/club-norms', clubNormRoutes);
  app.use('/api/policy-masters', policyMasterRoutes);
  app.use('/api/analytics', analyticsRoutes);

  // Serve built React frontend for production single-server website deployment
  const clientDistDir = path.resolve(__dirname, '../../client/dist');
  const clientIndexHtml = path.join(clientDistDir, 'index.html');
  if (fs.existsSync(clientIndexHtml)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/auth/')) {
        return next();
      }
      return res.sendFile(clientIndexHtml);
    });
  }

  // Centralized error handler
  app.use((err, _req, res, _next) => {
    console.error(err);
    const status = err.status || 500;
    res.status(status).json({
      error: err.message || 'Internal server error',
    });
  });

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
