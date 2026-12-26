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

function matchApprovedFaq(message, faqs = []) {
  const q = String(message || '').toLowerCase();
  const keywordMap = {
    Attendance: ['attendance', '75', 'condonation', 'percentage', 'absent', 'late', 'shortage', 'minimum', 'policy', 'eligible'],
    'Fees & Receipts': ['fee', 'fees', 'tuition', 'lab', 'exam fee', 'receipt', 'mock-rcpt', 'payment', 'partial', 'installment', 'balance'],
    Timetable: ['timetable', 'schedule', 'class', 'room', 'slot', 'block', 'turing', 'shannon', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'week'],
    Assignments: ['assignment', 'assignments', 'submit', 'submission', 'deadline', 'due', 'upload', 'pending', 'brief'],
    'Exams & Results': ['exam', 'exams', 'result', 'results', 'marks', 'grade', 'sgpa', 'internal', 'verification', 'november', 'date'],
  };

  let best = null;
  let bestScore = 0;

  for (const faq of faqs) {
    const words = keywordMap[faq.category] || [];
    let score = 0;
    for (const w of words) {
      if (q.includes(w)) score += w.includes(' ') ? 3 : 2;
    }
    const qTokens = `${faq.question} ${faq.category}`.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 4);
    for (const tok of qTokens) {
      if (q.includes(tok)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = faq;
    }
  }

  return bestScore >= 2 ? best : null;
}

function formatRuleBasedDemoReply(message, user, context, { reason = 'unconfigured' } = {}) {
  const q = String(message || '').toLowerCase();
  const matchedFaq = matchApprovedFaq(message, context.approvedFaqs || []);
  const headerNote =
    reason === 'api-error'
      ? '*(Gemini AI is currently unavailable — serving a live rule-based fallback grounded in approved SQLite FAQs & role-scoped records)*'
      : '*(GEMINI_API_KEY is not configured — serving a rule-based demo response grounded in approved SQLite FAQs & role-scoped records)*';

  const sections = [
    `**Rule-Based Demo Assistant** ${headerNote}`,
  ];

  // Role-scoped live data snippets matching the question intent
  if (user.role === 'student') {
    if (/attendance|75|shortage|miss|need|class|eligible|condonation/.test(q) || !matchedFaq) {
      if (context.attendance.length) {
        sections.push('', '**Your Attendance Summary** *(Formula: (Attended / Total) × 100)*:');
        for (const a of context.attendance) {
          const note =
            a.percentage < 75
              ? ` — **needs +${a.classesNeededFor75Percent} consecutive class(es)** to reach 75%`
              : ` — eligible (can miss up to ${a.classesCanMissAbove75Percent})`;
          sections.push(`- **${a.courseCode}** (${a.courseTitle}): ${a.percentage}% (${a.attended}/${a.total})${note}`);
        }
      }
    }
    if (/assignment|homework|due|deadline|submit|pending/.test(q)) {
      const pending = context.assignments.filter((a) => a.status === 'Pending');
      sections.push('', `**Your Assignments** (${pending.length} pending of ${context.assignments.length}):`);
      for (const a of context.assignments) {
        const markStr = a.marks_obtained !== null && a.marks_obtained !== undefined ? ` · Marks: ${a.marks_obtained}/${a.max_marks}` : '';
        sections.push(`- **${a.course_code}** — ${a.title} (*${a.status}*, due ${a.due_date}${markStr})`);
      }
    }
    if (/fee|tuition|lab|receipt|balance|pay|due/.test(q)) {
      sections.push(
        '',
        `**Your Fee Summary** *(Synthetic demo data — no real payments)*:`,
        `- Paid: **₹${context.fees.totalPaid.toLocaleString('en-IN')}** of ₹${context.fees.totalDue.toLocaleString('en-IN')}`,
        `- Remaining Balance: **₹${context.fees.balanceDue.toLocaleString('en-IN')}**`
      );
      for (const item of context.fees.items) {
        sections.push(`- ${item.fee_head}: ₹${item.amount_paid}/₹${item.amount_due} (*${item.status}*${item.receipt_ref ? `, ref \`${item.receipt_ref}\`` : ''})`);
      }
    }
    if (/exam|result|mark|grade|sgpa|score/.test(q)) {
      sections.push('', '**Your Exams & Results:**');
      for (const r of context.examsAndResults) {
        const val =
          r.marks_obtained !== null && r.marks_obtained !== undefined
            ? `${r.marks_obtained}/${r.max_marks} (${r.grade})`
            : `Scheduled on ${r.exam_date}`;
        sections.push(`- **${r.course_code}** — ${r.title}: ${val}`);
      }
    }
    if (/timetable|schedule|room|block|lecture|slot/.test(q) && context.timetable.length) {
      sections.push('', '**Your Weekly Timetable Highlights:**');
      for (const slot of context.timetable.slice(0, 6)) {
        sections.push(`- ${slot.day_of_week} ${slot.start_time}–${slot.end_time}: **${slot.subject_code}** (${slot.room})`);
      }
    }
  } else if (user.role === 'faculty') {
    sections.push(
      '',
      '**Your Faculty Scope:**',
      `- Assigned Subjects: **${context.assignedSubjects.map((s) => `${s.code} (${s.name})`).join(', ') || 'None'}**`,
      `- Submissions Awaiting Grading: **${context.ungradedSubmissions}**`
    );
    const atRisk = context.enrolledStudentAttendance.filter((r) => r.percentage < 75);
    if (atRisk.length) {
      sections.push('- **Students Below 75% in Your Subjects:**');
      for (const r of atRisk) {
        sections.push(`  - ${r.full_name} (\`${r.reg_number}\`) in ${r.subject_code}: ${r.percentage}% (needs +${r.classesNeededFor75Percent})`);
      }
    }
  } else {
    const records = context.studentAttendance || [];
    const totalAttended = records.reduce((acc, r) => acc + Number(r.attended || 0), 0);
    const totalClasses = records.reduce((acc, r) => acc + Number(r.total || 0), 0);
    const overallPct = calculateAttendancePercentage(totalAttended, totalClasses);

    // Subject-wise aggregation from SQLite attendance records
    const bySubjectMap = new Map();
    for (const r of records) {
      const entry = bySubjectMap.get(r.subject_code) || { code: r.subject_code, attended: 0, total: 0 };
      entry.attended += Number(r.attended || 0);
      entry.total += Number(r.total || 0);
      bySubjectMap.set(r.subject_code, entry);
    }
    const bySubject = [...bySubjectMap.values()].map((s) => ({
      ...s,
      percentage: calculateAttendancePercentage(s.attended, s.total),
    }));

    const atRisk = records.filter((r) => r.percentage < 75);
    const eligibleCount = records.filter((r) => r.percentage >= 75).length;

    sections.push(
      '',
      `**${context.activeSession.role} Metrics (${context.activeSession.department}):**`,
      `- Students: **${context.counts.students}** · Faculty: **${context.counts.faculty}** · Subjects: **${context.counts.subjects}**`,
      `- Overall Attendance: **${overallPct}%** (${totalAttended}/${totalClasses} classes marked) — Formula: *(Attended / Total) × 100*`,
      `- Student-Subject Pairs: **${eligibleCount} eligible (≥75%)** · **${atRisk.length} below 75%**`
    );

    if (bySubject.length) {
      sections.push('', '**Subject-wise Attendance Breakdown:**');
      for (const s of bySubject) {
        sections.push(`- **${s.code}:** ${s.percentage}% (${s.attended}/${s.total})`);
      }
    }

    if (atRisk.length) {
      sections.push('', '**At-Risk (<75%) Student Alerts:**');
      for (const r of atRisk) {
        sections.push(
          `- ${r.full_name} (\`${r.reg_number}\`) in **${r.subject_code}**: ${r.percentage}% (${r.attended}/${r.total}) — needs **+${r.classesNeededFor75Percent}** consecutive class(es) for 75%`
        );
      }
    } else if (records.length) {
      sections.push('', '- All students in scope are currently at or above 75% attendance.');
    }

    if (user.role === 'admin' && context.feeSummary && typeof context.feeSummary === 'object') {
      sections.push(
        '',
        `- **Demo Fee Collection:** ₹${Number(context.feeSummary.total_paid).toLocaleString('en-IN')} / ₹${Number(context.feeSummary.total_due).toLocaleString('en-IN')} *(synthetic sample data)*`
      );
    }
  }

  // Always include the matched approved FAQ (or list all 5 FAQ categories when no specific match)
  if (matchedFaq) {
    sections.push('', `**Approved Policy FAQ — ${matchedFaq.category}:**`, `*${matchedFaq.question}*`, matchedFaq.answer);
  } else if ((context.approvedFaqs || []).length) {
    sections.push('', '**Available Approved FAQ Topics (ask about any of these):**');
    for (const faq of context.approvedFaqs) {
      sections.push(`- **${faq.category}:** ${faq.question}`);
    }
  }

  return sections.join('\n');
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

  // 2. Clearly labelled rule-based demo assistant using the 5 approved FAQs when GEMINI_API_KEY is not configured
  if (!isGeminiConfigured()) {
    return res.json({
      configured: false,
      model: env.geminiModel,
      mode: 'faq-fallback',
      source: 'faq-fallback',
      groundingNote: `Rule-based FAQ fallback (mode: faq-fallback) · Grounded in approved SQLite FAQs & ${roleLabel} records`,
      reply: formatRuleBasedDemoReply(message, user, scopedContext, { reason: 'unconfigured' }),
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

  try {
    const response = await fetch(endpoint, {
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

    if (!response.ok) {
      const rawBody = await response.text().catch(() => '');
      console.error(
        `[assistant-api] Gemini returned HTTP ${response.status} — falling back to faq-fallback:`,
        rawBody.slice(0, 300)
      );
      return res.json({
        configured: false,
        model: env.geminiModel,
        mode: 'faq-fallback',
        source: 'faq-fallback',
        groundingNote: `Rule-based FAQ fallback (mode: faq-fallback) · Gemini unavailable (HTTP ${response.status}) — grounded in approved SQLite records`,
        reply: formatRuleBasedDemoReply(message, user, scopedContext, { reason: 'api-error' }),
      });
    }

    const payload = await response.json();
    const reply =
      payload?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim() ||
      '';

    if (!reply) {
      console.error('[assistant-api] Gemini returned empty reply — falling back to faq-fallback');
      return res.json({
        configured: false,
        model: env.geminiModel,
        mode: 'faq-fallback',
        source: 'faq-fallback',
        groundingNote: `Rule-based FAQ fallback (mode: faq-fallback) · Grounded in approved SQLite FAQs & ${roleLabel} records`,
        reply: formatRuleBasedDemoReply(message, user, scopedContext, { reason: 'api-error' }),
      });
    }

    return res.json({
      configured: true,
      model: env.geminiModel,
      mode: 'gemini-live',
      source: 'model',
      groundingNote: `Grounded in approved ${roleLabel} SQLite records`,
      reply,
    });
  } catch (err) {
    console.error('[assistant-api] Gemini call failed — falling back to faq-fallback:', err.message);
    return res.json({
      configured: false,
      model: env.geminiModel,
      mode: 'faq-fallback',
      source: 'faq-fallback',
      groundingNote: `Rule-based FAQ fallback (mode: faq-fallback) · Gemini unavailable — grounded in approved SQLite FAQs & ${roleLabel} records`,
      reply: formatRuleBasedDemoReply(message, user, scopedContext, { reason: 'api-error' }),
    });
  }
});

router.post('/chat', validateBody(chatSchema), handleAssistantChat);
router.post('/', validateBody(chatSchema), handleAssistantChat);

module.exports = router;
