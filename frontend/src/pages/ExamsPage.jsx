import React, { useCallback, useEffect, useState } from 'react';
import { Award, Plus, Trash2, ClipboardEdit, Printer, Calendar } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StatusBadge, statusVariantFor } from '../components/ui/StatusBadge';

export function ExamsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isStudent = user?.role === 'student';
  const canCreate = user?.role === 'admin' || user?.role === 'coordinator' || user?.role === 'faculty';

  const [tab, setTab] = useState(isStudent ? 'results' : 'schedule');
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [studentResults, setStudentResults] = useState({ summary: {}, results: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [marksModal, setMarksModal] = useState({ open: false, exam: null, sheet: [], canEdit: false });
  const [confirmDelete, setConfirmDelete] = useState(null);

  const [form, setForm] = useState({
    subject_id: '',
    title: '',
    exam_type: 'Mid-Term',
    exam_date: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
    start_time: '10:00',
    end_time: '12:00',
    room: 'Hall-1',
    max_marks: 50,
    passing_marks: 20,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [examRes, subjRes] = await Promise.all([
        api.get('/exams'),
        api.get('/academics/subjects'),
      ]);
      setExams(examRes.exams || []);
      setSubjects(subjRes.subjects || []);

      if (isStudent) {
        const resData = await api.get('/exams/my-results');
        setStudentResults(resData);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [isStudent, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateExam = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/exams', {
        ...form,
        subject_id: Number(form.subject_id),
        max_marks: Number(form.max_marks),
        passing_marks: Number(form.passing_marks),
      });
      toast.success('Exam scheduled.');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openMarksSheet = async (exam) => {
    try {
      const res = await api.get(`/exams/${exam.id}/marks`);
      setMarksModal({
        open: true,
        exam: res.exam,
        sheet: res.sheet || [],
        canEdit: Boolean(res.can_edit),
      });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const updateMarkDraft = (studentId, field, value) => {
    setMarksModal((prev) => ({
      ...prev,
      sheet: prev.sheet.map((row) =>
        row.student_id === studentId ? { ...row, [field]: value } : row
      ),
    }));
  };

  const handleSaveMarks = async () => {
    const entries = marksModal.sheet
      .filter((r) => r.marks_obtained !== '' && r.marks_obtained !== null)
      .map((r) => ({
        student_id: r.student_id,
        marks_obtained: Number(r.marks_obtained),
        remarks: r.remarks || '',
      }));

    if (!entries.length) {
      toast.error('Enter at least one student mark before saving.');
      return;
    }

    setBusy(true);
    try {
      const res = await api.post(`/exams/${marksModal.exam.id}/marks`, { marks: entries });
      toast.success(res.message);
      setMarksModal({ open: false, exam: null, sheet: [], canEdit: false });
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
      await api.del(`/exams/${confirmDelete.id}`);
      toast.success('Exam deleted.');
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
        title="Exams & Results"
        description={
          isStudent
            ? 'View your exam timetable, published marks, letter grades, and estimated SGPA.'
            : 'Schedule exams and enter student marks for your assigned subjects.'
        }
        actions={
          <>
            {isStudent && tab === 'results' && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 no-print"
              >
                <Printer className="h-4 w-4" /> Print Results
              </button>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setForm({
                    subject_id: subjects[0]?.id ? String(subjects[0].id) : '',
                    title: '',
                    exam_type: 'Mid-Term',
                    exam_date: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
                    start_time: '10:00',
                    end_time: '12:00',
                    room: 'Hall-1',
                    max_marks: 50,
                    passing_marks: 20,
                  });
                  setCreateOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                <Plus className="h-4 w-4" /> Schedule Exam
              </button>
            )}
          </>
        }
      />

      {isStudent && (
        <div className="flex gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 w-fit no-print">
          <button
            type="button"
            onClick={() => setTab('results')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold ${
              tab === 'results' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Award className="h-3.5 w-3.5" /> My Results
          </button>
          <button
            type="button"
            onClick={() => setTab('schedule')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold ${
              tab === 'schedule' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" /> Exam Schedule
          </button>
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading exams & results..." />
      ) : isStudent && tab === 'results' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <p className="text-xs font-medium text-slate-500">Overall Percentage</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {studentResults.summary?.overall_percentage || 0}%
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Estimated SGPA</p>
              <p className="mt-1 text-2xl font-bold text-brand-700">
                {studentResults.summary?.sgpa || 0} / 10
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Exams Published</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {studentResults.summary?.published_count || 0}
              </p>
            </Card>
          </div>

          <Card padding="p-0" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Exam</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Marks</th>
                    <th className="px-4 py-3">Grade</th>
                    <th className="px-4 py-3 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentResults.results.map((r) => (
                    <tr key={r.exam_id} className={r.passed === false ? 'bg-rose-50/40' : ''}>
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-semibold text-brand-700">
                          {r.subject_code}
                        </p>
                        <p className="text-xs text-slate-600">{r.subject_name}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{r.title}</p>
                        <p className="text-xs text-slate-500">{r.exam_type}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{r.exam_date}</td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {r.published ? `${r.marks_obtained} / ${r.max_marks}` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          label={r.grade}
                          variant={r.published ? statusVariantFor(r.grade) : 'slate'}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {r.published ? (
                          <StatusBadge
                            label={r.passed ? 'Pass' : 'Fail'}
                            variant={r.passed ? 'green' : 'red'}
                          />
                        ) : (
                          <StatusBadge label="Pending" variant="slate" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : exams.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No exams scheduled"
          description="Scheduled mid-term, final, and practical exams will appear here."
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Exam Title & Type</th>
                  <th className="px-4 py-3">Schedule & Room</th>
                  <th className="px-4 py-3">Max / Pass</th>
                  {!isStudent && <th className="px-4 py-3">Marks Entered</th>}
                  {!isStudent && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exams.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-brand-700">
                        {ex.subject_code}
                      </p>
                      <p className="text-xs text-slate-600">{ex.subject_name}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{ex.title}</p>
                      <StatusBadge label={ex.exam_type} variant="indigo" className="mt-1" />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">{ex.exam_date}</p>
                      <p>
                        {ex.start_time} – {ex.end_time} • {ex.room}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {ex.max_marks} / {ex.passing_marks}
                    </td>
                    {!isStudent && (
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {ex.graded_count} / {ex.total_students}
                      </td>
                    )}
                    {!isStudent && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openMarksSheet(ex)}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                          >
                            <ClipboardEdit className="h-3.5 w-3.5" />
                            {user?.role === 'coordinator' ? 'View Marks' : 'Enter Marks'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(ex)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Schedule Exam Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Schedule Exam">
        <form onSubmit={handleCreateExam} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
            <select
              value={form.subject_id}
              onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              required
            >
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="DBMS Final Exam"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
              <select
                value={form.exam_type}
                onChange={(e) => setForm({ ...form, exam_type: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="Mid-Term">Mid-Term</option>
                <option value="Final">Final</option>
                <option value="Practical">Practical</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                value={form.exam_date}
                onChange={(e) => setForm({ ...form, exam_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start</label>
              <input
                type="time"
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End</label>
              <input
                type="time"
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Room</label>
              <input
                value={form.room}
                onChange={(e) => setForm({ ...form, room: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Max Marks</label>
              <input
                type="number"
                min={1}
                value={form.max_marks}
                onChange={(e) => setForm({ ...form, max_marks: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Passing</label>
              <input
                type="number"
                min={0}
                value={form.passing_marks}
                onChange={(e) => setForm({ ...form, passing_marks: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Scheduling...' : 'Schedule Exam'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Marks Entry Modal */}
      <Modal
        open={marksModal.open}
        onClose={() => setMarksModal({ open: false, exam: null, sheet: [], canEdit: false })}
        title={`Marks Entry — ${marksModal.exam?.title || ''}`}
        subtitle={`${marksModal.exam?.subject_code || ''} • Max ${marksModal.exam?.max_marks || 0} (Pass ${marksModal.exam?.passing_marks || 0})`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Reg No.</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Marks</th>
                  <th className="py-2 pr-3">Remarks</th>
                  <th className="py-2 text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {marksModal.sheet.map((row) => (
                  <tr key={row.student_id}>
                    <td className="py-2 pr-3 font-mono text-xs text-slate-600">{row.reg_number}</td>
                    <td className="py-2 pr-3 font-medium text-slate-900">{row.full_name}</td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={0}
                        max={marksModal.exam?.max_marks}
                        disabled={!marksModal.canEdit}
                        value={row.marks_obtained}
                        onChange={(e) =>
                          updateMarkDraft(row.student_id, 'marks_obtained', e.target.value)
                        }
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-xs disabled:bg-slate-100"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="text"
                        disabled={!marksModal.canEdit}
                        value={row.remarks}
                        onChange={(e) => updateMarkDraft(row.student_id, 'remarks', e.target.value)}
                        placeholder="Optional note"
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs disabled:bg-slate-100"
                      />
                    </td>
                    <td className="py-2 text-right">
                      <StatusBadge
                        label={row.grade}
                        variant={row.grade === 'Pending' ? 'slate' : statusVariantFor(row.grade)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {marksModal.canEdit && (
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMarksModal({ open: false, exam: null, sheet: [], canEdit: false })}
                className="rounded-xl border px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveMarks}
                disabled={busy}
                className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
              >
                {busy ? 'Saving...' : 'Save All Marks'}
              </button>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        title="Delete Exam"
        message={`Delete "${confirmDelete?.title}" and all entered student marks?`}
        loading={busy}
      />
    </div>
  );
}
