import React from 'react';

const VARIANT_CLASSES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-rose-50 text-rose-700 ring-rose-200',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
};

export function StatusBadge({ label, variant = 'slate', className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${VARIANT_CLASSES[variant] || VARIANT_CLASSES.slate} ${className}`}
    >
      {label}
    </span>
  );
}

export function statusVariantFor(value) {
  switch (String(value || '').toLowerCase()) {
    case 'present':
    case 'paid':
    case 'graded':
    case 'pass':
    case 'a+':
    case 'a':
      return 'green';
    case 'late':
    case 'partial':
    case 'submitted':
    case 'pending':
    case 'b+':
    case 'b':
    case 'c':
      return 'amber';
    case 'absent':
    case 'fail':
    case 'f':
    case 'at risk':
      return 'red';
    case 'admin':
      return 'indigo';
    default:
      return 'slate';
  }
}
