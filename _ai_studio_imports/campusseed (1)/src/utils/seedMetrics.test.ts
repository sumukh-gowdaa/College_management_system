import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { SeedDataset } from '../types/seed';
import {
  calculateAttendancePercentage,
  computeAttendanceByStudentSubject,
  computeOverallAttendanceByStudent,
  computeFeeTotals,
  computeResultSummaries,
  validateSeedDataset,
} from './seedMetrics';

const seedPath = path.resolve(process.cwd(), 'src/data/seedData.json');
const seedData = JSON.parse(fs.readFileSync(seedPath, 'utf-8')) as SeedDataset;

test('seed dataset contains all required entity counts', () => {
  assert.equal(seedData.roles.length, 4);
  assert.equal(seedData.departments.length, 2);
  assert.equal(seedData.courses.length, 2);
  assert.equal(seedData.semesters.length, 2);
  assert.equal(seedData.subjects.length, 4);
  assert.equal(seedData.users.length, 8);
  assert.equal(seedData.profiles.length, 8);
  assert.equal(seedData.assignments.length, 2);
  assert.equal(seedData.feeRecords.length, 12);
  assert.equal(seedData.exams.length, 4);
  assert.equal(seedData.examResults.length, 8);
  assert.equal(seedData.faqKnowledgeBase.length, 5);
});

test('validateSeedDataset passes with zero errors', () => {
  const report = validateSeedDataset(seedData);
  assert.deepEqual(report.errors, []);
  assert.equal(report.allPassed, true);
  assert.equal(report.errorCount, 0);
});

test('calculateAttendancePercentage handles Present, Late, and Absent accurately', () => {
  const result = calculateAttendancePercentage([
    { id: '1', studentId: 's', subjectId: 'c', markedById: 'f', date: '2026-09-01', status: 'Present' },
    { id: '2', studentId: 's', subjectId: 'c', markedById: 'f', date: '2026-09-02', status: 'Late' },
    { id: '3', studentId: 's', subjectId: 'c', markedById: 'f', date: '2026-09-03', status: 'Absent' },
    { id: '4', studentId: 's', subjectId: 'c', markedById: 'f', date: '2026-09-04', status: 'Present' },
  ]);
  assert.equal(result.totalClasses, 4);
  assert.equal(result.attendedCount, 3);
  assert.equal(result.lateCount, 1);
  assert.equal(result.absentCount, 1);
  assert.equal(result.percentage, 75);
  assert.equal(result.eligible, true);
});

test('computeAttendanceByStudentSubject produces accurate per-subject rows', () => {
  const rows = computeAttendanceByStudentSubject(seedData);
  assert.equal(rows.length, 8); // 4 students x 2 subjects each

  const meeraDbms = rows.find((r) => r.registrationNumber === 'VIT24CS029' && r.subjectCode === 'CS501');
  assert.ok(meeraDbms);
  assert.equal(meeraDbms.attendedCount, 4);
  assert.equal(meeraDbms.totalClasses, 6);
  assert.equal(meeraDbms.percentage, 66.7);
  assert.equal(meeraDbms.eligible, false);

  const priyaDsp = rows.find((r) => r.registrationNumber === 'VIT24EC021' && r.subjectCode === 'EC501');
  assert.ok(priyaDsp);
  assert.equal(priyaDsp.percentage, 100);
  assert.equal(priyaDsp.eligible, true);
});

test('computeOverallAttendanceByStudent covers all 4 students', () => {
  const overall = computeOverallAttendanceByStudent(seedData);
  assert.equal(overall.length, 4);
  const aarav = overall.find((s) => s.registrationNumber === 'VIT24CS014');
  assert.ok(aarav);
  assert.equal(aarav.percentage, 91.7);
});

test('computeFeeTotals balances due, paid, and remaining amounts', () => {
  const totals = computeFeeTotals(seedData.feeRecords);
  assert.equal(totals.totalDue, 224000);
  assert.equal(totals.totalPaid, 199500);
  assert.equal(totals.totalBalance, 24500);
  assert.equal(totals.paidCount, 8);
  assert.equal(totals.partialCount, 2);
  assert.equal(totals.pendingCount, 2);
});

test('computeResultSummaries computes correct totals and grade points', () => {
  const summaries = computeResultSummaries(seedData);
  assert.equal(summaries.length, 4);
  assert.equal(summaries[0].registrationNumber, 'VIT24EC021');
  assert.equal(summaries[0].totalObtained, 92);
  assert.equal(summaries[0].totalMax, 100);
  assert.equal(summaries[0].percentage, 92);
  assert.equal(summaries[0].avgGradePoint, 10);
});
