import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  CalendarCheck,
  AlertTriangle,
  FileText,
  CreditCard,
  Award,
  Clock,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api } from '../api/client';
import { useAuth, ROLE_LABELS } from '../context/AuthContext';
import { Card, PageHeader } from '../components/ui/PageHeader';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { StatusBadge } from '../components/ui/StatusBadge';

const PIE_COLORS = ['#10b981', '#f59e0b'];

function KpiCard({ title, value, subtitle, icon: Icon, tone = 'indigo' }) {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
  };
  return (
    <Card className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>}
      </div>
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
    </Card>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get('/dashboard/summary')
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading dashboard analytics..." />;
  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const { role, kpis, charts } = data;
  const formatINR = (val) => `₹${Number(val || 0).toLocaleString('en-IN')}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.full_name?.split(' ')[0]}`}
        description={`${ROLE_LABELS[role]} overview • ${user?.department_name || 'Campus-Wide Scope'}${
          user?.semester ? ` • Semester ${user.semester}` : ''
        }`}
        badge={
          <StatusBadge label={user?.reg_number} variant="indigo" />
        }
        actions={
          role === 'faculty' ? (
            <Link
              to="/attendance"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              Mark Attendance <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : role === 'admin' ? (
            <Link
              to="/academics"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              Academic Setup <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : null
        }
      />

      {/* Role-Specific KPI Grid */}
      {role === 'student' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Overall Attendance"
            value={`${kpis.overallAttendance}%`}
            subtitle={
              kpis.belowThresholdSubjects > 0
                ? `${kpis.belowThresholdSubjects} subject(s) below 75%`
                : 'Above 75% requirement'
            }
            icon={CalendarCheck}
            tone={kpis.overallAttendance < 75 ? 'rose' : 'emerald'}
          />
          <KpiCard
            title="Pending Assignments"
            value={kpis.pendingAssignments}
            subtitle="Ready to submit"
            icon={FileText}
            tone={kpis.pendingAssignments > 0 ? 'amber' : 'emerald'}
          />
          <KpiCard
            title="Fee Balance (Demo)"
            value={formatINR(kpis.feeBalance)}
            subtitle="Synthetic demo record"
            icon={CreditCard}
            tone={kpis.feeBalance > 0 ? 'amber' : 'emerald'}
          />
          <KpiCard
            title="Exam Average"
            value={`${kpis.avgExamScore}%`}
            subtitle="Across published exams"
            icon={Award}
            tone="indigo"
          />
        </div>
      )}

      {role === 'faculty' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Assigned Subjects"
            value={kpis.assignedSubjects}
            subtitle="Active semester load"
            icon={BookOpen}
            tone="indigo"
          />
          <KpiCard
            title="Published Assignments"
            value={kpis.totalAssignments}
            subtitle="In your subjects"
            icon={FileText}
            tone="emerald"
          />
          <KpiCard
            title="Pending Grading"
            value={kpis.ungradedSubmissions}
            subtitle="Student submissions"
            icon={Award}
            tone={kpis.ungradedSubmissions > 0 ? 'amber' : 'emerald'}
          />
          <KpiCard
            title="At-Risk (<75%)"
            value={kpis.atRiskCount}
            subtitle="Student-subject alerts"
            icon={AlertTriangle}
            tone={kpis.atRiskCount > 0 ? 'rose' : 'emerald'}
          />
        </div>
      )}

      {(role === 'admin' || role === 'coordinator') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            title="Active Students"
            value={kpis.students}
            subtitle={`${kpis.faculty} faculty members`}
            icon={Users}
            tone="indigo"
          />
          <KpiCard
            title="Avg Attendance"
            value={`${kpis.overallAttendance}%`}
            subtitle={`${kpis.atRiskCount} student(s) below 75%`}
            icon={CalendarCheck}
            tone={kpis.overallAttendance < 75 ? 'rose' : 'emerald'}
          />
          <KpiCard
            title="Fee Collected (Demo)"
            value={formatINR(kpis.feeCollected)}
            subtitle={`Pending: ${formatINR(kpis.feePending)}`}
            icon={CreditCard}
            tone="amber"
          />
          <KpiCard
            title="Subjects & Reviews"
            value={kpis.subjects}
            subtitle={`${kpis.pendingReviews} submissions to grade`}
            icon={GraduationCap}
            tone="indigo"
          />
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {role === 'student'
                  ? 'Subject-wise Attendance (%)'
                  : role === 'faculty'
                  ? 'Average Attendance by Assigned Subject'
                  : 'Attendance Breakdown by Subject (%)'}
              </h2>
              <p className="text-xs text-slate-500">Dashed line indicates the 75% minimum target</p>
            </div>
            <Link to="/attendance" className="text-xs font-semibold text-brand-600 hover:underline">
              View Details
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={charts.attendanceBySubject || []}
                margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  formatter={(v) => [`${v}%`, 'Attendance']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine y={75} stroke="#e11d48" strokeDasharray="4 4" />
                <Bar dataKey="percentage" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {(charts.attendanceBySubject || []).map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.percentage < 75 ? '#e11d48' : '#4f46e5'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {role === 'faculty' ? (
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Today&apos;s Classes ({data.todayName})
              </h2>
              <Clock className="h-4 w-4 text-slate-400" />
            </div>
            {data.todayClasses?.length ? (
              <div className="space-y-2.5">
                {data.todayClasses.map((cls, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-brand-700">
                      <span>{cls.subject_code}</span>
                      <span>
                        {cls.start_time} – {cls.end_time}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 mt-1">{cls.subject_name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">Room {cls.room}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-8 text-center">
                No classes scheduled for {data.todayName}.
              </p>
            )}
          </Card>
        ) : (
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Fee Summary (Demo)</h2>
                <p className="text-xs text-slate-500">Synthetic data only</p>
              </div>
              <Link to="/fees" className="text-xs font-semibold text-brand-600 hover:underline">
                Open Ledger
              </Link>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.feeBreakdown || []}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={4}
                  >
                    {(charts.feeBreakdown || []).map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatINR(val)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}
      </div>

      {/* Bottom Actionable Lists */}
      {role === 'student' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Pending Assignments</h2>
              <Link to="/assignments" className="text-xs font-semibold text-brand-600 hover:underline">
                View All
              </Link>
            </div>
            {data.pendingAssignments?.length ? (
              <div className="divide-y divide-slate-100">
                {data.pendingAssignments.map((a) => (
                  <div key={a.id} className="flex items-center justify-between py-2.5 gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{a.title}</p>
                      <p className="text-xs text-slate-500">
                        {a.subject_code} • Due {a.due_date}
                      </p>
                    </div>
                    <StatusBadge label="Pending" variant="amber" />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-emerald-700 py-6 text-center">
                All caught up! No pending assignments.
              </p>
            )}
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Today&apos;s Timetable ({data.todayName})
              </h2>
              <Link to="/academics" className="text-xs font-semibold text-brand-600 hover:underline">
                Full Week
              </Link>
            </div>
            {data.todayClasses?.length ? (
              <div className="space-y-2">
                {data.todayClasses.map((cls, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {cls.subject_code} — {cls.subject_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {cls.faculty_name} • Room {cls.room}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-brand-700 shrink-0 ml-2">
                      {cls.start_time}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-6 text-center">
                No classes scheduled for {data.todayName}.
              </p>
            )}
          </Card>
        </div>
      ) : (
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-600" />
                Students Below 75% Attendance Threshold
              </h2>
              <p className="text-xs text-slate-500">Early warning list for academic follow-up</p>
            </div>
            <Link to="/attendance" className="text-xs font-semibold text-brand-600 hover:underline">
              Full Report
            </Link>
          </div>
          {data.atRiskStudents?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-xs font-semibold text-slate-500">
                    <th className="py-2 pr-4">Reg No.</th>
                    <th className="py-2 pr-4">Student</th>
                    <th className="py-2 pr-4">{role === 'faculty' ? 'Subject' : 'Dept'}</th>
                    <th className="py-2 pr-4">Attended</th>
                    <th className="py-2 text-right">Percentage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.atRiskStudents.map((st, idx) => (
                    <tr key={`${st.student_id}-${st.subject_code || idx}`} className="bg-rose-50/30">
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-700">
                        {st.reg_number}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{st.full_name}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">
                        {st.subject_code || st.department_code}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">
                        {st.attended} / {st.total}
                      </td>
                      <td className="py-2.5 text-right">
                        <StatusBadge label={`${st.percentage}%`} variant="red" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-emerald-700 py-6 text-center">
              Great news — no students are currently below 75% attendance.
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
