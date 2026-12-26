import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, BookOpen, Calendar, Building2, UserCheck, Pencil } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StatusBadge } from '../components/ui/StatusBadge';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function AcademicsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';
  const canManageDept = user?.role === 'admin' || user?.role === 'coordinator';

  const [tab, setTab] = useState('timetable');
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [slots, setSlots] = useState([]);
  const [facultyOptions, setFacultyOptions] = useState([]);

  // Modals
  const [deptModal, setDeptModal] = useState(false);
  const [courseModal, setCourseModal] = useState(false);
  const [subjectModal, setSubjectModal] = useState({ open: false, editing: null });
  const [slotModal, setSlotModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  // Forms
  const [deptForm, setDeptForm] = useState({ code: '', name: '', description: '' });
  const [courseForm, setCourseForm] = useState({
    department_id: '',
    code: '',
    name: '',
    total_semesters: 8,
  });
  const [subjectForm, setSubjectForm] = useState({
    code: '',
    name: '',
    department_id: '',
    course_id: '',
    semester: 5,
    credits: 3,
    faculty_id: '',
  });
  const [slotForm, setSlotForm] = useState({
    subject_id: '',
    day_of_week: 'Monday',
    start_time: '09:00',
    end_time: '10:00',
    room: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [deptRes, courseRes, subjRes, timeRes] = await Promise.all([
        api.get('/academics/departments'),
        api.get('/academics/courses'),
        api.get('/academics/subjects'),
        api.get('/academics/timetable'),
      ]);
      setDepartments(deptRes.departments || []);
      setCourses(courseRes.courses || []);
      setSubjects(subjRes.subjects || []);
      setSlots(timeRes.slots || []);

      if (canManageDept) {
        const facRes = await api.get('/academics/faculty-options');
        setFacultyOptions(facRes.faculty || []);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [canManageDept, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateDept = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/academics/departments', deptForm);
      toast.success('Department created.');
      setDeptModal(false);
      setDeptForm({ code: '', name: '', description: '' });
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/academics/courses', courseForm);
      toast.success('Course created.');
      setCourseModal(false);
      setCourseForm({ department_id: '', code: '', name: '', total_semesters: 8 });
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openSubjectModal = (editing = null) => {
    if (editing) {
      setSubjectForm({
        code: editing.code,
        name: editing.name,
        department_id: String(editing.department_id),
        course_id: String(editing.course_id),
        semester: editing.semester,
        credits: editing.credits,
        faculty_id: editing.faculty_id ? String(editing.faculty_id) : '',
      });
    } else {
      const defaultDept = isAdmin ? departments[0]?.id || '' : user.department_id || '';
      const defaultCourse = courses.find((c) => Number(c.department_id) === Number(defaultDept))?.id || courses[0]?.id || '';
      setSubjectForm({
        code: '',
        name: '',
        department_id: String(defaultDept),
        course_id: String(defaultCourse),
        semester: 5,
        credits: 3,
        faculty_id: '',
      });
    }
    setSubjectModal({ open: true, editing });
  };

  const handleSaveSubject = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...subjectForm,
        department_id: Number(subjectForm.department_id),
        course_id: Number(subjectForm.course_id),
        semester: Number(subjectForm.semester),
        credits: Number(subjectForm.credits),
        faculty_id: subjectForm.faculty_id ? Number(subjectForm.faculty_id) : null,
      };
      if (subjectModal.editing) {
        await api.put(`/academics/subjects/${subjectModal.editing.id}`, payload);
        toast.success('Subject updated.');
      } else {
        await api.post('/academics/subjects', payload);
        toast.success('Subject added.');
      }
      setSubjectModal({ open: false, editing: null });
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/academics/timetable', {
        ...slotForm,
        subject_id: Number(slotForm.subject_id),
      });
      toast.success('Timetable slot added.');
      setSlotModal(false);
      setSlotForm({ subject_id: '', day_of_week: 'Monday', start_time: '09:00', end_time: '10:00', room: '' });
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await api.del(confirmDelete.endpoint);
      toast.success(confirmDelete.successMsg);
      setConfirmDelete(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { id: 'timetable', label: 'Weekly Timetable', icon: Calendar },
    { id: 'subjects', label: 'Subjects & Faculty', icon: BookOpen },
    ...(canManageDept ? [{ id: 'structure', label: 'Departments & Courses', icon: Building2 }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academics & Timetable"
        description={
          user?.role === 'student'
            ? `Your subjects and weekly schedule for ${user?.course_name || ''} Semester ${user?.semester || ''}`
            : user?.role === 'faculty'
            ? 'Your assigned subjects and weekly teaching schedule.'
            : 'Manage subjects, faculty mapping, departments, courses, and conflict-free weekly timetables.'
        }
        actions={
          canManageDept && (
            <>
              {tab === 'timetable' && (
                <button
                  type="button"
                  onClick={() => {
                    setSlotForm({
                      subject_id: subjects[0]?.id ? String(subjects[0].id) : '',
                      day_of_week: 'Monday',
                      start_time: '09:00',
                      end_time: '10:00',
                      room: '',
                    });
                    setSlotModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" /> Add Time Slot
                </button>
              )}
              {tab === 'subjects' && (
                <button
                  type="button"
                  onClick={() => openSubjectModal(null)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" /> Add Subject
                </button>
              )}
              {tab === 'structure' && isAdmin && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDeptModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="h-4 w-4" /> Department
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCourseForm({
                        department_id: departments[0]?.id ? String(departments[0].id) : '',
                        code: '',
                        name: '',
                        total_semesters: 8,
                      });
                      setCourseModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    <Plus className="h-4 w-4" /> Course
                  </button>
                </div>
              )}
            </>
          )
        }
      />

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 w-fit max-w-full">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading academic data..." />
      ) : tab === 'timetable' ? (
        slots.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No timetable slots yet"
            description="Scheduled weekly classes will appear here once added."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {DAYS.map((day) => {
              const daySlots = slots.filter((s) => s.day_of_week === day);
              return (
                <Card key={day} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <h3 className="text-sm font-bold text-slate-900">{day}</h3>
                    <StatusBadge
                      label={`${daySlots.length} class${daySlots.length === 1 ? '' : 'es'}`}
                      variant={daySlots.length ? 'indigo' : 'slate'}
                    />
                  </div>
                  {daySlots.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">No classes scheduled</p>
                  ) : (
                    <div className="space-y-2.5">
                      {daySlots.map((slot) => (
                        <div
                          key={slot.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs font-semibold text-brand-700">
                              <span>{slot.subject_code}</span>
                              <span className="text-slate-400">•</span>
                              <span>
                                {slot.start_time} – {slot.end_time}
                              </span>
                            </div>
                            <p className="text-sm font-medium text-slate-900 truncate mt-0.5">
                              {slot.subject_name}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {slot.faculty_name} • Room {slot.room}
                            </p>
                          </div>
                          {canManageDept && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  endpoint: `/academics/timetable/${slot.id}`,
                                  title: 'Remove Timetable Slot',
                                  message: `Remove ${slot.subject_code} on ${day} (${slot.start_time}–${slot.end_time})?`,
                                  successMsg: 'Timetable slot removed.',
                                })
                              }
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Remove slot"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )
      ) : tab === 'subjects' ? (
        subjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No subjects found"
            description="Add subjects and assign faculty members to begin tracking attendance and exams."
          />
        ) : (
          <Card padding="p-0" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Course / Sem</th>
                    <th className="px-4 py-3">Credits</th>
                    <th className="px-4 py-3">Mapped Faculty</th>
                    <th className="px-4 py-3">Students</th>
                    {canManageDept && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map((subj) => (
                    <tr key={subj.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-700">
                        {subj.code}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{subj.name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {subj.course_code} • Sem {subj.semester}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{subj.credits}</td>
                      <td className="px-4 py-3">
                        {subj.faculty_name ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                            <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                            {subj.faculty_name}
                          </span>
                        ) : (
                          <StatusBadge label="Unassigned" variant="amber" />
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{subj.enrolled_count}</td>
                      {canManageDept && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openSubjectModal(subj)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-brand-700"
                              title="Edit / Map Faculty"
                              aria-label={`Edit ${subj.code}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  endpoint: `/academics/subjects/${subj.id}`,
                                  title: 'Delete Subject',
                                  message: `Delete ${subj.code} (${subj.name}) and all linked timetable/attendance/assignment records?`,
                                  successMsg: 'Subject deleted.',
                                })
                              }
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Delete ${subj.code}`}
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
        )
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Departments</h2>
            <div className="divide-y divide-slate-100">
              {departments.map((d) => (
                <div key={d.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={d.code} variant="indigo" />
                      <span className="text-sm font-semibold text-slate-900">{d.name}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{d.description}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {d.course_count} course(s) • {d.subject_count} subject(s) • {d.student_count}{' '}
                      student(s) • {d.faculty_count} faculty
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          endpoint: `/academics/departments/${d.id}`,
                          title: 'Delete Department',
                          message: `Delete department ${d.name}? All courses and subjects under it will also be removed.`,
                          successMsg: 'Department deleted.',
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Courses / Programs</h2>
            <div className="divide-y divide-slate-100">
              {courses.map((c) => (
                <div key={c.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand-700">{c.code}</span>
                      <span className="text-sm font-semibold text-slate-900">{c.name}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {c.department_name} • {c.total_semesters} Semesters • {c.subject_count}{' '}
                      subjects • {c.student_count} students
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          endpoint: `/academics/courses/${c.id}`,
                          title: 'Delete Course',
                          message: `Delete course ${c.name}?`,
                          successMsg: 'Course deleted.',
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Modals */}
      <Modal open={deptModal} onClose={() => setDeptModal(false)} title="Add Department">
        <form onSubmit={handleCreateDept} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Code</label>
              <input
                value={deptForm.code}
                onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                placeholder="IT"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Name</label>
              <input
                value={deptForm.name}
                onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                placeholder="Information Technology"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={deptForm.description}
              onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDeptModal(false)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Saving...' : 'Create Department'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={courseModal} onClose={() => setCourseModal(false)} title="Add Course / Program">
        <form onSubmit={handleCreateCourse} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
            <select
              value={courseForm.department_id}
              onChange={(e) => setCourseForm({ ...courseForm, department_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              required
            >
              <option value="">Select department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course Code</label>
              <input
                value={courseForm.code}
                onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                placeholder="BTECH-AI"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semesters</label>
              <input
                type="number"
                min={1}
                max={12}
                value={courseForm.total_semesters}
                onChange={(e) => setCourseForm({ ...courseForm, total_semesters: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Course Name</label>
            <input
              value={courseForm.name}
              onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
              placeholder="B.Tech Artificial Intelligence"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCourseModal(false)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Saving...' : 'Create Course'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={subjectModal.open}
        onClose={() => setSubjectModal({ open: false, editing: null })}
        title={subjectModal.editing ? 'Edit Subject & Faculty Mapping' : 'Add Subject'}
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Code</label>
              <input
                value={subjectForm.code}
                onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
                placeholder="CS505"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subject Name</label>
              <input
                value={subjectForm.name}
                onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                placeholder="Cloud Computing"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={subjectForm.department_id}
                disabled={!isAdmin}
                onChange={(e) => setSubjectForm({ ...subjectForm, department_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100"
                required
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
              <select
                value={subjectForm.course_id}
                onChange={(e) => setSubjectForm({ ...subjectForm, course_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              >
                <option value="">Select course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
              <input
                type="number"
                min={1}
                max={12}
                value={subjectForm.semester}
                onChange={(e) => setSubjectForm({ ...subjectForm, semester: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Credits</label>
              <input
                type="number"
                min={1}
                max={10}
                value={subjectForm.credits}
                onChange={(e) => setSubjectForm({ ...subjectForm, credits: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Map Faculty</label>
              <select
                value={subjectForm.faculty_id}
                onChange={(e) => setSubjectForm({ ...subjectForm, faculty_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="">Unassigned</option>
                {facultyOptions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.full_name} ({f.department_code})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSubjectModal({ open: false, editing: null })}
              className="rounded-xl border px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Saving...' : 'Save Subject'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={slotModal} onClose={() => setSlotModal(false)} title="Add Weekly Timetable Slot">
        <form onSubmit={handleCreateSlot} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
            <select
              value={slotForm.subject_id}
              onChange={(e) => setSlotForm({ ...slotForm, subject_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              required
            >
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name} ({s.faculty_name || 'No faculty'})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Day</label>
              <select
                value={slotForm.day_of_week}
                onChange={(e) => setSlotForm({ ...slotForm, day_of_week: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Room</label>
              <input
                value={slotForm.room}
                onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                placeholder="A-201"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time</label>
              <input
                type="time"
                value={slotForm.start_time}
                onChange={(e) => setSlotForm({ ...slotForm, start_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">End Time</label>
              <input
                type="time"
                value={slotForm.end_time}
                onChange={(e) => setSlotForm({ ...slotForm, end_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSlotModal(false)} className="rounded-xl border px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Checking conflicts...' : 'Add Slot'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        title={confirmDelete?.title}
        message={confirmDelete?.message}
        loading={busy}
      />
    </div>
  );
}
