import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { DAY_NAMES, DAY_SHORT, TimetableEntry } from '../../types/univerx';
import { Avatar, EmptyState, Modal, TimetableSkeleton } from '../ui/Primitives';

const DAYS = [1, 2, 3, 4, 5, 6];

function getClassState(startTime: string, endTime: string): 'current' | 'upcoming' | 'done' {
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hhmm >= startTime && hhmm <= endTime) return 'current';
  if (hhmm < startTime) return 'upcoming';
  return 'done';
}

/**
 * Matches Stitch s10–s16:
 * Haftalik/Kunlik toggle, 6-day pill strip, active #4F46E5 lesson card, and clickable
 * Dars tafsilotlari modal covering s12 (lesson), s13 (teacher), and s14 (classroom).
 */
export function StudentTimetable() {
  const { profile, university, timetable, classrooms, dataLoading } = useApp();
  const todayJs = new Date().getDay();
  const defaultDay = todayJs >= 1 && todayJs <= 6 ? todayJs : 1;

  const [mode, setMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<number>(defaultDay);
  const [showAllGroups, setShowAllGroups] = useState(false);
  const [selectedLesson, setSelectedLesson] = useState<TimetableEntry | null>(null);

  const relevantEntries =
    showAllGroups || !profile?.groupId
      ? timetable
      : timetable.filter((t) => t.groupId === profile.groupId);

  const dayEntries = (day: number) =>
    relevantEntries
      .filter((t) => t.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const matchedRoom = selectedLesson
    ? classrooms.find((c) => selectedLesson.classroom.includes(c.room))
    : undefined;

  return (
    <div className="space-y-5 animate-ux-enter">
      {/* Header matching Stitch s10 */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-bold tracking-tight text-[#0F172A] dark:text-white leading-tight">
            Dars jadvali
          </h1>
          <p className="text-[13px] text-[#475569] dark:text-slate-400 mt-0.5">
            {profile?.groupName && !showAllGroups
              ? `${profile.groupName} guruh · ${university?.semester || 'Faol semestr'}`
              : 'Barcha guruhlar bo‘yicha dars jadvali'}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shrink-0">
          {(['weekly', 'daily'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer min-h-[34px] ${
                mode === m
                  ? 'bg-[#4F46E5] text-white'
                  : 'text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              {m === 'weekly' ? 'Haftalik' : 'Kunlik'}
            </button>
          ))}
        </div>
      </div>

      {/* Day switcher bar */}
      <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] px-3 py-2.5">
        <button
          type="button"
          onClick={() => setSelectedDay((d) => (d > 1 ? d - 1 : 6))}
          aria-label="Oldingi kun"
          className="w-10 h-10 rounded-full flex items-center justify-center text-[#475569] hover:bg-[#F1F5F9] dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-[#0F172A] dark:text-white">
            {DAY_NAMES[selectedDay]}
          </span>
          {profile?.groupId && (
            <button
              type="button"
              onClick={() => setShowAllGroups((v) => !v)}
              className="text-[11px] font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
            >
              {showAllGroups ? 'Faqat mening guruhim' : 'Barcha guruhlar'}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSelectedDay((d) => (d < 6 ? d + 1 : 1))}
          aria-label="Keyingi kun"
          className="w-10 h-10 rounded-full flex items-center justify-center text-[#475569] hover:bg-[#F1F5F9] dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* 6-day pill strip */}
      <div className="grid grid-cols-6 gap-2">
        {DAYS.map((day) => {
          const active = selectedDay === day;
          const count = dayEntries(day).length;
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-[14px] border transition-colors cursor-pointer min-h-[60px] ${
                active
                  ? 'bg-[#4F46E5] border-[#4F46E5] text-white'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] text-[#0F172A] dark:text-slate-200 hover:border-[#4F46E5]/50'
              }`}
            >
              <span className={`text-[11px] font-medium ${active ? 'text-indigo-100' : 'text-[#64748B] dark:text-slate-400'}`}>
                {DAY_SHORT[day]}
              </span>
              <span className="text-[15px] font-bold mt-0.5 font-mono-num">{count}</span>
            </button>
          );
        })}
      </div>

      {dataLoading ? (
        <TimetableSkeleton />
      ) : dayEntries(selectedDay).length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={`${DAY_NAMES[selectedDay]} kuni darslar yo‘q`}
          description="Mustaqil tayyorgarlik kunidan foydalaning yoki boshqa kunni tanlang."
        />
      ) : (
        <div className="space-y-3">
          {dayEntries(selectedDay).map((entry) => {
            const isCurrent = selectedDay === defaultDay && getClassState(entry.startTime, entry.endTime) === 'current';
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setSelectedLesson(entry)}
                className={`w-full text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] p-4 sm:p-5 space-y-2.5 transition-colors cursor-pointer ${
                  isCurrent
                    ? 'border-[1.5px] border-[#4F46E5] dark:border-[#818CF8]'
                    : 'border border-[#E2E8F0] dark:border-[#334155] hover:border-[#4F46E5]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold font-mono-num ${
                      isCurrent
                        ? 'bg-[#EEF2FF] text-[#4F46E5] dark:bg-[#312E81] dark:text-[#C7D2FE]'
                        : 'text-[#475569] dark:text-slate-300'
                    }`}
                  >
                    {entry.startTime} – {entry.endTime}
                    {isCurrent ? ' · Hozirgi dars' : ''}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      entry.classType === "Ma'ruza"
                        ? 'bg-[#EEF2FF] text-[#4F46E5] dark:bg-indigo-500/20 dark:text-indigo-300'
                        : entry.classType === 'Laboratoriya'
                        ? 'bg-[#FAF5FF] text-[#7E22CE] dark:bg-purple-500/20 dark:text-purple-300'
                        : 'bg-[#F1F5F9] text-[#475569] dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {entry.classType}
                  </span>
                </div>

                <h3 className="text-[17px] font-bold text-[#0F172A] dark:text-white leading-snug">
                  {entry.subjectTitle}
                </h3>

                <div className="flex items-center justify-between gap-3 text-[13px] text-[#475569] dark:text-slate-300">
                  <span className="truncate">{entry.teacherName}</span>
                  <span className="font-semibold text-[#0F172A] dark:text-white shrink-0">
                    {entry.classroom}
                  </span>
                </div>

                {entry.hasChange && (
                  <div className="pt-2 border-t border-amber-200/80 dark:border-amber-900/50 flex items-start gap-2 text-xs text-[#B45309] dark:text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      Jadval yangilandi: {entry.originalClassroom} → <strong>{entry.classroom}</strong>
                      {entry.changeNote ? ` · ${entry.changeNote}` : ''}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Stitch s12/s13/s14: Dars, O'qituvchi va Auditoriya tafsilotlari Modal */}
      <Modal
        open={Boolean(selectedLesson)}
        title="Dars tafsilotlari"
        subtitle={selectedLesson ? `${DAY_NAMES[selectedLesson.dayOfWeek]} · ${selectedLesson.classType}` : undefined}
        onClose={() => setSelectedLesson(null)}
      >
        {selectedLesson && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white">
                {selectedLesson.subjectTitle}
              </h3>
              <p className="text-xs text-[#475569] dark:text-slate-300 mt-1 flex items-center gap-1.5 font-mono-num">
                <Clock className="w-3.5 h-3.5 text-[#4F46E5]" />
                {selectedLesson.startTime} – {selectedLesson.endTime}
                {selectedLesson.groupName ? ` · ${selectedLesson.groupName}` : ''}
              </p>
            </div>

            {/* O'qituvchi ma'lumotlari (s13) */}
            <div className="rounded-[14px] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-3.5 flex items-center gap-3">
              <Avatar name={selectedLesson.teacherName} size="sm" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 flex items-center gap-1">
                  <User className="w-3 h-3" /> O‘qituvchi ma’lumotlari
                </p>
                <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                  {selectedLesson.teacherName}
                </p>
              </div>
            </div>

            {/* Auditoriya tafsilotlari (s14) */}
            <div className="rounded-[14px] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-3.5 space-y-1">
              <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 flex items-center gap-1">
                <Building2 className="w-3 h-3" /> Auditoriya tafsilotlari
              </p>
              <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
                {selectedLesson.classroom}
              </p>
              {matchedRoom && (
                <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                  {matchedRoom.building} · {matchedRoom.type === 'Lecture' ? "Ma'ruza zali" : matchedRoom.type === 'Lab' ? 'Laboratoriya' : matchedRoom.type === 'Auditorium' ? 'Auditoriya' : 'Seminar xonasi'}
                  {matchedRoom.capacity ? ` · ${matchedRoom.capacity} o‘rin` : ''}
                </p>
              )}
            </div>

            {selectedLesson.hasChange && (
              <div className="rounded-[14px] bg-[#FEF3C7]/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-3.5 text-xs text-[#B45309] dark:text-amber-300 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  Jadval o‘zgarishi
                </p>
                <p>
                  {selectedLesson.originalClassroom} → <strong>{selectedLesson.classroom}</strong>
                  {selectedLesson.changeNote ? ` · ${selectedLesson.changeNote}` : ''}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
