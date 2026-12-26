import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAuth, ROLE_LABELS } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StatusBadge } from '../components/ui/StatusBadge';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const isAdmin = currentUser?.role === 'admin';

  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');

  const [modal, setModal] = useState({ open: false, editing: null });
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    reg_number: '',
    full_name: '',
    email: '',
    password: '',
    role: 'student',
    department_id: '',
    course_id: '',
    semester: 5,
    phone: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (roleFilter) qs.set('role', roleFilter);
      if (search.trim()) qs.set('search', search.trim());
      const [userRes, deptRes, courseRes] = await Promise.all([
        api.get(`/users?${qs.toString()}`),
        api.get('/academics/departments'),
        api.get('/academics/courses'),
      ]);
      setUsers(userRes.users || []);
      setDepartments(deptRes.departments || []);
      setCourses(courseRes.courses || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search, toast]);

  useEffect(() => {
    const timer = setTimeout(loadData, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openModal = (editing = null) => {
    if (editing) {
      setForm({
        reg_number: editing.reg_number,
        full_name: editing.full_name,
        email: editing.email,
        password: '',
        role: editing.role,
        department_id: editing.department_id ? String(editing.department_id) : '',
        course_id: editing.course_id ? String(editing.course_id) : '',
        semester: editing.semester || 5,
        phone: editing.phone || '',
      });
    } else {
      setForm({
        reg_number: '',
        full_name: '',
        email: '',
        password: '',
        role: 'student',
        department_id: departments[0]?.id ? String(departments[0].id) : '',
        course_id: courses[0]?.id ? String(courses[0].id) : '',
        semester: 5,
        phone: '',
      });
    }
    setModal({ open: true, editing });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!modal.editing && form.password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        reg_number: form.reg_number.trim(),
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        role: form.role,
        department_id: form.role === 'admin' ? null : Number(form.department_id) || null,
        course_id: form.role === 'student' ? Number(form.course_id) || null : null,
        semester: form.role === 'student' ? Number(form.semester) : null,
        phone: form.phone.trim(),
      };
      if (form.password.trim()) payload.password = form.password;

      if (modal.editing) {
        await api.put(`/users/${modal.editing.id}`, payload);
        toast.success('User updated successfully.');
      } else {
        await api.post('/users', payload);
        toast.success('User created successfully.');
      }
      setModal({ open: false, editing: null });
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
      await api.del(`/users/${confirmDelete.id}`);
      toast.success('User deleted.');
      setConfirmDelete(null);
      loadData();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const roleBadge = (role) => {
    if (role === 'admin') return 'indigo';
    if (role === 'coordinator') return 'amber';
    if (role === 'faculty') return 'green';
    return 'slate';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? 'User Management' : currentUser?.role === 'coordinator' ? 'Department Roster' : 'Enrolled Students'}
        description={
          isAdmin
            ? 'Create, edit, and manage Admin, Coordinator, Faculty, and Student accounts.'
            : currentUser?.role === 'coordinator'
            ? `Directory of faculty and students in ${currentUser?.department_name}.`
            : 'Students currently enrolled in your assigned subjects.'
        }
        actions={
          isAdmin && (
            <button
              type="button"
              onClick={() => openModal(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" /> Add User
            </button>
          )
        }
      />

      {/* Search & Role Filter */}
      <Card padding="p-4" className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or registration number..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm focus:border-brand-500 focus:bg-white focus:outline-none"
          />
        </div>
        {currentUser?.role !== 'faculty' && (
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Roles</option>
            {isAdmin && <option value="admin">Administrators</option>}
            <option value="coordinator">Dept. Coordinators</option>
            <option value="faculty">Faculty</option>
            <option value="student">Students</option>
          </select>
        )}
      </Card>

      {loading ? (
        <LoadingSpinner label="Loading roster..." />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No users match your filter"
          description="Try clearing the search query or selecting a different role."
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">Reg No.</th>
                  <th className="px-4 py-3">Name & Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Course / Sem</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                      {u.reg_number}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{u.full_name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={ROLE_LABELS[u.role]} variant={roleBadge(u.role)} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.department_code || 'All'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {u.role === 'student' ? `${u.course_code || ''} • Sem ${u.semester}` : '—'}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openModal(u)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-brand-700"
                            aria-label={`Edit ${u.full_name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {u.id !== currentUser.id && (
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(u)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Delete ${u.full_name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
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

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, editing: null })}
        title={modal.editing ? 'Edit User' : 'Create User'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Registration Number
              </label>
              <input
                value={form.reg_number}
                onChange={(e) => setForm({ ...form, reg_number: e.target.value })}
                placeholder="CS2024007"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              >
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
                <option value="coordinator">Dept. Coordinator</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password {modal.editing && '(leave blank to keep)'}
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                required={!modal.editing}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          {form.role !== 'admin' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
              <select
                value={form.department_id}
                onChange={(e) => setForm({ ...form, department_id: e.target.value })}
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
          )}
          {form.role === 'student' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                <select
                  value={form.course_id}
                  onChange={(e) => setForm({ ...form, course_id: e.target.value })}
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
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal({ open: false, editing: null })}
              className="rounded-xl border px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button type="submit" disabled={busy} className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
              {busy ? 'Saving...' : 'Save User'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        title="Delete User Account"
        message={`Delete ${confirmDelete?.full_name} (${confirmDelete?.reg_number})? Linked attendance, submissions, and fee records will also be deleted.`}
        loading={busy}
      />
    </div>
  );
}
