const path = require('path');
const fs = require('fs');
const express = require('express');
const { z } = require('zod');
const { getDb, toPlainList, toPlain } = require('../db/database');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { authenticate, requireRoles } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { assignmentUpload } = require('../middleware/upload');
const { env } = require('../config/env');
const {
  getSubjectOrThrow,
  assertFacultyAssigned,
  assertCanViewSubject,
} = require('../utils/access');
const { isValidHttpUrl } = require('../utils/academic');

const router = express.Router();
router.use(authenticate);

const createAssignmentSchema = z.object({
  subject_id: z.coerce.number().int().positive(),
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(150),
  description: z.string().trim().max(1500).optional().default(''),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
  max_marks: z.coerce.number().positive().max(1000).default(100),
  reference_link: z.string().trim().optional().default(''),
});

const gradeSchema = z.object({
  marks_obtained: z.coerce.number().min(0, 'Marks cannot be negative.'),
  feedback: z.string().trim().max(600).optional().default(''),
});

// List assignments scoped by role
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

    if (req.query.subject_id) {
      where.push('a.subject_id = ?');
      params.push(Number(req.query.subject_id));
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = toPlainList(
      db
        .prepare(
          `SELECT a.*, s.code AS subject_code, s.name AS subject_name, s.faculty_id,
                  d.code AS department_code, u.full_name AS created_by_name,
                  (SELECT COUNT(*) FROM assignment_submissions sub WHERE sub.assignment_id = a.id) AS submission_count,
                  (SELECT COUNT(*) FROM users st
                   WHERE st.role = 'student' AND st.course_id = s.course_id AND st.semester = s.semester AND st.is_active = 1) AS total_students
           FROM assignments a
           JOIN subjects s ON a.subject_id = s.id
           JOIN departments d ON s.department_id = d.id
           JOIN users u ON a.created_by = u.id
           ${whereClause}
           ORDER BY a.due_date ASC, a.created_at DESC`
        )
        .all(...params)
    );

    if (req.user.role === 'student') {
      const subs = toPlainList(
        db
          .prepare('SELECT * FROM assignment_submissions WHERE student_id = ?')
          .all(req.user.id)
      );
      const subMap = new Map(subs.map((s) => [s.assignment_id, s]));
      const enriched = rows.map((a) => {
        const sub = subMap.get(a.id) || null;
        return {
          ...a,
          student_status: sub ? sub.status : 'Pending',
          my_submission: sub,
        };
      });
      return res.json({ assignments: enriched });
    }

    res.json({ assignments: rows });
  })
);

// Create assignment (assigned faculty or admin)
router.post(
  '/',
  requireRoles('admin', 'faculty'),
  validateBody(createAssignmentSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const { subject_id, title, description, due_date, max_marks, reference_link } = req.body;
    const subject = getSubjectOrThrow(subject_id);
    assertFacultyAssigned(req.user, subject);

    if (reference_link && !isValidHttpUrl(reference_link)) {
      throw new AppError(400, 'Reference link must be a valid http(s) URL.');
    }

    const result = db
      .prepare(
        `INSERT INTO assignments (subject_id, title, description, due_date, max_marks, reference_link, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(subject_id, title, description, due_date, max_marks, reference_link, req.user.id);

    const assignment = toPlain(
      db
        .prepare(
          `SELECT a.*, s.code AS subject_code, s.name AS subject_name
           FROM assignments a JOIN subjects s ON a.subject_id = s.id WHERE a.id = ?`
        )
        .get(Number(result.lastInsertRowid))
    );

    res.status(201).json({ assignment });
  })
);

// Delete assignment (assigned faculty or admin)
router.delete(
  '/:id',
  requireRoles('admin', 'faculty'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const id = Number(req.params.id);
    const assignment = toPlain(db.prepare('SELECT * FROM assignments WHERE id = ?').get(id));
    if (!assignment) throw new AppError(404, 'Assignment not found.');

    const subject = getSubjectOrThrow(assignment.subject_id);
    assertFacultyAssigned(req.user, subject);

    // Clean up any uploaded files on disk
    const subs = toPlainList(
      db
        .prepare('SELECT file_stored_name FROM assignment_submissions WHERE assignment_id = ?')
        .all(id)
    );
    for (const s of subs) {
      if (s.file_stored_name) {
        const targetPath = path.join(env.uploadsDir, path.basename(s.file_stored_name));
        if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
      }
    }

    db.prepare('DELETE FROM assignments WHERE id = ?').run(id);
    res.json({ message: 'Assignment deleted successfully.' });
  })
);

// Student submit link or file
router.post(
  '/:id/submit',
  requireRoles('student'),
  assignmentUpload.single('file'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const assignmentId = Number(req.params.id);
    const assignment = toPlain(
      db.prepare('SELECT * FROM assignments WHERE id = ?').get(assignmentId)
    );
    if (!assignment) throw new AppError(404, 'Assignment not found.');

    const subject = getSubjectOrThrow(assignment.subject_id);
    assertCanViewSubject(req.user, subject);

    const submissionUrl = String(req.body.submission_url || '').trim();
    const notes = String(req.body.notes || '').trim().slice(0, 600);
    const hasFile = Boolean(req.file);

    if (!hasFile && !submissionUrl) {
      throw new AppError(400, 'Please upload a file or provide a valid submission URL.');
    }

    if (!hasFile && !isValidHttpUrl(submissionUrl)) {
      throw new AppError(400, 'Submission link must start with http:// or https://.');
    }

    const today = new Date().toISOString().slice(0, 10);
    const status = today > assignment.due_date ? 'Late' : 'Submitted';
    const type = hasFile ? 'file' : 'link';

    db.prepare(
      `INSERT INTO assignment_submissions
       (assignment_id, student_id, submission_type, submission_url, file_original_name, file_stored_name, notes, status, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(assignment_id, student_id)
       DO UPDATE SET
         submission_type = excluded.submission_type,
         submission_url = excluded.submission_url,
         file_original_name = excluded.file_original_name,
         file_stored_name = excluded.file_stored_name,
         notes = excluded.notes,
         status = excluded.status,
         submitted_at = datetime('now')`
    ).run(
      assignmentId,
      req.user.id,
      type,
      hasFile ? '' : submissionUrl,
      hasFile ? req.file.originalname : '',
      hasFile ? req.file.filename : '',
      notes,
      status
    );

    const submission = toPlain(
      db
        .prepare(
          'SELECT * FROM assignment_submissions WHERE assignment_id = ? AND student_id = ?'
        )
        .get(assignmentId, req.user.id)
    );

    res.status(201).json({
      message: status === 'Late' ? 'Assignment submitted (marked Late).' : 'Assignment submitted successfully.',
      submission,
    });
  })
);

// List submissions for an assignment (admin, dept coordinator, or assigned faculty)
router.get(
  '/:id/submissions',
  requireRoles('admin', 'coordinator', 'faculty'),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const assignmentId = Number(req.params.id);
    const assignment = toPlain(
      db.prepare('SELECT * FROM assignments WHERE id = ?').get(assignmentId)
    );
    if (!assignment) throw new AppError(404, 'Assignment not found.');

    const subject = getSubjectOrThrow(assignment.subject_id);
    assertCanViewSubject(req.user, subject);

    const submissions = toPlainList(
      db
        .prepare(
          `SELECT sub.*, u.reg_number, u.full_name, u.email
           FROM assignment_submissions sub
           JOIN users u ON sub.student_id = u.id
           WHERE sub.assignment_id = ?
           ORDER BY sub.submitted_at DESC`
        )
        .all(assignmentId)
    );

    res.json({
      assignment: { ...assignment, subject_code: subject.code, subject_name: subject.name },
      can_grade:
        req.user.role === 'admin' ||
        (req.user.role === 'faculty' && Number(subject.faculty_id) === Number(req.user.id)),
      submissions,
    });
  })
);

// Safe download endpoint for uploaded submission files
router.get(
  '/submissions/:subId/download',
  asyncHandler(async (req, res) => {
    const db = getDb();
    const subId = Number(req.params.subId);
    const sub = toPlain(
      db.prepare('SELECT * FROM assignment_submissions WHERE id = ?').get(subId)
    );
    if (!sub || !sub.file_stored_name) {
      throw new AppError(404, 'Submitted file not found.');
    }

    const assignment = toPlain(
      db.prepare('SELECT * FROM assignments WHERE id = ?').get(sub.assignment_id)
    );
    const subject = getSubjectOrThrow(assignment.subject_id);

    if (req.user.role === 'student' && sub.student_id !== req.user.id) {
      throw new AppError(403, 'You can only download your own submission.');
    } else if (req.user.role !== 'student') {
      assertCanViewSubject(req.user, subject);
    }

    const safeFileName = path.basename(sub.file_stored_name);
    const fullPath = path.join(env.uploadsDir, safeFileName);
    if (!fs.existsSync(fullPath)) {
      throw new AppError(404, 'File is no longer available on disk.');
    }

    res.download(fullPath, sub.file_original_name || safeFileName);
  })
);

// Grade a submission (assigned faculty or admin)
router.put(
  '/submissions/:subId/grade',
  requireRoles('admin', 'faculty'),
  validateBody(gradeSchema),
  asyncHandler(async (req, res) => {
    const db = getDb();
    const subId = Number(req.params.subId);
    const sub = toPlain(
      db.prepare('SELECT * FROM assignment_submissions WHERE id = ?').get(subId)
    );
    if (!sub) throw new AppError(404, 'Submission not found.');

    const assignment = toPlain(
      db.prepare('SELECT * FROM assignments WHERE id = ?').get(sub.assignment_id)
    );
    const subject = getSubjectOrThrow(assignment.subject_id);
    assertFacultyAssigned(req.user, subject);

    if (req.body.marks_obtained > assignment.max_marks) {
      throw new AppError(400, `Marks cannot exceed maximum (${assignment.max_marks}).`);
    }

    db.prepare(
      `UPDATE assignment_submissions
       SET marks_obtained = ?, feedback = ?, status = 'Graded', graded_by = ?, graded_at = datetime('now')
       WHERE id = ?`
    ).run(req.body.marks_obtained, req.body.feedback || '', req.user.id, subId);

    const updated = toPlain(
      db.prepare('SELECT * FROM assignment_submissions WHERE id = ?').get(subId)
    );
    res.json({ submission: updated, message: 'Grade saved successfully.' });
  })
);

module.exports = router;
