import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, RotateCcw, ShieldCheck } from 'lucide-react';
import { Card } from './ui/PageHeader';
import { api } from '../api/client';
import {
  ATTENDANCE_MINIMUM_PERCENT,
  calculateAttendancePercentage,
  classesCanMiss,
  classesNeededForTarget,
  getAttendanceStatus,
  getAttendanceStatusLabel,
} from '../utils/academicRules';

/**
 * Interactive 75% Attendance Target Planner ported from alderbrook-college-portal/AttendanceView.tsx
 * options: Array<{ key: string, label: string, attended: number, total: number }>
 */
export function AttendanceTargetPlanner({ options = [], title = 'Attendance Target Planner' }) {
  const [selectedKey, setSelectedKey] = useState(options[0]?.key || '');
  const [extraAttended, setExtraAttended] = useState(2);
  const [extraMissed, setExtraMissed] = useState(0);
  const [policies, setPolicies] = useState([]);

  useEffect(() => {
    if (options.length > 0 && !options.some((o) => o.key === selectedKey)) {
      const belowFirst = options.find(
        (o) => calculateAttendancePercentage(o.attended, o.total) < ATTENDANCE_MINIMUM_PERCENT
      );
      setSelectedKey((belowFirst || options[0]).key);
    }
  }, [options, selectedKey]);

  useEffect(() => {
    api
      .get('/attendance/policies')
      .then((res) => setPolicies(res.policies || []))
      .catch(() => {});
  }, []);

  const record = useMemo(
    () => options.find((o) => o.key === selectedKey) || options[0] || null,
    [options, selectedKey]
  );

  if (!record) return null;

  const projectedAttended = record.attended + extraAttended;
  const projectedTotal = record.total + extraAttended + extraMissed;
  const projectedPct = calculateAttendancePercentage(projectedAttended, projectedTotal);
  const projectedStatus = getAttendanceStatus(projectedPct);
  const projectedNeeded = classesNeededForTarget(
    projectedAttended,
    projectedTotal,
    ATTENDANCE_MINIMUM_PERCENT
  );
  const projectedMargin = classesCanMiss(
    projectedAttended,
    projectedTotal,
    ATTENDANCE_MINIMUM_PERCENT
  );

  const barColor =
    projectedStatus === 'eligible'
      ? 'bg-emerald-600'
      : projectedStatus === 'borderline'
      ? 'bg-amber-500'
      : 'bg-rose-600';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <Card className="lg:col-span-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Calculator className="h-4 w-4 text-brand-600" />
              {title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Simulate upcoming attended or missed classes against the 75% exam eligibility requirement.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setExtraAttended(0);
              setExtraMissed(0);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline self-start sm:self-auto"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="planner-record" className="block text-xs font-semibold text-slate-700 mb-1">
              Subject / Record
            </label>
            <select
              id="planner-record"
              value={record.key}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
            >
              {options.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label} ({opt.attended}/{opt.total})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="planner-attended" className="block text-xs font-semibold text-slate-700 mb-1">
              Future Attended
            </label>
            <input
              id="planner-attended"
              type="number"
              min={0}
              max={60}
              value={extraAttended}
              onChange={(e) =>
                setExtraAttended(Math.max(0, Math.min(60, Number(e.target.value) || 0)))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="planner-missed" className="block text-xs font-semibold text-slate-700 mb-1">
              Future Missed
            </label>
            <input
              id="planner-missed"
              type="number"
              min={0}
              max={60}
              value={extraMissed}
              onChange={(e) =>
                setExtraMissed(Math.max(0, Math.min(60, Number(e.target.value) || 0)))
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        {/* Visual bar with 75% marker */}
        <div>
          <div className="relative h-3 w-full rounded-full bg-slate-200 overflow-visible">
            <div
              className={`h-full rounded-full transition-all duration-200 ${barColor}`}
              style={{ width: `${Math.min(100, projectedPct)}%` }}
            />
            <div
              aria-hidden="true"
              title="75% minimum threshold"
              className="absolute -top-1 -bottom-1 left-[75%] w-0.5 bg-slate-900"
            />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-slate-400 font-mono">
            <span>0%</span>
            <span className="text-slate-600 font-semibold">75% threshold</span>
            <span>100%</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
          <div>
            <p className="text-xs text-slate-500">Projected Ratio</p>
            <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-slate-900">
              {projectedAttended}/{projectedTotal}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Projected %</p>
            <p
              className={`mt-0.5 text-xl font-bold font-mono tabular-nums ${
                projectedStatus === 'eligible'
                  ? 'text-emerald-700'
                  : projectedStatus === 'borderline'
                  ? 'text-amber-700'
                  : 'text-rose-700'
              }`}
            >
              {projectedPct.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Outcome</p>
            <p className="mt-1 text-xs font-semibold text-slate-800 leading-snug">
              {projectedStatus === 'eligible'
                ? `Eligible (can miss ${projectedMargin} more)`
                : `${getAttendanceStatusLabel(projectedStatus)} • Need +${projectedNeeded} consecutive`}
            </p>
          </div>
        </div>
      </Card>

      <Card className="lg:col-span-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Approved Attendance Policy
        </h2>
        {policies.length > 0 ? (
          <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
            {policies.map((p) => (
              <div key={p.ext_id} className="space-y-1">
                <p className="font-semibold text-slate-800">{p.question}</p>
                <p>{p.answer}</p>
                {p.last_updated && (
                  <p className="text-[11px] text-slate-400">Updated {p.last_updated}</p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-600 leading-relaxed">
            Minimum <strong>75%</strong> attendance is required per subject to sit for end-semester
            examinations. Both <em>Present</em> and <em>Late</em> count as attended. Students between
            65% and 74.9% fall in the condonation band and should contact their Department Coordinator.
          </p>
        )}
      </Card>
    </div>
  );
}
