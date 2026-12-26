import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  GraduationCap,
  LayoutDashboard,
  MessageSquareText,
  ReceiptText,
  X,
} from 'lucide-react';
import { ROLE_PROFILES } from '../data/portalData.ts';
import type { NavView, PortalRole } from '../types/portal.ts';
import { ROLE_AVATARS } from '../utils/avatars.ts';
import { Avatar } from './Avatar.tsx';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  activeRole: PortalRole;
  onSelectRole: (role: PortalRole) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'attendance', label: 'Attendance', icon: CheckSquare },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
  { id: 'assignments', label: 'Assignments', icon: BookOpen },
  { id: 'fees-exams', label: 'Fees & Exams', icon: ReceiptText },
  { id: 'assistant', label: 'Academic Assistant', icon: MessageSquareText },
];

const ROLE_ORDER: PortalRole[] = ['student', 'faculty', 'coordinator', 'admin'];

export function Sidebar({
  activeView,
  onSelectView,
  activeRole,
  onSelectRole,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const profile = ROLE_PROFILES[activeRole];

  const handleNavClick = (view: NavView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#E2E8F0]">
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#E2E8F0]">
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A5F] text-white shrink-0">
            <GraduationCap className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <span className="font-display text-[15px] font-semibold tracking-tight text-[#0F172A] whitespace-nowrap">
            Alderbrook Portal
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-md p-2 text-[#475569] hover:bg-[#F1F3F6] hover:text-[#0F172A] cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Portal navigation" className="flex-1 overflow-y-auto px-3 py-5">
        <p className="px-3 mb-2 text-[12px] font-medium text-[#64748B]">Workspace</p>
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-[#334155] hover:bg-[#F1F3F6] hover:text-[#0F172A]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-[#64748B]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-[#E2E8F0] p-4 space-y-3.5 bg-[#FAFBFD]">
        <div>
          <p className="text-[12px] font-medium text-[#64748B] mb-2">Session Role</p>
          <div
            role="group"
            aria-label="Switch active session role"
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#EBEEF3] p-1"
          >
            {ROLE_ORDER.map((roleKey) => {
              const roleMeta = ROLE_PROFILES[roleKey];
              const selected = activeRole === roleKey;
              return (
                <button
                  key={roleKey}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectRole(roleKey)}
                  className={`rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    selected
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {roleMeta.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <Avatar
            src={ROLE_AVATARS[activeRole]}
            alt={`Portrait of ${profile.name}`}
            name={profile.name}
            sizeClass="h-9 w-9"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#0F172A] truncate">
              {profile.name}
            </p>
            <p className="text-[12px] text-[#64748B] font-mono tabular-nums truncate">
              {profile.identifier}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden lg:block lg:w-[252px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
