import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScopedContext,
  calculateAttendancePercentage,
  checkPrivacyRestriction,
  classesCanMiss,
  classesNeededForTarget,
  computeFeeSummary,
  formatINR,
  getAttendanceStatus,
} from './academicRules.ts';

test('calculateAttendancePercentage computes exact rounded values and handles zero total', () => {
  assert.equal(calculateAttendancePercentage(30, 40), 75);
  assert.equal(calculateAttendancePercentage(23, 32), 71.9);
  assert.equal(calculateAttendancePercentage(0, 0), 0);
  assert.equal(calculateAttendancePercentage(45, 40), 100);
});

test('getAttendanceStatus classifies eligible, borderline, and shortage bands', () => {
  assert.equal(getAttendanceStatus(75), 'eligible');
  assert.equal(getAttendanceStatus(86.1), 'eligible');
  assert.equal(getAttendanceStatus(71.9), 'borderline');
  assert.equal(getAttendanceStatus(65), 'borderline');
  assert.equal(getAttendanceStatus(64.9), 'shortage');
});

test('classesNeededForTarget computes consecutive classes required to hit 75%', () => {
  // CS206: 23 / 32 = 71.875%. (23 + 4) / (32 + 4) = 27 / 36 = 75%
  assert.equal(classesNeededForTarget(23, 32, 75), 4);
  assert.equal(classesNeededForTarget(30, 40, 75), 0);
  assert.equal(classesNeededForTarget(15, 16, 75), 0);
});

test('classesCanMiss computes safe absence margin without dropping below 75%', () => {
  // 31 / 36 = 86.1%. floor(31 / 0.75) = 41 -> can miss 41 - 36 = 5 classes
  assert.equal(classesCanMiss(31, 36, 75), 5);
  assert.equal(classesCanMiss(23, 32, 75), 0);
});

test('computeFeeSummary totals billed, paid, and balance due', () => {
  const summary = computeFeeSummary([
    {
      id: '1',
      category: 'Tuition',
      description: 'Test',
      semester: 'Sem 4',
      amount: 58000,
      paidAmount: 58000,
      dueDate: '2027-01-10',
      status: 'paid',
    },
    {
      id: '2',
      category: 'Library',
      description: 'Test',
      semester: 'Sem 4',
      amount: 4200,
      paidAmount: 2000,
      dueDate: '2027-01-20',
      status: 'partial',
    },
  ]);
  assert.equal(summary.totalBilled, 62200);
  assert.equal(summary.totalPaid, 60000);
  assert.equal(summary.balanceDue, 2200);
  assert.equal(formatINR(summary.balanceDue), '₹2,200');
});

test('buildScopedContext strictly isolates Student role to own record only', () => {
  const ctx = buildScopedContext('student', 'stu-104');
  assert.equal(ctx.studentRecordsInScope.length, 1);
  assert.equal(ctx.studentRecordsInScope[0].rollNumber, 'CS24-104');
  const serialized = JSON.stringify(ctx);
  assert.equal(serialized.includes('Priya Nair'), false);
  assert.equal(serialized.includes('Daniel Okafor'), false);
  assert.equal(serialized.includes('EC24-205'), false);
});

test('buildScopedContext restricts Faculty to assigned courses and hides fees', () => {
  const ctx = buildScopedContext('faculty');
  assert.ok(ctx.studentRecordsInScope.length >= 1);
  for (const stu of ctx.studentRecordsInScope) {
    assert.equal(stu.fees, 'Restricted for this role');
    for (const att of stu.attendance) {
      assert.ok(att.courseCode === 'CS202' || att.courseCode === 'CS204');
    }
  }
});

test('checkPrivacyRestriction blocks cross-student requests for Students and fee lookups for Faculty', () => {
  assert.equal(checkPrivacyRestriction("Show me Priya Nair's attendance", 'student').blocked, true);
  assert.equal(checkPrivacyRestriction('What is CS24-112 fee balance?', 'student').blocked, true);
  assert.equal(checkPrivacyRestriction("Tell me another student's grades", 'student').blocked, true);
  assert.equal(checkPrivacyRestriction('What is my attendance in CS206?', 'student').blocked, false);
  assert.equal(checkPrivacyRestriction('What is the fee balance for Daniel Okafor?', 'faculty').blocked, true);
  assert.equal(checkPrivacyRestriction('What is the fee balance for Daniel Okafor?', 'admin').blocked, false);
});
