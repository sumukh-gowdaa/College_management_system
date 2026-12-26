import { useMemo, useState } from 'react';
import { Copy, Check, WrapText } from 'lucide-react';
import type { DatasetSectionKey, SeedDataset } from '../types/seed';

interface RawJsonViewProps {
  data: SeedDataset;
}

const SLICE_OPTIONS: { key: 'all' | 'meta' | DatasetSectionKey; label: string }[] = [
  { key: 'all', label: 'Full Dataset' },
  { key: 'meta', label: 'meta' },
  { key: 'roles', label: 'roles' },
  { key: 'departments', label: 'departments' },
  { key: 'courses', label: 'courses' },
  { key: 'semesters', label: 'semesters' },
  { key: 'subjects', label: 'subjects' },
  { key: 'users', label: 'users' },
  { key: 'profiles', label: 'profiles' },
  { key: 'timetable', label: 'timetable' },
  { key: 'attendance', label: 'attendance' },
  { key: 'assignments', label: 'assignments' },
  { key: 'feeRecords', label: 'feeRecords' },
  { key: 'exams', label: 'exams' },
  { key: 'examResults', label: 'examResults' },
  { key: 'faqKnowledgeBase', label: 'faqKnowledgeBase' },
];

export function RawJsonView({ data }: RawJsonViewProps) {
  const [selectedSlice, setSelectedSlice] = useState<'all' | 'meta' | DatasetSectionKey>('all');
  const [wrapLines, setWrapLines] = useState(true);
  const [copied, setCopied] = useState(false);

  const jsonString = useMemo(() => {
    const payload = selectedSlice === 'all' ? data : { [selectedSlice]: data[selectedSlice] };
    return JSON.stringify(payload, null, 2);
  }, [data, selectedSlice]);

  const byteSize = useMemo(() => new Blob([jsonString]).size, [jsonString]);
  const lineCount = useMemo(() => jsonString.split('\n').length, [jsonString]);

  const recordCount = useMemo(() => {
    if (selectedSlice === 'all') return 14;
    if (selectedSlice === 'meta') return Object.keys(data.meta).length;
    return data[selectedSlice].length;
  }, [data, selectedSlice]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Raw JSON Explorer</h1>
        <p className="mt-1 text-sm text-slate-600">
          Valid, pretty-printed JSON ready for Express, MongoDB, PostgreSQL, or Firestore seeding
          scripts. Filter any collection slice below to inspect or copy just that subset.
        </p>
      </div>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 px-5 py-3.5 border-b border-slate-200 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="json-slice-select" className="text-xs font-medium text-slate-600">
              Collection slice
            </label>
            <select
              id="json-slice-select"
              value={selectedSlice}
              onChange={(e) =>
                setSelectedSlice(e.target.value as 'all' | 'meta' | DatasetSectionKey)
              }
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900"
            >
              {SLICE_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setWrapLines((prev) => !prev)}
              aria-pressed={wrapLines}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                wrapLines
                  ? 'border-[#1E3A8A]/30 bg-[#1E3A8A]/8 text-[#1E3A8A]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <WrapText className="h-3.5 w-3.5" />
              <span>Wrap lines</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-xs text-slate-500 font-mono tabular-nums flex items-center gap-2.5">
              <span>
                {selectedSlice === 'all'
                  ? `${recordCount} collections`
                  : selectedSlice === 'meta'
                    ? `${recordCount} keys`
                    : `${recordCount} records`}
              </span>
              <span aria-hidden="true">·</span>
              <span>{lineCount} lines</span>
              <span aria-hidden="true">·</span>
              <span>{(byteSize / 1024).toFixed(1)} KB</span>
            </div>

            {selectedSlice !== 'all' && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copied slice' : 'Copy slice'}</span>
              </button>
            )}
          </div>
        </div>

        <pre
          data-testid="raw-json-output"
          className={`p-5 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed overflow-auto max-h-[640px] ${
            wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
          }`}
        >
          <code>{jsonString}</code>
        </pre>
      </section>
    </div>
  );
}
