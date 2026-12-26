const express = require('express');
const { z } = require('zod');
const { getDb, toPlainList } = require('../db/database');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const {
  getSubjectOrThrow,
  assertFacultyAssigned,
  assertCanViewSubject,
  getEnrolledStudentsForSubject,
} = require('../utils/access');
const {
  calculateAttendancePercentage,
  getAttendanceStatus,
  getAttendanceStatusLabel,
  classesNeededForTarget,
  classesCanMiss,
} = require('../utils/academicRules');

const router = express.Router();
router.use(authenticate);

const markBatchSchema = z.object({
  subject_id: z.coerce.number().int().positive(),
  attendance_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  records: z
    .array(
      z.object({
        student_id: z.coerce.number().int().positive(),
        status: z.enum(['Present', 'Absent', 'Late']),
        remarks: z.string().trim().max(200).optional().default(''),
      })
    )
    .min(1, 'At least one student attendance entry is required.'),
});

// Get attendance sheet for a specific subject and date (Faculty assigned, Coordinator dept, Admin)
router.get(
  '/sheet',
  requireRoles('admin', 'coordinator', 'faculty'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const subjectId = Number(req.query.subject_id);
    const dateStr = req.query.date || new Date().toISOString().slice(0, 10);
    if (!subjectId) throw new AppError(400, 'subject_id is required.');

    const subject = getSubjectOrThrow(subjectId);
    assertCanViewSubject(req.user, subject);

    const students = getEnrolledStudentsForSubject(subject);
    const existingRows = toPlainList(
      db
        .prepare(
          'SELECT student_id, status, remarks FROM attendance_records WHERE subject_id = ? AND attendance_date = ?'
        )
        .all(subjectId, dateStr)
    );
    const existingMap = new Map(existingRows.map((r) => [r.student_id, r]));

    // Also include cumulative percentage per student for quick visibility
    const statsRows = toPlainList(
      db
        .prepare(
          `SELECT student_id,
                  COUNT(*) AS total,
                  SUM(CASE WHEN status IN ('Present', 'Late') THEN 1 ELSE 0 END) AS attended
           FROM attendance_records
           WHERE subject_id = ?
           GROUP BY student_id`
        )
        .all(subjectId)
    );
    const statsMap = new Map(statsRows.map((r) => [r.student_id, r]));

    const sheet = students.map((st) => {
      const ex = existingMap.get(st.id);
      const stat = statsMap.get(st.id) || { total: 0, attended: 0 };
      const pct = calculateAttendancePercentage(stat.attended, stat.total);
      return {
        student_id: st.id,
        reg_number: st.reg_number,
        full_name: st.full_name,
        email: st.email,
        status: ex ? ex.status : 'Present',
        remarks: ex ? ex.remarks : '',
        already_marked: Boolean(ex),
        total_classes: stat.total,
        attended_classes: stat.attended,
        percentage: pct,
        below_threshold: stat.total > 0 && pct < 75,
      };
    });

    res.json({
      subject,
      date: dateStr,
      can_edit:
        req.user.role === 'admin' ||
        (req.user.role === 'faculty' && Number(subject.faculty_id) === Number(req.user.id)),
      sheet,
    });
  })
);

// Batch mark / update attendance (ONLY assigned faculty or admin)
router.post(
  '/mark',
  requireRoles('admin', 'faculty'),
  validateBody(markBatchSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { subject_id, attendance_date, records } = req.body;
    const subject = getSubjectOrThrow(subject_id);
    assertFacultyAssigned(req.user, subject);

    const enrolledIds = new Set(getEnrolledStudentsForSubject(subject).map((s) => s.id));
    for (const r of records) {
      if (!enrolledIds.has(r.student_id)) {
        throw new AppError(400, `Student ID ${r.student_id} is not enrolled in ${subject.code}.`);
      }
    }

    const upsert = db.prepare(
      `INSERT INTO attendance_records (subject_id, student_id, attendance_date, status, marked_by, remarks)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(subject_id, student_id, attendance_date)
       DO UPDATE SET status = excluded.status, remarks = excluded.remarks, marked_by = excluded.marked_by`
    );

    db.exec('BEGIN');
    try {
      for (const r of records) {
        upsert.run(subject_id, r.student_id, attendance_date, r.status, req.user.id, r.remarks || '');
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    res.json({
      message: `Attendance saved for ${records.length} student(s) on ${attendance_date}.`,
    });
  })
);

// Student personal attendance summary & date-wise logs
router.get(
  '/my',
  requireRoles('student'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const subjectSummary = toPlainList(
      db
        .prepare(
          `SELECT s.id AS subject_id, s.code AS subject_code, s.name AS subject_name,
                  u.full_name AS faculty_name,
                  COUNT(a.id) AS total_classes,
                  COALESCE(SUM(CASE WHEN a.status IN ('Present', 'Late') THEN 1 ELSE 0 END), 0) AS attended_classes,
                  COALESCE(SUM(CASE WHEN a.status = 'Late' THEN 1 ELSE 0 END), 0) AS late_count,
                  COALESCE(SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END), 0) AS absent_count
           FROM subjects s
           LEFT JOIN users u ON s.faculty_id = u.id
           LEFT JOIN attendance_records a ON a.subject_id = s.id AND a.student_id = ?
           WHERE s.course_id = ? AND s.semester = ?
           GROUP BY s.id
           ORDER BY s.code ASC`
        )
        .all(req.user.id, req.user.course_id, req.user.semester)
    ).map((row) => {
      const percentage = calculateAttendancePercentage(row.attended_classes, row.total_classes);
      const attendanceStatus = getAttendanceStatus(percentage);
      return {
        ...row,
        percentage,
        below_threshold: row.total_classes > 0 && percentage < 75,
        attendance_status: attendanceStatus,
        status_label: getAttendanceStatusLabel(attendanceStatus),
        classes_needed_for_75: classesNeededForTarget(row.attended_classes, row.total_classes, 75),
        classes_can_miss: classesCanMiss(row.attended_classes, row.total_classes, 75),
      };
    });

    const total = subjectSummary.reduce((acc, s) => acc + s.total_classes, 0);
    const attended = subjectSummary.reduce((acc, s) => acc + s.attended_classes, 0);
    const overallPercentage = calculateAttendancePercentage(attended, total);
    const overallStatus = getAttendanceStatus(overallPercentage);

    const logParams = [req.user.id];
    let subjectFilter = '';
    if (req.query.subject_id) {
      subjectFilter = 'AND a.subject_id = ?';
      logParams.push(Number(req.query.subject_id));
    }

    const logs = toPlainList(
      db
        .prepare(
          `SELECT a.id, a.subject_id, a.attendance_date, a.status, a.remarks,
                  s.code AS subject_code, s.name AS subject_name
           FROM attendance_records a
           JOIN subjects s ON a.subject_id = s.id
           WHERE a.student_id = ? ${subjectFilter}
           ORDER BY a.attendance_date DESC, s.code ASC
           LIMIT 120`
        )
        .all(...logParams)
    );

    res.json({
      overall: {
        total_classes: total,
        attended_classes: attended,
        percentage: overallPercentage,
        below_threshold: total > 0 && overallPercentage < 75,
        attendance_status: overallStatus,
        status_label: getAttendanceStatusLabel(overallStatus),
        classes_needed_for_75: classesNeededForTarget(attended, total, 75),
        classes_can_miss: classesCanMiss(attended, total, 75),
      },
      subjects: subjectSummary,
      logs,
    });
  })
);

// Attendance report across students (admin/coordinator/faculty scoped)
router.get(
  '/report',
  requireRoles('admin', 'coordinator', 'faculty'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const params = [];
    const where = [];

    if (req.user.role === 'faculty') {
      where.push('s.faculty_id = ?');
      params.push(req.user.id);
    } else if (req.user.role === 'coordinator') {
      where.push('s.department_id = ?');
      params.push(req.user.department_id);
    }

    if (req.query.subject_id) {
      where.push('s.id = ?');
      params.push(Number(req.query.subject_id));
    }
    if (req.query.department_id && req.user.role === 'admin') {
      where.push('s.department_id = ?');
      params.push(Number(req.query.department_id));
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    let rows = toPlainList(
      db
        .prepare(
          `SELECT u.id AS student_id, u.reg_number, u.full_name,
                  d.code AS department_code,
                  s.id AS subject_id, s.code AS subject_code, s.name AS subject_name,
                  COUNT(a.id) AS total_classes,
                  SUM(CASE WHEN a.status IN ('Present', 'Late') THEN 1 ELSE 0 END) AS attended_classes,
                  SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absent_count
           FROM attendance_records a
           JOIN users u ON a.student_id = u.id
           JOIN subjects s ON a.subject_id = s.id
           JOIN departments d ON s.department_id = d.id
           ${whereClause}
           GROUP BY u.id, s.id
           ORDER BY u.reg_number ASC, s.code ASC`
        )
        .all(...params)
    ).map((r) => {
      const percentage = calculateAttendancePercentage(r.attended_classes, r.total_classes);
      const attendanceStatus = getAttendanceStatus(percentage);
      return {
        ...r,
        percentage,
        below_threshold: r.total_classes > 0 && percentage < 75,
        attendance_status: attendanceStatus,
        status_label: getAttendanceStatusLabel(attendanceStatus),
        classes_needed_for_75: classesNeededForTarget(r.attended_classes, r.total_classes, 75),
        classes_can_miss: classesCanMiss(r.attended_classes, r.total_classes, 75),
      };
    });

    if (req.query.below_only === 'true') {
      rows = rows.filter((r) => r.below_threshold);
    }

    res.json({
      records: rows,
      at_risk_count: rows.filter((r) => r.below_threshold).length,
    });
  })
);

// Approved attendance policy FAQ from SQLite
router.get(
  '/policies',
  asyncHandler(async (_req, res) => {
    const db = getDb();
    const policies = toPlainList(
      db
        .prepare(
          "SELECT ext_id, category, question, answer, last_updated FROM faq_entries WHERE category = 'Attendance' ORDER BY id ASC"
        )
        .all()
    );
    res.json({ policies });
  })
);

module.exports = router;
