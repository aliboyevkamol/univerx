import { useState } from 'react';
import {
  Database,
  FileText,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { seedInitialUniversityData } from '../../lib/dataService';
import { getFriendlyError } from '../../lib/firebase';
import { formatUzDate } from '../../lib/i18n';
import { DAY_NAMES } from '../../types/univerx';

/**
 * Matches Stitch a01._boshqaruv_paneli:
 * Activity header banner, 6-card KPI row, 2-column Registrations Table + Recent Actions Timeline.
 */
export function AdminOverview({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const {
    profile,
    university,
    faculties,
    groups,
    subjects,
    directoryUsers,
    assignments,
    auditLogs,
    seeded,
    refreshData,
    showToast,
  } = useApp();
  const [seeding, setSeeding] = useState(false);

  const handleSeed = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      const res = await seedInitialUniversityData(profile);
      if (res.alreadySeeded) {
        showToast('Boshlang‘ich universitet ma’lumotlari allaqachon yuklangan.', 'info');
      } else {
        showToast('Universitet tuzilmasi, jadval, topshiriqlar va materiallar yaratildi.');
      }
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setSeeding(false);
    }
  };

  const teacherCount = directoryUsers.filter((u) => u.role === 'teacher').length;
  const studentCount = directoryUsers.filter((u) => u.role === 'student').length;
  const pendingCount = directoryUsers.filter((u) => u.status === 'pending').length;

  const now = new Date();
  const todayIdx = now.getDay() >= 1 && now.getDay() <= 6 ? now.getDay() : 1;
  const dateLabel = `${DAY_NAMES[todayIdx]}, ${formatUzDate(now.toISOString(), false).split(',')[0]}`;

  return (
    <div className="space-y-5 animate-ux-enter">
      {/* Banner card matching Stitch a01 */}
      <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[18px] sm:text-[20px] font-bold text-[#0F172A] dark:text-white">
            Universitet faoliyati · {dateLabel}
          </h1>
          <p className="text-[13px] text-[#475569] dark:text-slate-300 mt-0.5">
            {pendingCount > 0
              ? `${pendingCount} ta foydalanuvchi tasdiqlash so‘rovi ko‘rib chiqilishini kutmoqda.`
              : `${university?.name || 'UniverX'} · ${university?.academicYear || ''} · ${university?.semester || ''}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('users')}
            className="px-4 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-xs font-semibold text-[#0F172A] dark:text-slate-200 hover:bg-[#F8FAFC] dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap min-h-[38px]"
          >
            So‘rovlarni ko‘rish
          </button>
          <button
            type="button"
            onClick={() => onNavigate('users')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[38px]"
          >
            <UserPlus className="w-3.5 h-3.5" />
            O‘qituvchi qo‘shish
          </button>
        </div>
      </div>

      {!seeded && (
        <div className="rounded-[16px] bg-[#EEF2FF]/80 dark:bg-[#312E81]/30 border border-[#C7D2FE] dark:border-indigo-900/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-[12px] bg-[#6366F1] text-white flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-[15px] text-[#0F172A] dark:text-white">
                Boshlang‘ich ma’lumotlarni yuklash
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-300 mt-0.5 max-w-xl">
                Fakultetlar, guruhlar, fanlar, auditoriyalar, dars jadvali, topshiriqlar va o‘quv materiallarini bir marta avtomatik yarating.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="px-4 py-2.5 rounded-[10px] bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            {seeding ? 'Yuklanmoqda...' : 'Ma’lumotlarni yuklash'}
          </button>
        </div>
      )}

      {/* 6 KPI Stat Cards matching Stitch a01 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Jami talabalar', value: studentCount, sub: 'Faol hisoblar', subColor: 'text-[#188841] dark:text-emerald-400', tab: 'users' },
          { label: 'O‘qituvchilar', value: teacherCount, sub: 'Tasdiqlangan', subColor: 'text-[#6366F1] dark:text-[#818CF8]', tab: 'users' },
          { label: 'Fakultetlar', value: faculties.length, sub: 'Akademik tuzilma', subColor: 'text-[#64748B] dark:text-slate-400', tab: 'structure' },
          { label: 'Guruhlar', value: groups.length, sub: university?.semester || 'Faol', subColor: 'text-[#64748B] dark:text-slate-400', tab: 'structure' },
          { label: 'Fanlar', value: subjects.length, sub: `${assignments.length} topshiriq`, subColor: 'text-[#1D4ED8] dark:text-blue-400', tab: 'structure' },
          { label: 'Kutilayotgan', value: pendingCount, sub: 'Tasdiq so‘rovi', subColor: 'text-[#B45309] dark:text-amber-400', tab: 'users' },
        ].map((kpi) => (
          <button
            key={kpi.label}
            type="button"
            onClick={() => onNavigate(kpi.tab)}
            className="text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 hover:border-[#6366F1]/50 transition-colors cursor-pointer"
          >
            <p className="text-[12px] text-[#64748B] dark:text-slate-400 truncate">{kpi.label}</p>
            <p className="mt-1.5 text-[24px] font-bold text-[#0F172A] dark:text-white tabular-nums leading-none">
              {kpi.value}
            </p>
            <p className={`mt-2 text-[11px] font-medium truncate ${kpi.subColor}`}>{kpi.sub}</p>
          </button>
        ))}
      </div>

      {/* 2-Column Main Grid: Registrations Table + Recent Actions Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-8 rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#0F172A] dark:text-white">
              So‘nggi ro‘yxatdan o‘tishlar
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] cursor-pointer hover:underline"
            >
              Barchasi
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-slate-400">
                  <th className="px-5 py-3 font-medium">Foydalanuvchi</th>
                  <th className="px-4 py-3 font-medium">Rol</th>
                  <th className="px-4 py-3 font-medium">Bo‘lim / Guruh</th>
                  <th className="px-4 py-3 font-medium">Holati</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
                {directoryUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-6 text-center text-[#64748B] dark:text-slate-400">
                      Hozircha foydalanuvchilar yo‘q.
                    </td>
                  </tr>
                ) : (
                  directoryUsers.slice(0, 6).map((u) => (
                    <tr key={u.uid} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 font-semibold text-[#0F172A] dark:text-white">
                        {u.displayName}
                      </td>
                      <td className="px-4 py-3.5 text-[#475569] dark:text-slate-300">
                        {u.role === 'teacher'
                          ? 'O‘qituvchi'
                          : u.role === 'admin' || u.role === 'platform_admin'
                          ? 'Admin'
                          : 'Talaba'}
                      </td>
                      <td className="px-4 py-3.5 text-[#475569] dark:text-slate-300">
                        {u.groupName || u.department || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            u.status === 'active'
                              ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300'
                              : u.status === 'pending'
                              ? 'bg-[#FEF3C7] text-[#B45309] dark:bg-amber-500/20 dark:text-amber-300'
                              : 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-red-500/20 dark:text-red-300'
                          }`}
                        >
                          {u.status === 'active' ? 'Faol' : u.status === 'pending' ? 'Kutilmoqda' : 'Bloklangan'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-4 rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#0F172A] dark:text-white">
              So‘nggi amallar
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] cursor-pointer hover:underline"
            >
              Tarix
            </button>
          </div>
          {auditLogs.length === 0 ? (
            <p className="p-5 text-xs text-[#64748B] dark:text-slate-400">
              Hozircha ma’muriy amallar qayd etilmagan.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
              {auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="p-4 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-[10px] bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#6366F1] dark:text-indigo-300 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">
                      {log.action}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 line-clamp-2">
                      {log.details}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
