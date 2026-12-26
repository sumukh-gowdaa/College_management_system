const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { getDb, toPlain } = require('../db/database');
const { AppError } = require('./errorHandler');
const { sanitizeUser } = require('../utils/academic');

const AUTH_COOKIE_NAME = 'cs_token';

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      regNumber: user.reg_number,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.isProd,
    path: '/',
  });
}

function extractToken(req) {
  const cookieToken = req.cookies && req.cookies[AUTH_COOKIE_NAME];
  if (cookieToken) return cookieToken;

  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

function loadUserById(userId) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.*, d.name AS department_name, d.code AS department_code,
              c.name AS course_name, c.code AS course_code
       FROM users u
       LEFT JOIN departments d ON u.department_id = d.id
       LEFT JOIN courses c ON u.course_id = c.id
       WHERE u.id = ?`
    )
    .get(userId);
  return toPlain(row);
}

function authenticate(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError(401, 'Authentication required. Please sign in.');
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const user = loadUserById(Number(decoded.sub));
    if (!user || !user.is_active) {
      throw new AppError(401, 'Account not found or deactivated.');
    }

    req.user = sanitizeUser(user);
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(new AppError(401, 'Session expired or invalid. Please sign in again.'));
    }
    return next(err);
  }
}

function requireRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, `Access denied. Required role: ${allowedRoles.join(' or ')}.`)
      );
    }
    next();
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  signToken,
  setAuthCookie,
  clearAuthCookie,
  loadUserById,
  authenticate,
  requireRoles,
};
