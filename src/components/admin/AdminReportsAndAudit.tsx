import { useState } from 'react';
import { Download, Search, Shield } from 'lucide-react';
import { useApp } from '../AppContext';
import { SUBMISSION_STATUS_META, SubmissionStatus } from '../../types/univerx';
import { PageHeader } from '../ui/Primitives';

export function AdminReportsView() {
  const { groups, subjects, assignments, submissions, directoryUsers, announcements } = useApp();

  const statusCounts = submissions.reduce<Record<string, number>>((acc, s) => {
    acc[s.status] = (acc[s.status] || 0) + 1;
    return acc;
  }, {});

  const exportCsv = () => {
    const header = ['Talaba', 'Guruh', 'Topshiriq', 'Fan', 'Holat', 'Ball', 'Topshirilgan vaqt'];
    const rows = submissions.map((s) => [
      s.studentName || '',
      s.groupName || '',
      s.assignmentTitle || '',
      s.subjectTitle || '',
      SUBMISSION_STATUS_META[s.status]?.label || s.status,
      typeof s.score === 'number' ? String(s.score) : '',
      s.submittedAt || '',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `univerx-topshiriqlar-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Hisobotlar va eksport"
        subtitle="Tasdiqlangan universitet yozuvlaridan jonli ravishda hisoblangan akademik statistika."
        action={
          <button
            type="button"
            onClick={exportCsv}
            disabled={submissions.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
          >
            <Download className="w-4 h-4" />
            CSV eksport
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Jami foydalanuvchilar', value: directoryUsers.length },
          { label: 'Guruh / Fanlar', value: `${groups.length} / ${subjects.length}` },
          { label: 'Topshiriqlar', value: assignments.filter((a) => !a.isTemplate).length },
          { label: 'E’lonlar', value: announcements.length },
        ].map((item) => (
          <div key={item.label} className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5">
            <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">{item.label}</p>
            <p className="mt-1.5 font-display text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 space-y-4">
        <h2 className="font-display font-semibold text-base text-[#0F172A] dark:text-white">
          Topshiriqlar holati bo‘yicha taqsimot
        </h2>
        {submissions.length === 0 ? (
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">Hozircha topshirilgan ishlar qayd etilmagan.</p>
        ) : (
          <div className="space-y-3">
            {Object.entries(statusCounts).map(([status, count]) => {
              const pct = Math.round((count / submissions.length) * 100);
              const meta = SUBMISSION_STATUS_META[status as SubmissionStatus];
              return (
                <div key={status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0F172A] dark:text-slate-200">
                      {meta?.label || status.replace('_', ' ')}
                    </span>
                    <span className="font-mono-num text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#F1F5F9] dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-[#4F46E5]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminAuditLogsView() {
  const { auditLogs } = useApp();
  const [search, setSearch] = useState('');

  const filtered = auditLogs.filter((log) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      log.action.toLowerCase().includes(q) ||
      log.actorName.toLowerCase().includes(q) ||
      (log.details || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Audit jurnali"
        subtitle="Rol o‘zgarishlari, bloklashlar, jadval tahrirlari va barcha ma’muriy amallarning o‘zgarmas tarixi."
      />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Amal, ijrochi yoki tafsilot bo‘yicha qidirish..."
          aria-label="Audit jurnalidan qidirish"
          className="w-full h-10 pl-9 pr-3 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs text-[#0F172A] dark:text-white"
        />
      </div>

      <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
            <Shield className="w-6 h-6 mx-auto mb-2 opacity-60" />
            {auditLogs.length === 0 ? 'Hozircha audit yozuvlari mavjud emas.' : 'Qidiruv bo‘yicha yozuv topilmadi.'}
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[660px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#334155] text-xs text-[#64748B] dark:text-[#94A3B8]">
                <th className="py-3 px-5 font-medium">Vaqt</th>
                <th className="py-3 px-4 font-medium">Amal</th>
                <th className="py-3 px-4 font-medium">Ijrochi</th>
                <th className="py-3 px-5 font-medium">Tafsilotlar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155] text-xs">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                  <td className="py-3 px-5 font-mono-num text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap tabular-nums">
                    {new Date(log.createdAt).toLocaleString('uz-UZ')}
                  </td>
                  <td className="py-3 px-4 font-mono-num font-semibold text-[#4F46E5] dark:text-[#818CF8] whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-3 px-4 text-[#0F172A] dark:text-slate-200 whitespace-nowrap">
                    {log.actorName}
                  </td>
                  <td className="py-3 px-5 text-[#475569] dark:text-[#CBD5E1]">
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
