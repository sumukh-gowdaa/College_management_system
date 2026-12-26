import {
  LayoutGrid,
  Users,
  CalendarDays,
  CheckSquare,
  FileText,
  ReceiptText,
  GraduationCap,
  BookOpen,
  Braces,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';

export type NavTab =
  | 'overview'
  | 'users'
  | 'academics'
  | 'attendance'
  | 'assignments'
  | 'fees'
  | 'exams'
  | 'faqs'
  | 'json';

interface NavItem {
  id: NavTab;
  label: string;
  count?: number;
  icon: ReactNode;
}

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  counts: Record<NavTab, number | undefined>;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  counts,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navGroups: { heading: string; items: NavItem[] }[] = [
    {
      heading: 'Workspace',
      items: [
        { id: 'overview', label: 'Overview', icon: <LayoutGrid className="h-4 w-4 shrink-0" /> },
        { id: 'users', label: 'Users & Roles', count: counts.users, icon: <Users className="h-4 w-4 shrink-0" /> },
        { id: 'academics', label: 'Academics', count: counts.academics, icon: <CalendarDays className="h-4 w-4 shrink-0" /> },
      ],
    },
    {
      heading: 'Records',
      items: [
        { id: 'attendance', label: 'Attendance', count: counts.attendance, icon: <CheckSquare className="h-4 w-4 shrink-0" /> },
        { id: 'assignments', label: 'Assignments', count: counts.assignments, icon: <FileText className="h-4 w-4 shrink-0" /> },
        { id: 'fees', label: 'Fee Records', count: counts.fees, icon: <ReceiptText className="h-4 w-4 shrink-0" /> },
        { id: 'exams', label: 'Exams & Results', count: counts.exams, icon: <GraduationCap className="h-4 w-4 shrink-0" /> },
      ],
    },
    {
      heading: 'Knowledge & Export',
      items: [
        { id: 'faqs', label: 'FAQ Base', count: counts.faqs, icon: <BookOpen className="h-4 w-4 shrink-0" /> },
        { id: 'json', label: 'Raw JSON', icon: <Braces className="h-4 w-4 shrink-0" /> },
      ],
    },
  ];

  const handleSelect = (tab: NavTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200 shrink-0">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
          CampusSeed
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Dataset sections" className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {navGroups.map((group) => (
          <div key={group.heading}>
            <div className="px-3 mb-2 text-xs font-medium text-slate-500">
              {group.heading}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#1E3A8A]/8 text-[#1E3A8A]'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.count === 'number' && (
                        <span
                          className={`font-mono text-xs tabular-nums ${
                            isActive ? 'text-[#1E3A8A]' : 'text-slate-400'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-200 px-6 py-4 text-xs text-slate-500 shrink-0">
        <p className="font-medium text-slate-700">Vanguard Institute</p>
        <p className="mt-0.5 tabular-nums">AY 2026–27 · Semester 5</p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:w-[248px] lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-20">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-[264px] max-w-[82vw] h-full">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
