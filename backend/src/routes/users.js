const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { getDb, toPlainList, toPlain } = require('../db/database');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, requireRoles, loadUserById } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { sanitizeUser } = require('../utils/academic');

const router = express.Router();
router.use(authenticate);

const createUserSchema = z.object({
  reg_number: z.string().trim().min(2, 'Registration number is required.').max(30),
  full_name: z.string().trim().min(2, 'Full name is required.').max(100),
  email: z.string().trim().email('Valid email is required.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  role: z.enum(['admin', 'coordinator', 'faculty', 'student']),
  department_id: z.coerce.number().int().positive().nullable().optional(),
  course_id: z.coerce.number().int().positive().nullable().optional(),
  semester: z.coerce.number().int().min(1).max(12).nullable().optional(),
  phone: z.string().trim().max(30).optional().default(''),
  address: z.string().trim().max(200).optional().default(''),
  bio: z.string().trim().max(400).optional().default(''),
});

const updateUserSchema = z.object({
  reg_number: z.string().trim().min(2).max(30).optional(),
  full_name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional(),
  password: z.string().min(6).optional().or(z.literal('')),
  role: z.enum(['admin', 'coordinator', 'faculty', 'student']).optional(),
  department_id: z.coerce.number().int().positive().nullable().optional(),
  course_id: z.coerce.number().int().positive().nullable().optional(),
  semester: z.coerce.number().int().min(1).max(12).nullable().optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(200).optional(),
  bio: z.string().trim().max(400).optional(),
  is_active: z.boolean().optional(),
});

const updateMeSchema = z.object({
  full_name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(200).optional(),
  bio: z.string().trim().max(400).optional(),
});

// Self profile update (all roles can edit basic contact info only)
router.put(
  '/me',
  validateBody(updateMeSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const fields = req.body;
    db.prepare(
      `UPDATE users
       SET full_name = COALESCE(?, full_name),
           phone = COALESCE(?, phone),
           address = COALESCE(?, address),
           bio = COALESCE(?, bio)
       WHERE id = ?`
    ).run(
      fields.full_name ?? null,
      fields.phone ?? null,
      fields.address ?? null,
      fields.bio ?? null,
      req.user.id
    );
    res.json({ user: sanitizeUser(loadUserById(req.user.id)) });
  })
);

// List users (admin: all, coordinator: own dept, faculty: students in assigned subjects only)
router.get(
  '/',
  requireRoles('admin', 'coordinator', 'faculty'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { role, department_id, search } = req.query;

    const params = [];
    const where = [];

    if (req.user.role === 'coordinator') {
      where.push('u.department_id = ?');
      params.push(req.user.department_id);
      if (role && ['faculty', 'student', 'coordinator'].includes(role)) {
        where.push('u.role = ?');
        params.push(role);
      }
    } else if (req.user.role === 'faculty') {
      where.push("u.role = 'student'");
      where.push(
        `EXISTS (
          SELECT 1 FROM subjects s
          WHERE s.faculty_id = ? AND s.course_id = u.course_id AND s.semester = u.semester
        )`
      );
      params.push(req.user.id);
    } else {
      if (role) {
        where.push('u.role = ?');
        params.push(role);
      }
      if (department_id) {
        where.push('u.department_id = ?');
        params.push(Number(department_id));
      }
    }

    if (search && String(search).trim()) {
      const q = `%${String(search).trim()}%`;
      where.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.reg_number LIKE ?)');
      params.push(q, q, q);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = toPlainList(
      db
        .prepare(
          `SELECT u.id, u.reg_number, u.full_name, u.email, u.role,
                  u.department_id, u.course_id, u.semester, u.phone,
                  u.address, u.bio, u.is_active, u.created_at,
                  d.name AS department_name, d.code AS department_code,
                  c.name AS course_name, c.code AS course_code
           FROM users u
           LEFT JOIN departments d ON u.department_id = d.id
           LEFT JOIN courses c ON u.course_id = c.id
           ${whereClause}
           ORDER BY u.role ASC, u.reg_number ASC`
        )
        .all(...params)
    );

    res.json({ users: rows });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new AppError(400, 'Invalid user ID.');

    if (req.user.role === 'student' && req.user.id !== id) {
      throw new AppError(403, 'Students can only view their own profile.');
    }

    const target = loadUserById(id);
    if (!target) throw new AppError(404, 'User not found.');

    if (
      req.user.role === 'coordinator' &&
      target.department_id !== req.user.department_id &&
      target.id !== req.user.id
    ) {
      throw new AppError(403, 'Access denied to user outside your department.');
    }

    if (req.user.role === 'faculty' && target.id !== req.user.id) {
      const db = getDb();
      const allowed = db
        .prepare(
          `SELECT 1 FROM subjects s
           WHERE s.faculty_id = ? AND s.course_id = ? AND s.semester = ?`
        )
        .get(req.user.id, target.course_id, target.semester);
      if (!allowed) {
        throw new AppError(403, 'Access denied. Student is not enrolled in your assigned subjects.');
      }
    }

    res.json({ user: sanitizeUser(target) });
  })
);

router.post(
  '/',
  requireRoles('admin'),
  validateBody(createUserSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const data = req.body;

    if (data.role === 'student' && (!data.department_id || !data.course_id || !data.semester)) {
      throw new AppError(400, 'Students must have department, course, and semester assigned.');
    }
    if ((data.role === 'coordinator' || data.role === 'faculty') && !data.department_id) {
      throw new AppError(400, 'Faculty and Department Coordinators must belong to a department.');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const result = db
      .prepare(
        `INSERT INTO users
         (reg_number, full_name, email, password_hash, role, department_id, course_id, semester, phone, address, bio)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.reg_number,
        data.full_name,
        data.email.toLowerCase(),
        passwordHash,
        data.role,
        data.role === 'admin' ? null : data.department_id ?? null,
        data.role === 'student' ? data.course_id ?? null : null,
        data.role === 'student' ? data.semester ?? null : null,
        data.phone || '',
        data.address || '',
        data.bio || ''
      );

    res.status(201).json({ user: sanitizeUser(loadUserById(Number(result.lastInsertRowid))) });
  })
);

router.put(
  '/:id',
  requireRoles('admin'),
  validateBody(updateUserSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = toPlain(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
    if (!existing) throw new AppError(404, 'User not found.');

    const data = req.body;
    const nextRole = data.role || existing.role;
    const nextDept =
      nextRole === 'admin'
        ? null
        : data.department_id !== undefined
        ? data.department_id
        : existing.department_id;
    const nextCourse =
      nextRole === 'student'
        ? data.course_id !== undefined
          ? data.course_id
          : existing.course_id
        : null;
    const nextSemester =
      nextRole === 'student'
        ? data.semester !== undefined
          ? data.semester
          : existing.semester
        : null;

    let passwordHash = existing.password_hash;
    if (data.password && data.password.trim()) {
      passwordHash = await bcrypt.hash(data.password, 10);
    }

    db.prepare(
      `UPDATE users
       SET reg_number = ?, full_name = ?, email = ?, password_hash = ?, role = ?,
           department_id = ?, course_id = ?, semester = ?, phone = ?, address = ?, bio = ?,
           is_active = ?
       WHERE id = ?`
    ).run(
      data.reg_number ?? existing.reg_number,
      data.full_name ?? existing.full_name,
      (data.email ?? existing.email).toLowerCase(),
      passwordHash,
      nextRole,
      nextDept,
      nextCourse,
      nextSemester,
      data.phone ?? existing.phone,
      data.address ?? existing.address,
      data.bio ?? existing.bio,
      data.is_active !== undefined ? (data.is_active ? 1 : 0) : existing.is_active,
      id
    );

    res.json({ user: sanitizeUser(loadUserById(id)) });
  })
);

router.delete(
  '/:id',
  requireRoles('admin'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    if (id === req.user.id) {
      throw new AppError(400, 'You cannot delete your own active admin account.');
    }
    const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
    if (!existing) throw new AppError(404, 'User not found.');

    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    res.json({ message: 'User deleted successfully.' });
  })
);

module.exports = router;
