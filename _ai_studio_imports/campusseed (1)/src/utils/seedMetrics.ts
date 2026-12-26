import type { SeedDataset, AttendanceRecord, FeeRecord, ExamResult } from '../types/seed';

export interface AttendanceSummaryRow {
  studentId: string;
  studentName: string;
  registrationNumber: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  totalClasses: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  attendedCount: number;
  percentage: number;
  eligible: boolean;
}

export interface StudentOverallAttendance {
  studentId: string;
  studentName: string;
  registrationNumber: string;
  departmentCode: string;
  totalClasses: number;
  attendedCount: number;
  absentCount: number;
  percentage: number;
  eligible: boolean;
}

export interface FeeTotalsSummary {
  totalDue: number;
  totalPaid: number;
  totalBalance: number;
  paidCount: number;
  partialCount: number;
  pendingCount: number;
  collectionRate: number;
}

export interface StudentResultSummary {
  studentId: string;
  studentName: string;
  registrationNumber: string;
  departmentCode: string;
  totalObtained: number;
  totalMax: number;
  percentage: number;
  avgGradePoint: number;
  subjectsCount: number;
}

export interface IntegrityCheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

export interface DatasetValidationReport {
  allPassed: boolean;
  errorCount: number;
  errors: string[];
  checks: IntegrityCheckResult[];
}

export function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function calculateAttendancePercentage(records: AttendanceRecord[]): {
  totalClasses: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  attendedCount: number;
  percentage: number;
  eligible: boolean;
} {
  const totalClasses = records.length;
  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;

  for (const rec of records) {
    if (rec.status === 'Present') presentCount += 1;
    else if (rec.status === 'Late') lateCount += 1;
    else absentCount += 1;
  }

  const attendedCount = presentCount + lateCount;
  const percentage = totalClasses === 0 ? 0 : roundOneDecimal((attendedCount / totalClasses) * 100);

  return {
    totalClasses,
    presentCount,
    lateCount,
    absentCount,
    attendedCount,
    percentage,
    eligible: percentage >= 75,
  };
}

export function computeAttendanceByStudentSubject(data: SeedDataset): AttendanceSummaryRow[] {
  const userMap = new Map(data.users.map((u) => [u.id, u]));
  const profileMap = new Map(data.profiles.map((p) => [p.userId, p]));
  const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));

  const groups = new Map<string, AttendanceRecord[]>();
  for (const rec of data.attendance) {
    const key = `${rec.studentId}::${rec.subjectId}`;
    const list = groups.get(key) ?? [];
    list.push(rec);
    groups.set(key, list);
  }

  const rows: AttendanceSummaryRow[] = [];
  for (const [key, records] of groups.entries()) {
    const [studentId, subjectId] = key.split('::');
    const user = userMap.get(studentId);
    const profile = profileMap.get(studentId);
    const subject = subjectMap.get(subjectId);
    if (!user || !subject) continue;

    const stats = calculateAttendancePercentage(records);
    rows.push({
      studentId,
      studentName: user.fullName,
      registrationNumber: profile?.registrationNumber ?? 'N/A',
      subjectId,
      subjectCode: subject.code,
      subjectName: subject.name,
      ...stats,
    });
  }

  return rows.sort((a, b) =>
    a.studentName.localeCompare(b.studentName) || a.subjectCode.localeCompare(b.subjectCode)
  );
}

export function computeOverallAttendanceByStudent(data: SeedDataset): StudentOverallAttendance[] {
  const deptMap = new Map(data.departments.map((d) => [d.id, d]));
  const profileMap = new Map(data.profiles.map((p) => [p.userId, p]));
  const studentRole = data.roles.find((r) => r.slug === 'student');
  const students = data.users.filter((u) => u.roleId === studentRole?.id);

  return students
    .map((student) => {
      const profile = profileMap.get(student.id);
      const dept = profile?.departmentId ? deptMap.get(profile.departmentId) : undefined;
      const records = data.attendance.filter((rec) => rec.studentId === student.id);
      const stats = calculateAttendancePercentage(records);

      return {
        studentId: student.id,
        studentName: student.fullName,
        registrationNumber: profile?.registrationNumber ?? 'N/A',
        departmentCode: dept?.code ?? 'N/A',
        totalClasses: stats.totalClasses,
        attendedCount: stats.attendedCount,
        absentCount: stats.absentCount,
        percentage: stats.percentage,
        eligible: stats.eligible,
      };
    })
    .sort((a, b) => a.studentName.localeCompare(b.studentName));
}

export function computeFeeTotals(records: FeeRecord[]): FeeTotalsSummary {
  let totalDue = 0;
  let totalPaid = 0;
  let paidCount = 0;
  let partialCount = 0;
  let pendingCount = 0;

  for (const fee of records) {
    totalDue += fee.amountDue;
    totalPaid += fee.amountPaid;
    if (fee.status === 'Paid') paidCount += 1;
    else if (fee.status === 'Partial') partialCount += 1;
    else pendingCount += 1;
  }

  const totalBalance = totalDue - totalPaid;
  const collectionRate = totalDue === 0 ? 0 : roundOneDecimal((totalPaid / totalDue) * 100);

  return {
    totalDue,
    totalPaid,
    totalBalance,
    paidCount,
    partialCount,
    pendingCount,
    collectionRate,
  };
}

export function computeResultSummaries(data: SeedDataset): StudentResultSummary[] {
  const deptMap = new Map(data.departments.map((d) => [d.id, d]));
  const profileMap = new Map(data.profiles.map((p) => [p.userId, p]));
  const studentRole = data.roles.find((r) => r.slug === 'student');
  const students = data.users.filter((u) => u.roleId === studentRole?.id);

  return students
    .map((student) => {
      const profile = profileMap.get(student.id);
      const dept = profile?.departmentId ? deptMap.get(profile.departmentId) : undefined;
      const results: ExamResult[] = data.examResults.filter((r) => r.studentId === student.id);

      const totalObtained = results.reduce((sum, r) => sum + r.marksObtained, 0);
      const totalMax = results.reduce((sum, r) => sum + r.maxMarks, 0);
      const avgGradePoint =
        results.length === 0
          ? 0
          : Math.round((results.reduce((sum, r) => sum + r.gradePoint, 0) / results.length) * 100) /
            100;
      const percentage = totalMax === 0 ? 0 : roundOneDecimal((totalObtained / totalMax) * 100);

      return {
        studentId: student.id,
        studentName: student.fullName,
        registrationNumber: profile?.registrationNumber ?? 'N/A',
        departmentCode: dept?.code ?? 'N/A',
        totalObtained,
        totalMax,
        percentage,
        avgGradePoint,
        subjectsCount: results.length,
      };
    })
    .sort((a, b) => b.percentage - a.percentage);
}

export function formatCurrencyINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function validateSeedDataset(data: SeedDataset): DatasetValidationReport {
  const errors: string[] = [];

  const roleIds = new Set(data.roles.map((r) => r.id));
  const deptIds = new Set(data.departments.map((d) => d.id));
  const courseIds = new Set(data.courses.map((c) => c.id));
  const semIds = new Set(data.semesters.map((s) => s.id));
  const subjectIds = new Set(data.subjects.map((s) => s.id));
  const userIds = new Set(data.users.map((u) => u.id));

  for (const user of data.users) {
    if (!roleIds.has(user.roleId)) {
      errors.push(`User ${user.id} references unknown roleId ${user.roleId}`);
    }
    if (!user.password.includes('demo_pass')) {
      errors.push(`User ${user.id} password is not marked as a dummy demo placeholder`);
    }
  }

  for (const profile of data.profiles) {
    if (!userIds.has(profile.userId)) {
      errors.push(`Profile ${profile.id} references unknown userId ${profile.userId}`);
    }
    if (profile.departmentId && !deptIds.has(profile.departmentId)) {
      errors.push(`Profile ${profile.id} references unknown departmentId ${profile.departmentId}`);
    }
    if (profile.courseId && !courseIds.has(profile.courseId)) {
      errors.push(`Profile ${profile.id} references unknown courseId ${profile.courseId}`);
    }
    if (profile.semesterId && !semIds.has(profile.semesterId)) {
      errors.push(`Profile ${profile.id} references unknown semesterId ${profile.semesterId}`);
    }
    for (const sid of profile.assignedSubjectIds ?? []) {
      if (!subjectIds.has(sid)) {
        errors.push(`Profile ${profile.id} references unknown subjectId ${sid}`);
      }
    }
  }

  for (const subject of data.subjects) {
    if (!deptIds.has(subject.departmentId)) {
      errors.push(`Subject ${subject.id} references unknown departmentId ${subject.departmentId}`);
    }
    if (!courseIds.has(subject.courseId)) {
      errors.push(`Subject ${subject.id} references unknown courseId ${subject.courseId}`);
    }
    if (!semIds.has(subject.semesterId)) {
      errors.push(`Subject ${subject.id} references unknown semesterId ${subject.semesterId}`);
    }
    if (!userIds.has(subject.facultyId)) {
      errors.push(`Subject ${subject.id} references unknown facultyId ${subject.facultyId}`);
    }
  }

  for (const slot of data.timetable) {
    if (!deptIds.has(slot.departmentId) || !semIds.has(slot.semesterId) || !subjectIds.has(slot.subjectId) || !userIds.has(slot.facultyId)) {
      errors.push(`Timetable slot ${slot.id} has an invalid foreign key reference`);
    }
  }

  for (const rec of data.attendance) {
    if (!userIds.has(rec.studentId) || !subjectIds.has(rec.subjectId) || !userIds.has(rec.markedById)) {
      errors.push(`Attendance record ${rec.id} has an invalid foreign key reference`);
    }
  }

  for (const asg of data.assignments) {
    if (!subjectIds.has(asg.subjectId) || !userIds.has(asg.facultyId) || !semIds.has(asg.semesterId)) {
      errors.push(`Assignment ${asg.id} has an invalid foreign key reference`);
    }
    for (const sub of asg.submissions) {
      if (!userIds.has(sub.studentId)) {
        errors.push(`Submission ${sub.id} references unknown studentId ${sub.studentId}`);
      }
    }
  }

  for (const fee of data.feeRecords) {
    if (!userIds.has(fee.studentId) || !semIds.has(fee.semesterId)) {
      errors.push(`FeeRecord ${fee.id} has an invalid foreign key reference`);
    }
    if (!fee.isMock) {
      errors.push(`FeeRecord ${fee.id} must set isMock: true`);
    }
    if (fee.receiptRef && !fee.receiptRef.startsWith('MOCK-RCPT-')) {
      errors.push(`FeeRecord ${fee.id} receiptRef must use MOCK-RCPT- prefix`);
    }
    const expectedStatus =
      fee.amountPaid >= fee.amountDue ? 'Paid' : fee.amountPaid > 0 ? 'Partial' : 'Pending';
    if (fee.status !== expectedStatus) {
      errors.push(`FeeRecord ${fee.id} status ${fee.status} does not match amounts (expected ${expectedStatus})`);
    }
  }

  for (const exam of data.exams) {
    if (!subjectIds.has(exam.subjectId) || !deptIds.has(exam.departmentId) || !semIds.has(exam.semesterId)) {
      errors.push(`Exam ${exam.id} has an invalid foreign key reference`);
    }
  }

  for (const res of data.examResults) {
    if (!userIds.has(res.studentId) || !subjectIds.has(res.subjectId) || !semIds.has(res.semesterId)) {
      errors.push(`ExamResult ${res.id} has an invalid foreign key reference`);
    }
  }

  for (const faq of data.faqKnowledgeBase) {
    if (!userIds.has(faq.approvedBy)) {
      errors.push(`FAQ ${faq.id} references unknown approver ${faq.approvedBy}`);
    }
  }

  const facultyProfiles = data.profiles.filter((p) => p.profileType === 'Faculty');
  const eachFacultyHasTwoSubjects =
    facultyProfiles.length === 2 &&
    facultyProfiles.every((f) => (f.assignedSubjectIds?.length ?? 0) === 2);

  const checks: IntegrityCheckResult[] = [
    {
      name: 'Roles & User Distribution',
      passed:
        data.roles.length === 4 &&
        data.users.filter((u) => u.roleId === 'role_admin').length === 1 &&
        data.users.filter((u) => u.roleId === 'role_coord').length === 1 &&
        data.users.filter((u) => u.roleId === 'role_faculty').length === 2 &&
        data.users.filter((u) => u.roleId === 'role_student').length === 4,
      detail: '4 roles · 1 Admin, 1 Coordinator, 2 Faculty, 4 Students',
    },
    {
      name: 'Departments, Courses & Subjects',
      passed:
        data.departments.length === 2 &&
        data.courses.length === 2 &&
        data.semesters.length === 2 &&
        data.subjects.length === 4 &&
        eachFacultyHasTwoSubjects,
      detail: '2 departments · 1 course each (Sem 5) · 4 subjects (2 per faculty)',
    },
    {
      name: 'Foreign Key Referential Integrity',
      passed: errors.length === 0,
      detail:
        errors.length === 0
          ? 'Zero orphaned references across all 14 collections'
          : `${errors.length} integrity issue(s) detected`,
    },
    {
      name: 'Mock Safety (Passwords & Receipts)',
      passed:
        data.users.every((u) => u.password.includes('demo_pass')) &&
        data.feeRecords.every((f) => f.isMock && (!f.receiptRef || f.receiptRef.startsWith('MOCK-RCPT-'))),
      detail: 'Placeholder passwords and MOCK-RCPT- references enforced',
    },
    {
      name: 'FAQ Knowledge Base',
      passed: data.faqKnowledgeBase.length === 5,
      detail: `${data.faqKnowledgeBase.length} approved Q&A entries ready for indexing`,
    },
  ];

  return {
    allPassed: errors.length === 0 && checks.every((c) => c.passed),
    errorCount: errors.length,
    errors,
    checks,
  };
}
