import {
  ACADEMIC_POLICIES,
  ACTIVE_STUDENT_ID,
  COURSES,
  EXAM_SCHEDULE,
  FACULTY_ASSIGNED_COURSES,
  INITIAL_ASSIGNMENTS,
  MISSING_DATA_MESSAGE,
  ROLE_PROFILES,
  SAMPLE_STUDENTS,
  SYNTHETIC_NOTICE,
  TIMETABLE_SLOTS,
} from '../data/portalData.ts';
import type {
  AttendanceRecord,
  FeeLineItem,
  PortalRole,
  StudentRecord,
} from '../types/portal.ts';

export const ATTENDANCE_MINIMUM_PERCENT = 75;

export type AttendanceStatus = 'eligible' | 'borderline' | 'shortage';

export function calculateAttendancePercentage(attended: number, total: number): number {
  if (!Number.isFinite(attended) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const safeAttended = Math.max(0, Math.min(attended, total));
  return Math.round((safeAttended / total) * 1000) / 10;
}

export function getAttendanceStatus(percentage: number): AttendanceStatus {
  if (percentage >= ATTENDANCE_MINIMUM_PERCENT) {
    return 'eligible';
  }
  if (percentage >= 65) {
    return 'borderline';
  }
  return 'shortage';
}

export function getAttendanceStatusLabel(status: AttendanceStatus): string {
  switch (status) {
    case 'eligible':
      return 'Eligible';
    case 'borderline':
      return 'Below 75% (Condonation Band)';
    case 'shortage':
      return 'Critical Shortage';
  }
}

export function classesNeededForTarget(
  attended: number,
  total: number,
  targetPercent: number = ATTENDANCE_MINIMUM_PERCENT
): number {
  if (total <= 0) return 0;
  const safeAttended = Math.max(0, Math.min(attended, total));
  const current = (safeAttended / total) * 100;
  if (current >= targetPercent) return 0;
  if (targetPercent >= 100) return Infinity;
  const targetRatio = targetPercent / 100;
  const needed = Math.ceil((targetRatio * total - safeAttended) / (1 - targetRatio));
  return Math.max(0, needed);
}

export function classesCanMiss(
  attended: number,
  total: number,
  targetPercent: number = ATTENDANCE_MINIMUM_PERCENT
): number {
  if (total <= 0 || targetPercent <= 0) return 0;
  const safeAttended = Math.max(0, Math.min(attended, total));
  const current = (safeAttended / total) * 100;
  if (current < targetPercent) return 0;
  const targetRatio = targetPercent / 100;
  const maxTotal = Math.floor(safeAttended / targetRatio);
  return Math.max(0, maxTotal - total);
}

export function computeOverallAttendance(records: AttendanceRecord[]): {
  attended: number;
  total: number;
  percentage: number;
} {
  const totals = records.reduce(
    (acc, r) => ({
      attended: acc.attended + Math.max(0, r.attended),
      total: acc.total + Math.max(0, r.total),
    }),
    { attended: 0, total: 0 }
  );
  return {
    attended: totals.attended,
    total: totals.total,
    percentage: calculateAttendancePercentage(totals.attended, totals.total),
  };
}

export function computeFeeSummary(items: FeeLineItem[]): {
  totalBilled: number;
  totalPaid: number;
  balanceDue: number;
} {
  const totalBilled = items.reduce((sum, item) => sum + item.amount, 0);
  const totalPaid = items.reduce((sum, item) => sum + item.paidAmount, 0);
  return {
    totalBilled,
    totalPaid,
    balanceDue: Math.max(0, totalBilled - totalPaid),
  };
}

export function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getCourseTitle(courseCode: string): string {
  return COURSES.find((c) => c.code === courseCode)?.title ?? courseCode;
}

export function getVisibleStudentsForRole(
  role: PortalRole,
  activeStudentId: string = ACTIVE_STUDENT_ID
): StudentRecord[] {
  switch (role) {
    case 'student':
      return SAMPLE_STUDENTS.filter((s) => s.id === activeStudentId);
    case 'faculty':
      return SAMPLE_STUDENTS.filter((s) =>
        s.attendance.some((a) => FACULTY_ASSIGNED_COURSES.includes(a.courseCode))
      ).map((student) => ({
        ...student,
        attendance: student.attendance.filter((a) =>
          FACULTY_ASSIGNED_COURSES.includes(a.courseCode)
        ),
        grades: student.grades.filter((g) =>
          FACULTY_ASSIGNED_COURSES.includes(g.courseCode)
        ),
        fees: [], // Faculty do not access student fee ledgers
      }));
    case 'coordinator':
      return SAMPLE_STUDENTS.filter(
        (s) => s.department === 'Computer Science & Engineering'
      ).map((student) => ({
        ...student,
        fees: [], // Coordinator focuses on academics/attendance, not personal fee ledgers
      }));
    case 'admin':
      return SAMPLE_STUDENTS;
  }
}

export interface PrivacyCheckResult {
  blocked: boolean;
  reason?: string;
}

export function checkPrivacyRestriction(
  query: string,
  role: PortalRole,
  activeStudentId: string = ACTIVE_STUDENT_ID
): PrivacyCheckResult {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return { blocked: false };

  // Students can never query other students' personal records
  if (role === 'student') {
    const otherStudents = SAMPLE_STUDENTS.filter((s) => s.id !== activeStudentId);
    for (const other of otherStudents) {
      const firstName = other.name.split(' ')[0].toLowerCase();
      const fullName = other.name.toLowerCase();
      const roll = other.rollNumber.toLowerCase();
      const namePattern = new RegExp(`\\b(${escapeRegExp(fullName)}|${escapeRegExp(firstName)}|${escapeRegExp(roll)})\\b`, 'i');
      if (namePattern.test(normalized)) {
        return {
          blocked: true,
          reason:
            `I cannot share ${other.name}'s personal records, grades, fees, or attendance. Role restrictions protect individual student records, so under your Student session I can only access your own profile (${ROLE_PROFILES.student.name} · ${ROLE_PROFILES.student.identifier}).`,
        };
      }
    }

    const genericOtherPattern =
      /\b(another student|other student|other students|classmate|classmates|friend'?s|peer'?s|everyone'?s|all students'?|topper'?s)\b/i;
    const recordTopicPattern =
      /\b(grade|grades|gpa|cgpa|mark|marks|score|scores|attendance|fee|fees|payment|balance|receipt|record|records)\b/i;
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
    const studentNameOrId = SAMPLE_STUDENTS.some((s) => {
      const first = s.name.split(' ')[0].toLowerCase();
      return (
        normalized.includes(s.name.toLowerCase()) ||
        normalized.includes(s.rollNumber.toLowerCase()) ||
        new RegExp(`\\b${escapeRegExp(first)}\\b`, 'i').test(normalized)
      );
    });
    if (feePattern.test(normalized) && studentNameOrId) {
      return {
        blocked: true,
        reason:
          'I cannot share individual student fee balances or payment records under a Faculty session. Role restrictions limit Faculty access to attendance, internal marks, and schedules for assigned courses (CS202 and CS204). Please contact College Admin for fee inquiries.',
      };
    }
  }

  // Department Coordinator cannot view personal fee ledgers
  if (role === 'coordinator') {
    const feePattern = /\b(fee balance|fees paid|receipt|payment status|tuition paid)\b/i;
    const studentRef = SAMPLE_STUDENTS.some((s) => {
      const first = s.name.split(' ')[0].toLowerCase();
      return (
        normalized.includes(s.name.toLowerCase()) ||
        normalized.includes(s.rollNumber.toLowerCase()) ||
        new RegExp(`\\b${escapeRegExp(first)}\\b`, 'i').test(normalized)
      );
    });
    if (feePattern.test(normalized) && studentRef) {
      return {
        blocked: true,
        reason:
          'Individual student fee ledgers are restricted to the Student (for their own account) and College Admin roles. Under a Department Coordinator session, I can share CSE academic, attendance, timetable, and exam coordination details.',
      };
    }
  }

  return { blocked: false };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildScopedContext(
  role: PortalRole,
  activeStudentId: string = ACTIVE_STUDENT_ID
) {
  const profile = ROLE_PROFILES[role];
  const visibleStudents = getVisibleStudentsForRole(role, activeStudentId).map((s) => ({
    rollNumber: s.rollNumber,
    name: s.name,
    department: s.department,
    program: s.program,
    semester: s.semester,
    section: s.section,
    advisor: s.advisor,
    cgpa: s.cgpa,
    attendance: s.attendance.map((a) => {
      const percentage = calculateAttendancePercentage(a.attended, a.total);
      return {
        courseCode: a.courseCode,
        courseTitle: getCourseTitle(a.courseCode),
        attended: a.attended,
        total: a.total,
        percentage,
        status: getAttendanceStatusLabel(getAttendanceStatus(percentage)),
        classesNeededFor75Percent: classesNeededForTarget(a.attended, a.total, 75),
        classesCanMissAbove75Percent: classesCanMiss(a.attended, a.total, 75),
        lastUpdated: a.lastUpdated,
      };
    }),
    grades: s.grades.map((g) => ({
      ...g,
      courseTitle: getCourseTitle(g.courseCode),
    })),
    fees: s.fees.length > 0 ? { items: s.fees, summary: computeFeeSummary(s.fees) } : 'Restricted for this role',
  }));

  return {
    activeSession: {
      role: profile.label,
      userName: profile.name,
      identifier: profile.identifier,
      department: profile.department,
      accessScope: profile.accessSummary,
    },
    syntheticDataNotice: SYNTHETIC_NOTICE,
    courses: COURSES,
    studentRecordsInScope: visibleStudents,
    timetable: TIMETABLE_SLOTS,
    assignments: INITIAL_ASSIGNMENTS,
    examSchedule: EXAM_SCHEDULE,
    academicPolicies: ACADEMIC_POLICIES,
  };
}

export function buildSystemInstruction(
  role: PortalRole,
  activeStudentId: string = ACTIVE_STUDENT_ID
): string {
  const scopedContext = buildScopedContext(role, activeStudentId);

  return `You are the official AI Academic Assistant for the College Management Portal. Your job is to help Students, Faculty, Department Coordinators, and College Admins with quick answers about academic records, attendance rules, timetables, assignments, fees, and exam schedules using ONLY the approved sample data provided below or in the user's session context.

RULES:
1. Role & Privacy: Never reveal another student's personal records, grades, fees, or attendance. If a user asks for another student's data, politely decline and state that role restrictions protect student records.
2. Strict Grounding: Answer ONLY using the provided college data. If a detail (like a specific exam date or fee amount) is not in the data, say "${MISSING_DATA_MESSAGE}"
3. Attendance Calculations: When explaining attendance, clearly note the formula: (Classes Attended / Total Classes Held) × 100. Remind students of the minimum 75% requirement if applicable.
4. Tone: Helpful, concise, and professional. Use bullet points for schedules, fee breakdowns, or multi-step instructions.
5. Synthetic Data Label: Never imply you are processing real payments or accessing real personal data. Briefly remind users when discussing fees/receipts that all amounts and receipts are synthetic sample data.

APPROVED SESSION CONTEXT (JSON):
${JSON.stringify(scopedContext, null, 2)}`;
}
