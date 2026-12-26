import { useState } from 'react';
import type { SeedDataset } from '../types/seed';
import { computeResultSummaries } from '../utils/seedMetrics';

interface ExamsResultsViewProps {
  data: SeedDataset;
}

export function ExamsResultsView({ data }: ExamsResultsViewProps) {
  const [deptFilter, setDeptFilter] = useState<string>('all');

  const deptMap = new Map(data.departments.map((d) => [d.id, d]));
  const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));
  const userMap = new Map(data.users.map((u) => [u.id, u]));
  const profileMap = new Map(data.profiles.map((p) => [p.userId, p]));

  const filteredExams = data.exams
    .filter((exam) => deptFilter === 'all' || exam.departmentId === deptFilter)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  const summaries = computeResultSummaries(data);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Exam Schedule & Published Results
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upcoming Semester 5 end-semester exams and published Internal Assessment 1 marks and
          grades
        </p>
      </div>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 px-5 py-4 border-b border-slate-200 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Upcoming Exam Schedule</h2>
            <p className="text-xs text-slate-500 mt-0.5">End Semester Examinations · Nov 2026</p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start">
            <button
              type="button"
              onClick={() => setDeptFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                deptFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Depts
            </button>
            {data.departments.map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => setDeptFilter(dept.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  deptFilter === dept.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {dept.code}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Dept</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-4 py-3 text-right">Max Marks</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredExams.map((exam) => {
                const sub = subjectMap.get(exam.subjectId);
                const dept = deptMap.get(exam.departmentId);
                return (
                  <tr key={exam.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-900 whitespace-nowrap">
                      {exam.examDate}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {exam.startTime}–{exam.endTime}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-slate-500 mr-2">{sub?.code}</span>
                      <span className="font-medium text-slate-900">{sub?.name}</span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-600">{dept?.code}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {exam.room}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                      {exam.maxMarks}
                    </td>
                    <td className="px-5 py-3 text-right text-xs font-medium text-[#1E3A8A] whitespace-nowrap">
                      {exam.status}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 rounded-md border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Student Performance Summary</h2>
            <p className="text-xs text-slate-500 mt-0.5">Internal Assessment 1 aggregate</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-4 py-3 text-right">Score</th>
                  <th className="px-4 py-3 text-right">%</th>
                  <th className="px-5 py-3 text-right">Avg GP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summaries.map((s) => (
                  <tr key={s.studentId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900">{s.studentName}</div>
                      <div className="font-mono text-xs text-slate-500 tabular-nums">
                        {s.registrationNumber} · {s.departmentCode}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {s.totalObtained}/{s.totalMax}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums font-medium text-slate-900">
                      {s.percentage.toFixed(1)}%
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-emerald-700 font-medium">
                      {s.avgGradePoint.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-7 rounded-md border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Published Subject Marks</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Detailed grades across all {data.examResults.length} published entries
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3 text-right">Marks</th>
                  <th className="px-4 py-3 text-right">Grade</th>
                  <th className="px-5 py-3 text-right">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.examResults.map((res) => {
                  const stu = userMap.get(res.studentId);
                  const prof = profileMap.get(res.studentId);
                  const sub = subjectMap.get(res.subjectId);
                  return (
                    <tr key={res.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{stu?.fullName}</div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          {prof?.registrationNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <span className="font-mono text-slate-500 mr-1.5">{sub?.code}</span>
                        {sub?.name}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 whitespace-nowrap">
                        {res.marksObtained} / {res.maxMarks}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                        {res.grade} ({res.gradePoint})
                      </td>
                      <td className="px-5 py-3 text-right text-xs font-medium text-emerald-700 whitespace-nowrap">
                        {res.status}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
