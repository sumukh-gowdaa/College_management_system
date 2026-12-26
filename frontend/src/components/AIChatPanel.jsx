import React, { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, RotateCcw, AlertCircle, Bot, ShieldAlert } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { SafeMarkdown } from './SafeMarkdown';

const ROLE_PROMPTS = {
  student: [
    'Summarize my attendance & how many classes I need for 75%',
    'What assignments do I have pending?',
    'Show my demo fee balance and upcoming due dates',
    "Show me another student's grades (test privacy guard)",
  ],
  faculty: [
    'Which subjects am I teaching and how many submissions await grading?',
    'List students below 75% attendance in my assigned subjects',
    "Show Meera Iyer's fee balance (test privacy guard)",
  ],
  coordinator: [
    'Give me a summary of my department attendance metrics',
    'What is the official attendance condonation policy?',
    'Draft a department review agenda',
  ],
  admin: [
    'Summarize campus-wide totals and demo fee collection',
    'List students below 75% attendance across departments',
    'Summarize the approved attendance & fee FAQ policies',
  ],
};

export function AIChatPanel({ compact = false }) {
  const { user } = useAuth();
  const [configured, setConfigured] = useState(null);
  const [modelName, setModelName] = useState('gemini-2.0-flash');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Hello **${user?.full_name || 'there'}**! I'm your CampusSphere AI Academic Assistant. Ask me about your role-scoped attendance, assignments, exams, timetables, or policies.`,
      source: 'system',
      groundingNote: null,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    api
      .get('/ai/status')
      .then((res) => {
        setConfigured(res.configured);
        if (res.model) setModelName(res.model);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setError('');
    const nextMessages = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const historyPayload = nextMessages.slice(-8, -1).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await api.post('/assistant', {
        message: content,
        history: historyPayload,
      });
      setConfigured(res.configured);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          mode: res.mode || res.source || 'model',
          source: res.source || 'model',
          groundingNote: res.groundingNote || null,
        },
      ]);
    } catch (err) {
      setError(err.message || 'Failed to get AI response.');
    } finally {
      setSending(false);
    }
  };

  const resetChat = () => {
    setError('');
    setMessages([
      {
        role: 'assistant',
        content: `Conversation cleared. How can I help you with your academic tasks today, **${user?.full_name}**?`,
        source: 'system',
        groundingNote: null,
      },
    ]);
  };

  const quickPrompts = ROLE_PROMPTS[user?.role] || ROLE_PROMPTS.student;

  return (
    <div className={`flex flex-col ${compact ? 'h-full' : 'h-[calc(100vh-12rem)] min-h-[500px]'}`}>
      {/* Config notice bar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              configured ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
          />
          <span className="truncate font-medium text-slate-600">
            {configured === null
              ? 'Checking AI status...'
              : configured
              ? `Gemini live (${modelName}) · RBAC guard active`
              : 'Rule-based Demo Assistant · 5 Approved FAQs (add GEMINI_API_KEY in backend/.env)'}
          </span>
        </div>
        <button
          type="button"
          onClick={resetChat}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-700"
          title="Reset conversation"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Clear</span>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.map((msg, idx) => {
          const isUser = msg.role === 'user';
          const isGuard = msg.source === 'privacy-guard';
          const isDemo =
            msg.mode === 'faq-fallback' ||
            msg.source === 'faq-fallback' ||
            msg.source === 'rule-based-demo';
          return (
            <div
              key={idx}
              className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!isUser && (
                <div
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${
                    isGuard ? 'bg-amber-600' : isDemo ? 'bg-indigo-700' : 'bg-brand-600'
                  }`}
                >
                  {isGuard ? <ShieldAlert className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>
              )}
              <div className="max-w-[85%] space-y-1">
                <div
                  className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-brand-600 text-white rounded-br-sm'
                      : isGuard
                      ? 'bg-amber-50 text-amber-950 border border-amber-200 rounded-bl-sm'
                      : isDemo
                      ? 'bg-indigo-50/70 text-slate-800 border border-indigo-200/80 rounded-bl-sm'
                      : 'bg-slate-100 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  {isUser ? msg.content : <SafeMarkdown content={msg.content} />}
                </div>
                {!isUser && msg.groundingNote && (
                  <p className="text-[11px] text-slate-400 px-1">{msg.groundingNote}</p>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Sparkles className="h-3.5 w-3.5 animate-pulse" />
            </div>
            <div className="rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-2.5 text-sm text-slate-500 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" />
              <span
                className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce"
                style={{ animationDelay: '0.15s' }}
              />
              <span
                className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce"
                style={{ animationDelay: '0.3s' }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Quick suggestions */}
      {messages.length <= 2 && (
        <div className="border-t border-slate-100 px-4 pt-2.5 pb-1 flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              disabled={sending}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 transition-colors disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="border-t border-slate-200 bg-white p-3"
      >
        <div className="flex items-end gap-2">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder="Ask your academic assistant..."
            className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50 transition-colors"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
