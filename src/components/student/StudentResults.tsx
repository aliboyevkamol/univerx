import { Award } from 'lucide-react';
import { useApp } from '../AppContext';
import { formatShortDate } from '../../types/univerx';
import { EmptyState, PageHeader, StatusLabel } from '../ui/Primitives';

export function StudentResults() {
  const { submissions } = useApp();
  const graded = submissions.filter((s) => typeof s.score === 'number');
  const accepted = submissions.filter((s) => s.status === 'accepted').length;
  const revision = submissions.filter((s) => s.status === 'revision_requested').length;

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Natijalar va o‘zlashtirish"
        subtitle="Topshirilgan ishlar natijalari va o‘qituvchi baholari. Faqat tasdiqlangan rasmiy yozuvlar ko‘rsatiladi."
      />

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Qabul qilindi</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#16A34A] dark:text-[#4ADE80] tabular-nums">{accepted}</p>
        </div>
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Baholangan</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">{graded.length}</p>
        </div>
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 sm:p-5">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">Qayta ishlash</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">{revision}</p>
        </div>
      </div>

      {submissions.length === 0 ? (
        <EmptyState
          icon={Award}
          title="Hozircha natijalar yo‘q"
          description="Topshirilgan vazifalar va o‘qituvchi baholari qayd etilgach shu yerda ko‘rinadi."
        />
      ) : (
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#334155] text-xs text-[#64748B] dark:text-[#94A3B8]">
                <th className="py-3.5 px-5 font-medium">Topshiriq</th>
                <th className="py-3.5 px-4 font-medium">Fan</th>
                <th className="py-3.5 px-4 font-medium">Holat</th>
                <th className="py-3.5 px-4 font-medium">Topshirilgan</th>
                <th className="py-3.5 px-5 font-medium text-right">Ball</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155] text-sm">
              {submissions.map((s) => (
                <tr key={s.id} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-5 font-medium text-[#0F172A] dark:text-white">
                    {s.assignmentTitle || s.assignmentId}
                  </td>
                  <td className="py-3.5 px-4 text-[#475569] dark:text-[#CBD5E1]">
                    {s.subjectTitle || '—'}
                  </td>
                  <td className="py-3.5 px-4">
                    <StatusLabel status={s.status} />
                  </td>
                  <td className="py-3.5 px-4 font-mono-num text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {formatShortDate(s.submittedAt)}
                  </td>
                  <td className="py-3.5 px-5 font-mono-num font-semibold text-right text-[#0F172A] dark:text-white tabular-nums">
                    {typeof s.score === 'number' ? `${s.score}/${s.maxScore || 100}` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
