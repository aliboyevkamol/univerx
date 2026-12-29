import React, { useMemo, useState } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { CheckCircle2, ClipboardList, Copy, ExternalLink, Plus } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { resolveTeacherScope } from '../../lib/migration';
import { useApp } from '../AppContext';
import {
  Assignment,
  ASSIGNMENT_TYPES,
  AssignmentType,
  formatShortDate,
  safeUrl,
  Submission,
  SubmissionStatus,
} from '../../types/univerx';
import {
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  PageHeader,
  StatusLabel,
  textareaClass,
} from '../ui/Primitives';

/**
 * Teacher Assignments module.
 * - NO numeric grades/scores/GPA (status + written feedback + revision workflow only).
 * - Scopes subjects, groups, and students via `teachingAssignments` (with legacy fallback).
 */
export function TeacherAssignments() {
  const {
    profile,
    isActualAdmin,
    subjects,
    groups,
    teachingAssignments,
    directoryUsers,
    assignments,
    submissions,
    refreshData,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'tasks' | 'reviews' | 'templates'>('tasks');
  const [showCreate, setShowCreate] = useState(false);

  const scope = useMemo(() => {
    if (!profile) {
      return { subjectIds: new Set<string>(), groupIds: new Set<string>(), assignments: [], usingLegacyFallback: true };
    }
    return resolveTeacherScope(profile.uid, subjects, teachingAssignments);
  }, [profile, subjects, teachingAssignments]);

  const scopedSubjects = useMemo(() => {
    if (isActualAdmin) return subjects;
    if (scope.subjectIds.size === 0) return [];
    return subjects.filter((s) => scope.subjectIds.has(s.id));
  }, [isActualAdmin, subjects, scope.subjectIds]);

  const scopedGroups = useMemo(() => {
    if (isActualAdmin) return groups;
    if (scope.groupIds.size === 0) return [];
    return groups.filter((g) => scope.groupIds.has(g.id));
  }, [isActualAdmin, groups, scope.groupIds]);

  const scopedStudents = useMemo(() => {
    const allStudents = directoryUsers.filter((u) => u.role === 'student');
    if (isActualAdmin) return allStudents;
    if (scope.groupIds.size === 0) return [];
    return allStudents.filter((st) => st.groupId && scope.groupIds.has(st.groupId));
  }, [isActualAdmin, directoryUsers, scope.groupIds]);

  const visibleAssignments = useMemo(() => {
    if (isActualAdmin) return assignments;
    return assignments.filter(
      (a) => a.teacherId === profile?.uid || scope.subjectIds.has(a.subjectId)
    );
  }, [isActualAdmin, assignments, profile?.uid, scope.subjectIds]);

  // Assignment form state
  const [subjectId, setSubjectId] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<AssignmentType>('Laboratoriya ishi');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [targetType, setTargetType] = useState<'group' | 'individual'>('group');
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [isTemplate, setIsTemplate] = useState(false);
  const [attachUrl, setAttachUrl] = useState('');

  // Review modal state (status + written feedback ONLY, no numeric marks)
  const [reviewSub, setReviewSub] = useState<Submission | null>(null);
  const [feedback, setFeedback] = useState('');
  const [reviewStatus, setReviewStatus] = useState<SubmissionStatus>('accepted');
  const [saving, setSaving] = useState(false);

  const activeTasks = visibleAssignments.filter((a) => !a.isTemplate);
  const templates = visibleAssignments.filter((a) => a.isTemplate);

  const openFromTemplate = (tpl?: Assignment) => {
    if (tpl) {
      setSubjectId(tpl.subjectId);
      setTitle(tpl.title);
      setType(tpl.type);
      setInstructions(tpl.instructions || '');
      setTargetType(tpl.targetType);
      setSelectedGroups(tpl.targetGroupIds || []);
      setIsTemplate(false);
      setAttachUrl(tpl.attachmentUrl || '');
    } else {
      setSubjectId(scopedSubjects[0]?.id || '');
      setTitle('');
      setInstructions('');
      setSelectedGroups(scopedGroups[0] ? [scopedGroups[0].id] : []);
      setSelectedStudents([]);
      setIsTemplate(false);
      setAttachUrl('');
    }
    setShowCreate(true);
  };

  const toggleArr = (arr: string[], id: string, setter: (next: string[]) => void) => {
    setter(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const sub = scopedSubjects.find((s) => s.id === subjectId) || scopedSubjects[0];
    if (!sub) {
      showToast('Sizga biriktirilgan fan topilmadi. Administratorga murojaat qiling.', 'error');
      return;
    }
    const cleanUrl = attachUrl.trim() ? safeUrl(attachUrl.trim()) : null;
    if (attachUrl.trim() && !cleanUrl) {
      showToast('Havola https:// yoki http:// bilan boshlanishi kerak.', 'error');
      return;
    }

    setSaving(true);
    const id = `asg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'assignments', id), {
        universityId: profile.universityId,
        subjectId: sub.id,
        subjectTitle: sub.title,
        teacherId: profile.uid,
        teacherName: profile.displayName,
        title: title.trim(),
        type,
        instructions: instructions.trim(),
        dueDate,
        requireFile: true,
        isTemplate,
        targetType,
        targetGroupIds: targetType === 'group' ? selectedGroups : [],
        targetStudentIds: targetType === 'individual' ? selectedStudents : [],
        attachmentUrl: cleanUrl || '',
        attachmentName: cleanUrl ? 'Qo‘shimcha material' : '',
        createdAt: new Date().toISOString(),
      });
      await writeAuditLog(
        profile,
        isTemplate ? 'assignment.template_saved' : 'assignment.created',
        'assignment',
        `${type} yaratildi: "${title.trim()}" (${targetType})`,
        id
      );
      showToast(isTemplate ? 'Shablon saqlandi' : 'Topshiriq e’lon qilindi');
      setShowCreate(false);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openReview = (sub: Submission) => {
    setReviewSub(sub);
    setFeedback(sub.feedback || '');
    setReviewStatus(sub.status === 'submitted' ? 'accepted' : sub.status);
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !reviewSub) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'submissions', reviewSub.id), {
        status: reviewStatus,
        feedback: feedback.trim().slice(0, 2000),
        reviewedBy: profile.displayName,
        reviewedAt: new Date().toISOString(),
      });
      await writeAuditLog(
        profile,
        'submission.reviewed',
        'submission',
        `${reviewSub.studentName || reviewSub.studentId} ishi tekshirildi -> ${reviewStatus}`,
        reviewSub.id
      );
      showToast('Qaror va izoh saqlandi');
      setReviewSub(null);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Topshiriqlar"
        subtitle="Biriktirilgan guruh yoki talabalar uchun topshiriqlar yarating, izoh yozing va holatini boshqaring."
        action={
          <button
            type="button"
            onClick={() => openFromTemplate()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[44px] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Topshiriq yaratish
          </button>
        }
      />

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/80 w-fit overflow-x-auto max-w-full no-scrollbar">
        {([
          { id: 'tasks', label: `Faol (${activeTasks.length})` },
          { id: 'reviews', label: `Tekshirish (${submissions.length})` },
          { id: 'templates', label: `Shablonlar (${templates.length})` },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer min-h-[36px] ${
              tab === t.id
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'tasks' && (
        activeTasks.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Hozircha topshiriqlar yo‘q"
            description="Guruh yoki alohida talaba uchun otrabotka, mustaqil ish, laboratoriya yoki test yarating."
            actionLabel="Birinchi topshiriqni yaratish"
            onAction={() => openFromTemplate()}
          />
        ) : (
          <div className="space-y-3">
            {activeTasks.map((a) => (
              <div
                key={a.id}
                className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    <span className="font-semibold text-[#6366F1] dark:text-[#818CF8]">{a.type}</span> · {a.subjectTitle} ·{' '}
                    <span className="font-mono-num tabular-nums">Muddat: {formatShortDate(a.dueDate)}</span>
                  </p>
                  <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-white leading-snug">
                    {a.title}
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    Manzil: {a.targetType === 'group' ? `${(a.targetGroupIds || []).length} ta guruh` : `${(a.targetStudentIds || []).length} ta talaba`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openFromTemplate(a)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-semibold text-[#0F172A] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-slate-800 shrink-0 cursor-pointer whitespace-nowrap min-h-[40px]"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Qayta foydalanish
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'reviews' && (
        submissions.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="Hozircha topshirilgan ishlar yo‘q"
            description="Talabalar topshirgan ishlar tekshirish va izoh yozish uchun shu yerda ko‘rinadi."
          />
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
            {submissions.map((sub) => (
              <div key={sub.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="font-semibold text-sm text-[#0F172A] dark:text-white">
                    {sub.studentName || 'Talaba'}{' '}
                    <span className="text-xs font-normal text-[#64748B] dark:text-[#94A3B8]">· {sub.groupName || 'Guruh'}</span>
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                    {sub.assignmentTitle || sub.assignmentId} · <span className="font-mono-num tabular-nums">{formatShortDate(sub.submittedAt)}</span>
                  </p>
                  <div className="flex items-center gap-3 pt-0.5">
                    <StatusLabel status={sub.status} />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openReview(sub)}
                  className="px-4 py-2 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap min-h-[40px]"
                >
                  Ishni tekshirish
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'templates' && (
        templates.length === 0 ? (
          <EmptyState
            icon={Copy}
            title="Saqlangan shablonlar yo‘q"
            description="Topshiriq yaratayotganda «Shablon sifatida saqlash» bandini belgilab, keyinroq boshqa guruhlarga qayta biriktiring."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 space-y-3"
              >
                <p className="text-xs font-semibold text-[#A855F7]">{tpl.type} · Shablon</p>
                <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-white">{tpl.title}</h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-2">{tpl.instructions || 'Tavsif kiritilmagan'}</p>
                <button
                  type="button"
                  onClick={() => openFromTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline cursor-pointer min-h-[36px]"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Shablondan berish
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* Topshiriq yaratish modal */}
      <Modal open={showCreate} title="Yangi topshiriq yaratish" onClose={() => setShowCreate(false)} maxWidth="max-w-xl">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Fan</label>
              <select required value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputClass}>
                {scopedSubjects.length === 0 && <option value="">Biriktirilgan fan yo‘q</option>}
                {scopedSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Topshiriq turi</label>
              <select value={type} onChange={(e) => setType(e.target.value as AssignmentType)} className={inputClass}>
                {ASSIGNMENT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass}>Sarlavha</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Masalan: 3-laboratoriya ishi"
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Ko‘rsatma va talablar</label>
            <textarea
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Aniq talablar va topshirish tartibini yozing..."
              className={textareaClass}
            />
          </div>

          <div>
            <label className={labelClass}>Topshirish muddati</label>
            <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#475569] dark:text-[#CBD5E1]">Kimga biriktiriladi</label>
              <div className="flex p-0.5 rounded-lg bg-[#F1F5F9] dark:bg-slate-800">
                {(['group', 'individual'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={targetType === mode}
                    onClick={() => setTargetType(mode)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      targetType === mode
                        ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                        : 'text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    {mode === 'group' ? 'Guruh(lar)' : 'Talaba(lar)'}
                  </button>
                ))}
              </div>
            </div>

            {targetType === 'group' ? (
              <div className="flex flex-wrap gap-2">
                {scopedGroups.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Sizga biriktirilgan guruhlar topilmadi.</p>
                ) : (
                  scopedGroups.map((g) => {
                    const checked = selectedGroups.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleArr(selectedGroups, g.id, setSelectedGroups)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer min-h-[36px] transition-colors ${
                          checked
                            ? 'border-[#6366F1] bg-[#EEF2FF] dark:bg-indigo-950/60 text-[#6366F1] dark:text-[#818CF8]'
                            : 'border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {g.name}
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {scopedStudents.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Biriktirilgan guruhlarda talabalar topilmadi.</p>
                ) : (
                  scopedStudents.map((st) => {
                    const checked = selectedStudents.includes(st.uid);
                    return (
                      <button
                        key={st.uid}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleArr(selectedStudents, st.uid, setSelectedStudents)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer min-h-[36px] transition-colors ${
                          checked
                            ? 'border-[#6366F1] bg-[#EEF2FF] dark:bg-indigo-950/60 text-[#6366F1] dark:text-[#818CF8]'
                            : 'border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {st.displayName}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div>
            <label className={labelClass}>Qo‘shimcha havola (ixtiyoriy)</label>
            <input
              type="url"
              value={attachUrl}
              onChange={(e) => setAttachUrl(e.target.value)}
              placeholder="https://..."
              className={inputClass}
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#475569] dark:text-[#CBD5E1] cursor-pointer min-h-[36px]">
            <input
              type="checkbox"
              checked={isTemplate}
              onChange={(e) => setIsTemplate(e.target.checked)}
              className="rounded border-slate-300 text-[#6366F1] w-4 h-4"
            />
            Shablon sifatida saqlash (keyinroq qayta foydalanish uchun)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-sm font-medium text-[#475569] dark:text-[#CBD5E1] cursor-pointer min-h-[44px]"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving || scopedSubjects.length === 0}
              className="px-5 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              {saving ? 'Saqlanmoqda...' : isTemplate ? 'Shablonni saqlash' : 'E’lon qilish'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Ishni tekshirish modal — faqat holat va yozma izoh */}
      <Modal
        open={!!reviewSub}
        title="Topshirilgan ishni tekshirish"
        subtitle={reviewSub ? `${reviewSub.studentName || 'Talaba'} · ${reviewSub.assignmentTitle || ''}` : undefined}
        onClose={() => setReviewSub(null)}
      >
        {reviewSub && (
          <form onSubmit={handleSaveReview} className="space-y-4">
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-2 text-sm">
              <p className="text-[#475569] dark:text-[#CBD5E1] whitespace-pre-wrap">
                {reviewSub.explanation || 'Talaba izoh qoldirmagan.'}
              </p>
              {reviewSub.attachmentName && (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Fayl ma’lumoti: {reviewSub.attachmentName} ({reviewSub.attachmentMeta || 'hajm ko‘rsatilmagan'})
                </p>
              )}
              {safeUrl(reviewSub.attachmentUrl) && (
                <a
                  href={safeUrl(reviewSub.attachmentUrl)!}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Yuborilgan havolani ochish
                </a>
              )}
            </div>

            <div>
              <label className={labelClass}>Tekshiruv holati</label>
              <select
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value as SubmissionStatus)}
                className={inputClass}
              >
                <option value="under_review">Tekshirilmoqda</option>
                <option value="accepted">Qabul qilindi</option>
                <option value="revision_requested">Qayta ishlash so‘raldi</option>
                <option value="rejected">Rad etildi</option>
                <option value="closed">Yopilgan</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>O‘qituvchi izohi</label>
              <textarea
                rows={4}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Foydali fikr va tavsiyalaringizni yozing..."
                className={textareaClass}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewSub(null)}
                className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-sm font-medium text-[#475569] dark:text-[#CBD5E1] cursor-pointer min-h-[44px]"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer min-h-[44px]"
              >
                {saving ? 'Saqlanmoqda...' : 'Qarorni saqlash'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
