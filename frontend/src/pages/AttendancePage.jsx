import React, { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, AlertTriangle, Save, ClipboardList } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Card, PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { EmptyState } from '../components/ui/EmptyState';
import { StatusBadge, statusVariantFor } from '../components/ui/StatusBadge';
import { AttendanceTargetPlanner } from '../components/AttendanceTargetPlanner';

export function AttendancePage() {
  const { user } = useAuth();
  const toast = useToast();
  const isStudent = user?.role === 'student';
  const canMark = user?.role === 'faculty' || user?.role === 'admin';

  const [tab, setTab] = useState(canMark ? 'mark' : 'report');
  const [loading, setLoading] = useState(true);

  // Student view state
  const [studentData, setStudentData] = useState(null);
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('');

  // Faculty/Admin/Coordinator state
  const [subjects, setSubjects] = useState([]);
  const [sheetSubjectId, setSheetSubjectId] = useState('');
  const [sheetDate, setSheetDate] = useState(new Date().toISOString().slice(0, 10));
  const [sheet, setSheet] = useState([]);
  const [sheetCanEdit, setSheetCanEdit] = useState(false);
  const [saving, setSaving] = useState(false);

  // Report state
  const [report, setReport] = useState([]);
  const [belowOnly, setBelowOnly] = useState(false);
  const [atRiskCount, setAtRiskCount] = useState(0);

  const loadStudentAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const qs = selectedSubjectFilter ? `?subject_id=${selectedSubjectFilter}` : '';
      const res = await api.get(`/attendance/my${qs}`);
      setStudentData(res);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedSubjectFilter, toast]);

  const loadSubjects = useCallback(async () => {
    try {
      const res = await api.get('/academics/subjects');
      const list = res.subjects || [];
      setSubjects(list);
      if (list.length && !sheetSubjectId) {
        setSheetSubjectId(String(list[0].id));
      }
    } catch (err) {
      toast.error(err.message);
    }
  }, [sheetSubjectId, toast]);

  const loadSheet = useCallback(async () => {
    if (!sheetSubjectId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get(
        `/attendance/sheet?subject_id=${sheetSubjectId}&date=${sheetDate}`
      );
      setSheet(res.sheet || []);
      setSheetCanEdit(Boolean(res.can_edit));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [sheetSubjectId, sheetDate, toast]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const qs = belowOnly ? '?below_only=true' : '';
      const res = await api.get(`/attendance/report${qs}`);
      setReport(res.records || []);
      setAtRiskCount(res.at_risk_count || 0);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [belowOnly, toast]);

  useEffect(() => {
    if (isStudent) {
      loadStudentAttendance();
    } else {
      loadSubjects();
    }
  }, [isStudent, loadStudentAttendance, loadSubjects]);

  useEffect(() => {
    if (isStudent) return;
    if (tab === 'mark') loadSheet();
    else loadReport();
  }, [isStudent, tab, loadSheet, loadReport]);

  const updateRow = (studentId, field, value) => {
    setSheet((prev) =>
      prev.map((row) => (row.student_id === studentId ? { ...row, [field]: value } : row))
    );
  };

  const markAllStatus = (status) => {
    setSheet((prev) => prev.map((r) => ({ ...r, status })));
  };

  const handleSaveSheet = async () => {
    if (!sheetSubjectId || !sheet.length) return;
    setSaving(true);
    try {
      const res = await api.post('/attendance/mark', {
        subject_id: Number(sheetSubjectId),
        attendance_date: sheetDate,
        records: sheet.map((r) => ({
          student_id: r.student_id,
          status: r.status,
          remarks: r.remarks || '',
        })),
      });
      toast.success(res.message);
      loadSheet();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (isStudent) {
    if (loading && !studentData) return <LoadingSpinner label="Loading your attendance..." />;
    const overall = studentData?.overall || { percentage: 0, attended_classes: 0, total_classes: 0 };

    return (
      <div className="space-y-6">
        <PageHeader
          title="My Attendance"
          description="Formula: (Attended / Total) × 100 • Present and Late count as attended. Subjects below 75% are highlighted."
          badge={
            overall.below_threshold ? (
              <StatusBadge label={`Overall ${overall.percentage}% — Below 75%`} variant="red" />
            ) : (
              <StatusBadge label={`Overall ${overall.percentage}%`} variant="green" />
            )
          }
        />

        {overall.below_threshold && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600" />
            <div>
              <p className="font-semibold">Attendance Alert: Below 75% Minimum</p>
              <p className="text-xs text-rose-700 mt-0.5">
                You have attended {overall.attended_classes} of {overall.total_classes} classes.
                Please attend upcoming lectures consistently to stay eligible for exams.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(studentData?.subjects || []).map((s) => (
            <Card
              key={s.subject_id}
              className={s.below_threshold ? 'border-rose-300 bg-rose-50/40' : ''}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs font-semibold text-brand-700">{s.subject_code}</p>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5">{s.subject_name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{s.faculty_name}</p>
                </div>
                <StatusBadge
                  label={s.total_classes > 0 ? `${s.percentage}%` : 'No data'}
                  variant={s.below_threshold ? 'red' : s.total_classes > 0 ? 'green' : 'slate'}
                />
              </div>

              <div className="mt-4">
                <div className="relative h-2.5 w-full rounded-full bg-slate-200 overflow-visible">
                  <div
                    className={`h-full rounded-full transition-all ${
                      s.below_threshold ? (s.attendance_status === 'borderline' ? 'bg-amber-500' : 'bg-rose-600') : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(100, s.percentage)}%` }}
                  />
                  <div
                    aria-hidden="true"
                    title="75% threshold"
                    className="absolute -top-0.5 -bottom-0.5 left-[75%] w-[1.5px] bg-slate-900/60"
                  />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Attended: <strong>{s.attended_classes}</strong> / {s.total_classes}
                  </span>
                  <span className={s.below_threshold ? 'font-semibold text-rose-700' : 'font-semibold text-emerald-700'}>
                    {s.below_threshold
                      ? `Need +${s.classes_needed_for_75} for 75%`
                      : `Can miss ${s.classes_can_miss}`}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <AttendanceTargetPlanner
          title="Interactive 75% Attendance Target Planner"
          options={(studentData?.subjects || []).map((s) => ({
            key: String(s.subject_id),
            label: `${s.subject_code} — ${s.subject_name}`,
            attended: s.attended_classes,
            total: s.total_classes,
          }))}
        />

        <Card padding="p-0" className="overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-900">Date-wise Attendance Log</h2>
            <select
              value={selectedSubjectFilter}
              onChange={(e) => setSelectedSubjectFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">All Subjects</option>
              {(studentData?.subjects || []).map((s) => (
                <option key={s.subject_id} value={s.subject_id}>
                  {s.subject_code} — {s.subject_name}
                </option>
              ))}
            </select>
          </div>
          {studentData?.logs?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Subject</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentData.logs.map((log) => (
                    <tr key={log.id} className={log.status === 'Absent' ? 'bg-rose-50/30' : ''}>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-700">
                        {log.attendance_date}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="font-semibold text-slate-800">{log.subject_code}</span>{' '}
                        <span className="text-xs text-slate-500">{log.subject_name}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge label={log.status} variant={statusVariantFor(log.status)} />
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">{log.remarks || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">No attendance logs yet.</div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Management"
        description={
          user?.role === 'faculty'
            ? 'Mark subject-wise and date-wise attendance ONLY for your assigned classes. Below 75% students are flagged automatically.'
            : 'Oversee department/campus attendance percentages and flag students below 75%.'
        }
        badge={
          atRiskCount > 0 && tab === 'report' ? (
            <StatusBadge label={`${atRiskCount} Below 75%`} variant="red" />
          ) : null
        }
      />

      <div className="flex gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 w-fit">
        {canMark && (
          <button
            type="button"
            onClick={() => setTab('mark')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold ${
              tab === 'mark' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <CalendarCheck className="h-3.5 w-3.5" /> Mark Attendance
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('report')}
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold ${
            tab === 'report' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" /> Summary Report
        </button>
      </div>

      {tab === 'mark' ? (
        <div className="space-y-4">
          <Card padding="p-4" className="flex flex-col md:flex-row gap-3 items-stretch md:items-end justify-between">
            <div className="flex flex-col sm:flex-row gap-3 flex-1">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={sheetSubjectId}
                  onChange={(e) => setSheetSubjectId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {subjects.length === 0 && <option value="">No assigned subjects</option>}
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name} (Sem {s.semester})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={sheetDate}
                  onChange={(e) => setSheetDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            {sheetCanEdit && sheet.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => markAllStatus('Present')}
                  className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  All Present
                </button>
                <button
                  type="button"
                  onClick={handleSaveSheet}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Attendance'}
                </button>
              </div>
            )}
          </Card>

          {loading ? (
            <LoadingSpinner label="Loading class roster..." />
          ) : sheet.length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title="No students enrolled"
              description="Select a subject with enrolled students to mark attendance."
            />
          ) : (
            <Card padding="p-0" className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Reg No.</th>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Cumulative %</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sheet.map((row) => (
                      <tr
                        key={row.student_id}
                        className={row.below_threshold ? 'bg-rose-50/40' : 'hover:bg-slate-50/60'}
                      >
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {row.reg_number}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-900">{row.full_name}</span>
                            {row.below_threshold && <StatusBadge label="At Risk" variant="red" />}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <span
                            className={`font-semibold ${
                              row.below_threshold ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {row.percentage}%
                          </span>{' '}
                          <span className="text-slate-400">
                            ({row.attended_classes}/{row.total_classes})
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5">
                            {['Present', 'Absent', 'Late'].map((st) => (
                              <button
                                key={st}
                                type="button"
                                disabled={!sheetCanEdit}
                                onClick={() => updateRow(row.student_id, 'status', st)}
                                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                                  row.status === st
                                    ? st === 'Present'
                                      ? 'bg-emerald-600 text-white'
                                      : st === 'Absent'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-amber-500 text-white'
                                    : 'text-slate-500 hover:bg-slate-100'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            disabled={!sheetCanEdit}
                            value={row.remarks}
                            onChange={(e) => updateRow(row.student_id, 'remarks', e.target.value)}
                            placeholder="Optional note"
                            className="w-full max-w-[180px] rounded-lg border border-slate-200 px-2.5 py-1 text-xs disabled:bg-slate-100"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={belowOnly}
                onChange={(e) => setBelowOnly(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              Show only students below 75% attendance
            </label>
          </div>

          {loading ? (
            <LoadingSpinner label="Generating attendance report..." />
          ) : report.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No matching attendance records"
              description={
                belowOnly
                  ? 'All students are currently at or above the 75% attendance requirement.'
                  : 'Attendance summary will appear once classes are marked.'
              }
            />
          ) : (
            <Card padding="p-0" className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Reg No.</th>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Attended / Total</th>
                      <th className="px-4 py-3">Margin / Needed</th>
                      <th className="px-4 py-3 text-right">Percentage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.map((r, i) => (
                      <tr
                        key={`${r.student_id}-${r.subject_id}-${i}`}
                        className={r.below_threshold ? 'bg-rose-50/40' : ''}
                      >
                        <td className="px-4 py-3 font-mono text-xs text-slate-700">
                          {r.reg_number}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{r.full_name}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">{r.subject_code}</span>{' '}
                          {r.subject_name}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {r.attended_classes} / {r.total_classes}
                        </td>
                        <td className="px-4 py-3 text-xs font-mono">
                          {r.below_threshold ? (
                            <span className="font-semibold text-rose-700">
                              Need +{r.classes_needed_for_75}
                            </span>
                          ) : (
                            <span className="text-emerald-700">Can miss {r.classes_can_miss}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <StatusBadge
                            label={`${r.percentage}%${r.below_threshold ? ' (At Risk)' : ''}`}
                            variant={r.below_threshold ? 'red' : 'green'}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {report.length > 0 && (
            <AttendanceTargetPlanner
              title="Student Attendance Recovery Simulator (75% Target)"
              options={report.map((r) => ({
                key: `${r.student_id}-${r.subject_id}`,
                label: `${r.reg_number} · ${r.subject_code} — ${r.full_name}`,
                attended: r.attended_classes,
                total: r.total_classes,
              }))}
            />
          )}
        </div>
      )}
    </div>
  );
}
