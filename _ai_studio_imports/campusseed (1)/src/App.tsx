import { useState } from 'react';
import { Menu, Copy, Check, Download } from 'lucide-react';
import rawSeed from './data/seedData.json';
import type { SeedDataset } from './types/seed';
import { Sidebar, type NavTab } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { UsersRolesView } from './components/UsersRolesView';
import { AcademicsTimetableView } from './components/AcademicsTimetableView';
import { AttendanceView } from './components/AttendanceView';
import { AssignmentsView } from './components/AssignmentsView';
import { FeesView } from './components/FeesView';
import { ExamsResultsView } from './components/ExamsResultsView';
import { FaqView } from './components/FaqView';
import { RawJsonView } from './components/RawJsonView';

const seedData = rawSeed as SeedDataset;

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'Overview',
  users: 'Users & Roles',
  academics: 'Academics & Timetable',
  attendance: 'Attendance',
  assignments: 'Assignments',
  fees: 'Fee Records',
  exams: 'Exams & Results',
  faqs: 'FAQ Knowledge Base',
  json: 'Raw JSON',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const counts: Record<NavTab, number | undefined> = {
    overview: undefined,
    users: seedData.users.length,
    academics: seedData.timetable.length,
    attendance: seedData.attendance.length,
    assignments: seedData.assignments.length,
    fees: seedData.feeRecords.length,
    exams: seedData.exams.length + seedData.examResults.length,
    faqs: seedData.faqKnowledgeBase.length,
    json: undefined,
  };

  const handleCopyAllJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(seedData, null, 2));
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      setCopiedAll(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(seedData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'college-management-seed-data.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0F172A]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        counts={counts}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-[248px] flex flex-col min-h-screen">
        <header className="sticky top-0 z-10 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                CampusSeed
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">{TAB_TITLES[activeTab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyAllJson}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedAll ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedAll ? 'Copied JSON' : 'Copy JSON'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#172554] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xs:inline sm:inline">Download JSON</span>
              <span className="sm:hidden">JSON</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 max-w-[1280px] w-full mx-auto">
          {activeTab === 'overview' && <OverviewView data={seedData} onNavigate={setActiveTab} />}
          {activeTab === 'users' && <UsersRolesView data={seedData} />}
          {activeTab === 'academics' && <AcademicsTimetableView data={seedData} />}
          {activeTab === 'attendance' && <AttendanceView data={seedData} />}
          {activeTab === 'assignments' && <AssignmentsView data={seedData} />}
          {activeTab === 'fees' && <FeesView data={seedData} />}
          {activeTab === 'exams' && <ExamsResultsView data={seedData} />}
          {activeTab === 'faqs' && <FaqView data={seedData} />}
          {activeTab === 'json' && <RawJsonView data={seedData} />}
        </main>
      </div>
    </div>
  );
}
