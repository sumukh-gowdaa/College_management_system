import type { SeedDataset } from '../types/seed';

interface AssignmentsViewProps {
  data: SeedDataset;
}

export function AssignmentsView({ data }: AssignmentsViewProps) {
  const userMap = new Map(data.users.map((u) => [u.id, u]));
  const profileMap = new Map(data.profiles.map((p) => [p.userId, p]));
  const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Published Assignments & Submissions
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          2 published Semester 5 assignments with mock portal links and grading status
        </p>
      </div>

      <div className="space-y-6">
        {data.assignments.map((asg) => {
          const subject = subjectMap.get(asg.subjectId);
          const faculty = userMap.get(asg.facultyId);
          const submittedCount = asg.submissions.filter((s) => s.status === 'Submitted').length;

          return (
            <section
              key={asg.id}
              className="rounded-md border border-slate-200 bg-white overflow-hidden"
            >
              <div className="p-5 border-b border-slate-200 space-y-2">
                <p className="text-xs font-medium text-slate-500">
                  <span className="font-mono text-slate-700">{subject?.code}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{subject?.name}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>{asg.status}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="tabular-nums">Max {asg.maxMarks} marks</span>
                </p>
                <div className="flex flex-col gap-2 md:flex-row md:items-baseline md:justify-between">
                  <h2 className="text-lg font-semibold text-slate-900">{asg.title}</h2>
                  <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap shrink-0">
                    Due {asg.dueDate.slice(0, 10)}
                  </span>
                </div>
                <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                  {asg.description}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>Faculty: {faculty?.fullName ?? asg.facultyId}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {submittedCount} of {asg.submissions.length} submitted
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-600 break-all">{asg.attachmentUrl}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Submission Reference</th>
                      <th className="px-4 py-3 text-right">Marks</th>
                      <th className="px-5 py-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {asg.submissions.map((sub) => {
                      const student = userMap.get(sub.studentId);
                      const profile = profileMap.get(sub.studentId);
                      const isSubmitted = sub.status === 'Submitted';

                      return (
                        <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-5 py-3 whitespace-nowrap">
                            <div className="font-medium text-slate-900">
                              {student?.fullName ?? sub.studentId}
                            </div>
                            <div className="font-mono text-xs text-slate-500 tabular-nums">
                              {profile?.registrationNumber}
                            </div>
                          </td>
                          <td
                            className={`px-4 py-3 text-xs font-medium whitespace-nowrap ${
                              isSubmitted ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {sub.status}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {sub.submissionUrl ? (
                              <div>
                                <div className="font-mono text-slate-700 truncate max-w-xs">
                                  {sub.submissionUrl}
                                </div>
                                <div className="text-slate-400 tabular-nums mt-0.5">
                                  {sub.submittedAt?.slice(0, 10)}
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400">Not uploaded</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 whitespace-nowrap">
                            {sub.marksAwarded !== null ? `${sub.marksAwarded} / ${asg.maxMarks}` : '—'}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-600 max-w-xs">
                            {sub.remarks}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
