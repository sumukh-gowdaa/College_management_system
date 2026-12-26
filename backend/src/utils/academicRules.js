const ATTENDANCE_MINIMUM_PERCENT = 75;
const MISSING_DATA_MESSAGE =
  "I couldn't find that information in the current college records. Please contact your Department Coordinator or Admin for confirmation.";

const ROLE_LABELS = {
  admin: 'Admin',
  coordinator: 'Department Coordinator',
  faculty: 'Faculty',
  student: 'Student',
};

function calculateAttendancePercentage(attended, total) {
  if (!Number.isFinite(attended) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const safeAttended = Math.max(0, Math.min(attended, total));
  return Math.round((safeAttended / total) * 1000) / 10;
}

function getAttendanceStatus(percentage) {
  if (percentage >= ATTENDANCE_MINIMUM_PERCENT) return 'eligible';
  if (percentage >= 65) return 'borderline';
  return 'shortage';
}

function getAttendanceStatusLabel(status) {
  switch (status) {
    case 'eligible':
      return 'Eligible';
    case 'borderline':
      return 'Below 75% (Condonation Band)';
    case 'shortage':
      return 'Critical Shortage';
    default:
      return 'No Data';
  }
}

function classesNeededForTarget(attended, total, targetPercent = ATTENDANCE_MINIMUM_PERCENT) {
  if (!Number.isFinite(total) || total <= 0) return 0;
  const safeAttended = Math.max(0, Math.min(attended, total));
  const current = (safeAttended / total) * 100;
  if (current >= targetPercent) return 0;
  if (targetPercent >= 100) return Number.POSITIVE_INFINITY;
  const targetRatio = targetPercent / 100;
  return Math.max(0, Math.ceil((targetRatio * total - safeAttended) / (1 - targetRatio)));
}

function classesCanMiss(attended, total, targetPercent = ATTENDANCE_MINIMUM_PERCENT) {
  if (!Number.isFinite(total) || total <= 0 || targetPercent <= 0) return 0;
  const safeAttended = Math.max(0, Math.min(attended, total));
  const current = (safeAttended / total) * 100;
  if (current < targetPercent) return 0;
  const targetRatio = targetPercent / 100;
  return Math.max(0, Math.floor(safeAttended / targetRatio) - total);
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Defense-in-depth privacy guard ported from alderbrook-college-portal/academicRules.ts
 * and adapted to dynamically inspect real SQLite student records.
 */
function checkPrivacyRestriction(query, user, allStudents = []) {
  const normalized = String(query || '').trim().toLowerCase();
  if (!normalized || !user) return { blocked: false };

  const role = user.role;

  // Students can never query another student's personal records
  if (role === 'student') {
    const otherStudents = allStudents.filter((s) => Number(s.id) !== Number(user.id));
    for (const other of otherStudents) {
      const firstName = String(other.full_name || '').split(' ')[0].toLowerCase();
      const fullName = String(other.full_name || '').toLowerCase();
      const reg = String(other.reg_number || '').toLowerCase();
      const tokens = [fullName, firstName, reg].filter((t) => t && t.length >= 2);
      if (tokens.length === 0) continue;

      const namePattern = new RegExp(`\\b(${tokens.map(escapeRegExp).join('|')})\\b`, 'i');
      if (namePattern.test(normalized)) {
        return {
          blocked: true,
          reason: `I cannot share ${other.full_name}'s personal records, grades, fees, or attendance. Role restrictions protect individual student records, so under your Student session I can only access your own profile (${user.full_name} · ${user.reg_number}).`,
        };
      }
    }

    const genericOtherPattern =
      /\b(another student|other student|other students|classmate|classmates|friend'?s|peer'?s|everyone'?s|all students|whole class|topper'?s)\b/i;
    const recordTopicPattern =
      /\b(grade|grades|gpa|cgpa|sgpa|mark|marks|score|scores|attendance|fee|fees|payment|balance|receipt|record|records|list|report)\b/i;
    if (genericOtherPattern.test(normalized) && recordTopicPattern.test(normalized)) {
      return {
        blocked: true,
        reason:
          "I cannot reveal another student's personal records, grades, fees, or attendance. Role restrictions protect student records, so I can only provide information from your own Student session.",
      };
    }
  }

  // Faculty cannot view personal fee ledgers
  if (role === 'faculty') {
    const feePattern = /\b(fee|fees|balance|payment|receipt|tuition owed|dues)\b/i;
    const referencesStudent = allStudents.some((s) => {
      const first = String(s.full_name || '').split(' ')[0].toLowerCase();
      const full = String(s.full_name || '').toLowerCase();
      const reg = String(s.reg_number || '').toLowerCase();
      return (
        (full && normalized.includes(full)) ||
        (reg && normalized.includes(reg)) ||
        (first.length >= 2 && new RegExp(`\\b${escapeRegExp(first)}\\b`, 'i').test(normalized))
      );
    });
    if (feePattern.test(normalized) && referencesStudent) {
      return {
        blocked: true,
        reason:
          'I cannot share individual student fee balances or payment records under a Faculty session. Role restrictions limit Faculty access to attendance, assignments, internal marks, and schedules for assigned subjects. Please contact College Admin for fee inquiries.',
      };
    }
    if (/\b(student fee|all fees|fee ledger|fee balance|tuition paid)\b/i.test(normalized)) {
      return {
        blocked: true,
        reason:
          'Individual student fee ledgers are restricted to the Student (for their own account) and Admin roles. Under your Faculty session, I can assist with your assigned subjects, attendance, assignments, and exams.',
      };
    }
  }

  // Department Coordinator cannot view individual student personal fee ledgers
  if (role === 'coordinator') {
    const feePattern = /\b(fee balance|fees paid|receipt|payment status|tuition paid|fee ledger)\b/i;
    const referencesStudent = allStudents.some((s) => {
      const first = String(s.full_name || '').split(' ')[0].toLowerCase();
      const full = String(s.full_name || '').toLowerCase();
      const reg = String(s.reg_number || '').toLowerCase();
      return (
        (full && normalized.includes(full)) ||
        (reg && normalized.includes(reg)) ||
        (first.length >= 2 && new RegExp(`\\b${escapeRegExp(first)}\\b`, 'i').test(normalized))
      );
    });
    if (feePattern.test(normalized) && referencesStudent) {
      return {
        blocked: true,
        reason:
          'Individual student fee ledgers are restricted to the Student (for their own account) and Admin roles. Under a Department Coordinator session, I can share department academic, attendance, timetable, and exam coordination details.',
      };
    }
  }

  return { blocked: false };
}

function buildSystemInstruction(user, scopedContext) {
  return `You are the official AI Academic Assistant for CampusSphere (Vanguard Institute of Technology synthetic demo dataset). Your job is to help Students, Faculty, Department Coordinators, and College Admins with quick answers about academic records, attendance rules, timetables, assignments, fees, and exam schedules using ONLY the approved session context provided below.

RULES:
1. Role & Privacy: Never reveal another student's personal records, grades, fees, or attendance. If a user asks for another student's data or restricted fee records, politely decline and state that role restrictions protect student records.
2. Strict Grounding: Answer ONLY using the provided college data. If a detail (like a specific exam date or fee amount) is not in the data, say "${MISSING_DATA_MESSAGE}"
3. Attendance Calculations: When explaining attendance, clearly note the formula: (Classes Attended / Total Classes Held) × 100. Remind students of the minimum 75% requirement if applicable, and cite exact recovery/margin counts from the context.
4. Tone: Helpful, concise, and professional. Use bullet points for schedules, fee breakdowns, or multi-step instructions.
5. Synthetic Data Label: Never imply you are processing real payments or accessing real personal data. Briefly remind users when discussing fees/receipts that all amounts and receipts (MOCK-RCPT-*) are synthetic sample data.

ACTIVE ROLE: ${ROLE_LABELS[user.role] || user.role}

APPROVED SESSION CONTEXT (JSON):
${JSON.stringify(scopedContext, null, 2)}`;
}

module.exports = {
  ATTENDANCE_MINIMUM_PERCENT,
  MISSING_DATA_MESSAGE,
  ROLE_LABELS,
  calculateAttendancePercentage,
  getAttendanceStatus,
  getAttendanceStatusLabel,
  classesNeededForTarget,
  classesCanMiss,
  checkPrivacyRestriction,
  buildSystemInstruction,
};
