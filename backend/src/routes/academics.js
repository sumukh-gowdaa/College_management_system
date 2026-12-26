const express = require('express');
const { z } = require('zod');
const { getDb, toPlainList, toPlain } = require('../db/database');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { getSubjectOrThrow, assertCanManageSubject } = require('../utils/access');

const router = express.Router();
router.use(authenticate);

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const deptSchema = z.object({
  code: z.string().trim().min(2).max(15),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional().default(''),
});

const courseSchema = z.object({
  department_id: z.coerce.number().int().positive(),
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  total_semesters: z.coerce.number().int().min(1).max(12).default(8),
});

const subjectSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  department_id: z.coerce.number().int().positive(),
  course_id: z.coerce.number().int().positive(),
  semester: z.coerce.number().int().min(1).max(12),
  credits: z.coerce.number().int().min(1).max(10).default(3),
  faculty_id: z.coerce.number().int().positive().nullable().optional(),
});

const slotSchema = z.object({
  subject_id: z.coerce.number().int().positive(),
  day_of_week: z.enum(DAYS),
  start_time: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format (e.g. 09:00).'),
  end_time: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format (e.g. 10:00).'),
  room: z.string().trim().min(1, 'Room is required.').max(40),
});

// ---- Departments ----
router.get(
  '/departments',
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const departments = toPlainList(
      db
        .prepare(
          `SELECT d.*,
                  (SELECT COUNT(*) FROM courses c WHERE c.department_id = d.id) AS course_count,
                  (SELECT COUNT(*) FROM subjects s WHERE s.department_id = d.id) AS subject_count,
                  (SELECT COUNT(*) FROM users u WHERE u.department_id = d.id AND u.role = 'student') AS student_count,
                  (SELECT COUNT(*) FROM users u WHERE u.department_id = d.id AND u.role = 'faculty') AS faculty_count
           FROM departments d
           ORDER BY d.code ASC`
        )
        .all()
    );
    res.json({ departments });
  })
);

router.post(
  '/departments',
  requireRoles('admin'),
  validateBody(deptSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { code, name, description } = req.body;
    const result = db
      .prepare('INSERT INTO departments (code, name, description) VALUES (?, ?, ?)')
      .run(code.toUpperCase(), name, description);
    const department = toPlain(
      db.prepare('SELECT * FROM departments WHERE id = ?').get(Number(result.lastInsertRowid))
    );
    res.status(201).json({ department });
  })
);

router.delete(
  '/departments/:id',
  requireRoles('admin'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM departments WHERE id = ?').get(id);
    if (!existing) throw new AppError(404, 'Department not found.');
    db.prepare('DELETE FROM departments WHERE id = ?').run(id);
    res.json({ message: 'Department deleted successfully.' });
  })
);

// ---- Courses ----
router.get(
  '/courses',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const params = [];
    let where = '';
    if (req.query.department_id) {
      where = 'WHERE c.department_id = ?';
      params.push(Number(req.query.department_id));
    } else if (req.user.role === 'coordinator') {
      where = 'WHERE c.department_id = ?';
      params.push(req.user.department_id);
    }
    const courses = toPlainList(
      db
        .prepare(
          `SELECT c.*, d.name AS department_name, d.code AS department_code,
                  (SELECT COUNT(*) FROM subjects s WHERE s.course_id = c.id) AS subject_count,
                  (SELECT COUNT(*) FROM users u WHERE u.course_id = c.id AND u.role = 'student') AS student_count
           FROM courses c
           JOIN departments d ON c.department_id = d.id
           ${where}
           ORDER BY c.code ASC`
        )
        .all(...params)
    );
    res.json({ courses });
  })
);

router.post(
  '/courses',
  requireRoles('admin'),
  validateBody(courseSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { department_id, code, name, total_semesters } = req.body;
    const result = db
      .prepare(
        'INSERT INTO courses (department_id, code, name, total_semesters) VALUES (?, ?, ?, ?)'
      )
      .run(department_id, code.toUpperCase(), name, total_semesters);
    const course = toPlain(
      db
        .prepare(
          `SELECT c.*, d.name AS department_name, d.code AS department_code
           FROM courses c JOIN departments d ON c.department_id = d.id WHERE c.id = ?`
        )
        .get(Number(result.lastInsertRowid))
    );
    res.status(201).json({ course });
  })
);

router.delete(
  '/courses/:id',
  requireRoles('admin'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id FROM courses WHERE id = ?').get(id);
    if (!existing) throw new AppError(404, 'Course not found.');
    db.prepare('DELETE FROM courses WHERE id = ?').run(id);
    res.json({ message: 'Course deleted successfully.' });
  })
);

// ---- Subjects ----
router.get(
  '/subjects',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const where = [];
    const params = [];

    if (req.user.role === 'student') {
      where.push('s.course_id = ? AND s.semester = ?');
      params.push(req.user.course_id, req.user.semester);
    } else if (req.user.role === 'faculty' && req.query.scope !== 'all') {
      where.push('s.faculty_id = ?');
      params.push(req.user.id);
    } else if (req.user.role === 'coordinator') {
      where.push('s.department_id = ?');
      params.push(req.user.department_id);
    }

    if (req.query.department_id && req.user.role === 'admin') {
      where.push('s.department_id = ?');
      params.push(Number(req.query.department_id));
    }
    if (req.query.course_id && req.user.role !== 'student') {
      where.push('s.course_id = ?');
      params.push(Number(req.query.course_id));
    }
    if (req.query.semester && req.user.role !== 'student') {
      where.push('s.semester = ?');
      params.push(Number(req.query.semester));
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const subjects = toPlainList(
      db
        .prepare(
          `SELECT s.*, d.name AS department_name, d.code AS department_code,
                  c.name AS course_name, c.code AS course_code,
                  u.full_name AS faculty_name, u.reg_number AS faculty_reg_number,
                  (SELECT COUNT(*) FROM users st
                   WHERE st.role = 'student' AND st.course_id = s.course_id AND st.semester = s.semester AND st.is_active = 1) AS enrolled_count
           FROM subjects s
           JOIN departments d ON s.department_id = d.id
           JOIN courses c ON s.course_id = c.id
           LEFT JOIN users u ON s.faculty_id = u.id
           ${whereClause}
           ORDER BY s.code ASC`
        )
        .all(...params)
    );
    res.json({ subjects });
  })
);

router.post(
  '/subjects',
  requireRoles('admin', 'coordinator'),
  validateBody(subjectSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const data = req.body;
    if (req.user.role === 'coordinator' && data.department_id !== req.user.department_id) {
      throw new AppError(403, 'Coordinators can only add subjects within their own department.');
    }

    if (data.faculty_id) {
      const fac = toPlain(db.prepare('SELECT id, role FROM users WHERE id = ?').get(data.faculty_id));
      if (!fac || fac.role !== 'faculty') {
        throw new AppError(400, 'Assigned user must have the faculty role.');
      }
    }

    const result = db
      .prepare(
        `INSERT INTO subjects (code, name, department_id, course_id, semester, credits, faculty_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.code.toUpperCase(),
        data.name,
        data.department_id,
        data.course_id,
        data.semester,
        data.credits,
        data.faculty_id ?? null
      );

    res.status(201).json({ subject: getSubjectOrThrow(Number(result.lastInsertRowid)) });
  })
);

router.put(
  '/subjects/:id',
  requireRoles('admin', 'coordinator'),
  validateBody(subjectSchema.partial()),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = getSubjectOrThrow(id);
    assertCanManageSubject(req.user, existing);

    const data = req.body;
    if (data.faculty_id) {
      const fac = toPlain(db.prepare('SELECT id, role FROM users WHERE id = ?').get(data.faculty_id));
      if (!fac || fac.role !== 'faculty') {
        throw new AppError(400, 'Assigned user must have the faculty role.');
      }
    }

    const nextFacultyId =
      data.faculty_id !== undefined ? data.faculty_id : existing.faculty_id;

    db.prepare(
      `UPDATE subjects
       SET code = ?, name = ?, department_id = ?, course_id = ?, semester = ?, credits = ?, faculty_id = ?
       WHERE id = ?`
    ).run(
      data.code ? data.code.toUpperCase() : existing.code,
      data.name ?? existing.name,
      req.user.role === 'coordinator'
        ? existing.department_id
        : data.department_id ?? existing.department_id,
      data.course_id ?? existing.course_id,
      data.semester ?? existing.semester,
      data.credits ?? existing.credits,
      nextFacultyId,
      id
    );

    // Keep existing timetable slots synced if faculty mapping changes
    if (nextFacultyId) {
      db.prepare('UPDATE timetable_slots SET faculty_id = ? WHERE subject_id = ?').run(
        nextFacultyId,
        id
      );
    }

    res.json({ subject: getSubjectOrThrow(id) });
  })
);

router.delete(
  '/subjects/:id',
  requireRoles('admin', 'coordinator'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const existing = getSubjectOrThrow(id);
    assertCanManageSubject(req.user, existing);
    db.prepare('DELETE FROM subjects WHERE id = ?').run(id);
    res.json({ message: 'Subject deleted successfully.' });
  })
);

// Faculty dropdown helper for admin & coordinator
router.get(
  '/faculty-options',
  requireRoles('admin', 'coordinator'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const params = [];
    let extra = '';
    if (req.user.role === 'coordinator') {
      extra = 'AND u.department_id = ?';
      params.push(req.user.department_id);
    }
    const faculty = toPlainList(
      db
        .prepare(
          `SELECT u.id, u.reg_number, u.full_name, u.department_id, d.code AS department_code
           FROM users u
           LEFT JOIN departments d ON u.department_id = d.id
           WHERE u.role = 'faculty' AND u.is_active = 1 ${extra}
           ORDER BY u.full_name ASC`
        )
        .all(...params)
    );
    res.json({ faculty });
  })
);

// ---- Weekly Timetable ----
router.get(
  '/timetable',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const where = [];
    const params = [];

    if (req.user.role === 'student') {
      where.push('t.course_id = ? AND t.semester = ?');
      params.push(req.user.course_id, req.user.semester);
    } else if (req.user.role === 'faculty') {
      where.push('t.faculty_id = ?');
      params.push(req.user.id);
    } else if (req.user.role === 'coordinator') {
      where.push('t.department_id = ?');
      params.push(req.user.department_id);
    }

    if (req.query.department_id && req.user.role === 'admin') {
      where.push('t.department_id = ?');
      params.push(Number(req.query.department_id));
    }
    if (req.query.course_id && req.user.role !== 'student') {
      where.push('t.course_id = ?');
      params.push(Number(req.query.course_id));
    }
    if (req.query.semester && req.user.role !== 'student') {
      where.push('t.semester = ?');
      params.push(Number(req.query.semester));
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const slots = toPlainList(
      db
        .prepare(
          `SELECT t.*, s.code AS subject_code, s.name AS subject_name,
                  u.full_name AS faculty_name, d.code AS department_code,
                  c.name AS course_name, c.code AS course_code
           FROM timetable_slots t
           JOIN subjects s ON t.subject_id = s.id
           JOIN users u ON t.faculty_id = u.id
           JOIN departments d ON t.department_id = d.id
           JOIN courses c ON t.course_id = c.id
           ${whereClause}
           ORDER BY
             CASE t.day_of_week
               WHEN 'Monday' THEN 1
               WHEN 'Tuesday' THEN 2
               WHEN 'Wednesday' THEN 3
               WHEN 'Thursday' THEN 4
               WHEN 'Friday' THEN 5
               WHEN 'Saturday' THEN 6
             END,
             t.start_time ASC`
        )
        .all(...params)
    );

    res.json({ slots, days: DAYS });
  })
);

router.post(
  '/timetable',
  requireRoles('admin', 'coordinator'),
  validateBody(slotSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { subject_id, day_of_week, start_time, end_time, room } = req.body;
    if (start_time >= end_time) {
      throw new AppError(400, 'End time must be after start time.');
    }

    const subject = getSubjectOrThrow(subject_id);
    assertCanManageSubject(req.user, subject);

    if (!subject.faculty_id) {
      throw new AppError(400, 'Assign a faculty member to this subject before adding it to the timetable.');
    }

    // Conflict check: overlapping time for same faculty or room on the same day
    const conflict = toPlain(
      db
        .prepare(
          `SELECT id, room FROM timetable_slots
           WHERE day_of_week = ?
             AND start_time < ? AND end_time > ?
             AND (faculty_id = ? OR lower(room) = lower(?))`
        )
        .get(day_of_week, end_time, start_time, subject.faculty_id, room)
    );
    if (conflict) {
      throw new AppError(
        409,
        'Timetable conflict: the assigned faculty or room is already booked during this time slot.'
      );
    }

    const result = db
      .prepare(
        `INSERT INTO timetable_slots
         (department_id, course_id, semester, subject_id, faculty_id, day_of_week, start_time, end_time, room)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        subject.department_id,
        subject.course_id,
        subject.semester,
        subject.id,
        subject.faculty_id,
        day_of_week,
        start_time,
        end_time,
        room
      );

    const slot = toPlain(
      db
        .prepare(
          `SELECT t.*, s.code AS subject_code, s.name AS subject_name, u.full_name AS faculty_name,
                  d.code AS department_code, c.name AS course_name
           FROM timetable_slots t
           JOIN subjects s ON t.subject_id = s.id
           JOIN users u ON t.faculty_id = u.id
           JOIN departments d ON t.department_id = d.id
           JOIN courses c ON t.course_id = c.id
           WHERE t.id = ?`
        )
        .get(Number(result.lastInsertRowid))
    );

    res.status(201).json({ slot });
  })
);

router.delete(
  '/timetable/:id',
  requireRoles('admin', 'coordinator'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const slot = toPlain(db.prepare('SELECT * FROM timetable_slots WHERE id = ?').get(id));
    if (!slot) throw new AppError(404, 'Timetable slot not found.');
    if (req.user.role === 'coordinator' && slot.department_id !== req.user.department_id) {
      throw new AppError(403, 'You can only delete timetable slots in your department.');
    }
    db.prepare('DELETE FROM timetable_slots WHERE id = ?').run(id);
    res.json({ message: 'Timetable slot removed.' });
  })
);

module.exports = router;
