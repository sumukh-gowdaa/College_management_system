import { useState } from 'react';
import { Copy, Check, Search, ShieldAlert } from 'lucide-react';
import type { SeedDataset } from '../types/seed';

interface UsersRolesViewProps {
  data: SeedDataset;
}

const BCRYPT_SNIPPET = `import bcrypt from 'bcrypt';

// Before inserting seed users into MongoDB / PostgreSQL:
const SALT_ROUNDS = 10;
const passwordHash = await bcrypt.hash(plainTextDemoPassword, SALT_ROUNDS);

// On login in Express route:
const isValid = await bcrypt.compare(req.body.password, user.passwordHash);`;

export function UsersRolesView({ data }: UsersRolesViewProps) {
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const roleMap = new Map(data.roles.map((r) => [r.id, r]));
  const profileMap = new Map(data.profiles.map((p) => [p.userId, p]));
  const deptMap = new Map(data.departments.map((d) => [d.id, d]));
  const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));

  const filteredUsers = data.users.filter((user) => {
    if (roleFilter !== 'all' && user.roleId !== roleFilter) return false;
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return true;
    const profile = profileMap.get(user.id);
    return (
      user.fullName.toLowerCase().includes(trimmed) ||
      user.email.toLowerCase().includes(trimmed) ||
      (profile?.registrationNumber ?? '').toLowerCase().includes(trimmed) ||
      (profile?.employeeCode ?? '').toLowerCase().includes(trimmed)
    );
  });

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(BCRYPT_SNIPPET);
      setCopiedSnippet(true);
      window.setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      setCopiedSnippet(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Users, Profiles & Roles</h1>
        <p className="mt-1 text-sm text-slate-600">
          1 Admin · 1 Department Coordinator · 2 Faculty (2 subjects each) · 4 Students
        </p>
      </div>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 px-5 py-4 border-b border-slate-200 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md self-start">
            <button
              type="button"
              onClick={() => setRoleFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                roleFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({data.users.length})
            </button>
            {data.roles.map((role) => {
              const count = data.users.filter((u) => u.roleId === role.id).length;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setRoleFilter(role.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    roleFilter === role.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {role.name === 'Department Coordinator' ? 'Coordinator' : role.name} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, or reg no."
              aria-label="Search users"
              className="w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A]"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Name & Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Identifier</th>
                <th className="px-4 py-3">Department / Assignment</th>
                <th className="px-5 py-3">Dummy Password String</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                    No users match your current filter.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const role = roleMap.get(user.roleId);
                  const profile = profileMap.get(user.id);
                  const dept = profile?.departmentId ? deptMap.get(profile.departmentId) : undefined;
                  const subjects = (profile?.assignedSubjectIds ?? [])
                    .map((id) => subjectMap.get(id)?.code)
                    .filter(Boolean);

                  return (
                    <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            aria-hidden="true"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 font-display text-xs font-semibold text-slate-700"
                          >
                            {user.fullName
                              .replace(/^(Dr\.|Prof\.)\s+/, '')
                              .split(' ')
                              .map((part) => part[0])
                              .slice(0, 2)
                              .join('')}
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900">{user.fullName}</div>
                            <div className="text-xs text-slate-500 truncate">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {role?.name ?? 'Unknown'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {profile?.registrationNumber ?? profile?.employeeCode ?? '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div>{dept ? `${dept.code} · Sem 5` : 'All Departments'}</div>
                        {subjects.length > 0 && (
                          <div className="font-mono text-slate-500 mt-0.5">
                            Teaches: {subjects.join(', ')}
                          </div>
                        )}
                        {profile?.batch && (
                          <div className="text-slate-500 mt-0.5">
                            Batch {profile.batch} · Sec {profile.section}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-amber-800 whitespace-nowrap">
                        {user.password}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 px-5 py-4 border-b border-slate-200 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 text-amber-700 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">Hash Passwords With bcrypt</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Passwords in the seed JSON are intentionally plain dummy strings. Hash them in your
                Express backend before persisting.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopySnippet}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            {copiedSnippet ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedSnippet ? 'Copied snippet' : 'Copy bcrypt example'}</span>
          </button>
        </div>
        <pre className="p-5 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto">
          <code>{BCRYPT_SNIPPET}</code>
        </pre>
      </section>

      <section className="rounded-md border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Roles & Permissions</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            4 RBAC roles referenced by every user record
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Role</th>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-5 py-3">Permission Keys</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.roles.map((role) => (
                <tr key={role.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                    {role.name}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-500 whitespace-nowrap">
                    {role.id}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600 max-w-md">
                    {role.description}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                    {role.permissions.join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
