import { useState } from 'react';
import { FACULTY_ASSIGNED_COURSES, TIMETABLE_SLOTS } from '../data/portalData.ts';
import type { PortalRole, TimetableSlot } from '../types/portal.ts';

interface TimetableViewProps {
  activeRole: PortalRole;
}

const DAYS: Array<TimetableSlot['day']> = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
];

export function TimetableView({ activeRole }: TimetableViewProps) {
  const [selectedDay, setSelectedDay] = useState<'All' | TimetableSlot['day']>('All');
  const [courseFilter, setCourseFilter] = useState<'all' | 'assigned'>('all');

  const baseSlots =
    activeRole === 'faculty' && courseFilter === 'assigned'
      ? TIMETABLE_SLOTS.filter((s) => FACULTY_ASSIGNED_COURSES.includes(s.courseCode))
      : TIMETABLE_SLOTS;

  const visibleDays = selectedDay === 'All' ? DAYS : [selectedDay];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-[#0F172A]">
            Weekly Timetable
          </h1>
          <p className="mt-1.5 text-[14px] text-[#64748B]">
            B.Tech CSE · Semester 4 · Section A · Even Semester 2027
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {activeRole === 'faculty' && (
            <div className="flex items-center gap-1 rounded-lg bg-[#EBEEF3] p-1">
              <button
                type="button"
                aria-pressed={courseFilter === 'all'}
                onClick={() => setCourseFilter('all')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  courseFilter === 'all'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Full Schedule
              </button>
              <button
                type="button"
                aria-pressed={courseFilter === 'assigned'}
                onClick={() => setCourseFilter('assigned')}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  courseFilter === 'assigned'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                My Courses
              </button>
            </div>
          )}

          <div
            role="group"
            aria-label="Filter timetable by day"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EBEEF3] p-1"
          >
            {(['All', ...DAYS] as const).map((day) => {
              const active = selectedDay === day;
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedDay(day)}
                  className={`rounded-md px-2.5 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {day === 'All' ? 'All Days' : day.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Structured schedule grid for All Days, detailed list for single day */}
      {selectedDay === 'All' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {DAYS.map((day) => {
            const slots = baseSlots.filter((s) => s.day === day);
            return (
              <section
                key={day}
                className="bg-white border border-[#E2E8F0] rounded-xl flex flex-col overflow-hidden"
              >
                <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#FAFBFD] flex items-center justify-between">
                  <h2 className="text-[14px] font-semibold text-[#0F172A]">{day}</h2>
                  <span className="font-mono text-[12px] text-[#64748B] tabular-nums">
                    {slots.length}
                  </span>
                </div>
                <div className="divide-y divide-[#F1F5F9] flex-1">
                  {slots.length === 0 ? (
                    <p className="px-4 py-5 text-[13px] text-[#64748B]">
                      No classes in this filter.
                    </p>
                  ) : (
                    slots.map((slot) => (
                      <div key={slot.id} className="p-4 space-y-1.5">
                        <p className="font-mono text-[12px] font-medium text-[#1E3A5F] tabular-nums">
                          {slot.startTime} – {slot.endTime}
                        </p>
                        <p className="text-[13.5px] font-semibold text-[#0F172A] leading-snug">
                          {slot.courseTitle}
                        </p>
                        <p className="text-[12px] text-[#64748B]">
                          <span>{slot.courseCode}</span>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span>{slot.type}</span>
                        </p>
                        <p className="text-[12px] text-[#475569]">{slot.room}</p>
                        <p className="text-[12px] text-[#64748B]">{slot.faculty}</p>
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        visibleDays.map((day) => {
          const slots = baseSlots.filter((s) => s.day === day);
          return (
            <section
              key={day}
              className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                <h2 className="text-[16px] font-semibold text-[#0F172A]">{day}</h2>
                <span className="text-[13px] text-[#64748B]">
                  {slots.length} scheduled sessions
                </span>
              </div>
              {slots.length === 0 ? (
                <div className="p-6 text-[14px] text-[#64748B]">
                  No sessions scheduled for {day} under the active filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                        <th className="py-3 pl-6 pr-3">Time</th>
                        <th className="py-3 px-3">Course</th>
                        <th className="py-3 px-3">Session Type</th>
                        <th className="py-3 px-3">Room</th>
                        <th className="py-3 pl-3 pr-6">Faculty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] text-[13.5px]">
                      {slots.map((slot) => (
                        <tr key={slot.id} className="hover:bg-[#FAFBFD]">
                          <td className="py-3.5 pl-6 pr-3 font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                            {slot.startTime} – {slot.endTime}
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="font-mono text-[12.5px] font-semibold text-[#0F172A]">
                              {slot.courseCode}
                            </span>
                            <span className="block text-[13px] text-[#475569]">
                              {slot.courseTitle}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-[#475569]">{slot.type}</td>
                          <td className="py-3.5 px-3 text-[#334155] whitespace-nowrap">
                            {slot.room}
                          </td>
                          <td className="py-3.5 pl-3 pr-6 text-[#475569] whitespace-nowrap">
                            {slot.faculty}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
