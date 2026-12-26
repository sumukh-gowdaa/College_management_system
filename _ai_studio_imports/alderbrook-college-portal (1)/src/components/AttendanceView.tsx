import { useMemo, useState } from 'react';
import { ACADEMIC_POLICIES, ACTIVE_STUDENT_ID } from '../data/portalData.ts';
import type { PortalRole } from '../types/portal.ts';
import {
  ATTENDANCE_MINIMUM_PERCENT,
  calculateAttendancePercentage,
  classesCanMiss,
  classesNeededForTarget,
  getAttendanceStatus,
  getAttendanceStatusLabel,
  getCourseTitle,
  getVisibleStudentsForRole,
} from '../utils/academicRules.ts';

interface AttendanceViewProps {
  activeRole: PortalRole;
}

export function AttendanceView({ activeRole }: AttendanceViewProps) {
  const visibleStudents = getVisibleStudentsForRole(activeRole, ACTIVE_STUDENT_ID);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    visibleStudents[0]?.id ?? ACTIVE_STUDENT_ID
  );

  const activeStudent =
    visibleStudents.find((s) => s.id === selectedStudentId) ?? visibleStudents[0];

  const [plannerCourseCode, setPlannerCourseCode] = useState<string>(
    activeStudent?.attendance.find((a) => a.courseCode === 'CS206')?.courseCode ??
      activeStudent?.attendance[0]?.courseCode ??
      'CS202'
  );
  const [extraAttended, setExtraAttended] = useState<number>(4);
  const [extraMissed, setExtraMissed] = useState<number>(0);

  const plannerRecord = useMemo(() => {
    if (!activeStudent) return null;
    return (
      activeStudent.attendance.find((a) => a.courseCode === plannerCourseCode) ??
      activeStudent.attendance[0] ??
      null
    );
  }, [activeStudent, plannerCourseCode]);

  const projectedAttended = plannerRecord ? plannerRecord.attended + extraAttended : 0;
  const projectedTotal = plannerRecord
    ? plannerRecord.total + extraAttended + extraMissed
    : 0;
  const projectedPct = calculateAttendancePercentage(projectedAttended, projectedTotal);
  const projectedStatus = getAttendanceStatus(projectedPct);
  const projectedNeeded = classesNeededForTarget(
    projectedAttended,
    projectedTotal,
    ATTENDANCE_MINIMUM_PERCENT
  );
  const projectedSafeMargin = classesCanMiss(
    projectedAttended,
    projectedTotal,
    ATTENDANCE_MINIMUM_PERCENT
  );

  const attendancePolicies = ACADEMIC_POLICIES.filter((p) =>
    p.topic.toLowerCase().includes('attendance') ||
    p.topic.toLowerCase().includes('condonation')
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-[#0F172A]">
            Attendance & Eligibility
          </h1>
          <p className="mt-1.5 text-[14px] text-[#64748B]">
            Formula:{' '}
            <span className="font-mono text-[#0F172A]">
              (Classes Attended / Total Classes Held) × 100
            </span>{' '}
            · Minimum 75% required per course.
          </p>
        </div>

        {activeRole !== 'student' && visibleStudents.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="attendance-student-select"
              className="text-[13px] font-medium text-[#475569] whitespace-nowrap"
            >
              Student record
            </label>
            <select
              id="attendance-student-select"
              value={activeStudent?.id ?? ''}
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                const next = visibleStudents.find((s) => s.id === e.target.value);
                if (next?.attendance[0]) {
                  setPlannerCourseCode(next.attendance[0].courseCode);
                }
              }}
              className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] cursor-pointer"
            >
              {visibleStudents.map((stu) => (
                <option key={stu.id} value={stu.id}>
                  {stu.name} ({stu.rollNumber})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main attendance ledger table */}
      {activeStudent && (
        <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                {activeStudent.name}
              </h2>
              <p className="text-[12.5px] text-[#64748B] font-mono">
                {activeStudent.rollNumber} · {activeStudent.program} · Semester{' '}
                {activeStudent.semester}
              </p>
            </div>
            <p className="text-[12.5px] text-[#64748B]">
              Last synced from synthetic logs · Dec 23, 2026
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                  <th className="py-3 pl-6 pr-3">Course</th>
                  <th className="py-3 px-3 text-right">Attended</th>
                  <th className="py-3 px-3 text-right">Total Held</th>
                  <th className="py-3 px-3 min-w-[160px]">Progress</th>
                  <th className="py-3 px-3 text-right">Percentage</th>
                  <th className="py-3 px-3 text-right">Margin / Needed</th>
                  <th className="py-3 pl-3 pr-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-[13.5px]">
                {activeStudent.attendance.map((rec) => {
                  const pct = calculateAttendancePercentage(rec.attended, rec.total);
                  const status = getAttendanceStatus(pct);
                  const needed = classesNeededForTarget(rec.attended, rec.total, 75);
                  const canMiss = classesCanMiss(rec.attended, rec.total, 75);
                  const barColor =
                    status === 'eligible'
                      ? 'bg-[#15803D]'
                      : status === 'borderline'
                        ? 'bg-[#B45309]'
                        : 'bg-[#B91C1C]';

                  return (
                    <tr key={rec.courseCode} className="hover:bg-[#FAFBFD]">
                      <td className="py-3.5 pl-6 pr-3">
                        <span className="font-mono text-[12.5px] font-semibold text-[#0F172A]">
                          {rec.courseCode}
                        </span>
                        <span className="block text-[12.5px] text-[#64748B]">
                          {getCourseTitle(rec.courseCode)}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#334155]">
                        {rec.attended}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#334155]">
                        {rec.total}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="relative h-2 w-full rounded-full bg-[#E2E8F0]">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                          <div
                            aria-hidden="true"
                            className="absolute top-[-2px] bottom-[-2px] left-[75%] w-[1.5px] bg-[#0F172A]/50"
                          />
                        </div>
                        <p className="mt-1 text-[11px] font-mono text-[#64748B]">
                          75% threshold
                        </p>
                      </td>
                      <td
                        className={`py-3.5 px-3 text-right font-mono tabular-nums font-semibold ${
                          status === 'eligible'
                            ? 'text-[#0F172A]'
                            : status === 'borderline'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                        }`}
                      >
                        {pct.toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-3 text-right text-[13px] font-mono tabular-nums text-[#475569]">
                        {status === 'eligible'
                          ? `Can miss ${canMiss}`
                          : `Need +${needed}`}
                      </td>
                      <td className="py-3.5 pl-3 pr-6 text-right text-[12.5px] font-medium whitespace-nowrap">
                        <span
                          className={
                            status === 'eligible'
                              ? 'text-[#15803D]'
                              : status === 'borderline'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
                          }
                        >
                          {getAttendanceStatusLabel(status)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Interactive Attendance Recovery & Margin Planner */}
      {activeStudent && plannerRecord && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[#0F172A]">
                  Attendance Target Planner
                </h2>
                <p className="text-[13px] text-[#64748B] mt-0.5">
                  Simulate upcoming attended or missed classes against the 75% requirement.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setExtraAttended(0);
                  setExtraMissed(0);
                }}
                className="text-[12.5px] font-medium text-[#1E3A5F] hover:underline self-start sm:self-auto whitespace-nowrap cursor-pointer"
              >
                Reset Projection
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="planner-course"
                  className="block text-[12.5px] font-medium text-[#475569] mb-1.5"
                >
                  Course
                </label>
                <select
                  id="planner-course"
                  value={plannerRecord.courseCode}
                  onChange={(e) => setPlannerCourseCode(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] cursor-pointer"
                >
                  {activeStudent.attendance.map((rec) => (
                    <option key={rec.courseCode} value={rec.courseCode}>
                      {rec.courseCode} ({rec.attended}/{rec.total})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="extra-attended"
                  className="block text-[12.5px] font-medium text-[#475569] mb-1.5"
                >
                  Future classes attended
                </label>
                <input
                  id="extra-attended"
                  type="number"
                  min={0}
                  max={40}
                  value={extraAttended}
                  onChange={(e) =>
                    setExtraAttended(Math.max(0, Math.min(40, Number(e.target.value) || 0)))
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13.5px] font-mono tabular-nums text-[#0F172A]"
                />
              </div>

              <div>
                <label
                  htmlFor="extra-missed"
                  className="block text-[12.5px] font-medium text-[#475569] mb-1.5"
                >
                  Future classes missed
                </label>
                <input
                  id="extra-missed"
                  type="number"
                  min={0}
                  max={40}
                  value={extraMissed}
                  onChange={(e) =>
                    setExtraMissed(Math.max(0, Math.min(40, Number(e.target.value) || 0)))
                  }
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13.5px] font-mono tabular-nums text-[#0F172A]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-[12px] text-[#64748B]">Projected Ratio</p>
                <p className="mt-1 font-display text-[22px] font-semibold tabular-nums tracking-tight text-[#0F172A]">
                  {projectedAttended}/{projectedTotal}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[#64748B]">Projected Percentage</p>
                <p
                  data-testid="projected-attendance-pct"
                  className={`mt-1 font-display text-[22px] font-semibold tabular-nums tracking-tight ${
                    projectedStatus === 'eligible' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {projectedPct.toFixed(1)}%
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[#64748B]">Outcome</p>
                <p className="mt-1 text-[14px] font-medium text-[#0F172A]">
                  {projectedStatus === 'eligible'
                    ? `Eligible (margin: ${projectedSafeMargin})`
                    : `Need ${projectedNeeded} more consecutive`}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Approved Attendance Policy
            </h2>
            <ul className="space-y-4">
              {attendancePolicies.map((policy) => (
                <li key={policy.id} className="space-y-1">
                  <p className="text-[13.5px] font-semibold text-[#0F172A]">
                    {policy.topic}
                  </p>
                  <p className="text-[13px] text-[#475569] leading-relaxed">
                    {policy.summary}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
