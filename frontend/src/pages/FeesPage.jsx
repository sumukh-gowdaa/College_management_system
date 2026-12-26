import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Plus, Receipt, Printer, Trash2, Info } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StatusBadge, statusVariantFor } from '../components/ui/StatusBadge';

const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

export function FeesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';

  const [fees, setFees] = useState([]);
  const [summary, setSummary] = useState({ total_due: 0, total_paid: 0, balance: 0 });
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [headFilter, setHeadFilter] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [payModal, setPayModal] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [receiptModal, setReceiptModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    student_id: '',
    semester: 5,
    fee_head: 'Tuition',
    description: '',
    amount_due: 5000,
    amount_paid: 0,
    due_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter) qs.set('status', statusFilter);
      if (headFilter) qs.set('fee_head', headFilter);
      const res = await api.get(`/fees?${qs.toString()}`);
      setFees(res.fees || []);
      setSummary(res.summary || { total_due: 0, total_paid: 0, balance: 0 });

      if (isAdmin) {
        const uRes = await api.get('/users?role=student');
        setStudents(uRes.users || []);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, headFilter, isAdmin, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/fees', {
        ...form,
        student_id: Number(form.student_id),
        semester: Number(form.semester),
        amount_due: Number(form.amount_due),
        amount_paid: Number(form.amount_paid),
      });
      toast.success('Demo fee record created.');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModal) return;
    setBusy(true);
    try {
      const res = await api.put(`/fees/${payModal.id}/payment`, {
        amount_paid: Number(payAmount),
      });
      toast.success(res.message);
      setPayModal(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await api.del(`/fees/${confirmDelete.id}`);
      toast.success('Fee record deleted.');
      setConfirmDelete(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fees & Receipts"
        description="Fee heads (Tuition, Lab, Exam), balances, and synthetic mock receipt references."
        badge={<StatusBadge label="Demo / Synthetic Data" variant="amber" />}
        actions={
          isAdmin && (
            <button
              type="button"
              onClick={() => {
                setForm({
                  student_id: students[0]?.id ? String(students[0].id) : '',
                  semester: 5,
                  fee_head: 'Tuition',
                  description: '',
                  amount_due: 5000,
                  amount_paid: 0,
                  due_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
                });
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Add Fee Record
            </button>
          )
        }
      />

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
        <span>
          <strong>Demo Data Notice:</strong> All fee amounts, payment statuses, and receipt
          references (e.g. <code>DEMO-RCPT-2026-xxxx</code>) are synthetic placeholders for
          demonstration purposes. No real payments are processed.
        </span>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <p className="text-xs font-medium text-slate-500">Total Fee Due</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{formatINR(summary.total_due)}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">Total Paid (Demo)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{formatINR(summary.total_paid)}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">Outstanding Balance</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{formatINR(summary.balance)}</p>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <select
          value={headFilter}
          onChange={(e) => setHeadFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
        >
          <option value="">All Fee Heads</option>
          <option value="Tuition">Tuition</option>
          <option value="Lab">Lab</option>
          <option value="Exam">Exam</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium"
        >
          <option value="">All Statuses</option>
          <option value="Paid">Paid</option>
          <option value="Partial">Partial</option>
          <option value="Pending">Pending</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading fee ledger..." />
      ) : fees.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No fee records found"
          description="Try changing the filters or add a demo fee entry."
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                <tr>
                  {user?.role !== 'student' && <th className="px-4 py-3">Student</th>}
                  <th className="px-4 py-3">Fee Head</th>
                  <th className="px-4 py-3">Due / Paid</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Mock Receipt Ref</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fees.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    {user?.role !== 'student' && (
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{f.full_name}</p>
                        <p className="font-mono text-[11px] text-slate-500">{f.reg_number}</p>
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{f.fee_head}</p>
                      <p className="text-xs text-slate-500">Sem {f.semester}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="font-semibold text-slate-900">{formatINR(f.amount_due)}</span>
                      <br />
                      <span className="text-emerald-700">Paid: {formatINR(f.amount_paid)}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{f.due_date}</td>
                    <td className="px-4 py-3">
                      <StatusBadge label={f.status} variant={statusVariantFor(f.status)} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {f.receipt_ref || '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {f.receipt_ref && (
                          <button
                            type="button"
                            onClick={() => setReceiptModal(f)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Receipt className="h-3.5 w-3.5" /> Receipt
                          </button>
                        )}
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setPayModal(f);
                                setPayAmount(String(f.amount_due));
                              }}
                              className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                            >
                              Update
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(f)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Mock Receipt Modal */}
      <Modal
        open={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title="Mock Fee Receipt (Demo Only)"
        maxWidth="max-w-md"
      >
        {receiptModal && (
          <div className="space-y-4">
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-2.5 text-center text-[11px] font-semibold text-amber-800 uppercase tracking-wider">
              Synthetic Demo Receipt — Not a Real Payment Proof
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt Ref</span>
                <span className="font-mono font-semibold text-slate-900">{receiptModal.receipt_ref}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Student</span>
                <span className="font-medium text-slate-900">{receiptModal.full_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Reg No.</span>
                <span className="font-mono text-slate-700">{receiptModal.reg_number}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Fee Head</span>
                <span className="text-slate-800">
                  {receiptModal.fee_head} (Sem {receiptModal.semester})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount Due</span>
                <span>{formatINR(receiptModal.amount_due)}</span>
              </div>
              <div className="flex justify-between font-bold text-emerald-700 border-t border-slate-200 pt-2">
                <span>Amount Paid (Demo)</span>
                <span>{formatINR(receiptModal.amount_paid)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Recorded Date</span>
                <span>{receiptModal.paid_at || '—'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 no-print"
            >
              <Printer className="h-4 w-4" /> Print Mock Receipt
            </button>
          </div>
        )}
      </Modal>

      {/* Admin Add Fee Record */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Demo Fee Record">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Student</label>
            <select
              value={form.student_id}
              onChange={(e) => setForm({ ...form, student_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              required
            >
              <option value="">Select student</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.reg_number} — {s.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fee Head</label>
              <select
                value={form.fee_head}
                onChange={(e) => setForm({ ...form, fee_head: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="Tuition">Tuition</option>
                <option value="Lab">Lab</option>
                <option value="Exam">Exam</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
              <input
                type="number"
                min={1}
                max={12}
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount Due (₹)</label>
              <input
                type="number"
                min={0}
                value={form.amount_due}
                onChange={(e) => setForm({ ...form, amount_due: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Amount Paid (₹)</label>
              <input
                type="number"
                min={0}
                value={form.amount_paid}
                onChange={(e) => setForm({ ...form, amount_paid: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
            <input
              type="date"
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Saving...' : 'Create Record'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Update Payment */}
      <Modal
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title="Record Demo Payment"
        subtitle={`${payModal?.full_name || ''} • ${payModal?.fee_head || ''} (Max ${formatINR(payModal?.amount_due)})`}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Total Amount Paid (₹)
            </label>
            <input
              type="number"
              min={0}
              max={payModal?.amount_due}
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPayModal(null)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Updating...' : 'Save Demo Payment'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        title="Delete Fee Record"
        message={`Delete the ${confirmDelete?.fee_head} fee record for ${confirmDelete?.full_name}?`}
        loading={busy}
      />
    </div>
  );
}
