import { ArrowRight, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';
import type { SeedDataset } from '../types/seed';
import type { NavTab } from './Sidebar';
import {
  computeOverallAttendanceByStudent,
  computeFeeTotals,
  computeResultSummaries,
  formatCurrencyINR,
  validateSeedDataset,
} from '../utils/seedMetrics';

interface OverviewViewProps {
  data: SeedDataset;
  onNavigate: (tab: NavTab) => void;
}

export function OverviewView({ data, onNavigate }: OverviewViewProps) {
  const report = validateSeedDataset(data);
  const overallAttendance = computeOverallAttendanceByStudent(data);
  const feeTotals = computeFeeTotals(data.feeRecords);
  const resultSummaries = computeResultSummaries(data);

  const avgAttendance =
    overallAttendance.length === 0
      ? 0
      : Math.round(
          (overallAttendance.reduce((sum, s) => sum + s.percentage, 0) / overallAttendance.length) *
            10
        ) / 10;

  const totalEntities =
    data.roles.length +
    data.departments.length +
    data.courses.length +
    data.semesters.length +
    data.subjects.length +
    data.users.length +
    data.profiles.length +
    data.timetable.length +
    data.attendance.length +
    data.assignments.length +
    data.feeRecords.length +
    data.exams.length +
    data.examResults.length +
    data.faqKnowledgeBase.length;

  const studentFeeBalance = new Map<string, number>();
  for (const fee of data.feeRecords) {
    studentFeeBalance.set(
      fee.studentId,
      (studentFeeBalance.get(fee.studentId) ?? 0) + (fee.amountDue - fee.amountPaid)
    );
  }
  const resultMap = new Map(resultSummaries.map((r) => [r.studentId, r]));

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-slate-500">
            {data.meta.institutionName} · {data.meta.academicYear} · {data.meta.term}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            College Management Seed Dataset
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Relationally consistent, completely fictional JSON records spanning roles, departments,
            Semester 5 subjects, timetable slots, date-wise attendance, assignments, mock fee
            ledgers, exam results, and 5 approved FAQs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('json')}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          <span>Inspect Raw JSON</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      <section
        aria-label="Password security reminder"
        className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50/70 px-5 py-3.5"
      >
        <ShieldAlert className="h-4 w-4 text-amber-700 mt-0.5 shrink-0" />
        <div className="text-sm leading-relaxed text-amber-950">
          <span className="font-semibold">Backend security reminder:</span>{' '}
          <span className="text-amber-900">{data.meta.securityNotice}</span>
        </div>
      </section>

      <section
        aria-label="Dataset summary metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden"
      >
        <div className="p-5 bg-white">
          <p className="text-xs font-medium text-slate-500">Total Seed Records</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {totalEntities}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across 14 normalized collections</p>
        </div>
        <div className="p-5 bg-white">
          <p className="text-xs font-medium text-slate-500">Average Attendance</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {avgAttendance.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            From {data.attendance.length} date-wise markings
          </p>
        </div>
        <div className="p-5 bg-white">
          <p className="text-xs font-medium text-slate-500">Demo Fee Collection</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {feeTotals.collectionRate.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatCurrencyINR(feeTotals.totalPaid)} of {formatCurrencyINR(feeTotals.totalDue)}
          </p>
        </div>
        <div className="p-5 bg-white">
          <p className="text-xs font-medium text-slate-500">Integrity Checks</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {report.checks.filter((c) => c.passed).length} / {report.checks.length}
          </p>
          <p className="mt-1 text-xs text-emerald-700 font-medium">
            {report.allPassed ? 'All references valid' : `${report.errorCount} issue(s) found`}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 rounded-md border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Student Snapshot</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Calculated live from attendance, fee, and result collections
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-medium text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
            >
              View attendance
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-4 py-3">Dept</th>
                  <th className="px-4 py-3 text-right">Attendance</th>
                  <th className="px-4 py-3 text-right">Fee Balance</th>
                  <th className="px-5 py-3 text-right">Internal %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overallAttendance.map((stu) => {
                  const balance = studentFeeBalance.get(stu.studentId) ?? 0;
                  const res = resultMap.get(stu.studentId);
                  return (
                    <tr key={stu.studentId} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900">{stu.studentName}</div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          {stu.registrationNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-600">
                        {stu.departmentCode}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono text-xs tabular-nums font-medium ${
                          stu.eligible ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {stu.percentage.toFixed(1)}%
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono text-xs tabular-nums ${
                          balance === 0 ? 'text-slate-600' : 'text-amber-700 font-medium'
                        }`}
                      >
                        {formatCurrencyINR(balance)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-900">
                        {res ? `${res.percentage.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-5 rounded-md border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Validation Report</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Automated schema and foreign-key verification
            </p>
          </div>
          <ul className="divide-y divide-slate-100">
            {report.checks.map((check) => (
              <li key={check.name} className="flex items-start gap-3 px-5 py-3.5">
                {check.passed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-red-700 mt-0.5 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900">{check.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{check.detail}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Included Collections</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select any entity group to inspect structured tables and relationships
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 border-t border-transparent">
          {[
            { label: 'Roles', count: data.roles.length, sub: 'Admin, Coord, Faculty, Student', tab: 'users' as NavTab },
            { label: 'Departments & Courses', count: data.departments.length + data.courses.length, sub: 'CSE & ECE · Sem 5', tab: 'academics' as NavTab },
            { label: 'Subjects', count: data.subjects.length, sub: '2 mapped per faculty', tab: 'academics' as NavTab },
            { label: 'Timetable Slots', count: data.timetable.length, sub: 'Monday–Friday schedule', tab: 'academics' as NavTab },
            { label: 'Attendance Records', count: data.attendance.length, sub: 'Subject & date-wise logs', tab: 'attendance' as NavTab },
            { label: 'Assignments', count: data.assignments.length, sub: '4 student submissions', tab: 'assignments' as NavTab },
            { label: 'Fee Records', count: data.feeRecords.length, sub: 'Tuition, Lab & Exam heads', tab: 'fees' as NavTab },
            { label: 'FAQ Knowledge Base', count: data.faqKnowledgeBase.length, sub: 'Approved Q&A entries', tab: 'faqs' as NavTab },
          ].map((item, idx) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className={`group text-left p-5 hover:bg-slate-50 transition-colors border-slate-200 ${
                idx >= 4 ? 'lg:border-t' : ''
              } ${idx % 4 !== 0 ? 'lg:border-l' : ''} ${idx % 2 !== 0 ? 'sm:border-l lg:border-l' : ''} ${
                idx >= 2 ? 'sm:border-t lg:border-t-0' : ''
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-slate-900 group-hover:text-[#1E3A8A] transition-colors">
                  {item.label}
                </span>
                <span className="font-mono text-sm font-medium text-slate-700 tabular-nums">
                  {item.count}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{item.sub}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
