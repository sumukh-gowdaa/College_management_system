import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  FileText,
  ExternalLink,
  Upload,
  Trash2,
  Eye,
  Download,
  CheckCircle2,
  Link2,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StatusBadge, statusVariantFor } from '../components/ui/StatusBadge';

export function AssignmentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isStudent = user?.role === 'student';
  const canCreate = user?.role === 'faculty' || user?.role === 'admin';

  const [assignments, setAssignments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [submitModal, setSubmitModal] = useState(null);
  const [subsModal, setSubsModal] = useState({ open: false, assignment: null, submissions: [], canGrade: false });
  const [gradeDrafts, setGradeDrafts] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(null);

  const [createForm, setCreateForm] = useState({
    subject_id: '',
    title: '',
    description: '',
    due_date: '',
    max_marks: 25,
    reference_link: '',
  });

  const [submitMode, setSubmitMode] = useState('link');
  const [submitUrl, setSubmitUrl] = useState('');
  const [submitFile, setSubmitFile] = useState(null);
  const [submitNotes, setSubmitNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, sRes] = await Promise.all([
        api.get('/assignments'),
        api.get('/academics/subjects'),
      ]);
      setAssignments(aRes.assignments || []);
      setSubjects(sRes.subjects || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/assignments', {
        ...createForm,
        subject_id: Number(createForm.subject_id),
        max_marks: Number(createForm.max_marks),
      });
      toast.success('Assignment published.');
      setCreateOpen(false);
      setCreateForm({ subject_id: '', title: '', description: '', due_date: '', max_marks: 25, reference_link: '' });
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openSubmit = (assignment) => {
    setSubmitModal(assignment);
    setSubmitMode(assignment.my_submission?.submission_type || 'link');
    setSubmitUrl(assignment.my_submission?.submission_url || '');
    setSubmitFile(null);
    setSubmitNotes(assignment.my_submission?.notes || '');
  };

  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    if (!submitModal) return;
    if (submitMode === 'link' && !submitUrl.trim()) {
      toast.error('Please enter a valid http/https submission link.');
      return;
    }
    if (submitMode === 'file' && !submitFile) {
      toast.error('Please choose a file to upload.');
      return;
    }

    setBusy(true);
    try {
      const formData = new FormData();
      if (submitMode === 'file' && submitFile) {
        formData.append('file', submitFile);
      } else {
        formData.append('submission_url', submitUrl.trim());
      }
      formData.append('notes', submitNotes.trim());
      const res = await api.post(`/assignments/${submitModal.id}/submit`, formData, {
        isFormData: true,
      });
      toast.success(res.message);
      setSubmitModal(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openSubmissions = async (assignment) => {
    try {
      const res = await api.get(`/assignments/${assignment.id}/submissions`);
      const drafts = {};
      (res.submissions || []).forEach((s) => {
        drafts[s.id] = {
          marks_obtained: s.marks_obtained !== null && s.marks_obtained !== undefined ? String(s.marks_obtained) : '',
          feedback: s.feedback || '',
        };
      });
      setGradeDrafts(drafts);
      setSubsModal({
        open: true,
        assignment: res.assignment,
        submissions: res.submissions || [],
        canGrade: Boolean(res.can_grade),
      });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSaveGrade = async (subId) => {
    const draft = gradeDrafts[subId];
    if (!draft || draft.marks_obtained === '') {
      toast.error('Please enter marks before saving.');
      return;
    }
    try {
      await api.put(`/assignments/submissions/${subId}/grade`, {
        marks_obtained: Number(draft.marks_obtained),
        feedback: draft.feedback || '',
      });
      toast.success('Submission graded.');
      openSubmissions(subsModal.assignment);
      loadData();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await api.del(`/assignments/${confirmDelete.id}`);
      toast.success('Assignment deleted.');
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
        title="Assignments"
        description={
          isStudent
            ? 'Track due dates, submit a file or link, and review faculty feedback.'
            : 'Publish assignments for assigned subjects and review or grade student submissions.'
        }
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => {
                setCreateForm({
                  subject_id: subjects[0]?.id ? String(subjects[0].id) : '',
                  title: '',
                  description: '',
                  due_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                  max_marks: 25,
                  reference_link: '',
                });
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Publish Assignment
            </button>
          )
        }
      />

      {loading ? (
        <LoadingSpinner label="Loading assignments..." />
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No assignments yet"
          description={
            isStudent
              ? 'Assignments published for your semester subjects will appear here.'
              : 'Click "Publish Assignment" to create your first coursework task.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {assignments.map((a) => {
            const sub = a.my_submission;
            const statusLabel = isStudent ? a.student_status : `${a.submission_count}/${a.total_students} submitted`;
            const badgeVar = isStudent ? statusVariantFor(a.student_status) : 'indigo';
            return (
              <Card key={a.id} className="flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-brand-700">
                        {a.subject_code} • Due {a.due_date}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">{a.title}</h3>
                    </div>
                    <StatusBadge label={statusLabel} variant={badgeVar} />
                  </div>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {a.description || 'No additional instructions provided.'}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>Max Marks: {a.max_marks}</span>
                    {a.reference_link && (
                      <a
                        href={a.reference_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-brand-600 font-medium hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Reference
                      </a>
                    )}
                  </div>

                  {isStudent && sub && (
                    <div className="mt-3 rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-700 flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          {sub.submission_type === 'file' ? sub.file_original_name : 'Link submitted'}
                        </span>
                        {sub.status === 'Graded' && (
                          <span className="font-bold text-emerald-700">
                            {sub.marks_obtained} / {a.max_marks}
                          </span>
                        )}
                      </div>
                      {sub.submission_type === 'file' ? (
                        <a
                          href={api.downloadUrl(`/assignments/submissions/${sub.id}/download`)}
                          className="inline-flex items-center gap-1 text-brand-600 hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" /> Download my file
                        </a>
                      ) : (
                        <a
                          href={sub.submission_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-brand-600 hover:underline truncate max-w-full"
                        >
                          <Link2 className="h-3.5 w-3.5 shrink-0" /> {sub.submission_url}
                        </a>
                      )}
                      {sub.feedback && (
                        <p className="text-slate-600 italic pt-1">&ldquo;{sub.feedback}&rdquo;</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                  {isStudent ? (
                    <button
                      type="button"
                      onClick={() => openSubmit(a)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {sub ? 'Resubmit Work' : 'Submit Work'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => openSubmissions(a)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" /> Submissions ({a.submission_count})
                      </button>
                      {canCreate && (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(a)}
                          className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete ${a.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Assignment Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Publish New Assignment">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
            <select
              value={createForm.subject_id}
              onChange={(e) => setCreateForm({ ...createForm, subject_id: e.target.value })}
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
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
            <input
              value={createForm.title}
              onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
              placeholder="Graph Algorithms Lab"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Instructions</label>
            <textarea
              rows={3}
              value={createForm.description}
              onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                value={createForm.due_date}
                onChange={(e) => setCreateForm({ ...createForm, due_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Max Marks</label>
              <input
                type="number"
                min={1}
                value={createForm.max_marks}
                onChange={(e) => setCreateForm({ ...createForm, max_marks: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Reference Link (optional)
            </label>
            <input
              type="url"
              value={createForm.reference_link}
              onChange={(e) => setCreateForm({ ...createForm, reference_link: e.target.value })}
              placeholder="https://..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Student Submit Modal */}
      <Modal
        open={Boolean(submitModal)}
        onClose={() => setSubmitModal(null)}
        title={`Submit: ${submitModal?.title || ''}`}
        subtitle={`Due ${submitModal?.due_date || ''}`}
      >
        <form onSubmit={handleStudentSubmit} className="space-y-4">
          <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubmitMode('link')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                submitMode === 'link' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Submit Link
            </button>
            <button
              type="button"
              onClick={() => setSubmitMode('file')}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                submitMode === 'file' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Upload File
            </button>
          </div>

          {submitMode === 'link' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Submission URL (GitHub, Drive, Docs)
              </label>
              <input
                type="url"
                value={submitUrl}
                onChange={(e) => setSubmitUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Choose File (PDF, DOC/DOCX, PPT, XLSX, PNG/JPG, ZIP — max 5MB)
              </label>
              <input
                type="file"
                onChange={(e) => setSubmitFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-brand-700"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes (optional)</label>
            <textarea
              rows={2}
              value={submitNotes}
              onChange={(e) => setSubmitNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSubmitModal(null)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Submitting...' : 'Submit Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Faculty Submissions & Grading Modal */}
      <Modal
        open={subsModal.open}
        onClose={() => setSubsModal({ open: false, assignment: null, submissions: [], canGrade: false })}
        title={`Submissions — ${subsModal.assignment?.title || ''}`}
        subtitle={`${subsModal.assignment?.subject_code || ''} • Max ${subsModal.assignment?.max_marks || 0} marks`}
        maxWidth="max-w-2xl"
      >
        {subsModal.submissions.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No student submissions yet.</p>
        ) : (
          <div className="space-y-4">
            {subsModal.submissions.map((sub) => {
              const draft = gradeDrafts[sub.id] || { marks_obtained: '', feedback: '' };
              return (
                <div key={sub.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {sub.full_name}{' '}
                        <span className="font-mono text-xs font-normal text-slate-500">
                          ({sub.reg_number})
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">Submitted {sub.submitted_at}</p>
                    </div>
                    <StatusBadge label={sub.status} variant={statusVariantFor(sub.status)} />
                  </div>

                  {sub.submission_type === 'file' ? (
                    <a
                      href={api.downloadUrl(`/assignments/submissions/${sub.id}/download`)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" /> {sub.file_original_name}
                    </a>
                  ) : (
                    <a
                      href={sub.submission_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline break-all"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" /> {sub.submission_url}
                    </a>
                  )}
                  {sub.notes && <p className="text-xs text-slate-600">{sub.notes}</p>}

                  {subsModal.canGrade && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="number"
                        min={0}
                        max={subsModal.assignment?.max_marks}
                        placeholder={`Marks / ${subsModal.assignment?.max_marks}`}
                        value={draft.marks_obtained}
                        onChange={(e) =>
                          setGradeDrafts((prev) => ({
                            ...prev,
                            [sub.id]: { ...draft, marks_obtained: e.target.value },
                          }))
                        }
                        className="w-full sm:w-32 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Feedback comment"
                        value={draft.feedback}
                        onChange={(e) =>
                          setGradeDrafts((prev) => ({
                            ...prev,
                            [sub.id]: { ...draft, feedback: e.target.value },
                          }))
                        }
                        className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveGrade(sub.id)}
                        className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                      >
                        Save Grade
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        title="Delete Assignment"
        message={`Delete "${confirmDelete?.title}" and all linked student submissions?`}
        loading={busy}
      />
    </div>
  );
}
