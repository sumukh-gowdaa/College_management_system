import { ArrowRight } from 'lucide-react';
import {
  ACADEMIC_TERM,
  ACTIVE_STUDENT_ID,
  EXAM_SCHEDULE,
  FACULTY_ASSIGNED_COURSES,
  ROLE_PROFILES,
  TIMETABLE_SLOTS,
} from '../data/portalData.ts';
import type { AssignmentItem, NavView, PortalRole } from '../types/portal.ts';
import {
  calculateAttendancePercentage,
  classesNeededForTarget,
  computeFeeSummary,
  computeOverallAttendance,
  formatINR,
  getAttendanceStatus,
  getCourseTitle,
  getVisibleStudentsForRole,
} from '../utils/academicRules.ts';

interface OverviewViewProps {
  activeRole: PortalRole;
  assignments: AssignmentItem[];
  onNavigate: (view: NavView) => void;
  onAskPrompt: (prompt: string) => void;
}

export function OverviewView({
  activeRole,
  assignments,
  onNavigate,
  onAskPrompt,
}: OverviewViewProps) {
  const profile = ROLE_PROFILES[activeRole];
  const visibleStudents = getVisibleStudentsForRole(activeRole, ACTIVE_STUDENT_ID);
  const currentStudent = visibleStudents[0];

  const todaySlots = TIMETABLE_SLOTS.filter((slot) => slot.day === 'Monday');
  const pendingAssignments = assignments.filter(
    (a) => a.status === 'pending' || a.status === 'overdue'
  );
  const overdueCount = assignments.filter((a) => a.status === 'overdue').length;

  const studentOverall = currentStudent
    ? computeOverallAttendance(currentStudent.attendance)
    : { attended: 0, total: 0, percentage: 0 };
  const studentCoursesBelow75 = currentStudent
    ? currentStudent.attendance.filter(
        (a) => calculateAttendancePercentage(a.attended, a.total) < 75
      )
    : [];
  const studentFeeSummary = currentStudent
    ? computeFeeSummary(currentStudent.fees)
    : { totalBilled: 0, totalPaid: 0, balanceDue: 0 };

  const scopedShortages = visibleStudents.flatMap((stu) =>
    stu.attendance
      .map((a) => ({
        studentName: stu.name,
        rollNumber: stu.rollNumber,
        courseCode: a.courseCode,
        attended: a.attended,
        total: a.total,
        percentage: calculateAttendancePercentage(a.attended, a.total),
      }))
      .filter((row) => row.percentage < 75)
  );

  const totalPendingFeesAcrossScope = visibleStudents.reduce(
    (sum, stu) => sum + computeFeeSummary(stu.fees).balanceDue,
    0
  );

  const kpis =
    activeRole === 'student'
      ? [
          {
            label: 'Overall Attendance',
            value: `${studentOverall.percentage.toFixed(1)}%`,
            detail: `${studentOverall.attended}/${studentOverall.total} classes held`,
            tone: studentOverall.percentage >= 75 ? 'ok' : 'alert',
          },
          {
            label: 'Courses Below 75%',
            value: String(studentCoursesBelow75.length),
            detail:
              studentCoursesBelow75.length > 0
                ? studentCoursesBelow75.map((c) => c.courseCode).join(', ')
                : 'All eligible',
            tone: studentCoursesBelow75.length > 0 ? 'warn' : 'ok',
          },
          {
            label: 'Open Assignments',
            value: String(pendingAssignments.length),
            detail: overdueCount > 0 ? `${overdueCount} overdue` : 'On schedule',
            tone: overdueCount > 0 ? 'alert' : 'neutral',
          },
          {
            label: 'Fee Balance Due',
            value: formatINR(studentFeeSummary.balanceDue),
            detail: 'Synthetic sample ledger',
            tone: studentFeeSummary.balanceDue > 0 ? 'warn' : 'ok',
          },
        ]
      : activeRole === 'faculty'
        ? [
            {
              label: 'Assigned Courses',
              value: String(FACULTY_ASSIGNED_COURSES.length),
              detail: FACULTY_ASSIGNED_COURSES.join(' · '),
              tone: 'neutral',
            },
            {
              label: 'Students in Roster',
              value: String(visibleStudents.length),
              detail: 'Semester 4 CSE Section A',
              tone: 'neutral',
            },
            {
              label: 'Attendance Flags',
              value: String(scopedShortages.length),
              detail: 'Entries below 75%',
              tone: scopedShortages.length > 0 ? 'warn' : 'ok',
            },
            {
              label: 'Upcoming Mid-Terms',
              value: String(
                EXAM_SCHEDULE.filter((e) =>
                  FACULTY_ASSIGNED_COURSES.includes(e.courseCode)
                ).length
              ),
              detail: 'Next on Feb 15, 2027',
              tone: 'neutral',
            },
          ]
        : activeRole === 'coordinator'
          ? [
              {
                label: 'CSE Students',
                value: String(visibleStudents.length),
                detail: 'Sample cohort records',
                tone: 'neutral',
              },
              {
                label: 'Below 75% Entries',
                value: String(scopedShortages.length),
                detail: 'Review for condonation',
                tone: scopedShortages.length > 0 ? 'warn' : 'ok',
              },
              {
                label: 'Scheduled Exams',
                value: String(EXAM_SCHEDULE.length),
                detail: 'Mid-Term & Lab Practical',
                tone: 'neutral',
              },
              {
                label: 'Open Assignments',
                value: String(pendingAssignments.length),
                detail: 'Across active courses',
                tone: 'neutral',
              },
            ]
          : [
              {
                label: 'Sample Students',
                value: String(visibleStudents.length),
                detail: 'CSE & ECE records',
                tone: 'neutral',
              },
              {
                label: 'Pending Fee Total',
                value: formatINR(totalPendingFeesAcrossScope),
                detail: 'Synthetic sample data',
                tone: totalPendingFeesAcrossScope > 0 ? 'warn' : 'ok',
              },
              {
                label: 'Shortage Flags',
                value: String(scopedShortages.length),
                detail: 'Course rows below 75%',
                tone: scopedShortages.length > 0 ? 'warn' : 'ok',
              },
              {
                label: 'Upcoming Exams',
                value: String(EXAM_SCHEDULE.length),
                detail: 'Even Semester 2027',
                tone: 'neutral',
              },
            ];

  const toneClass = (tone: string) => {
    if (tone === 'ok') return 'text-[#15803D]';
    if (tone === 'warn') return 'text-[#B45309]';
    if (tone === 'alert') return 'text-[#B91C1C]';
    return 'text-[#0F172A]';
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#0F172A] leading-tight">
            {activeRole === 'student'
              ? `Welcome back, ${profile.name.split(' ')[0]}`
              : `${profile.name} Overview`}
          </h1>
          <p className="mt-1.5 text-[14px] text-[#64748B]">
            <span>{ACADEMIC_TERM}</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>{profile.subtitle}</span>
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              onAskPrompt(
                activeRole === 'student'
                  ? 'What is my current attendance across all courses?'
                  : activeRole === 'faculty'
                    ? 'Which students in CS202 or CS204 are below 75% attendance?'
                    : activeRole === 'coordinator'
                      ? 'List all CSE students currently below 75% attendance.'
                      : 'Summarize pending fee balances across all sample students.'
              )
            }
            className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-medium text-[#0F172A] hover:bg-[#F1F3F6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ask for Summary
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* KPI Strip — single clean container with hairline column dividers */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-[#E2E8F0] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]"
      >
        {kpis.map((item) => (
          <div key={item.label} className="p-5 sm:p-6">
            <p className="text-[13px] font-medium text-[#64748B]">{item.label}</p>
            <p
              className={`mt-2 font-display text-[28px] font-semibold tracking-tight tabular-nums ${toneClass(
                item.tone
              )}`}
            >
              {item.value}
            </p>
            <p className="mt-1 text-[12px] text-[#64748B]">{item.detail}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left column: Role-scoped Attendance Snapshot */}
        <section className="xl:col-span-7 bg-white border border-[#E2E8F0] rounded-xl flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                {activeRole === 'student'
                  ? 'Course Attendance Status'
                  : 'Students Requiring Attendance Attention'}
              </h2>
              <p className="text-[12px] text-[#64748B] mt-0.5">
                Formula: (Classes Attended / Total Classes Held) × 100 · Minimum 75%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-[13px] font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Attendance
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            {activeRole === 'student' && currentStudent ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                    <th className="py-3 pl-6 pr-3">Course</th>
                    <th className="py-3 px-3 text-right">Attended</th>
                    <th className="py-3 px-3 text-right">Percent</th>
                    <th className="py-3 pl-3 pr-6 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[13.5px]">
                  {currentStudent.attendance.map((rec) => {
                    const pct = calculateAttendancePercentage(rec.attended, rec.total);
                    const status = getAttendanceStatus(pct);
                    const needed = classesNeededForTarget(rec.attended, rec.total, 75);
                    return (
                      <tr key={rec.courseCode} className="hover:bg-[#FAFBFD]">
                        <td className="py-3 pl-6 pr-3">
                          <span className="font-mono text-[12.5px] font-medium text-[#0F172A]">
                            {rec.courseCode}
                          </span>
                          <span className="block text-[12.5px] text-[#64748B] truncate max-w-[230px]">
                            {getCourseTitle(rec.courseCode)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#334155]">
                          {rec.attended}/{rec.total}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                            status === 'eligible' ? 'text-[#0F172A]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {pct.toFixed(1)}%
                        </td>
                        <td className="py-3 pl-3 pr-6 text-right">
                          {status === 'eligible' ? (
                            <span className="text-[12.5px] font-medium text-[#15803D]">
                              Eligible
                            </span>
                          ) : (
                            <span className="text-[12.5px] font-medium text-[#B45309]">
                              Need {needed} more
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : scopedShortages.length > 0 ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                    <th className="py-3 pl-6 pr-3">Student</th>
                    <th className="py-3 px-3">Course</th>
                    <th className="py-3 px-3 text-right">Attended</th>
                    <th className="py-3 pl-3 pr-6 text-right">Percent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[13.5px]">
                  {scopedShortages.map((row) => (
                    <tr
                      key={`${row.rollNumber}-${row.courseCode}`}
                      className="hover:bg-[#FAFBFD]"
                    >
                      <td className="py-3 pl-6 pr-3">
                        <span className="font-medium text-[#0F172A]">{row.studentName}</span>
                        <span className="block font-mono text-[12px] text-[#64748B]">
                          {row.rollNumber}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[12.5px] text-[#334155]">
                        {row.courseCode}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#334155]">
                        {row.attended}/{row.total}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right font-mono tabular-nums font-semibold text-[#B91C1C]">
                        {row.percentage.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-6 text-[14px] text-[#64748B]">
                No students in your current scope are below the 75% attendance threshold.
              </div>
            )}
          </div>
        </section>

        {/* Right column: Schedule & Deadlines */}
        <section className="xl:col-span-5 bg-white border border-[#E2E8F0] rounded-xl flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">Monday Schedule</h2>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="text-[13px] font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full Timetable
            </button>
          </div>
          <ul className="divide-y divide-[#F1F5F9] flex-1">
            {todaySlots.map((slot) => (
              <li key={slot.id} className="px-6 py-3.5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[#0F172A] truncate">
                    {slot.courseTitle}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                    <span>{slot.courseCode}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{slot.room}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{slot.type}</span>
                  </p>
                </div>
                <span className="font-mono text-[12.5px] text-[#334155] tabular-nums whitespace-nowrap shrink-0">
                  {slot.startTime}–{slot.endTime}
                </span>
              </li>
            ))}
          </ul>
          <div className="px-6 py-4 border-t border-[#E2E8F0] bg-[#FAFBFD] rounded-b-xl">
            <p className="text-[12.5px] font-medium text-[#334155]">
              Next Mid-Term Examination
            </p>
            <div className="mt-1 flex items-baseline justify-between gap-3">
              <p className="text-[13.5px] text-[#0F172A]">
                {EXAM_SCHEDULE[0].courseCode} · {EXAM_SCHEDULE[0].courseTitle}
              </p>
              <span className="font-mono text-[12px] text-[#64748B] tabular-nums whitespace-nowrap">
                {EXAM_SCHEDULE[0].date}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Role Access & Pending Assignments summary row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-xl">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Actionable Assignments
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('assignments')}
              className="text-[13px] font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All
            </button>
          </div>
          <ul className="divide-y divide-[#F1F5F9]">
            {pendingAssignments.slice(0, 3).map((item) => (
              <li
                key={item.id}
                className="px-6 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[#0F172A] truncate">
                    {item.title}
                  </p>
                  <p className="text-[12.5px] text-[#64748B] mt-0.5">
                    <span>{item.courseCode}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>Due {item.dueDate}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>{item.weightPercent}% weight</span>
                  </p>
                </div>
                <span
                  className={`text-[12.5px] font-medium whitespace-nowrap shrink-0 ${
                    item.status === 'overdue' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                  }`}
                >
                  {item.status === 'overdue' ? 'Overdue' : 'Pending'}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Active Role Permissions
            </h2>
            <p className="mt-1 text-[13px] text-[#64748B]">
              {profile.label} · {profile.department}
            </p>
            <p className="mt-3 text-[13.5px] text-[#334155] leading-relaxed">
              {profile.accessSummary}
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
            <span className="text-[12px] text-[#64748B]">
              Synthetic sample records only
            </span>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="text-[13px] font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Assistant
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
