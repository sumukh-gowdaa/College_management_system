const express = require('express');
const { z } = require('zod');
const { getDb, toPlainList, toPlain } = require('../db/database');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const {
  getSubjectOrThrow,
  assertFacultyAssigned,
  assertCanViewSubject,
  getEnrolledStudentsForSubject,
} = require('../utils/access');
const { computeGrade } = require('../utils/academic');

const router = express.Router();
router.use(authenticate);

const createExamSchema = z.object({
  subject_id: z.coerce.number().int().positive(),
  title: z.string().trim().min(3, 'Title is required.').max(150),
  exam_type: z.enum(['Mid-Term', 'Final', 'Practical']),
  exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  start_time: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format.'),
  end_time: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format.'),
  room: z.string().trim().min(1, 'Room is required.').max(40),
  max_marks: z.coerce.number().positive().max(1000).default(100),
  passing_marks: z.coerce.number().min(0).max(1000).default(40),
});

const marksBatchSchema = z.object({
  marks: z
    .array(
      z.object({
        student_id: z.coerce.number().int().positive(),
        marks_obtained: z.coerce.number().min(0),
        remarks: z.string().trim().max(200).optional().default(''),
      })
    )
    .min(1, 'At least one mark entry is required.'),
});

// List exam schedule scoped by role
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const where = [];
    const params = [];

    if (req.user.role === 'student') {
      where.push('s.course_id = ? AND s.semester = ?');
      params.push(req.user.course_id, req.user.semester);
    } else if (req.user.role === 'faculty') {
      where.push('s.faculty_id = ?');
      params.push(req.user.id);
    } else if (req.user.role === 'coordinator') {
      where.push('s.department_id = ?');
      params.push(req.user.department_id);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const exams = toPlainList(
      db
        .prepare(
          `SELECT e.*, s.code AS subject_code, s.name AS subject_name,
                  s.credits, s.faculty_id, d.code AS department_code,
                  u.full_name AS faculty_name,
                  (SELECT COUNT(*) FROM exam_marks m WHERE m.exam_id = e.id) AS graded_count,
                  (SELECT COUNT(*) FROM users st
                   WHERE st.role = 'student' AND st.course_id = s.course_id AND st.semester = s.semester AND st.is_active = 1) AS total_students
           FROM exams e
           JOIN subjects s ON e.subject_id = s.id
           JOIN departments d ON s.department_id = d.id
           LEFT JOIN users u ON s.faculty_id = u.id
           ${whereClause}
           ORDER BY e.exam_date DESC, e.start_time ASC`
        )
        .all(...params)
    );

    res.json({ exams });
  })
);

// Student personal results view
router.get(
  '/my-results',
  requireRoles('student'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const results = toPlainList(
      db
        .prepare(
          `SELECT e.id AS exam_id, e.title, e.exam_type, e.exam_date,
                  e.max_marks, e.passing_marks,
                  s.code AS subject_code, s.name AS subject_name, s.credits,
                  m.marks_obtained, m.remarks, m.updated_at
           FROM exams e
           JOIN subjects s ON e.subject_id = s.id
           LEFT JOIN exam_marks m ON m.exam_id = e.id AND m.student_id = ?
           WHERE s.course_id = ? AND s.semester = ?
           ORDER BY e.exam_date DESC, s.code ASC`
        )
        .all(req.user.id, req.user.course_id, req.user.semester)
    ).map((r) => {
      const published = r.marks_obtained !== null && r.marks_obtained !== undefined;
      const gradeInfo = published
        ? computeGrade(r.marks_obtained, r.max_marks)
        : { percentage: null, grade: 'Pending', gradePoint: null };
      const passed = published ? r.marks_obtained >= r.passing_marks : null;
      return {
        ...r,
        published,
        ...gradeInfo,
        passed,
      };
    });

    const publishedResults = results.filter((r) => r.published);
    const totalObtained = publishedResults.reduce((acc, r) => acc + Number(r.marks_obtained), 0);
    const totalMax = publishedResults.reduce((acc, r) => acc + Number(r.max_marks), 0);
    const overallPct = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(1)) : 0;
    const creditSum = publishedResults.reduce((acc, r) => acc + Number(r.credits || 0), 0);
    const weightedPoints = publishedResults.reduce(
      (acc, r) => acc + Number(r.gradePoint || 0) * Number(r.credits || 0),
      0
    );
    const sgpa = creditSum > 0 ? Number((weightedPoints / creditSum).toFixed(2)) : 0;

    res.json({
      summary: {
        published_count: publishedResults.length,
        upcoming_count: results.length - publishedResults.length,
        overall_percentage: overallPct,
        sgpa,
        failed_count: publishedResults.filter((r) => r.passed === false).length,
      },
      results,
    });
  })
);

// Create exam (admin, coordinator for dept, faculty for assigned subject)
router.post(
  '/',
  requireRoles('admin', 'coordinator', 'faculty'),
  validateBody(createExamSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const data = req.body;
    if (data.start_time >= data.end_time) {
      throw new AppError(400, 'End time must be after start time.');
    }
    if (data.passing_marks > data.max_marks) {
      throw new AppError(400, 'Passing marks cannot exceed maximum marks.');
    }

    const subject = getSubjectOrThrow(data.subject_id);
    if (req.user.role === 'coordinator' && subject.department_id !== req.user.department_id) {
      throw new AppError(403, 'Coordinators can only schedule exams for their department.');
    }
    if (req.user.role === 'faculty' && Number(subject.faculty_id) !== Number(req.user.id)) {
      throw new AppError(403, 'Faculty can only schedule exams for their assigned subjects.');
    }

    const result = db
      .prepare(
        `INSERT INTO exams
         (subject_id, title, exam_type, exam_date, start_time, end_time, room, max_marks, passing_marks, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.subject_id,
        data.title,
        data.exam_type,
        data.exam_date,
        data.start_time,
        data.end_time,
        data.room,
        data.max_marks,
        data.passing_marks,
        req.user.id
      );

    const exam = toPlain(
      db
        .prepare(
          `SELECT e.*, s.code AS subject_code, s.name AS subject_name
           FROM exams e JOIN subjects s ON e.subject_id = s.id WHERE e.id = ?`
        )
        .get(Number(result.lastInsertRowid))
    );

    res.status(201).json({ exam });
  })
);

router.delete(
  '/:id',
  requireRoles('admin', 'coordinator', 'faculty'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const exam = toPlain(db.prepare('SELECT * FROM exams WHERE id = ?').get(id));
    if (!exam) throw new AppError(404, 'Exam not found.');

    const subject = getSubjectOrThrow(exam.subject_id);
    if (req.user.role === 'coordinator' && subject.department_id !== req.user.department_id) {
      throw new AppError(403, 'Access denied to exam outside your department.');
    }
    if (req.user.role === 'faculty' && Number(subject.faculty_id) !== Number(req.user.id)) {
      throw new AppError(403, 'Access denied to exam for an unassigned subject.');
    }

    db.prepare('DELETE FROM exams WHERE id = ?').run(id);
    res.json({ message: 'Exam deleted successfully.' });
  })
);

// Get marks sheet for an exam
router.get(
  '/:id/marks',
  requireRoles('admin', 'coordinator', 'faculty'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const examId = Number(req.params.id);
    const exam = toPlain(db.prepare('SELECT * FROM exams WHERE id = ?').get(examId));
    if (!exam) throw new AppError(404, 'Exam not found.');

    const subject = getSubjectOrThrow(exam.subject_id);
    assertCanViewSubject(req.user, subject);

    const students = getEnrolledStudentsForSubject(subject);
    const existingRows = toPlainList(
      db.prepare('SELECT * FROM exam_marks WHERE exam_id = ?').all(examId)
    );
    const marksMap = new Map(existingRows.map((m) => [m.student_id, m]));

    const sheet = students.map((st) => {
      const m = marksMap.get(st.id);
      const hasMark = Boolean(m);
      const gradeInfo = hasMark
        ? computeGrade(m.marks_obtained, exam.max_marks)
        : { percentage: null, grade: 'Pending', gradePoint: null };
      return {
        student_id: st.id,
        reg_number: st.reg_number,
        full_name: st.full_name,
        marks_obtained: hasMark ? m.marks_obtained : '',
        remarks: hasMark ? m.remarks : '',
        passed: hasMark ? m.marks_obtained >= exam.passing_marks : null,
        ...gradeInfo,
      };
    });

    res.json({
      exam: { ...exam, subject_code: subject.code, subject_name: subject.name },
      can_edit:
        req.user.role === 'admin' ||
        (req.user.role === 'faculty' && Number(subject.faculty_id) === Number(req.user.id)),
      sheet,
    });
  })
);

// Save marks batch (ONLY assigned faculty or admin)
router.post(
  '/:id/marks',
  requireRoles('admin', 'faculty'),
  validateBody(marksBatchSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const examId = Number(req.params.id);
    const exam = toPlain(db.prepare('SELECT * FROM exams WHERE id = ?').get(examId));
    if (!exam) throw new AppError(404, 'Exam not found.');

    const subject = getSubjectOrThrow(exam.subject_id);
    assertFacultyAssigned(req.user, subject);

    const enrolledIds = new Set(getEnrolledStudentsForSubject(subject).map((s) => s.id));
    for (const entry of req.body.marks) {
      if (!enrolledIds.has(entry.student_id)) {
        throw new AppError(400, `Student ID ${entry.student_id} is not enrolled in ${subject.code}.`);
      }
      if (entry.marks_obtained > exam.max_marks) {
        throw new AppError(400, `Marks cannot exceed maximum (${exam.max_marks}).`);
      }
    }

    const upsert = db.prepare(
      `INSERT INTO exam_marks (exam_id, student_id, marks_obtained, remarks, entered_by, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(exam_id, student_id)
       DO UPDATE SET marks_obtained = excluded.marks_obtained, remarks = excluded.remarks,
                     entered_by = excluded.entered_by, updated_at = datetime('now')`
    );

    db.exec('BEGIN');
    try {
      for (const entry of req.body.marks) {
        upsert.run(examId, entry.student_id, entry.marks_obtained, entry.remarks || '', req.user.id);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({ message: `Saved marks for ${req.body.marks.length} student(s).` });
  })
);

module.exports = router;
