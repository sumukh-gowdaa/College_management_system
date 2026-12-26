const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { env, isGeminiConfigured } = require('./config/env');
const { getDb } = require('./db/database');
const { seedDatabase } = require('./db/seed');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const academicsRoutes = require('./routes/academics');
const attendanceRoutes = require('./routes/attendance');
const assignmentsRoutes = require('./routes/assignments');
const feesRoutes = require('./routes/fees');
const examsRoutes = require('./routes/exams');
const dashboardRoutes = require('./routes/dashboard');
const aiRoutes = require('./routes/ai');

// Initialize SQLite schema and ensure demo data exists on first startup
getDb();
seedDatabase({ force: false });

const app = express();
if (env.isProd) {
  app.set('trust proxy', 1);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
const allowedOrigins = new Set([
  ...env.corsOrigins,
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin.replace(/\/+$/, ''))) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again shortly.' },
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CampusSphere API',
    geminiConfigured: isGeminiConfigured(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/academics', academicsRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/assignments', assignmentsRoutes);
app.use('/api/fees', feesRoutes);
app.use('/api/exams', examsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/assistant', aiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.port, '0.0.0.0', () => {
  console.log(`CampusSphere API listening on http://localhost:${env.port}`);
  console.log(`Allowed CORS origins: ${[...allowedOrigins].join(', ')}`);
  console.log(
    `Gemini AI Assistant: ${isGeminiConfigured() ? `configured (${env.geminiModel})` : 'rule-based FAQ demo fallback active'}`
  );
});
