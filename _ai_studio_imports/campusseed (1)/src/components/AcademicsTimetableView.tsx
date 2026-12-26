import { useState } from 'react';
import type { DayOfWeek, SeedDataset } from '../types/seed';

interface AcademicsTimetableViewProps {
  data: SeedDataset;
}

const DAYS: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export function AcademicsTimetableView({ data }: AcademicsTimetableViewProps) {
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [dayFilter, setDayFilter] = useState<string>('all');

  const deptMap = new Map(data.departments.map((d) => [d.id, d]));
  const userMap = new Map(data.users.map((u) => [u.id, u]));
  const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));
  const courseMap = new Map(data.courses.map((c) => [c.id, c]));

  const filteredSlots = data.timetable
    .filter((slot) => {
      if (deptFilter !== 'all' && slot.departmentId !== deptFilter) return false;
      if (dayFilter !== 'all' && slot.dayOfWeek !== dayFilter) return false;
      return true;
    })
    .sort((a, b) => {
      const dayDelta = DAYS.indexOf(a.dayOfWeek) - DAYS.indexOf(b.dayOfWeek);
      return dayDelta !== 0 ? dayDelta : a.startTime.localeCompare(b.startTime);
    });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Academics & Weekly Timetable
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          2 departments · 1 undergraduate course each (Semester 5) · 4 core subjects ·{' '}
          {data.timetable.length} weekly slots
        </p>
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {data.departments.map((dept) => {
          const course = data.courses.find((c) => c.departmentId === dept.id);
          const sem = data.semesters.find((s) => s.departmentId === dept.id);
          const coord = userMap.get(dept.coordinatorId);
          return (
            <div
              key={dept.id}
              className="rounded-md border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900">{dept.name}</h2>
                <span className="font-mono text-xs font-medium text-slate-500">{dept.code}</span>
              </div>
              <p className="text-sm text-slate-600">
                {course?.name} · {sem?.label} ({sem?.academicYear})
              </p>
              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>Building: {dept.building}</span>
                <span aria-hidden="true">·</span>
                <span>Coordinator: {coord?.fullName ?? '—'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Est. {dept.establishedYear}</span>
              </div>
            </div>
          );
        })}
      </section>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Subjects & Faculty Mapping</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Each faculty member is mapped to exactly 2 Semester 5 subjects
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Code</th>
                <th className="px-4 py-3">Subject Title</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Course / Sem</th>
                <th className="px-4 py-3">Assigned Faculty</th>
                <th className="px-5 py-3 text-right">Credits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.subjects.map((sub) => {
                const dept = deptMap.get(sub.departmentId);
                const course = courseMap.get(sub.courseId);
                const fac = userMap.get(sub.facultyId);
                return (
                  <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                      {sub.code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{sub.name}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{dept?.code ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {course?.code ?? '—'} · Sem 5
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                      {fac?.fullName ?? '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                      {sub.credits}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 px-5 py-4 border-b border-slate-200 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Weekly Timetable</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Showing {filteredSlots.length} of {data.timetable.length} scheduled sessions
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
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

            <select
              aria-label="Filter timetable by day"
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="all">All Days (Mon–Fri)</option>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Day</th>
                <th className="px-4 py-3">Time Slot</th>
                <th className="px-4 py-3">Subject</th>
                <th className="px-4 py-3">Faculty</th>
                <th className="px-4 py-3">Room</th>
                <th className="px-5 py-3">Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSlots.map((slot) => {
                const sub = subjectMap.get(slot.subjectId);
                const fac = userMap.get(slot.facultyId);
                const dept = deptMap.get(slot.departmentId);
                return (
                  <tr key={slot.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 text-xs font-medium text-slate-900 whitespace-nowrap">
                      {slot.dayOfWeek}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {slot.startTime}–{slot.endTime}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-slate-500 mr-2">{sub?.code}</span>
                      <span className="text-sm text-slate-900">{sub?.name}</span>
                      <span className="ml-2 text-xs text-slate-400">· {dept?.code}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {fac?.fullName ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {slot.room}
                    </td>
                    <td className="px-5 py-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                      {slot.sessionType}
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
