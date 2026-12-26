import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import type { AssignmentItem, PortalRole } from '../types/portal.ts';

interface AssignmentsViewProps {
  activeRole: PortalRole;
  assignments: AssignmentItem[];
  onToggleSubmit: (assignmentId: string) => void;
}

type StatusFilter = 'all' | AssignmentItem['status'];

const STATUS_OPTIONS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'graded', label: 'Graded' },
];

export function AssignmentsView({
  activeRole,
  assignments,
  onToggleSubmit,
}: AssignmentsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assignments.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.courseCode.toLowerCase().includes(q) ||
        item.courseTitle.toLowerCase().includes(q)
      );
    });
  }, [assignments, statusFilter, searchQuery]);

  const statusText = (status: AssignmentItem['status']) => {
    switch (status) {
      case 'graded':
        return { label: 'Graded', color: 'text-[#15803D]' };
      case 'submitted':
        return { label: 'Submitted', color: 'text-[#1E3A5F]' };
      case 'pending':
        return { label: 'Pending', color: 'text-[#B45309]' };
      case 'overdue':
        return { label: 'Overdue', color: 'text-[#B91C1C]' };
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-[#0F172A]">
          Assignments & Coursework
        </h1>
        <p className="mt-1.5 text-[14px] text-[#64748B]">
          Late submissions within 48 hours incur a 10% deduction per portal policy.
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter assignments by status"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EBEEF3] p-1 w-fit"
        >
          {STATUS_OPTIONS.map((opt) => {
            const active = statusFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-[280px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search assignments"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search course or title"
            className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-[13.5px] text-[#0F172A] placeholder:text-[#64748B]"
          />
        </div>
      </div>

      {/* Assignments Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-[15px] font-medium text-[#0F172A]">
              No assignments match your current filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-[13px] font-medium text-[#0F172A] hover:bg-[#F1F3F6] cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                  <th className="py-3 pl-6 pr-3">Assignment</th>
                  <th className="py-3 px-3">Due Date</th>
                  <th className="py-3 px-3 text-right">Weight</th>
                  <th className="py-3 px-3 text-right">Score</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 pr-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] text-[13.5px]">
                {filtered.map((item) => {
                  const meta = statusText(item.status);
                  const isExpanded = expandedId === item.id;
                  const canToggle =
                    activeRole === 'student' && item.status !== 'graded';

                  return (
                    <Fragment key={item.id}>
                      <tr className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 pl-6 pr-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : item.id)
                            }
                            aria-expanded={isExpanded}
                            className="flex items-start gap-2 text-left cursor-pointer group"
                          >
                            {isExpanded ? (
                              <ChevronUp
                                className="h-4 w-4 text-[#64748B] mt-0.5 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronDown
                                className="h-4 w-4 text-[#64748B] mt-0.5 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <div>
                              <span className="font-medium text-[#0F172A] group-hover:text-[#1E3A5F]">
                                {item.title}
                              </span>
                              <span className="block text-[12px] text-[#64748B]">
                                <span className="font-mono">{item.courseCode}</span>
                                <span aria-hidden="true" className="mx-1.5">·</span>
                                <span>{item.courseTitle}</span>
                              </span>
                            </div>
                          </button>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[12.5px] tabular-nums text-[#334155] whitespace-nowrap">
                          {item.dueDate}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#334155] whitespace-nowrap">
                          {item.weightPercent}%
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                          {item.score !== undefined
                            ? `${item.score}/${item.maxMarks}`
                            : `—/${item.maxMarks}`}
                        </td>
                        <td className={`py-3.5 px-3 font-medium whitespace-nowrap ${meta.color}`}>
                          {meta.label}
                        </td>
                        <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                          {canToggle ? (
                            <button
                              type="button"
                              onClick={() => onToggleSubmit(item.id)}
                              className="text-[12.5px] font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                            >
                              {item.status === 'submitted'
                                ? 'Undo Submit'
                                : 'Mark Submitted'}
                            </button>
                          ) : (
                            <span className="text-[12px] text-[#64748B]">
                              {item.status === 'graded' ? 'Finalized' : 'View only'}
                            </span>
                          )}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[#FAFBFD]">
                          <td colSpan={6} className="px-12 py-3.5 text-[13.5px] text-[#475569]">
                            <strong className="font-medium text-[#0F172A]">
                              Instructions:{' '}
                            </strong>
                            {item.instructions}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
