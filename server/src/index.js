require('dotenv').config();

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
const analyticsRoutes = require('./routes/analytics');

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/vishnu_mern';
const SESSION_SECRET =
  process.env.SESSION_SECRET || 'dev_secret_change_in_production';

async function startServer() {
  await connectDB(MONGO_URI);
  await User.syncIndexes();
  configurePassport();

  const app = express();

  app.use(
    cors({
      origin: CLIENT_URL,
      credentials: true,
    })
  );
  app.use(express.json());

  app.use(
    session({
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({
        mongoUrl: MONGO_URI,
        collectionName: 'vishnu_sessions',
      }),
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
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
  app.use('/api/analytics', analyticsRoutes);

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
