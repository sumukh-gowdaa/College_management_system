import { useState } from 'react';
import type { SeedDataset } from '../types/seed';
import { computeFeeTotals, formatCurrencyINR } from '../utils/seedMetrics';

interface FeesViewProps {
  data: SeedDataset;
}

export function FeesView({ data }: FeesViewProps) {
  const [headFilter, setHeadFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const userMap = new Map(data.users.map((u) => [u.id, u]));
  const profileMap = new Map(data.profiles.map((p) => [p.userId, p]));

  const filteredFees = data.feeRecords.filter((fee) => {
    if (headFilter !== 'all' && fee.feeHead !== headFilter) return false;
    if (statusFilter !== 'all' && fee.status !== statusFilter) return false;
    return true;
  });

  const totals = computeFeeTotals(filteredFees);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Fee Records & Mock Receipts
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Tuition, Lab, and Exam fee heads across all 4 students. All receipts are fictional mock
          references with zero live payment processing.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-md bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Amount Due</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyINR(totals.totalDue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {filteredFees.length} ledger row(s)
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Paid (Mock)</p>
          <p className="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {formatCurrencyINR(totals.totalPaid)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {totals.collectionRate.toFixed(1)}% settled
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Outstanding Balance</p>
          <p className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {formatCurrencyINR(totals.totalBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {totals.partialCount} partial · {totals.pendingCount} pending
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Receipt Prefix</p>
          <p className="mt-2 font-mono text-lg font-medium text-slate-900">MOCK-RCPT</p>
          <p className="mt-1 text-xs text-slate-500">Demo references only</p>
        </div>
      </section>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 px-5 py-4 border-b border-slate-200 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md self-start">
            {['all', 'Tuition', 'Lab', 'Exam'].map((head) => (
              <button
                key={head}
                type="button"
                onClick={() => setHeadFilter(head)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  headFilter === head
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {head === 'all' ? 'All Heads' : head}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter fee records by payment status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 self-start md:self-auto"
          >
            <option value="all">All Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Partial">Partial</option>
            <option value="Pending">Pending</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Student</th>
                <th className="px-4 py-3">Fee Head</th>
                <th className="px-4 py-3 text-right">Due</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3">Mock Receipt Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredFees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    No fee records match the selected head and status filters.
                  </td>
                </tr>
              ) : (
                filteredFees.map((fee) => {
                  const student = userMap.get(fee.studentId);
                  const profile = profileMap.get(fee.studentId);
                  const balance = fee.amountDue - fee.amountPaid;
                  const statusClass =
                    fee.status === 'Paid'
                      ? 'text-emerald-700'
                      : fee.status === 'Partial'
                        ? 'text-amber-700'
                        : 'text-red-700';

                  return (
                    <tr key={fee.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {student?.fullName ?? fee.studentId}
                        </div>
                        <div className="font-mono text-xs text-slate-500 tabular-nums">
                          {profile?.registrationNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {fee.feeHead}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                        {formatCurrencyINR(fee.amountDue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                        {formatCurrencyINR(fee.amountPaid)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums font-medium text-slate-900">
                        {formatCurrencyINR(balance)}
                      </td>
                      <td className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${statusClass}`}>
                        {fee.status}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {fee.receiptRef ?? '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
