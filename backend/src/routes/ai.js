const express = require('express');
const { z } = require('zod');
const { env, isGeminiConfigured } = require('../config/env');
const { getDb, toPlainList, toPlain } = require('../db/database');
const { asyncHandler } = require('../middleware/errorHandler');
const { authenticate } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { computeGrade } = require('../utils/academic');
const {
  MISSING_DATA_MESSAGE,
  ROLE_LABELS,
  calculateAttendancePercentage,
  getAttendanceStatus,
  getAttendanceStatusLabel,
  classesNeededForTarget,
  classesCanMiss,
  checkPrivacyRestriction,
  buildSystemInstruction,
} = require('../utils/academicRules');

const router = express.Router();
router.use(authenticate);

// Supports both CampusSphere { message, history: [{ role, content }] }
// and alderbrook-college-portal { message, history: [{ sender, text }] } shapes.
const chatSchema = z.object({
  message: z.string().trim().min(1, 'Please enter a question for the Academic Assistant.').max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']).optional(),
        sender: z.enum(['user', 'assistant']).optional(),
        content: z.string().max(2000).optional(),
        text: z.string().max(2000).optional(),
      })
    )
    .max(12)
    .optional()
    .default([]),
});

function getAllActiveStudents() {
  const db = getDb();
  return toPlainList(
    db
      .prepare("SELECT id, full_name, reg_number, department_id FROM users WHERE role = 'student' AND is_active = 1")
      .all()
  );
}

// Build strictly role-scoped JSON context from live SQLite records so RBAC is never bypassed by AI prompts
function buildRoleScopedContext(user) {
  const db = getDb();
  const roleLabel = ROLE_LABELS[user.role] || user.role;

  const faqs = toPlainList(
    db.prepare('SELECT category, question, answer, last_updated FROM faq_entries ORDER BY id ASC').all()
  );

  if (user.role === 'student') {
    const attendance = toPlainList(
      db
        .prepare(
          `SELECT s.code, s.name, COUNT(a.id) AS total,
                  COALESCE(SUM(CASE WHEN a.status IN ('Present','Late') THEN 1 ELSE 0 END), 0) AS attended
           FROM subjects s
           LEFT JOIN attendance_records a ON a.subject_id = s.id AND a.student_id = ?
           WHERE s.course_id = ? AND s.semester = ?
           GROUP BY s.id
           ORDER BY s.code ASC`
        )
        .all(user.id, user.course_id, user.semester)
    ).map((r) => {
      const percentage = calculateAttendancePercentage(r.attended, r.total);
      const status = getAttendanceStatus(percentage);
      return {
        courseCode: r.code,
        courseTitle: r.name,
        attended: r.attended,
        total: r.total,
        percentage,
        status: getAttendanceStatusLabel(status),
        classesNeededFor75Percent: classesNeededForTarget(r.attended, r.total, 75),
        classesCanMissAbove75Percent: classesCanMiss(r.attended, r.total, 75),
      };
    });

    const assignments = toPlainList(
      db
        .prepare(
          `SELECT a.title, a.due_date, a.max_marks, s.code AS course_code,
                  COALESCE(sub.status, 'Pending') AS status,
                  sub.marks_obtained
           FROM assignments a
           JOIN subjects s ON a.subject_id = s.id
           LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
           WHERE s.course_id = ? AND s.semester = ?
           ORDER BY a.due_date ASC`
        )
        .all(user.id, user.course_id, user.semester)
    );

    const feeItems = toPlainList(
      db
        .prepare(
          `SELECT semester, fee_head, amount_due, amount_paid, due_date, status, receipt_ref
           FROM fee_records WHERE student_id = ? ORDER BY due_date ASC`
        )
        .all(user.id)
    );
    const totalDue = feeItems.reduce((sum, f) => sum + Number(f.amount_due || 0), 0);
    const totalPaid = feeItems.reduce((sum, f) => sum + Number(f.amount_paid || 0), 0);

    const results = toPlainList(
      db
        .prepare(
          `SELECT s.code AS course_code, e.title, e.exam_type, e.exam_date,
                  m.marks_obtained, e.max_marks
           FROM exams e
           JOIN subjects s ON e.subject_id = s.id
           LEFT JOIN exam_marks m ON m.exam_id = e.id AND m.student_id = ?
           WHERE s.course_id = ? AND s.semester = ?
           ORDER BY e.exam_date ASC`
        )
        .all(user.id, user.course_id, user.semester)
    ).map((r) => ({
      ...r,
      grade:
        r.marks_obtained !== null && r.marks_obtained !== undefined
          ? computeGrade(r.marks_obtained, r.max_marks).grade
          : 'Pending / Scheduled',
    }));

    const timetable = toPlainList(
      db
        .prepare(
          `SELECT t.day_of_week, t.start_time, t.end_time, t.room,
                  s.code AS subject_code, s.name AS subject_name, u.full_name AS faculty_name
           FROM timetable_slots t
           JOIN subjects s ON t.subject_id = s.id
           JOIN users u ON t.faculty_id = u.id
           WHERE t.course_id = ? AND t.semester = ?
           ORDER BY t.day_of_week, t.start_time`
        )
        .all(user.course_id, user.semester)
    );

    return {
      activeSession: {
        role: roleLabel,
        userName: user.full_name,
        regNumber: user.reg_number,
        course: user.course_name || null,
        semester: user.semester,
        scope: 'Own personal records only',
      },
      syntheticDataNotice: 'All fee amounts and MOCK-RCPT-* references are synthetic demo data. No real payments occur.',
      attendance,
      assignments,
      fees: {
        totalDue,
        totalPaid,
        balanceDue: Math.max(0, totalDue - totalPaid),
        items: feeItems,
      },
      examsAndResults: results,
      timetable,
      approvedFaqs: faqs,
    };
  }

  if (user.role === 'faculty') {
    const assignedSubjects = toPlainList(
      db.prepare('SELECT id, code, name, semester, credits FROM subjects WHERE faculty_id = ?').all(user.id)
    );
    const enrolledStudentAttendance = toPlainList(
      db
        .prepare(
          `SELECT u.reg_number, u.full_name, s.code AS subject_code,
                  COUNT(a.id) AS total,
                  COALESCE(SUM(CASE WHEN a.status IN ('Present','Late') THEN 1 ELSE 0 END), 0) AS attended
           FROM attendance_records a
           JOIN users u ON a.student_id = u.id
           JOIN subjects s ON a.subject_id = s.id
           WHERE s.faculty_id = ?
           GROUP BY u.id, s.id
           ORDER BY s.code ASC, u.reg_number ASC`
        )
        .all(user.id)
    ).map((r) => {
      const percentage = calculateAttendancePercentage(r.attended, r.total);
      return {
        ...r,
        percentage,
        status: getAttendanceStatusLabel(getAttendanceStatus(percentage)),
        classesNeededFor75Percent: classesNeededForTarget(r.attended, r.total, 75),
      };
    });

    const ungradedSubmissions = toPlain(
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM assignment_submissions sub
           JOIN assignments a ON sub.assignment_id = a.id
           JOIN subjects s ON a.subject_id = s.id
           WHERE s.faculty_id = ? AND sub.status != 'Graded'`
        )
        .get(user.id)
    ).cnt;

    return {
      activeSession: {
        role: roleLabel,
        userName: user.full_name,
        regNumber: user.reg_number,
        department: user.department_code || null,
        scope: 'Assigned subjects only; personal student fee ledgers are restricted.',
      },
      assignedSubjects,
      enrolledStudentAttendance,
      ungradedSubmissions,
      fees: 'Restricted for Faculty role',
      approvedFaqs: faqs,
    };
  }

  const isCoord = user.role === 'coordinator';
  const param = isCoord ? [user.department_id] : [];
  const counts = toPlain(
    db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM users WHERE role = 'student' AND is_active = 1 ${isCoord ? 'AND department_id = ?' : ''}) AS students,
          (SELECT COUNT(*) FROM users WHERE role = 'faculty' AND is_active = 1 ${isCoord ? 'AND department_id = ?' : ''}) AS faculty,
          (SELECT COUNT(*) FROM subjects ${isCoord ? 'WHERE department_id = ?' : ''}) AS subjects`
      )
      .get(...param, ...param, ...param)
  );

  const studentAttendance = toPlainList(
    db
      .prepare(
        `SELECT u.reg_number, u.full_name, s.code AS subject_code,
                COUNT(a.id) AS total,
                COALESCE(SUM(CASE WHEN a.status IN ('Present','Late') THEN 1 ELSE 0 END), 0) AS attended
         FROM attendance_records a
         JOIN users u ON a.student_id = u.id
         JOIN subjects s ON a.subject_id = s.id
         ${isCoord ? 'WHERE s.department_id = ?' : ''}
         GROUP BY u.id, s.id
         ORDER BY s.code ASC, u.reg_number ASC`
      )
      .all(...param)
  ).map((r) => {
    const percentage = calculateAttendancePercentage(r.attended, r.total);
    return {
      ...r,
      percentage,
      status: getAttendanceStatusLabel(getAttendanceStatus(percentage)),
      classesNeededFor75Percent: classesNeededForTarget(r.attended, r.total, 75),
    };
  });

  const feeSummary = isCoord
    ? 'Individual student fee ledgers are restricted for Department Coordinator role.'
    : toPlain(
        db
          .prepare(
            'SELECT COALESCE(SUM(amount_due), 0) AS total_due, COALESCE(SUM(amount_paid), 0) AS total_paid FROM fee_records'
          )
          .get()
      );

  return {
    activeSession: {
      role: roleLabel,
      userName: user.full_name,
      regNumber: user.reg_number,
      department: isCoord ? user.department_code : 'All Departments',
      scope: isCoord
        ? 'Department-wide academics, attendance & exams; personal fee ledgers restricted.'
        : 'Full institutional administration scope (synthetic demo data).',
    },
    counts,
    studentAttendance,
    feeSummary,
    approvedFaqs: faqs,
  };
}

function formatPreviewSummary(user, context) {
  const lines = [
    `Hi **${user.full_name}** — Gemini live AI is not yet connected because \`GEMINI_API_KEY\` is still a placeholder in \`backend/.env\`.`,
    '',
    '**Your role-scoped academic snapshot right now:**',
    `- **Session:** ${context.activeSession.role} (${context.activeSession.regNumber})`,
  ];

  if (user.role === 'student') {
    if (context.attendance.length) {
      lines.push('- **Attendance:**');
      for (const a of context.attendance) {
        const note =
          a.percentage < 75
            ? ` — needs +${a.classesNeededFor75Percent} consecutive class(es) for 75%`
            : ` — can miss up to ${a.classesCanMissAbove75Percent}`;
        lines.push(`  - ${a.courseCode}: ${a.percentage}% (${a.attended}/${a.total})${note}`);
      }
    }
    lines.push(
      `- **Demo Fees:** Paid ₹${context.fees.totalPaid.toLocaleString('en-IN')} of ₹${context.fees.totalDue.toLocaleString('en-IN')} (Balance: ₹${context.fees.balanceDue.toLocaleString('en-IN')}) — *synthetic sample data*`
    );
  } else if (user.role === 'faculty') {
    lines.push(
      `- **Assigned Subjects:** ${context.assignedSubjects.map((s) => s.code).join(', ') || 'None'}`
    );
    lines.push(`- **Ungraded Submissions:** ${context.ungradedSubmissions}`);
  } else {
    lines.push(
      `- **Totals in Scope:** ${context.counts.students} students, ${context.counts.faculty} faculty, ${context.counts.subjects} subjects`
    );
  }

  return lines.join('\n');
}

router.get('/status', (_req, res) => {
  res.json({
    configured: isGeminiConfigured(),
    model: env.geminiModel,
  });
});

// Shared handler for both POST /api/ai/chat and POST /api/assistant
const handleAssistantChat = asyncHandler(async (req, res) => {
  const { message, history } = req.body;
  const user = req.user; // Always derived from verified JWT cookie/Bearer token (never req.body.role)
  const roleLabel = ROLE_LABELS[user.role] || user.role;
  const allStudents = getAllActiveStudents();

  // 1. Defense-in-depth RBAC privacy guard BEFORE calling Gemini
  const privacyCheck = checkPrivacyRestriction(message, user, allStudents);
  if (privacyCheck.blocked && privacyCheck.reason) {
    return res.json({
      configured: isGeminiConfigured(),
      model: env.geminiModel,
      source: 'privacy-guard',
      groundingNote: `Role restriction enforced · ${roleLabel} session`,
      reply: privacyCheck.reason,
    });
  }

  const scopedContext = buildRoleScopedContext(user);

  // 2. Graceful preview mode when GEMINI_API_KEY is still the placeholder
  if (!isGeminiConfigured()) {
    return res.json({
      configured: false,
      model: env.geminiModel,
      source: 'preview-mode',
      groundingNote: `Preview snapshot · ${roleLabel} session (configure GEMINI_API_KEY in backend/.env)`,
      reply: formatPreviewSummary(user, scopedContext),
    });
  }

  // 3. Sanitize conversation history (last 6 messages, strip any blocked entries)
  const safeHistory = history
    .slice(-6)
    .map((h) => ({
      role: h.role || h.sender || 'user',
      text: String(h.content || h.text || '').trim().slice(0, 1200),
    }))
    .filter((h) => h.text && !checkPrivacyRestriction(h.text, user, allStudents).blocked);

  const contents = [
    ...safeHistory.map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];

  const systemInstruction = buildSystemInstruction(user, scopedContext);

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 700,
        },
      }),
    });
  } catch (err) {
    console.error('[assistant-api] network error:', err.message);
    return res.status(502).json({
      error:
        'The AI Academic Assistant could not reach Gemini right now. Please verify internet access and GEMINI_API_KEY in backend/.env.',
    });
  }

  if (!response.ok) {
    const rawBody = await response.text().catch(() => '');
    console.error('[assistant-api]', response.status, rawBody.slice(0, 300));
    if (response.status === 429 || /RESOURCE_EXHAUSTED/i.test(rawBody)) {
      return res.status(429).json({
        error: 'The AI Academic Assistant has reached its current usage limit. Please wait a moment and try again.',
      });
    }
    if (response.status === 400 || response.status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawBody)) {
      return res.status(response.status).json({
        error: 'Unable to authenticate with the Gemini API. Please check GEMINI_API_KEY in backend/.env.',
      });
    }
    return res.status(502).json({
      error: 'The AI Academic Assistant could not respond right now. Please try again shortly.',
    });
  }

  const payload = await response.json();
  const reply =
    payload?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim() ||
    MISSING_DATA_MESSAGE;

  res.json({
    configured: true,
    model: env.geminiModel,
    source: 'model',
    groundingNote: `Grounded in approved ${roleLabel} SQLite records`,
    reply,
  });
});

router.post('/chat', validateBody(chatSchema), handleAssistantChat);
router.post('/', validateBody(chatSchema), handleAssistantChat);

module.exports = router;
