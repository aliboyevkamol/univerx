import {
  Bell,
  Building2,
  ChevronRight,
  ClipboardList,
  FileText,
  NotebookPen,
  Presentation,
  Search,
  User,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { formatUzDate, uz } from '../../lib/i18n';
import { DAY_NAMES } from '../../types/univerx';
import {
  EmptyState,
  ErrorBanner,
  TimetableSkeleton,
} from '../ui/Primitives';

function getClassState(startTime: string, endTime: string): 'current' | 'upcoming' | 'done' {
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hhmm >= startTime && hhmm <= endTime) return 'current';
  if (hhmm < startTime) return 'upcoming';
  return 'done';
}

/**
 * Matches Stitch s01._asosiy_bosh_sahifa faithfully with real Firestore data.
 * Current FloatingBottomNav is preserved untouched by App.tsx.
 */
export function StudentDashboard({
  onNavigate,
}: {
  onNavigate: (tab: string) => void;
}) {
  const {
    profile,
    university,
    groups,
    timetable,
    assignments,
    submissions,
    announcements,
    materials,
    dataLoading,
    dataError,
    refreshData,
  } = useApp();

  const now = new Date();
  const todayJs = now.getDay();
  const todayIdx = todayJs >= 1 && todayJs <= 6 ? todayJs : 1;

  const userGroup = groups.find((g) => g.id === profile?.groupId);
  const groupLabel = profile?.groupName || userGroup?.name;

  const groupClasses = timetable
    .filter((t) => t.dayOfWeek === todayIdx && (!profile?.groupId || t.groupId === profile.groupId))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const todayClasses =
    groupClasses.length > 0
      ? groupClasses
      : timetable.filter((t) => t.dayOfWeek === todayIdx).sort((a, b) => a.startTime.localeCompare(b.startTime));

  const heroLesson =
    todayClasses.find((c) => getClassState(c.startTime, c.endTime) === 'current') ||
    todayClasses.find((c) => getClassState(c.startTime, c.endTime) === 'upcoming') ||
    todayClasses[0] ||
    null;

  const restClasses = heroLesson ? todayClasses.filter((c) => c.id !== heroLesson.id) : todayClasses;

  const subByAsg = new Map(submissions.map((s) => [s.assignmentId, s]));
  const activeAssignments = assignments.filter((a) => !a.isTemplate);
  const pendingAssignments = activeAssignments.filter(
    (a) => !['accepted', 'closed'].includes(subByAsg.get(a.id)?.status || '')
  );

  const changedLessons = timetable.filter((t) => t.hasChange);
  const unreadNotifCount = announcements.filter((a) => a.priority === 'important').length + changedLessons.length;

  const firstName = (profile?.displayName || 'Talaba').trim().split(/\s+/)[0];
  const dateHeader = `${DAY_NAMES[todayIdx]}, ${formatUzDate(now.toISOString(), false).split(',')[0]}`;

  return (
    <div className="space-y-5 animate-ux-enter max-w-4xl mx-auto lg:max-w-none">
      {/* Stitch s01 Header */}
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
            {groupLabel ? ` · ${groupLabel} guruh` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 pt-1">
          <button
            type="button"
            onClick={() => onNavigate('more:search')}
            aria-label="Qidirish"
            className="w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-[#0F172A] dark:text-slate-200 hover:border-[#4F46E5]/50 transition-colors cursor-pointer"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('more:notifications')}
            aria-label="Bildirishnomalar"
            className="relative w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-[#0F172A] dark:text-slate-200 hover:border-[#4F46E5]/50 transition-colors cursor-pointer"
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotifCount > 0 && (
              <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-[#EF4444] ring-2 ring-white dark:ring-[#1E293B]" />
            )}
          </button>
        </div>
      </div>

      {dataError && <ErrorBanner message={dataError} onRetry={refreshData} />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Keyingi dars hero + Bugungi jadval + Kutilayotgan topshiriqlar */}
        <div className="lg:col-span-7 space-y-5">
          {/* Keyingi dars — Crisp solid #4F46E5 Stitch Hero Card */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                Keyingi dars
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
              >
                Barchasi
              </button>
            </div>

            {dataLoading ? (
              <div className="rounded-[18px] bg-white dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4">
                <TimetableSkeleton />
              </div>
            ) : !heroLesson ? (
              <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5">
                <EmptyState
                  icon={Building2}
                  title={uz.dashboard.noClassesTitle}
                  description={uz.dashboard.noClassesDesc}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('timetable')}
                className="w-full text-left rounded-[18px] bg-[#4F46E5] hover:bg-[#4338CA] text-white p-5 transition-colors cursor-pointer space-y-4 shadow-[0_8px_24px_-10px_rgba(79,70,229,0.5)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/18 text-xs font-medium font-mono-num">
                    {heroLesson.startTime} – {heroLesson.endTime} ·{' '}
                    {getClassState(heroLesson.startTime, heroLesson.endTime) === 'current'
                      ? 'Hozir'
                      : 'Keyingi'}
                  </span>
                  <span className="text-xs font-medium text-indigo-100">
                    {heroLesson.classType}
                  </span>
                </div>

                <h3 className="text-[22px] font-bold leading-snug tracking-tight">
                  {heroLesson.subjectTitle}
                </h3>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-indigo-100">
                  <span className="inline-flex items-center gap-1.5">
                    <User className="w-4 h-4" />
                    {heroLesson.teacherName}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-4 h-4" />
                    {heroLesson.classroom}
                  </span>
                </div>
              </button>
            )}
          </section>

          {/* Bugungi jadval — Hairline divided white card with gray time pills */}
          {restClasses.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                  Bugungi jadval
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('timetable')}
                  className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
                >
                  To‘liq jadval
                </button>
              </div>

              <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
                {restClasses.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => onNavigate('timetable')}
                    className="w-full text-left px-4 py-3.5 flex items-center gap-3.5 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <span className="px-2.5 py-1.5 rounded-[10px] bg-[#F1F5F9] dark:bg-slate-800 font-mono-num text-xs font-semibold text-[#0F172A] dark:text-slate-200 shrink-0">
                      {cls.startTime}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-[#0F172A] dark:text-white truncate">
                        {cls.subjectTitle}
                      </p>
                      <p className="text-[13px] text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                        {cls.classType} · {cls.classroom} · {cls.teacherName}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Kutilayotgan topshiriqlar */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                Kutilayotgan topshiriqlar
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('assignments')}
                className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
              >
                Barchasi
              </button>
            </div>

            {pendingAssignments.length === 0 ? (
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 text-sm text-[#475569] dark:text-slate-300">
                Hozircha kutilayotgan topshiriqlar yo‘q.
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingAssignments.slice(0, 2).map((asg) => (
                  <button
                    key={asg.id}
                    type="button"
                    onClick={() => onNavigate('assignments')}
                    className="w-full text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 flex items-center gap-3.5 hover:border-[#4F46E5]/50 transition-colors cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-[12px] bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 flex items-center justify-center shrink-0">
                      <ClipboardList className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-[#0F172A] dark:text-white truncate">
                        {asg.title}
                      </p>
                      <p className="text-[13px] font-medium text-[#B45309] dark:text-amber-300 mt-0.5">
                        Muddat: {formatUzDate(asg.dueDate, true)}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: O'quv vositalari 2x2 + So'nggi e'lonlar + So'nggi hujjatlar */}
        <div className="lg:col-span-5 space-y-5">
          {/* O'quv vositalari 2x2 Grid matching Stitch s01 */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                O‘quv vositalari
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('assignments')}
                className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
              >
                Tezkor amallar
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Prezentatsiya', icon: Presentation, bg: 'bg-[#EEF2FF] dark:bg-indigo-500/20', text: 'text-[#4F46E5] dark:text-indigo-300', target: 'subjects' },
                { label: 'Mustaqil ish', icon: FileText, bg: 'bg-[#FAF5FF] dark:bg-purple-500/20', text: 'text-[#7E22CE] dark:text-purple-300', target: 'assignments' },
                { label: 'Konspekt', icon: NotebookPen, bg: 'bg-[#DBEAFE] dark:bg-blue-500/20', text: 'text-[#1D4ED8] dark:text-blue-300', target: 'subjects' },
                { label: 'Referat', icon: ClipboardList, bg: 'bg-[#DCFCE7] dark:bg-emerald-500/20', text: 'text-[#15803D] dark:text-emerald-300', target: 'assignments' },
              ].map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.label}
                    type="button"
                    onClick={() => onNavigate(tool.target)}
                    className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-3.5 flex items-center gap-3 hover:border-[#4F46E5]/50 transition-colors cursor-pointer text-left"
                  >
                    <div className={`w-10 h-10 rounded-[11px] ${tool.bg} ${tool.text} flex items-center justify-center shrink-0`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[14px] font-semibold text-[#0F172A] dark:text-white truncate">
                      {tool.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* So'nggi e'lonlar */}
          {announcements.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                  So‘nggi e’lonlar
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('more:announcements')}
                  className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
                >
                  Barchasi
                </button>
              </div>
              {announcements.slice(0, 1).map((an) => (
                <button
                  key={an.id}
                  type="button"
                  onClick={() => onNavigate('more:announcements')}
                  className="w-full text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-1.5 hover:border-[#4F46E5]/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
                    <span className="font-medium text-[#4F46E5] dark:text-[#818CF8]">
                      {an.priority === 'important' ? 'Muhim e’lon' : 'Universitet'}
                    </span>
                    <span>{an.createdAt ? formatUzDate(an.createdAt, false) : ''}</span>
                  </div>
                  <p className="text-[15px] font-semibold text-[#0F172A] dark:text-white leading-snug">
                    {an.title}
                  </p>
                  <p className="text-[13px] text-[#475569] dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {an.body}
                  </p>
                </button>
              ))}
            </section>
          )}

          {/* So'nggi hujjatlar */}
          {materials.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
                  So‘nggi hujjatlar
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('more:library')}
                  className="text-[13px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
                >
                  Hujjatlarim
                </button>
              </div>
              {materials.slice(0, 2).map((mat) => (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => onNavigate('more:library')}
                  className="w-full text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-3.5 flex items-center gap-3 hover:border-[#4F46E5]/50 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-[11px] bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center shrink-0">
                    <Presentation className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-semibold text-[#0F172A] dark:text-white truncate">
                      {mat.title}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                      {mat.fileType} · {mat.subjectTitle || mat.fileSize || 'Material'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                </button>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
