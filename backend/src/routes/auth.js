const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { getDb, toPlain } = require('../db/database');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { validateBody } = require('../middleware/validate');
const {
  authenticate,
  signToken,
  setAuthCookie,
  clearAuthCookie,
  loadUserById,
} = require('../middleware/auth');
const { sanitizeUser } = require('../utils/academic');

const router = express.Router();

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long.'),
});

const fs = require('fs');
const path = require('path');

function loadDemoAccountsFromSeed() {
  try {
    const seedPath = path.resolve(__dirname, '../db/seed-data.json');
    const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
    const users = seed.users || [];
    const pick = (id, label, hint) => {
      const u = users.find((x) => x.id === id);
      const prof = (seed.profiles || []).find((p) => p.userId === id) || {};
      if (!u) return null;
      return {
        role:
          u.roleId === 'role_admin'
            ? 'admin'
            : u.roleId === 'role_coord'
            ? 'coordinator'
            : u.roleId === 'role_faculty'
            ? 'faculty'
            : 'student',
        label,
        name: u.fullName,
        regNumber: prof.registrationNumber || prof.employeeCode || u.id,
        email: u.email,
        demoPassword: u.password,
        hint,
      };
    };
    return [
      pick('user_adm_01', 'Admin', 'Full Vanguard setup, users, fees & schedules'),
      pick('user_crd_01', 'Dept. Coordinator (CSE)', 'CSE subjects, timetable & attendance reports'),
      pick('user_fac_01', 'Faculty (CSE)', 'Attendance, assignments & marks for CS501/CS502'),
      pick('user_stu_01', 'Student (CSE · Eligible)', 'Aarav Nair — above 75% attendance & paid fees'),
      pick('user_stu_02', 'Student (CSE · At Risk)', 'Meera Iyer — 66.7% in CS501 (needs +2 classes)'),
    ].filter(Boolean);
  } catch {
    return [];
  }
}

router.get('/demo-accounts', (_req, res) => {
  res.json({
    institution: 'Vanguard Institute of Technology (Fictional)',
    demoNotice: 'Fictional demo accounts only. Seed passwords are hashed with bcrypt in SQLite.',
    demoPasswordHint: 'Per-account (click Fill)',
    accounts: loadDemoAccountsFromSeed(),
  });
});

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { email, password } = req.body;

    const userRow = toPlain(
      db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(email)
    );
    if (!userRow || !userRow.is_active) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const matches = await bcrypt.compare(password, userRow.password_hash);
    if (!matches) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const enrichedUser = loadUserById(userRow.id);
    const token = signToken(enrichedUser);
    setAuthCookie(res, token);

    res.json({
      user: sanitizeUser(enrichedUser),
      token,
    });
  })
);

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Signed out successfully.' });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

router.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { currentPassword, newPassword } = req.body;
    const row = toPlain(db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(req.user.id));

    const valid = await bcrypt.compare(currentPassword, row.password_hash);
    if (!valid) {
      throw new AppError(400, 'Current password is incorrect.');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, req.user.id);

    res.json({ message: 'Password updated successfully.' });
  })
);

module.exports = router;
