const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEFAULT_PLACEHOLDER_KEY = 'your_google_ai_studio_api_key_here';

function parseCorsOrigins() {
  const raw = (process.env.CORS_ORIGIN || process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return raw.length ? raw : ['http://localhost:5173'];
}

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  corsOrigins: parseCorsOrigins(),
  jwtSecret: process.env.JWT_SECRET || 'dev_fallback_secret_change_in_env',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  sqliteDbPath: process.env.SQLITE_DB_PATH
    ? path.resolve(__dirname, '../../', process.env.SQLITE_DB_PATH)
    : path.resolve(__dirname, '../../data/campus.db'),
  uploadsDir: path.resolve(__dirname, '../../uploads'),
  maxUploadBytes: (Number(process.env.MAX_UPLOAD_MB) || 5) * 1024 * 1024,
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.0-flash').trim(),
};

function isGeminiConfigured() {
  return Boolean(
    env.geminiApiKey &&
      env.geminiApiKey !== DEFAULT_PLACEHOLDER_KEY &&
      !env.geminiApiKey.toLowerCase().startsWith('your_')
  );
}

module.exports = { env, isGeminiConfigured };
