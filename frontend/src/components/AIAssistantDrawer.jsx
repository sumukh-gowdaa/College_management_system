import React, { useEffect } from 'react';
import { Sparkles, X, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AIChatPanel } from './AIChatPanel';

export function AIAssistantDrawer({ open, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 bg-gradient-to-r from-brand-950 to-brand-800 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold leading-tight">AI Academic Assistant</h2>
              <p className="text-[11px] text-brand-200">Role-scoped CampusSphere helper</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Link
              to="/ai-assistant"
              onClick={onClose}
              className="rounded-lg p-1.5 text-brand-200 hover:bg-white/10 hover:text-white"
              title="Open full page"
              aria-label="Open full AI Assistant page"
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-brand-200 hover:bg-white/10 hover:text-white"
              aria-label="Close AI Assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0">
          <AIChatPanel compact />
        </div>
      </aside>
    </div>
  );
}
