import {
  Bell,
  Building2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FilePlus2,
  Megaphone,
  Search,
  Users,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { formatUzDate } from '../../lib/i18n';
import { DAY_NAMES } from '../../types/univerx';
import { Avatar, EmptyState } from '../ui/Primitives';

/**
 * Matches Stitch t01._asosiy_o_qituvchi_bosh_sahifasi faithfully using real Firestore data.
 * Current FloatingBottomNav is preserved untouched by App.tsx.
 */
export function TeacherDashboard({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const {
    profile,
    university,
    timetable,
    groups,
    submissions,
    conversations,
    consultations,
    announcements,
  } = useApp();

  const now = new Date();
  const todayJs = now.getDay();
  const todayIdx = todayJs >= 1 && todayJs <= 6 ? todayJs : 1;

  const todayClasses = timetable
    .filter((t) => t.dayOfWeek === todayIdx)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const currentLesson = todayClasses[0] || null;

  const awaitingReview = submissions.filter(
    (s) => s.status === 'submitted' || s.status === 'under_review'
  );
  const bookedConsultations = consultations.filter((c) => c.status === 'booked');
  const firstName = (profile?.displayName || 'O‘qituvchi').trim().split(/\s+/)[0];
  const dateHeader = `${DAY_NAMES[todayIdx]}, ${formatUzDate(now.toISOString(), false).split(',')[0]}`;

  return (
    <div className="space-y-5 animate-ux-enter max-w-4xl mx-auto lg:max-w-none">
      {/* Header matching Stitch t01 */}
      <div className="flex items-start justify-between gap-4 pt-1">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-[#64748B] dark:text-slate-400">
            {dateHeader}
          </p>
          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#0F172A] dark:text-white leading-tight mt-0.5 truncate">
            Salom, {firstName}
          </h1>
          <p className="text-[13px] text-[#475569] dark:text-slate-400 mt-0.5 truncate">
            {university?.shortName || university?.name || 'UniverX'}
            {profile?.department ? ` · ${profile.department}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 pt-1">
          <button
            type="button"
            onClick={() => onNavigate('more:search')}
            aria-label="Qidirish"
            className="w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-[#0F172A] dark:text-slate-200 cursor-pointer"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('more:notifications')}
            aria-label="Bildirishnomalar"
            className="relative w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-[#0F172A] dark:text-slate-200 cursor-pointer"
          >
            <Bell className="w-[18px] h-[18px]" />
            {announcements.some((a) => a.priority === 'important') && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#EF4444] ring-2 ring-white dark:ring-[#1E293B]" />
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Hozirgi dars — solid #4F46E5 hero card */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                Hozirgi dars
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('classes')}
                className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
              >
                Bugungi darslar
              </button>
            </div>

            {!currentLesson ? (
              <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5">
                <EmptyState
                  icon={Building2}
                  title="Bugun darslar rejalashtirilmagan"
                  description="Bu vaqtdan talabalar ishlarini tekshirish yoki materiallar tayyorlash uchun foydalaning."
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('classes')}
                className="w-full text-left rounded-[18px] bg-[#4F46E5] hover:bg-[#4338CA] text-white p-5 transition-colors cursor-pointer space-y-4 shadow-[0_8px_24px_-10px_rgba(79,70,229,0.5)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/18 text-xs font-medium font-mono-num">
                    {currentLesson.startTime} – {currentLesson.endTime} · {currentLesson.classType}
                  </span>
                  <span className="text-xs font-medium text-indigo-100">
                    {currentLesson.groupName || currentLesson.groupId}
                  </span>
                </div>

                <h3 className="text-[22px] font-bold leading-snug tracking-tight">
                  {currentLesson.subjectTitle}
                </h3>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-indigo-100">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-4 h-4" />
                    {currentLesson.classroom}
                  </span>
                  {groups.find((g) => g.id === currentLesson.groupId)?.studentCount ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4" />
                      {groups.find((g) => g.id === currentLesson.groupId)?.studentCount} talaba
                    </span>
                  ) : null}
                </div>
              </button>
            )}
          </section>

          {/* Tekshirish kutilmoqda */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                Tekshirish kutilmoqda
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('assignments')}
                className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
              >
                Barchasi ({awaitingReview.length})
              </button>
            </div>

            {awaitingReview.length === 0 ? (
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 text-sm text-[#475569] dark:text-slate-300">
                Barcha topshirilgan ishlar tekshirilgan.
              </div>
            ) : (
              <div className="space-y-2.5">
                {awaitingReview.slice(0, 3).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onNavigate('assignments')}
                    className="w-full text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 flex items-center gap-3.5 hover:border-[#4F46E5]/50 transition-colors cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-[12px] bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 flex items-center justify-center shrink-0">
                      <ClipboardCheck className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-[#0F172A] dark:text-white truncate">
                        {sub.assignmentTitle || 'Topshiriq'}
                      </p>
                      <p className="text-[13px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                        {sub.studentName || 'Talaba'} · {sub.groupName || 'Guruh'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-5 space-y-5">
          {/* Biriktirilgan guruhlar 2-col grid */}
          {groups.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                  Biriktirilgan guruhlar
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('classes')}
                  className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
                >
                  Barchasi
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {groups.slice(0, 4).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onNavigate('classes')}
                    className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-3.5 flex items-center justify-between gap-2 hover:border-[#4F46E5]/50 transition-colors cursor-pointer text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-[15px] font-bold text-[#0F172A] dark:text-white truncate">{g.name}</p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                        {g.studentCount ? `${g.studentCount} talaba` : `${g.courseYear}-kurs`}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Tezkor amallar */}
          <section className="space-y-2.5">
            <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
              Tezkor amallar
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onNavigate('assignments')}
                className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-3.5 flex items-center gap-3 hover:border-[#4F46E5]/50 cursor-pointer text-left"
              >
                <div className="w-10 h-10 rounded-[11px] bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <FilePlus2 className="w-5 h-5" />
                </div>
                <span className="text-[13px] font-semibold text-[#0F172A] dark:text-white leading-tight">
                  Topshiriq yaratish
                </span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('more:announcements')}
                className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-3.5 flex items-center gap-3 hover:border-[#4F46E5]/50 cursor-pointer text-left"
              >
                <div className="w-10 h-10 rounded-[11px] bg-[#DBEAFE] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-300 flex items-center justify-center shrink-0">
                  <Megaphone className="w-5 h-5" />
                </div>
                <span className="text-[13px] font-semibold text-[#0F172A] dark:text-white leading-tight">
                  E’lon joylash
                </span>
              </button>
            </div>
          </section>

          {/* So'nggi faollik */}
          {conversations.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                  So‘nggi faollik
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('messages')}
                  className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
                >
                  Xabarlar
                </button>
              </div>
              {conversations.slice(0, 2).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onNavigate('messages')}
                  className="w-full text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-3.5 flex items-center gap-3 hover:border-[#4F46E5]/50 cursor-pointer"
                >
                  <Avatar name={c.title} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold text-[#0F172A] dark:text-white truncate">
                      {c.title}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                      {c.lastMessage || 'Yangi suhbat'}
                    </p>
                  </div>
                </button>
              ))}
            </section>
          )}

          {bookedConsultations.length > 0 && (
            <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-1.5">
              <p className="text-xs font-semibold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#4F46E5]" />
                Band qilingan konsultatsiyalar
              </p>
              {bookedConsultations.slice(0, 2).map((c) => (
                <p key={c.id} className="text-xs text-[#475569] dark:text-slate-300">
                  <span className="font-mono-num font-semibold">{c.date} {c.startTime}</span> · {c.bookedByStudentName}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
