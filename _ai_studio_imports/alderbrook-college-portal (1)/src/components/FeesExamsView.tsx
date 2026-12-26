import { useState } from 'react';
import { Lock, X } from 'lucide-react';
import {
  ACTIVE_STUDENT_ID,
  EXAM_SCHEDULE,
  SAMPLE_STUDENTS,
  SYNTHETIC_NOTICE,
} from '../data/portalData.ts';
import type { FeeLineItem, PortalRole } from '../types/portal.ts';
import { computeFeeSummary, formatINR } from '../utils/academicRules.ts';

interface FeesExamsViewProps {
  activeRole: PortalRole;
}

export function FeesExamsView({ activeRole }: FeesExamsViewProps) {
  const canViewFees = activeRole === 'student' || activeRole === 'admin';
  const [selectedStudentId, setSelectedStudentId] = useState<string>(ACTIVE_STUDENT_ID);
  const [selectedReceipt, setSelectedReceipt] = useState<FeeLineItem | null>(null);

  const feeStudent =
    activeRole === 'admin'
      ? SAMPLE_STUDENTS.find((s) => s.id === selectedStudentId) ?? SAMPLE_STUDENTS[0]
      : SAMPLE_STUDENTS.find((s) => s.id === ACTIVE_STUDENT_ID) ?? SAMPLE_STUDENTS[0];

  const summary = computeFeeSummary(feeStudent.fees);

  const statusMeta = (status: FeeLineItem['status']) => {
    switch (status) {
      case 'paid':
        return { label: 'Paid', color: 'text-[#15803D]' };
      case 'partial':
        return { label: 'Partial', color: 'text-[#B45309]' };
      case 'pending':
        return { label: 'Pending', color: 'text-[#B91C1C]' };
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-[#0F172A]">
          Fees & Examination Schedule
        </h1>
        <p className="mt-1.5 text-[14px] text-[#64748B]">
          Synthetic demonstration ledger and Even Semester 2027 exam timetable.
        </p>
      </div>

      {/* Explicit Synthetic Notice — clean hairline surface, no thick left bar */}
      <div className="rounded-xl border border-[#CBD5E1] bg-[#F1F5F9] px-5 py-3.5 text-[13px] text-[#334155]">
        <strong className="font-semibold text-[#0F172A]">Synthetic Sample Notice: </strong>
        {SYNTHETIC_NOTICE}
      </div>

      {/* Fee Breakdown Section */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Fee Breakdown (Synthetic Sample)
            </h2>
            {canViewFees && (
              <p className="text-[12.5px] text-[#64748B] font-mono">
                {feeStudent.name} · {feeStudent.rollNumber}
              </p>
            )}
          </div>

          {activeRole === 'admin' && (
            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="fee-student-select"
                className="text-[13px] font-medium text-[#475569] whitespace-nowrap"
              >
                Ledger account
              </label>
              <select
                id="fee-student-select"
                value={feeStudent.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] text-[#0F172A] cursor-pointer"
              >
                {SAMPLE_STUDENTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.rollNumber})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!canViewFees ? (
          <div className="p-8 flex items-start gap-3 text-[#475569]">
            <Lock className="h-5 w-5 text-[#64748B] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-[14px] font-semibold text-[#0F172A]">
                Individual fee ledgers are restricted for this role
              </p>
              <p className="text-[13.5px] leading-relaxed">
                Under a {activeRole === 'faculty' ? 'Faculty' : 'Department Coordinator'}{' '}
                session, personal student fee amounts and payment receipts are hidden.
                Switch to Student (own record) or College Admin to inspect the synthetic
                sample ledger.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0] border-b border-[#E2E8F0] bg-[#FAFBFD]">
              <div className="px-6 py-4">
                <p className="text-[12px] text-[#64748B]">Total Billed</p>
                <p className="mt-1 font-display text-[22px] font-semibold tabular-nums tracking-tight text-[#0F172A]">
                  {formatINR(summary.totalBilled)}
                </p>
              </div>
              <div className="px-6 py-4">
                <p className="text-[12px] text-[#64748B]">Recorded Paid</p>
                <p className="mt-1 font-display text-[22px] font-semibold tabular-nums tracking-tight text-[#15803D]">
                  {formatINR(summary.totalPaid)}
                </p>
              </div>
              <div className="px-6 py-4">
                <p className="text-[12px] text-[#64748B]">Balance Due</p>
                <p
                  className={`mt-1 font-display text-[22px] font-semibold tabular-nums tracking-tight ${
                    summary.balanceDue > 0 ? 'text-[#B45309]' : 'text-[#0F172A]'
                  }`}
                >
                  {formatINR(summary.balanceDue)}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                    <th className="py-3 pl-6 pr-3">Fee Head</th>
                    <th className="py-3 px-3">Due Date</th>
                    <th className="py-3 px-3 text-right">Amount</th>
                    <th className="py-3 px-3 text-right">Paid</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-6 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-[13.5px]">
                  {feeStudent.fees.map((item) => {
                    const meta = statusMeta(item.status);
                    return (
                      <tr key={item.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 pl-6 pr-3">
                          <span className="font-medium text-[#0F172A]">
                            {item.category}
                          </span>
                          <span className="block text-[12px] text-[#64748B]">
                            {item.description}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[12.5px] tabular-nums text-[#334155] whitespace-nowrap">
                          {item.dueDate}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                          {formatINR(item.amount)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#334155] whitespace-nowrap">
                          {formatINR(item.paidAmount)}
                        </td>
                        <td className={`py-3.5 px-3 font-medium whitespace-nowrap ${meta.color}`}>
                          {meta.label}
                        </td>
                        <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                          {item.receiptRef ? (
                            <button
                              type="button"
                              onClick={() => setSelectedReceipt(item)}
                              className="text-[12.5px] font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                            >
                              View Receipt
                            </button>
                          ) : (
                            <span className="text-[12px] text-[#64748B]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Exam Schedule Section */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0]">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Semester 4 Examination Schedule
          </h2>
          <p className="text-[12.5px] text-[#64748B] mt-0.5">
            Report 20 minutes early with a valid college ID and hall ticket.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] font-medium text-[#64748B]">
                <th className="py-3 pl-6 pr-3">Date</th>
                <th className="py-3 px-3">Time</th>
                <th className="py-3 px-3">Course</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3">Venue</th>
                <th className="py-3 pl-3 pr-6">Seat Block</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[13.5px]">
              {EXAM_SCHEDULE.map((exam) => (
                <tr key={exam.id} className="hover:bg-[#FAFBFD]">
                  <td className="py-3.5 pl-6 pr-3 font-mono text-[12.5px] tabular-nums text-[#0F172A] whitespace-nowrap">
                    {exam.date}
                  </td>
                  <td className="py-3.5 px-3 font-mono text-[12.5px] tabular-nums text-[#334155] whitespace-nowrap">
                    {exam.time}
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="font-mono text-[12.5px] font-semibold text-[#0F172A]">
                      {exam.courseCode}
                    </span>
                    <span className="block text-[12.5px] text-[#64748B]">
                      {exam.courseTitle}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-[#475569] whitespace-nowrap">
                    {exam.examType}
                  </td>
                  <td className="py-3.5 px-3 text-[#334155] whitespace-nowrap">
                    {exam.venue}
                  </td>
                  <td className="py-3.5 pl-3 pr-6 text-[#64748B] whitespace-nowrap">
                    {exam.seatBlock}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Synthetic Sample Receipt Modal */}
      {selectedReceipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-dialog-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-[#E2E8F0] shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0]">
              <h3
                id="receipt-dialog-title"
                className="text-[16px] font-semibold text-[#0F172A]"
              >
                Synthetic Sample Receipt
              </h3>
              <button
                type="button"
                aria-label="Close receipt preview"
                onClick={() => setSelectedReceipt(null)}
                className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F1F3F6] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-[13.5px]">
              <div className="flex justify-between gap-4">
                <span className="text-[#64748B]">Reference</span>
                <span className="font-mono font-medium text-[#0F172A]">
                  {selectedReceipt.receiptRef}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#64748B]">Student</span>
                <span className="text-[#0F172A]">
                  {feeStudent.name} ({feeStudent.rollNumber})
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#64748B]">Category</span>
                <span className="text-[#0F172A]">{selectedReceipt.category}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#64748B]">Amount Recorded</span>
                <span className="font-mono font-semibold tabular-nums text-[#15803D]">
                  {formatINR(selectedReceipt.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#64748B]">Total Head Amount</span>
                <span className="font-mono tabular-nums text-[#334155]">
                  {formatINR(selectedReceipt.amount)}
                </span>
              </div>
              <p className="pt-3 border-t border-[#E2E8F0] text-[12px] text-[#64748B] leading-relaxed">
                This receipt is a synthetic sample document for demonstration only. No real
                financial transaction was processed.
              </p>
            </div>
            <div className="px-6 py-3.5 border-t border-[#E2E8F0] bg-[#FAFBFD] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="rounded-lg bg-[#1E3A5F] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#172E4C] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
