import { useCallback, useEffect, useState } from 'react';
import { Menu, MessageSquareText } from 'lucide-react';
import { INITIAL_ASSIGNMENTS, ROLE_PROFILES } from './data/portalData.ts';
import type {
  AssignmentItem,
  ChatMessage,
  NavView,
  PortalRole,
} from './types/portal.ts';
import { Sidebar } from './components/Sidebar.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { AttendanceView } from './components/AttendanceView.tsx';
import { TimetableView } from './components/TimetableView.tsx';
import { AssignmentsView } from './components/AssignmentsView.tsx';
import { FeesExamsView } from './components/FeesExamsView.tsx';
import { AssistantView } from './components/AssistantView.tsx';

const VIEW_LABELS: Record<NavView, string> = {
  overview: 'Overview',
  attendance: 'Attendance',
  timetable: 'Timetable',
  assignments: 'Assignments',
  'fees-exams': 'Fees & Exams',
  assistant: 'Academic Assistant',
};

const STORAGE_ROLE_KEY = 'alderbrook_portal_role';
const STORAGE_ASSIGNMENTS_KEY = 'alderbrook_portal_assignments';

function formatClockTime(): string {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const [activeView, setActiveView] = useState<NavView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [activeRole, setActiveRole] = useState<PortalRole>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ROLE_KEY);
      if (
        saved === 'student' ||
        saved === 'faculty' ||
        saved === 'coordinator' ||
        saved === 'admin'
      ) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return 'student';
  });

  const [assignments, setAssignments] = useState<AssignmentItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ASSIGNMENTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return INITIAL_ASSIGNMENTS;
  });

  const [messagesByRole, setMessagesByRole] = useState<Record<PortalRole, ChatMessage[]>>({
    student: [],
    faculty: [],
    coordinator: [],
    admin: [],
  });
  const [isAssistantLoading, setIsAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [lastSubmittedQuery, setLastSubmittedQuery] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ROLE_KEY, activeRole);
    } catch {
      // Ignore storage access errors
    }
  }, [activeRole]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ASSIGNMENTS_KEY, JSON.stringify(assignments));
    } catch {
      // Ignore storage access errors
    }
  }, [assignments]);

  const handleSelectRole = (role: PortalRole) => {
    setActiveRole(role);
    setAssistantError(null);
  };

  const handleToggleSubmitAssignment = (assignmentId: string) => {
    setAssignments((prev) =>
      prev.map((item) => {
        if (item.id !== assignmentId || item.status === 'graded') return item;
        const nextStatus: AssignmentItem['status'] =
          item.status === 'submitted'
            ? item.dueDate < '2026-12-25'
              ? 'overdue'
              : 'pending'
            : 'submitted';
        return { ...item, status: nextStatus };
      })
    );
  };

  const sendAssistantMessage = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;

      const roleAtCall = activeRole;
      const existingHistory = messagesByRole[roleAtCall];
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: clean,
        timestamp: formatClockTime(),
        roleAtTime: roleAtCall,
      };

      setLastSubmittedQuery(clean);
      setAssistantError(null);
      setMessagesByRole((prev) => ({
        ...prev,
        [roleAtCall]: [...prev[roleAtCall], userMsg],
      }));
      setIsAssistantLoading(true);

      try {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: roleAtCall,
            message: clean,
            history: existingHistory
              .filter((m) => m.source !== 'privacy-guard')
              .slice(-6)
              .map((m) => ({
                sender: m.sender,
                text: m.text,
              })),
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            typeof data?.error === 'string'
              ? data.error
              : 'Unable to get a response from the Academic Assistant.'
          );
        }

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text:
            typeof data?.reply === 'string'
              ? data.reply
              : "I don't have that information in the current portal records. Please contact the Department Coordinator or Admin.",
          timestamp: formatClockTime(),
          roleAtTime: roleAtCall,
          source: data?.source === 'privacy-guard' ? 'privacy-guard' : 'model',
          groundingNote:
            typeof data?.groundingNote === 'string' ? data.groundingNote : undefined,
        };

        setMessagesByRole((prev) => ({
          ...prev,
          [roleAtCall]: [...prev[roleAtCall], assistantMsg],
        }));
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to contact the Academic Assistant right now.';
        setAssistantError(message);
      } finally {
        setIsAssistantLoading(false);
      }
    },
    [activeRole, messagesByRole]
  );

  const handleAskPromptFromOverview = (prompt: string) => {
    setActiveView('assistant');
    setPendingPrompt(prompt);
  };

  const handleClearChat = () => {
    setMessagesByRole((prev) => ({
      ...prev,
      [activeRole]: [],
    }));
    setAssistantError(null);
  };

  const handleRetryLast = () => {
    if (lastSubmittedQuery && !isAssistantLoading) {
      void sendAssistantMessage(lastSubmittedQuery);
    }
  };

  const activeProfile = ROLE_PROFILES[activeRole];

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] text-[#0F172A]">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        activeRole={activeRole}
        onSelectRole={handleSelectRole}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb | concise utility label | 1 primary action */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-[#E2E8F0] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-md p-2 -ml-2 text-[#475569] hover:bg-[#F1F3F6] hover:text-[#0F172A] shrink-0 cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-[14px] min-w-0 truncate">
              <span className="text-[#64748B] hidden sm:inline whitespace-nowrap">
                Alderbrook Portal
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#0F172A] truncate">
                {VIEW_LABELS[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-[12.5px] text-[#64748B] whitespace-nowrap">
              {activeProfile.label} · Sample Data
            </span>
            {activeView !== 'assistant' && (
              <button
                type="button"
                onClick={() => setActiveView('assistant')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-[#172E4C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                Ask Assistant
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-8 py-7 sm:py-9">
          {activeView === 'overview' && (
            <OverviewView
              activeRole={activeRole}
              assignments={assignments}
              onNavigate={setActiveView}
              onAskPrompt={handleAskPromptFromOverview}
            />
          )}

          {activeView === 'attendance' && (
            <AttendanceView activeRole={activeRole} />
          )}

          {activeView === 'timetable' && (
            <TimetableView activeRole={activeRole} />
          )}

          {activeView === 'assignments' && (
            <AssignmentsView
              activeRole={activeRole}
              assignments={assignments}
              onToggleSubmit={handleToggleSubmitAssignment}
            />
          )}

          {activeView === 'fees-exams' && (
            <FeesExamsView activeRole={activeRole} />
          )}

          {activeView === 'assistant' && (
            <AssistantView
              activeRole={activeRole}
              messages={messagesByRole[activeRole]}
              isLoading={isAssistantLoading}
              errorText={assistantError}
              pendingPrompt={pendingPrompt}
              onConsumePendingPrompt={() => setPendingPrompt(null)}
              onSendMessage={(text) => {
                void sendAssistantMessage(text);
              }}
              onClearChat={handleClearChat}
              onRetryLast={handleRetryLast}
            />
          )}
        </main>

        <footer className="border-t border-[#E2E8F0] bg-white px-4 sm:px-8 py-4">
          <div className="max-w-[1220px] mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[12px] text-[#64748B]">
            <span>Alderbrook Institute of Technology · College Management Portal</span>
            <span>Synthetic sample data for demonstration · No real payments processed</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
