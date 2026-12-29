import React, { useMemo, useState } from 'react';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { AlertTriangle, Calendar, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { detectTimetableConflicts } from '../../lib/security';
import { useApp } from '../AppContext';
import {
  ClassType,
  DAY_NAMES,
  DAY_SHORT,
  isVerifiedTeacherRole,
  TimetableEntry,
} from '../../types/univerx';
import {
  ConfirmationDialog,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  PageHeader,
} from '../ui/Primitives';

export function AdminTimetable() {
  const {
    profile,
    canAdminWrite,
    subjects,
    groups,
    subgroups,
    semesters,
    directoryUsers,
    timetable,
    refreshData,
    showToast,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TimetableEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimetableEntry | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [dayFilter, setDayFilter] = useState<number>(0); // 0 = all days
  const [search, setSearch] = useState('');

  const [subjectId, setSubjectId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [subgroupId, setSubgroupId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [substituteTeacherId, setSubstituteTeacherId] = useState('');
  const [assistantTeacherIds, setAssistantTeacherIds] = useState<string[]>([]);
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('09:50');
  const [classroom, setClassroom] = useState('A-bino, 204');
  const [classType, setClassType] = useState<ClassType>("Ma'ruza");
  const [published, setPublished] = useState(true);
  const [isOneTimeChange, setIsOneTimeChange] = useState(false);
  const [effectiveDate, setEffectiveDate] = useState('');
  const [changeNote, setChangeNote] = useState('');

  const verifiedTeachers = useMemo(
    () =>
      directoryUsers.filter(
        (u) => u.status === 'active' && isVerifiedTeacherRole(u.role, u.verifiedRoles)
      ),
    [directoryUsers]
  );

  const teacherNameMap = useMemo(
    () => new Map(verifiedTeachers.map((t) => [t.uid, t.displayName])),
    [verifiedTeachers]
  );
  const semesterNameMap = useMemo(
    () => new Map(semesters.map((s) => [s.id, s.name])),
    [semesters]
  );
  const subgroupNameMap = useMemo(
    () => new Map(subgroups.map((sg) => [sg.id, sg.name])),
    [subgroups]
  );

  const selectedSubject = subjects.find((s) => s.id === subjectId);

  // Live conflict detection with semester isolation, subgroup separation, substitute & assistant overlap
  const liveConflicts = useMemo(() => {
    if (!modalOpen || !profile) return [];
    const sub = subjects.find((s) => s.id === subjectId);
    const grp = groups.find((g) => g.id === groupId);
    if (!sub || !grp) return [];
    const sg = subgroups.find((x) => x.id === subgroupId);
    return detectTimetableConflicts(
      {
        id: editing?.id,
        universityId: profile.universityId,
        subjectId: sub.id,
        subjectTitle: sub.title,
        teacherId: sub.teacherId,
        teacherName: sub.teacherName,
        substituteTeacherId: substituteTeacherId || undefined,
        assistantTeacherIds,
        groupId: grp.id,
        groupName: grp.name,
        subgroupId: sg?.id || undefined,
        subgroupName: sg?.name || undefined,
        semesterId: semesterId || undefined,
        dayOfWeek: Number(dayOfWeek),
        startTime,
        endTime,
        classroom: classroom.trim(),
        classType,
      },
      timetable
    );
  }, [
    modalOpen,
    profile,
    subjects,
    groups,
    subgroups,
    subjectId,
    groupId,
    subgroupId,
    semesterId,
    substituteTeacherId,
    assistantTeacherIds,
    dayOfWeek,
    startTime,
    endTime,
    classroom,
    classType,
    editing,
    timetable,
  ]);

  // Global conflict count across existing timetable
  const totalConflicts = useMemo(() => {
    const found = new Set<string>();
    for (const entry of timetable) {
      const cs = detectTimetableConflicts(entry, timetable);
      cs.forEach((c) => {
        const pair = [entry.id, c.withEntryId].sort().join('::');
        found.add(`${c.kind}:${pair}`);
      });
    }
    return found.size;
  }, [timetable]);

  const openCreate = () => {
    setEditing(null);
    setSubjectId(subjects[0]?.id || '');
    setGroupId(groups[0]?.id || '');
    setSubgroupId('');
    setSemesterId(semesters.find((s) => s.isCurrent)?.id || '');
    setSubstituteTeacherId('');
    setAssistantTeacherIds([]);
    setDayOfWeek(dayFilter || 1);
    setStartTime('08:30');
    setEndTime('09:50');
    setClassroom('A-bino, 204');
    setClassType("Ma'ruza");
    setPublished(true);
    setIsOneTimeChange(false);
    setEffectiveDate('');
    setChangeNote('');
    setModalOpen(true);
  };

  const openEdit = (entry: TimetableEntry) => {
    setEditing(entry);
    setSubjectId(entry.subjectId);
    setGroupId(entry.groupId);
    setSubgroupId(entry.subgroupId || '');
    setSemesterId(entry.semesterId || '');
    setSubstituteTeacherId(entry.substituteTeacherId || '');
    setAssistantTeacherIds(entry.assistantTeacherIds || []);
    setDayOfWeek(entry.dayOfWeek);
    setStartTime(entry.startTime);
    setEndTime(entry.endTime);
    setClassroom(entry.classroom);
    setClassType(entry.classType);
    setPublished(entry.published !== false);
    setIsOneTimeChange(Boolean(entry.isOneTimeChange));
    setEffectiveDate(entry.effectiveDate || '');
    setChangeNote(entry.changeNote || '');
    setModalOpen(true);
  };

  const toggleAssistant = (uid: string) => {
    setAssistantTeacherIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !canAdminWrite) return;
    if (endTime <= startTime) {
      showToast('Tugash vaqti boshlanish vaqtidan kechroq bo‘lishi kerak.', 'error');
      return;
    }
    const sub = subjects.find((s) => s.id === subjectId);
    const grp = groups.find((g) => g.id === groupId);
    if (!sub || !grp) {
      showToast('Avval fanlar va guruhlarni yarating.', 'error');
      return;
    }
    if (liveConflicts.length > 0) {
      showToast('Jadval to‘qnashuvi mavjud! Iltimos, vaqt, xona, kichik guruh yoki o‘qituvchini o‘zgartiring.', 'error');
      return;
    }

    const sg = subgroups.find((x) => x.id === subgroupId);
    const cleanAssistants = assistantTeacherIds.filter((uid) => uid !== sub.teacherId);
    const cleanSubstitute = substituteTeacherId && substituteTeacherId !== sub.teacherId ? substituteTeacherId : '';

    const commonPayload = {
      universityId: profile.universityId,
      subjectId: sub.id,
      subjectTitle: sub.title,
      teacherId: sub.teacherId,
      teacherName: sub.teacherName,
      substituteTeacherId: cleanSubstitute,
      assistantTeacherIds: cleanAssistants,
      groupId: grp.id,
      groupName: grp.name,
      subgroupId: sg?.id || '',
      subgroupName: sg?.name || '',
      semesterId: semesterId || '',
      dayOfWeek: Number(dayOfWeek),
      startTime,
      endTime,
      classroom: classroom.trim(),
      classType,
      published,
      isOneTimeChange,
      effectiveDate: isOneTimeChange ? effectiveDate : '',
    };

    try {
      if (editing) {
        const roomChanged = editing.classroom !== classroom.trim();
        await updateDoc(doc(db, 'timetableEntries', editing.id), {
          ...commonPayload,
          hasChange: roomChanged || isOneTimeChange || !!changeNote.trim(),
          originalClassroom: roomChanged ? editing.classroom : editing.originalClassroom || '',
          originalTime: `${editing.startTime} – ${editing.endTime}`,
          changeNote:
            changeNote.trim() ||
            (roomChanged
              ? 'Auditoriya ma’muriyat tomonidan yangilandi'
              : isOneTimeChange
              ? 'Bir martalik o‘zgarish'
              : ''),
        });
        await writeAuditLog(
          profile,
          'timetable.updated',
          'timetable',
          `${sub.title} (${grp.name}${sg ? ` / ${sg.name}` : ''}) yangilandi -> ${classroom.trim()}`,
          editing.id
        );
        showToast('Dars jadvali o‘zgarish tarixi bilan yangilandi');
      } else {
        const id = `tt_${Date.now()}`;
        await setDoc(doc(db, 'timetableEntries', id), {
          ...commonPayload,
          hasChange: isOneTimeChange,
          changeNote: isOneTimeChange ? changeNote.trim() || 'Bir martalik dars' : '',
        });
        await writeAuditLog(
          profile,
          'timetable.created',
          'timetable',
          `${grp.name}${sg ? ` (${sg.name})` : ''} uchun ${sub.title} qo‘shildi`,
          id
        );
        showToast('Dars jadvalga qo‘shildi');
      }
      setModalOpen(false);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!profile || !deleteTarget || !canAdminWrite) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'timetableEntries', deleteTarget.id));
      await writeAuditLog(profile, 'timetable.deleted', 'timetable', `${deleteTarget.subjectTitle} o‘chirildi`, deleteTarget.id);
      showToast('Dars jadvaldan o‘chirildi');
      setDeleteTarget(null);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = timetable
    .filter((t) => dayFilter === 0 || t.dayOfWeek === dayFilter)
    .filter((t) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        t.subjectTitle.toLowerCase().includes(q) ||
        (t.groupName || '').toLowerCase().includes(q) ||
        (t.subgroupName || '').toLowerCase().includes(q) ||
        t.teacherName.toLowerCase().includes(q) ||
        t.classroom.toLowerCase().includes(q)
      );
    })
    .slice()
    .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Dars jadvalini boshqarish"
        subtitle="Semestr, kichik guruh, o‘rinbosar va assistentlarni hisobga oluvchi avtomatik to‘qnashuv tekshiruvi."
        action={
          canAdminWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              Dars qo‘shish
            </button>
          ) : undefined
        }
      />

      {totalConflicts > 0 && (
        <div className="rounded-[14px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-4 flex items-start gap-2.5 text-xs text-[#B45309] dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Mavjud jadvalda <strong>{totalConflicts}</strong> ta to‘qnashuv (xona, o‘qituvchi/assistent yoki guruh) aniqlandi. Tahrirlash orqali tuzating.
          </span>
        </div>
      )}

      {/* Qidiruv va kun filtri */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Fan, guruh, o‘qituvchi yoki xona..."
            aria-label="Jadvaldan qidirish"
            className="w-full h-10 pl-9 pr-3 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs text-[#0F172A] dark:text-white"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/80 overflow-x-auto max-w-full no-scrollbar">
          <button
            type="button"
            aria-pressed={dayFilter === 0}
            onClick={() => setDayFilter(0)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[34px] ${
              dayFilter === 0
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            Barchasi
          </button>
          {[1, 2, 3, 4, 5, 6].map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={dayFilter === d}
              onClick={() => setDayFilter(d)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[34px] ${
                dayFilter === d
                  ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {DAY_SHORT[d]}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="Jadval yozuvlari topilmadi"
          description="Qidiruv yoki kun filtrini o‘zgartiring, yoki yangi dars qo‘shing."
          actionLabel={canAdminWrite ? 'Dars qo‘shish' : undefined}
          onAction={canAdminWrite ? openCreate : undefined}
        />
      ) : (
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#E2E8F0] dark:divide-[#334155] overflow-hidden">
          {filtered.map((t) => {
            const entryConflicts = detectTimetableConflicts(t, timetable);
            const sgLabel = t.subgroupName || (t.subgroupId ? subgroupNameMap.get(t.subgroupId) : '');
            const semLabel = t.semesterId ? semesterNameMap.get(t.semesterId) : '';
            const subTeacher = t.substituteTeacherId ? teacherNameMap.get(t.substituteTeacherId) || t.substituteTeacherId : '';
            const assistantNames = (t.assistantTeacherIds || []).map((id) => teacherNameMap.get(id) || id);
            return (
              <div key={t.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    <span className="font-semibold text-[#6366F1] dark:text-[#818CF8]">{DAY_NAMES[t.dayOfWeek]}</span> ·{' '}
                    <span className="font-mono-num tabular-nums">{t.startTime}–{t.endTime}</span> · {t.groupName}
                    {sgLabel ? ` (${sgLabel})` : ''} · {t.classType}
                    {semLabel ? ` · ${semLabel}` : ''}
                    {t.isOneTimeChange ? ` · Bir martalik${t.effectiveDate ? ` (${t.effectiveDate})` : ''}` : ''}
                    {t.published === false ? ' · Qoralama' : ''}
                  </p>
                  <p className="font-semibold text-sm text-[#0F172A] dark:text-white truncate">{t.subjectTitle}</p>
                  <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                    {t.classroom} · {t.teacherName}
                    {subTeacher ? ` · O‘rinbosar: ${subTeacher}` : ''}
                    {assistantNames.length > 0 ? ` · Assistent: ${assistantNames.join(', ')}` : ''}
                  </p>
                  {t.hasChange && (
                    <p className="text-xs text-[#B45309] dark:text-[#FBBF24]">
                      O‘zgartirilgan: {t.originalClassroom} · {t.changeNote}
                    </p>
                  )}
                  {entryConflicts.length > 0 && (
                    <p className="text-xs font-medium text-[#EF4444]">
                      To‘qnashuv: {entryConflicts[0].message}
                    </p>
                  )}
                </div>
                {canAdminWrite && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      aria-label={`${t.subjectTitle} darsini tahrirlash`}
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#6366F1] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(t)}
                      aria-label={`${t.subjectTitle} darsini o‘chirish`}
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? 'Dars yozuvini yangilash' : 'Jadvalga dars qo‘shish'} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          {liveConflicts.length > 0 && (
            <div className="rounded-[12px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 space-y-1 text-xs text-[#B91C1C] dark:text-red-300">
              {liveConflicts.map((c, idx) => (
                <p key={`${c.kind}_${idx}`} className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{c.message}</span>
                </p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Fan</label>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputClass}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Guruh</label>
              <select
                value={groupId}
                onChange={(e) => {
                  setGroupId(e.target.value);
                  setSubgroupId('');
                }}
                className={inputClass}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Kichik guruh (ixtiyoriy)</label>
              <select value={subgroupId} onChange={(e) => setSubgroupId(e.target.value)} className={inputClass}>
                <option value="">To‘liq guruh</option>
                {subgroups
                  .filter((sg) => !groupId || sg.groupId === groupId)
                  .map((sg) => (
                    <option key={sg.id} value={sg.id}>{sg.name}</option>
                  ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Semestr (ixtiyoriy)</label>
              <select value={semesterId} onChange={(e) => setSemesterId(e.target.value)} className={inputClass}>
                <option value="">Umumiy</option>
                {semesters.map((sem) => (
                  <option key={sem.id} value={sem.id}>{sem.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Kun</label>
              <select value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))} className={inputClass}>
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <option key={d} value={d}>{DAY_NAMES[d]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Boshlanish</label>
              <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Tugash</label>
              <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Auditoriya</label>
              <input required value={classroom} onChange={(e) => setClassroom(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Mashg‘ulot turi</label>
              <select value={classType} onChange={(e) => setClassType(e.target.value as ClassType)} className={inputClass}>
                <option value="Ma'ruza">Ma’ruza</option>
                <option value="Amaliy">Amaliy</option>
                <option value="Laboratoriya">Laboratoriya</option>
                <option value="Seminar">Seminar</option>
              </select>
            </div>
          </div>

          {verifiedTeachers.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>O‘rinbosar o‘qituvchi (ixtiyoriy)</label>
                <select value={substituteTeacherId} onChange={(e) => setSubstituteTeacherId(e.target.value)} className={inputClass}>
                  <option value="">Yo‘q</option>
                  {verifiedTeachers
                    .filter((t) => t.uid !== selectedSubject?.teacherId)
                    .map((t) => (
                      <option key={t.uid} value={t.uid}>{t.displayName}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Assistentlar (ixtiyoriy)</label>
                <div className="max-h-24 overflow-y-auto rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] p-2 space-y-1">
                  {verifiedTeachers
                    .filter((t) => t.uid !== selectedSubject?.teacherId)
                    .map((t) => (
                      <label key={t.uid} className="flex items-center gap-2 text-xs text-[#0F172A] dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={assistantTeacherIds.includes(t.uid)}
                          onChange={() => toggleAssistant(t.uid)}
                          className="w-4 h-4 rounded border-slate-300 text-[#6366F1]"
                        />
                        <span className="truncate">{t.displayName}</span>
                      </label>
                    ))}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs text-[#475569] dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#6366F1]"
              />
              Talabalar va o‘qituvchilar uchun e’lon qilingan
            </label>
            <label className="flex items-center gap-2 text-xs text-[#475569] dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={isOneTimeChange}
                onChange={(e) => setIsOneTimeChange(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#6366F1]"
              />
              Bir martalik jadval o‘zgarishi (doimiy jadvalni almashtirmaydi)
            </label>
          </div>

          {isOneTimeChange && (
            <div>
              <label className={labelClass}>Amal qilish sanasi</label>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className={inputClass}
              />
            </div>
          )}

          {(editing || isOneTimeChange) && (
            <div>
              <label className={labelClass}>O‘zgarish sababi (talabalarga ko‘rinadi)</label>
              <input
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="Masalan: Laboratoriya xonasiga ko‘chirildi"
                className={inputClass}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-sm font-medium text-[#475569] dark:text-[#CBD5E1] cursor-pointer min-h-[44px]"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={liveConflicts.length > 0}
              className="px-5 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Darsni jadvaldan o‘chirish"
        description={
          deleteTarget
            ? `${deleteTarget.subjectTitle} (${deleteTarget.groupName || ''} · ${DAY_NAMES[deleteTarget.dayOfWeek]} ${deleteTarget.startTime}) yozuvini o‘chirishni tasdiqlaysizmi?`
            : ''
        }
        confirmLabel="O‘chirish"
        cancelLabel="Bekor qilish"
        destructive
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
