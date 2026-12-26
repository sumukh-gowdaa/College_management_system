import { useState } from 'react';
import { Copy, Check, ChevronDown } from 'lucide-react';
import type { SeedDataset } from '../types/seed';

interface FaqViewProps {
  data: SeedDataset;
}

export function FaqView({ data }: FaqViewProps) {
  const [openId, setOpenId] = useState<string | null>(data.faqKnowledgeBase[0]?.id ?? null);
  const [copied, setCopied] = useState(false);

  const userMap = new Map(data.users.map((u) => [u.id, u]));

  const handleCopyFaqJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data.faqKnowledgeBase, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Approved FAQ Knowledge Base
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            5 curated, institution-approved Q&A entries structured for grounding your external AI
            chatbot without inventing policy details.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyFaqJson}
          className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied FAQ JSON' : 'Copy FAQ JSON'}</span>
        </button>
      </div>

      <section className="rounded-md border border-slate-200 bg-white divide-y divide-slate-200">
        {data.faqKnowledgeBase.map((faq, idx) => {
          const isOpen = openId === faq.id;
          const approver = userMap.get(faq.approvedBy);

          return (
            <div key={faq.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : faq.id)}
                className="w-full flex items-start justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-medium text-slate-500">
                    <span className="font-mono text-slate-400 mr-2">0{idx + 1}.</span>
                    <span>{faq.category}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>Approved by {approver?.fullName ?? faq.approvedBy}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="tabular-nums">Updated {faq.lastUpdated}</span>
                  </div>
                  <h2 className="text-base font-semibold text-slate-900">{faq.question}</h2>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 mt-1 shrink-0 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-5 pb-5 pt-0.5">
                  <p className="text-sm leading-relaxed text-slate-700 max-w-3xl pl-0 sm:pl-7">
                    {faq.answer}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
