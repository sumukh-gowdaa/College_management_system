import { useEffect, useRef, useState } from 'react';
import { Loader2, RotateCcw, Send } from 'lucide-react';
import { QUICK_PROMPTS_BY_ROLE, ROLE_PROFILES } from '../data/portalData.ts';
import type { ChatMessage, PortalRole } from '../types/portal.ts';
import { ROLE_AVATARS } from '../utils/avatars.ts';
import { Avatar } from './Avatar.tsx';
import { SafeMarkdown } from './SafeMarkdown.tsx';

interface AssistantViewProps {
  activeRole: PortalRole;
  messages: ChatMessage[];
  isLoading: boolean;
  errorText: string | null;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  onSendMessage: (text: string) => void;
  onClearChat: () => void;
  onRetryLast: () => void;
}

const PORTAL_RULES = [
  'Role & Privacy: Never discloses another student’s personal grades, fees, or attendance.',
  'Strict Grounding: Answers strictly from approved portal sample records; refers missing details to the Coordinator or Admin.',
  'Attendance Formula: (Classes Attended / Total Classes Held) × 100, with the 75% minimum noted.',
  'Concise Format: Clear bullet points for schedules, fee breakdowns, and multi-step guidance.',
  'Synthetic Data Notice: All records and receipts shown are synthetic sample data; no real payments occur.',
];

export function AssistantView({
  activeRole,
  messages,
  isLoading,
  errorText,
  pendingPrompt,
  onConsumePendingPrompt,
  onSendMessage,
  onClearChat,
  onRetryLast,
}: AssistantViewProps) {
  const [inputValue, setInputValue] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const profile = ROLE_PROFILES[activeRole];
  const quickPrompts = QUICK_PROMPTS_BY_ROLE[activeRole];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (pendingPrompt) {
      onConsumePendingPrompt();
      onSendMessage(pendingPrompt);
    }
  }, [pendingPrompt, onConsumePendingPrompt, onSendMessage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    setInputValue('');
    onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-[#0F172A]">
            AI Academic Assistant
          </h1>
          <p className="mt-1.5 text-[14px] text-[#64748B]">
            <span>Scoped to {profile.label} session</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>{profile.name}</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span className="font-mono">{profile.identifier}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClearChat}
          disabled={messages.length === 0 && !errorText}
          className="inline-flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-[13px] font-medium text-[#334155] hover:bg-[#F1F3F6] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          New Chat
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Main Conversation Workspace */}
        <section
          aria-label="Academic assistant conversation"
          className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-xl flex flex-col min-h-[580px] max-h-[calc(100vh-200px)] overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            {messages.length === 0 ? (
              <div className="py-8 max-w-xl space-y-6">
                <div className="space-y-2">
                  <h2 className="text-[19px] font-semibold text-[#0F172A]">
                    Ask about attendance, schedules, assignments, fees, or exams
                  </h2>
                  <p className="text-[14px] text-[#64748B] leading-relaxed">
                    Answers are grounded strictly in the approved synthetic sample data for
                    your active <strong className="text-[#0F172A]">{profile.label}</strong>{' '}
                    role. Requests outside your role scope are politely declined.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[12px] font-medium text-[#64748B]">
                    Suggested prompts for {profile.label}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => onSendMessage(prompt)}
                        className="text-left rounded-lg border border-[#E2E8F0] bg-[#FAFBFD] px-3.5 py-3 text-[13px] text-[#334155] hover:border-[#94A3B8] hover:text-[#0F172A] transition-colors leading-snug cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3.5 ${
                    msg.sender === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {msg.sender === 'assistant' ? (
                    <div className="w-full max-w-[92%] space-y-1.5">
                      <div className="flex items-center gap-2 text-[12px] text-[#64748B]">
                        <span className="font-semibold text-[#0F172A]">
                          Academic Assistant
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{msg.timestamp}</span>
                      </div>
                      <div
                        className={`rounded-xl px-4 py-3.5 border ${
                          msg.source === 'privacy-guard'
                            ? 'bg-[#FEF9F5] border-[#F3D8C2]'
                            : 'bg-[#FAFBFD] border-[#E2E8F0]'
                        }`}
                      >
                        <SafeMarkdown content={msg.text} />
                      </div>
                      {msg.groundingNote && (
                        <p className="text-[12px] text-[#64748B] px-1">
                          {msg.groundingNote}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-start gap-3 max-w-[85%]">
                      <div className="space-y-1 text-right">
                        <div className="text-[12px] text-[#64748B]">
                          <span>{ROLE_PROFILES[msg.roleAtTime].shortLabel}</span>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span className="font-mono tabular-nums">{msg.timestamp}</span>
                        </div>
                        <div className="rounded-xl bg-[#1E3A5F] text-white px-4 py-3 text-[14.5px] leading-relaxed text-left">
                          {msg.text}
                        </div>
                      </div>
                      <Avatar
                        src={ROLE_AVATARS[msg.roleAtTime]}
                        alt={`Portrait of ${ROLE_PROFILES[msg.roleAtTime].name}`}
                        name={ROLE_PROFILES[msg.roleAtTime].name}
                        sizeClass="h-8 w-8 mt-5"
                      />
                    </div>
                  )}
                </div>
              ))
            )}

            {isLoading && (
              <div
                data-testid="assistant-loading"
                className="flex items-center gap-2.5 text-[13.5px] text-[#64748B]"
              >
                <Loader2 className="h-4 w-4 animate-spin text-[#1E3A5F]" aria-hidden="true" />
                Checking approved {profile.label.toLowerCase()} records…
              </div>
            )}

            {errorText && (
              <div
                role="alert"
                className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5 text-[13.5px] text-[#991B1B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <span>{errorText}</span>
                <button
                  type="button"
                  onClick={onRetryLast}
                  className="text-[12.5px] font-semibold text-[#991B1B] underline self-start sm:self-auto whitespace-nowrap cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            <div ref={endRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-[#E2E8F0] p-4 bg-[#FAFBFD] space-y-2.5"
          >
            <div className="flex items-center gap-2.5">
              <label htmlFor="assistant-input" className="sr-only">
                Ask the Academic Assistant
              </label>
              <textarea
                id="assistant-input"
                ref={inputRef}
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Ask as ${profile.label} (attendance, timetable, fees, exam dates)…`}
                className="flex-1 resize-none rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 h-[44px] leading-[22px] text-[14px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#1E3A5F]"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2.5 text-[13.5px] font-medium text-white hover:bg-[#172E4C] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer h-[44px]"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Send
              </button>
            </div>
            <p className="text-[12px] text-[#64748B]">
              Responses use only synthetic sample records authorized for {profile.label}.
              Press Enter to send, Shift+Enter for a new line.
            </p>
          </form>
        </section>

        {/* Right Transparency & Rules Panel */}
        <aside className="xl:col-span-4 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-2">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              Session Data Scope
            </h2>
            <p className="text-[13px] text-[#475569] leading-relaxed">
              {profile.accessSummary}
            </p>
            <p className="pt-2 border-t border-[#F1F5F9] text-[12.5px] text-[#64748B]">
              Switch roles in the sidebar to inspect how record boundaries change.
            </p>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3">
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              Assistant Grounding Rules
            </h2>
            <ul className="space-y-2.5 text-[13px] text-[#475569] leading-relaxed">
              {PORTAL_RULES.map((rule, idx) => (
                <li key={idx} className="flex gap-2.5">
                  <span className="font-mono text-[12px] text-[#64748B] shrink-0 pt-0.5 tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
