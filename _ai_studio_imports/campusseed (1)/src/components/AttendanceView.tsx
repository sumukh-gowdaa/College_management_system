import { useState } from 'react';
import type { SeedDataset } from '../types/seed';
import { computeAttendanceByStudentSubject } from '../utils/seedMetrics';

interface AttendanceViewProps {
  data: SeedDataset;
}

export function AttendanceView({ data }: AttendanceViewProps) {
  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const studentRole = data.roles.find((r) => r.slug === 'student');
  const students = data.users.filter((u) => u.roleId === studentRole?.id);
  const userMap = new Map(data.users.map((u) => [u.id, u]));
  const profileMap = new Map(data.profiles.map((p) => [p.userId, p]));
  const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));

  const summaryRows = computeAttendanceByStudentSubject(data).filter((row) => {
    if (studentFilter !== 'all' && row.studentId !== studentFilter) return false;
    if (subjectFilter !== 'all' && row.subjectId !== subjectFilter) return false;
    return true;
  });

  const filteredLog = data.attendance
    .filter((rec) => {
      if (studentFilter !== 'all' && rec.studentId !== studentFilter) return false;
      if (subjectFilter !== 'all' && rec.subjectId !== subjectFilter) return false;
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.studentId.localeCompare(b.studentId));

  const attendedInLog = filteredLog.filter(
    (rec) => rec.status === 'Present' || rec.status === 'Late'
  ).length;
  const filteredPct =
    filteredLog.length === 0 ? 0 : Math.round((attendedInLog / filteredLog.length) * 1000) / 10;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Attendance Tracking & Percentages
        </h1>
        <p className="mt-1 text-sm text-slate-600">{data.meta.attendancePolicy}</p>
      </div>

      <section className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter attendance by student"
          value={studentFilter}
          onChange={(e) => setStudentFilter(e.target.value)}
          className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="all">All Students ({students.length})</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.fullName} ({profileMap.get(s.id)?.registrationNumber})
            </option>
          ))}
        </select>

        <select
          aria-label="Filter attendance by subject"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="all">All Subjects ({data.subjects.length})</option>
          {data.subjects.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.code} — {sub.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter attendance log by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="Present">Present</option>
          <option value="Late">Late</option>
          <option value="Absent">Absent</option>
        </select>

        <span className="text-xs text-slate-500 ml-auto tabular-nums">
          Filtered log average: <strong className="text-slate-900">{filteredPct.toFixed(1)}%</strong>{' '}
          ({attendedInLog}/{filteredLog.length} classes)
        </span>
      </section>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Subject-wise Summary</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Calculated directly from individual date-wise records below
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Student</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3 text-right">Present / Late / Absent</th>
                <th className="px-4 py-3 w-48">Percentage</th>
                <th className="px-5 py-3 text-right">Eligibility</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaryRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                    No student-subject attendance pairing matches your selected filters.
                  </td>
                </tr>
              ) : (
                summaryRows.map((row) => (
                  <tr
                    key={`${row.studentId}-${row.subjectId}`}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{row.studentName}</div>
                      <div className="font-mono text-xs text-slate-500 tabular-nums">
                        {row.registrationNumber}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-slate-500 mr-2">
                        {row.subjectCode}
                      </span>
                      <span className="text-slate-800">{row.subjectName}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600">
                      {row.presentCount} / {row.lateCount} / {row.absentCount}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 flex-1 bg-slate-100 rounded-sm overflow-hidden">
                          <div
                            className={`h-full rounded-sm ${
                              row.eligible ? 'bg-[#1E3A8A]' : 'bg-red-600'
                            }`}
                            style={{ width: `${Math.min(100, row.percentage)}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs font-medium tabular-nums text-slate-900 w-12 text-right">
                          {row.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </td>
                    <td
                      className={`px-5 py-3 text-right text-xs font-medium whitespace-nowrap ${
                        row.eligible ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {row.eligible ? 'Eligible' : 'Below 75%'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Date-wise Attendance Log</h2>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Showing {filteredLog.length} of {data.attendance.length} records
          </p>
        </div>
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Marked By</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLog.map((rec) => {
                const student = userMap.get(rec.studentId);
                const faculty = userMap.get(rec.markedById);
                const subject = subjectMap.get(rec.subjectId);
                const statusClass =
                  rec.status === 'Present'
                    ? 'text-emerald-700'
                    : rec.status === 'Late'
                      ? 'text-amber-700'
                      : 'text-red-700';

                return (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-2.5 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {rec.date}
                    </td>
                    <td className="px-4 py-2.5 text-slate-900 whitespace-nowrap">
                      {student?.fullName ?? rec.studentId}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                      <span className="font-mono text-slate-500 mr-1.5">{subject?.code}</span>
                      {subject?.name}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                      {faculty?.fullName ?? rec.markedById}
                    </td>
                    <td className={`px-5 py-2.5 text-right text-xs font-medium whitespace-nowrap ${statusClass}`}>
                      {rec.status}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
