import React, { useMemo, useState } from 'react';
import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Edit2,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import {
  buildTeachingAssignmentKey,
  buildTeachingAssignmentPlan,
  MigrationPlan,
} from '../../lib/migration';
import { chunkArray } from '../../lib/security';
import {
  ClassType,
  isVerifiedTeacherRole,
  TeachingAssignment,
} from '../../types/univerx';
import { useApp } from '../AppContext';
import {
  ConfirmationDialog,
  EmptyState,
  inputClass,
  labelClass,
  Modal,
  PageHeader,
} from '../ui/Primitives';

/**
 * Many-to-many Teaching Assignments manager.
 * - Strict verified-teacher selection (admins are NEVER silently treated as teachers).
 * - Supports primary teacher, substitute teacher, and assistant/co-teachers.
 * - Links subject, group, optional subgroup, program, department, academic year, semester, and lesson type.
 * - Enforces composite uniqueness key (`buildTeachingAssignmentKey`) on create/edit.
 * - Includes a non-destructive dry-run migration modal with conflict preview, before/after counts,
 *   and chunked batch commits (no silent 100-row truncation).
 */
export function AdminTeachingAssignments() {
  const {
    profile,
    canAdminWrite,
    subjects,
    departments,
    studyPrograms,
    academicYears,
    groups,
    subgroups,
    semesters,
    directoryUsers,
    timetable,
    teachingAssignments,
    refreshData,
    showToast,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeachingAssignment | null>(null);
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [substituteTeacherId, setSubstituteTeacherId] = useState('');
  const [assistantTeacherIds, setAssistantTeacherIds] = useState<string[]>([]);
  const [groupId, setGroupId] = useState('');
  const [subgroupId, setSubgroupId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [programId, setProgramId] = useState('');
  const [academicYearId, setAcademicYearId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [lessonType, setLessonType] = useState<ClassType>("Ma'ruza");
  const [saving, setSaving] = useState(false);

  // Dry-run migration state
  const [migrationPlan, setMigrationPlan] = useState<MigrationPlan | null>(null);
  const [migrationModalOpen, setMigrationModalOpen] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [migrationProgress, setMigrationProgress] = useState<{ done: number; total: number } | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<TeachingAssignment | null>(null);
  const [deleting, setDeleting] = useState(false);

  // STRICT orthogonal check: ONLY users whose role is 'teacher' or who hold 'teacher' in verifiedRoles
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

  const openCreate = () => {
    setEditing(null);
    const defaultSub = subjects[0];
    const defaultGrp = groups[0];
    const currentYear = academicYears.find((y) => y.isCurrent) || academicYears[0];
    const currentSem = semesters.find((s) => s.isCurrent) || semesters[0];
    setSubjectId(defaultSub?.id || '');
    setTeacherId(verifiedTeachers[0]?.uid || '');
    setSubstituteTeacherId('');
    setAssistantTeacherIds([]);
    setGroupId(defaultGrp?.id || '');
    setSubgroupId('');
    setDepartmentId(defaultSub?.departmentId || '');
    setProgramId(defaultGrp?.programId || '');
    setAcademicYearId(currentYear?.id || '');
    setSemesterId(currentSem?.id || '');
    setLessonType("Ma'ruza");
    setModalOpen(true);
  };

  const openEdit = (ta: TeachingAssignment) => {
    setEditing(ta);
    setSubjectId(ta.subjectId);
    setTeacherId(ta.teacherId);
    setSubstituteTeacherId(ta.substituteTeacherId || '');
    setAssistantTeacherIds(ta.assistantTeacherIds || []);
    setGroupId(ta.groupId);
    setSubgroupId(ta.subgroupId || '');
    setDepartmentId(ta.departmentId || '');
    setProgramId(ta.programId || '');
    setAcademicYearId(ta.academicYearId || '');
    setSemesterId(ta.semesterId || '');
    setLessonType(ta.lessonType);
    setModalOpen(true);
  };

  const toggleAssistant = (uid: string) => {
    setAssistantTeacherIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const duplicateConflict = useMemo(() => {
    if (!modalOpen || !subjectId || !teacherId || !groupId) return null;
    const candidateKey = buildTeachingAssignmentKey({
      subjectId,
      teacherId,
      groupId,
      subgroupId,
      semesterId,
      lessonType,
    });
    return (
      teachingAssignments.find(
        (ta) => ta.id !== editing?.id && buildTeachingAssignmentKey(ta) === candidateKey
      ) || null
    );
  }, [modalOpen, subjectId, teacherId, groupId, subgroupId, semesterId, lessonType, teachingAssignments, editing]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !canAdminWrite) return;
    const sub = subjects.find((s) => s.id === subjectId);
    const teacher = verifiedTeachers.find((t) => t.uid === teacherId);
    const grp = groups.find((g) => g.id === groupId);

    if (!sub || !grp) {
      showToast('Avval fan va guruhni tanlang.', 'error');
      return;
    }
    if (!teacher) {
      showToast(
        'Faqat tasdiqlangan o‘qituvchini tanlash mumkin. Administratorlarga avval “Foydalanuvchilar” bo‘limida o‘qituvchi maqomini bering.',
        'error'
      );
      return;
    }
    if (duplicateConflict) {
      showToast('Aynan shu fan, o‘qituvchi, guruh, kichik guruh, semestr va mashg‘ulot turi uchun biriktiruv allaqachon mavjud.', 'error');
      return;
    }

    const sg = subgroups.find((x) => x.id === subgroupId);
    const sem = semesters.find((x) => x.id === semesterId);
    const cleanAssistants = assistantTeacherIds.filter((uid) => uid !== teacher.uid && teacherNameMap.has(uid));
    const cleanSubstitute = substituteTeacherId && substituteTeacherId !== teacher.uid ? substituteTeacherId : '';
    const now = new Date().toISOString();

    const payload = {
      universityId: profile.universityId,
      facultyId: sub.facultyId || grp.facultyId || '',
      departmentId: departmentId || sub.departmentId || '',
      programId: programId || grp.programId || '',
      academicYearId: academicYearId || sem?.academicYearId || '',
      subjectId: sub.id,
      subjectTitle: sub.title,
      teacherId: teacher.uid,
      teacherName: teacher.displayName,
      substituteTeacherId: cleanSubstitute,
      assistantTeacherIds: cleanAssistants,
      groupId: grp.id,
      groupName: grp.name,
      subgroupId: sg?.id || '',
      subgroupName: sg?.name || '',
      semesterId: sem?.id || '',
      semesterLabel: sem?.name || '',
      lessonType,
      status: editing?.status || 'active',
      source: editing?.source || 'manual',
      updatedAt: now,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateDoc(doc(db, 'teachingAssignments', editing.id), payload);
        await writeAuditLog(
          profile,
          'teaching_assignment.updated',
          'teachingAssignment',
          `${teacher.displayName} -> ${sub.title} (${grp.name}, ${lessonType}) yangilandi`,
          editing.id
        );
        showToast('Biriktiruv yangilandi');
      } else {
        const id = `ta_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await setDoc(doc(db, 'teachingAssignments', id), {
          ...payload,
          createdAt: now,
        });
        await writeAuditLog(
          profile,
          'teaching_assignment.created',
          'teachingAssignment',
          `${teacher.displayName} -> ${sub.title} (${grp.name}, ${lessonType})`,
          id
        );
        showToast('Biriktiruv saqlandi');
      }
      setModalOpen(false);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openMigrationPreview = () => {
    if (!profile) return;
    const plan = buildTeachingAssignmentPlan(
      profile.universityId,
      subjects,
      groups,
      timetable,
      teachingAssignments
    );
    setMigrationPlan(plan);
    setMigrationProgress(null);
    setMigrationError(null);
    setMigrationModalOpen(true);
  };

  const executeMigration = async () => {
    if (!profile || !canAdminWrite || !migrationPlan || migrationPlan.drafts.length === 0) return;
    setMigrating(true);
    setMigrationError(null);
    const chunks = chunkArray(migrationPlan.drafts, 400);
    let committed = 0;
    let failedChunks = 0;

    try {
      for (let cIdx = 0; cIdx < chunks.length; cIdx += 1) {
        const chunk = chunks[cIdx];
        const batch = writeBatch(db);
        chunk.forEach((d, idx) => {
          const id = `ta_${migrationPlan.migrationRunId}_${cIdx}_${idx}`;
          batch.set(doc(db, 'teachingAssignments', id), d);
        });
        try {
          await batch.commit();
          committed += chunk.length;
          setMigrationProgress({ done: committed, total: migrationPlan.drafts.length });
        } catch (err) {
          failedChunks += 1;
          setMigrationError(
            `${cIdx + 1}-paket (${chunk.length} ta yozuv) yozilmadi: ${getFriendlyError(err)}`
          );
          break;
        }
      }

      await writeAuditLog(
        profile,
        failedChunks > 0 ? 'teaching_assignment.migration_partial' : 'teaching_assignment.migrated',
        'teachingAssignment',
        `Run ${migrationPlan.migrationRunId}: committed ${committed}/${migrationPlan.drafts.length}, skipped ${migrationPlan.skippedExistingCount}, conflicts ${migrationPlan.conflicts.length}, failedChunks ${failedChunks}.`
      );

      if (failedChunks === 0) {
        showToast(`${committed} ta biriktiruv muvaffaqiyatli migratsiya qilindi`);
        setMigrationModalOpen(false);
        setMigrationPlan(null);
      } else {
        showToast(`Qisman bajarildi: ${committed}/${migrationPlan.drafts.length} ta yozildi`, 'error');
      }
      await refreshData();
    } finally {
      setMigrating(false);
    }
  };

  const toggleArchive = async (ta: TeachingAssignment) => {
    if (!profile || !canAdminWrite) return;
    const nextStatus = ta.status === 'active' ? 'archived' : 'active';
    try {
      await updateDoc(doc(db, 'teachingAssignments', ta.id), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      await writeAuditLog(
        profile,
        'teaching_assignment.status_changed',
        'teachingAssignment',
        `${ta.subjectTitle} (${ta.groupName}) -> ${nextStatus}`,
        ta.id
      );
      showToast(nextStatus === 'active' ? 'Faollashtirildi' : 'Arxivlandi', 'info');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!profile || !deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'teachingAssignments', deleteTarget.id));
      await writeAuditLog(
        profile,
        'teaching_assignment.deleted',
        'teachingAssignment',
        `${deleteTarget.teacherName} -> ${deleteTarget.subjectTitle} (${deleteTarget.groupName}) o‘chirildi`,
        deleteTarget.id
      );
      showToast('Biriktiruv o‘chirildi');
      setDeleteTarget(null);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="O‘qituvchi biriktiruvlari"
        subtitle="Fan, tasdiqlangan o‘qituvchi, yordamchi/o‘rinbosar, guruh, kichik guruh, semestr va mashg‘ulot turini M:N tartibda boshqaring."
        action={
          canAdminWrite ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openMigrationPreview}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-white cursor-pointer min-h-[42px]"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-[#6366F1]" />
                Migratsiya (dry-run)
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer min-h-[42px]"
              >
                <Plus className="w-4 h-4" />
                Biriktirish
              </button>
            </div>
          ) : undefined
        }
      />

      {verifiedTeachers.length === 0 && (
        <div className="rounded-[14px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-4 flex items-start gap-2.5 text-xs text-[#92400E] dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Hozircha tasdiqlangan faol o‘qituvchilar yo‘q. Xavfsizlik qoidasiga ko‘ra administratorlar avtomatik o‘qituvchi sifatida tanlanmaydi — avval “Foydalanuvchilar” bo‘limida o‘qituvchi maqomini tasdiqlang.
          </span>
        </div>
      )}

      {teachingAssignments.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Hozircha biriktiruvlar yo‘q"
          description="Eski fan va dars jadvalidan dry-run tekshiruvi bilan zarar yetkazmasdan ko‘chiring yoki yangi biriktiruv yarating."
          actionLabel={canAdminWrite ? 'Yangi biriktiruv' : undefined}
          onAction={canAdminWrite ? openCreate : undefined}
        />
      ) : (
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#E2E8F0] dark:divide-[#334155] overflow-hidden">
          {teachingAssignments.map((ta) => {
            const assistantNames = (ta.assistantTeacherIds || [])
              .map((uid) => teacherNameMap.get(uid) || uid)
              .filter(Boolean);
            const substituteName = ta.substituteTeacherId
              ? teacherNameMap.get(ta.substituteTeacherId) || ta.substituteTeacherId
              : '';
            return (
              <div key={ta.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    <span className="font-semibold text-[#6366F1] dark:text-indigo-300">{ta.lessonType}</span> · {ta.groupName}
                    {ta.subgroupName ? ` (${ta.subgroupName})` : ''}
                    {ta.semesterLabel ? ` · ${ta.semesterLabel}` : ''}
                    {ta.source === 'migration' ? ' · Migratsiya' : ''}
                  </p>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                    {ta.subjectTitle}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {ta.teacherName}
                    {substituteName ? ` · O‘rinbosar: ${substituteName}` : ''}
                    {assistantNames.length > 0 ? ` · Yordamchilar: ${assistantNames.join(', ')}` : ''} ·{' '}
                    {ta.status === 'active' ? 'Faol' : 'Arxivlangan'}
                  </p>
                </div>
                {canAdminWrite && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(ta)}
                      aria-label="Tahrirlash"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#6366F1] hover:bg-[#F1F5F9] dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleArchive(ta)}
                      className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] text-xs font-medium text-[#64748B] dark:text-slate-300 cursor-pointer"
                    >
                      {ta.status === 'active' ? 'Arxivlash' : 'Faollashtirish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(ta)}
                      aria-label="O‘chirish"
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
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

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Biriktiruvni tahrirlash' : 'Yangi o‘qituvchi biriktiruvi'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {duplicateConflict && (
            <div className="rounded-[12px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 text-xs text-[#B91C1C] dark:text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Bu tarkib (fan + o‘qituvchi + guruh + kichik guruh + semestr + mashg‘ulot turi) allaqachon mavjud.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Fan</label>
              <select
                required
                value={subjectId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSubjectId(nextId);
                  const found = subjects.find((s) => s.id === nextId);
                  if (found?.departmentId) setDepartmentId(found.departmentId);
                }}
                className={inputClass}
              >
                <option value="">Fan tanlang...</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Asosiy o‘qituvchi (faqat tasdiqlangan)</label>
              <select required value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className={inputClass}>
                <option value="">O‘qituvchi tanlang...</option>
                {verifiedTeachers.map((t) => (
                  <option key={t.uid} value={t.uid}>{t.displayName}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Guruh</label>
              <select
                required
                value={groupId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setGroupId(nextId);
                  setSubgroupId('');
                  const found = groups.find((g) => g.id === nextId);
                  if (found?.programId) setProgramId(found.programId);
                }}
                className={inputClass}
              >
                <option value="">Guruh tanlang...</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Mashg‘ulot turi</label>
              <select value={lessonType} onChange={(e) => setLessonType(e.target.value as ClassType)} className={inputClass}>
                <option value="Ma'ruza">Ma’ruza</option>
                <option value="Amaliy">Amaliy</option>
                <option value="Laboratoriya">Laboratoriya</option>
                <option value="Seminar">Seminar</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>O‘rinbosar o‘qituvchi (ixtiyoriy)</label>
              <select value={substituteTeacherId} onChange={(e) => setSubstituteTeacherId(e.target.value)} className={inputClass}>
                <option value="">Yo‘q</option>
                {verifiedTeachers
                  .filter((t) => t.uid !== teacherId)
                  .map((t) => (
                    <option key={t.uid} value={t.uid}>{t.displayName}</option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Kafedra (ixtiyoriy)</label>
              <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className={inputClass}>
                <option value="">Tanlanmagan</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Yo‘nalish / Dastur (ixtiyoriy)</label>
              <select value={programId} onChange={(e) => setProgramId(e.target.value)} className={inputClass}>
                <option value="">Tanlanmagan</option>
                {studyPrograms.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>O‘quv yili (ixtiyoriy)</label>
              <select value={academicYearId} onChange={(e) => setAcademicYearId(e.target.value)} className={inputClass}>
                <option value="">Tanlanmagan</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>{y.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Semestr (ixtiyoriy)</label>
              <select value={semesterId} onChange={(e) => setSemesterId(e.target.value)} className={inputClass}>
                <option value="">Tanlanmagan</option>
                {semesters
                  .filter((sem) => !academicYearId || sem.academicYearId === academicYearId)
                  .map((sem) => (
                    <option key={sem.id} value={sem.id}>{sem.name}</option>
                  ))}
              </select>
            </div>
          </div>

          {verifiedTeachers.filter((t) => t.uid !== teacherId).length > 0 && (
            <div>
              <label className={labelClass}>Yordamchi / hamkor o‘qituvchilar (ixtiyoriy)</label>
              <div className="max-h-32 overflow-y-auto rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] p-2.5 space-y-1.5">
                {verifiedTeachers
                  .filter((t) => t.uid !== teacherId)
                  .map((t) => (
                    <label
                      key={t.uid}
                      className="flex items-center gap-2 text-xs text-[#0F172A] dark:text-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={assistantTeacherIds.includes(t.uid)}
                        onChange={() => toggleAssistant(t.uid)}
                        className="w-4 h-4 rounded border-slate-300 text-[#6366F1]"
                      />
                      <span>{t.displayName}</span>
                    </label>
                  ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-sm cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(duplicateConflict) || verifiedTeachers.length === 0}
              className="px-5 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Dry-run Migration Preview Modal */}
      <Modal
        open={migrationModalOpen}
        title="Zarar yetkazmaydigan migratsiya (dry-run)"
        onClose={() => {
          if (!migrating) setMigrationModalOpen(false);
        }}
      >
        {migrationPlan && (
          <div className="space-y-4">
            <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
              Eski <code>subjects</code> va <code>timetableEntries</code> yozuvlari o‘zgartirilmaydi yoki o‘chirilmaydi. Quyida faqat yangi <code>teachingAssignments</code> loyihalari va aniqlangan ziddiyatlar ko‘rsatilgan.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="rounded-[12px] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-3">
                <p className="font-mono-num text-lg font-bold text-[#0F172A] dark:text-white">
                  {migrationPlan.existingAssignmentCount}
                </p>
                <p className="text-[11px] text-[#64748B]">Avvalgi</p>
              </div>
              <div className="rounded-[12px] bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 p-3">
                <p className="font-mono-num text-lg font-bold text-[#6366F1] dark:text-indigo-300">
                  +{migrationPlan.drafts.length}
                </p>
                <p className="text-[11px] text-[#4F46E5] dark:text-indigo-200">Yaratiladi</p>
              </div>
              <div className="rounded-[12px] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-3">
                <p className="font-mono-num text-lg font-bold text-[#0F172A] dark:text-white">
                  {migrationPlan.existingAssignmentCount + migrationPlan.drafts.length}
                </p>
                <p className="text-[11px] text-[#64748B]">Jami (keyin)</p>
              </div>
              <div className="rounded-[12px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-3">
                <p className="font-mono-num text-lg font-bold text-[#B45309] dark:text-amber-300">
                  {migrationPlan.conflicts.length}
                </p>
                <p className="text-[11px] text-[#92400E] dark:text-amber-200">Ziddiyat</p>
              </div>
            </div>

            <p className="text-[11px] text-[#64748B]">
              Manbalar: {migrationPlan.sourceTimetableCount} jadval yozuvi, {migrationPlan.sourceSubjectCount} fan · O‘tkazib yuborildi (mavjud): {migrationPlan.skippedExistingCount} · Run ID: <span className="font-mono-num">{migrationPlan.migrationRunId}</span>
            </p>

            {migrationPlan.conflicts.length > 0 && (
              <div className="rounded-[12px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 space-y-1 max-h-32 overflow-y-auto text-xs text-[#B91C1C] dark:text-red-300">
                <p className="font-semibold">Ko‘rib chiqilishi kerak bo‘lgan ziddiyatlar:</p>
                {migrationPlan.conflicts.map((c, idx) => (
                  <p key={`${c.key}_${idx}`}>• {c.reason}</p>
                ))}
              </div>
            )}

            {migrationPlan.drafts.length > 0 ? (
              <div className="max-h-48 overflow-y-auto rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#E2E8F0] dark:divide-[#334155] text-xs">
                {migrationPlan.drafts.slice(0, 30).map((d, idx) => (
                  <div key={`${d.subjectId}_${d.groupId}_${idx}`} className="px-3 py-2">
                    <span className="font-semibold text-[#0F172A] dark:text-white">{d.subjectTitle}</span> · {d.teacherName} · {d.groupName}
                    {d.subgroupName ? ` (${d.subgroupName})` : ''} · {d.lessonType}
                  </div>
                ))}
                {migrationPlan.drafts.length > 30 && (
                  <div className="px-3 py-2 text-[#64748B]">
                    ... yana {migrationPlan.drafts.length - 30} ta yozuv paketlab ko‘chiriladi.
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-[12px] bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-3 text-xs text-[#15803D] dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Yangi migratsiya qilinadigan yozuv topilmadi (idempotent tekshiruvdan o‘tdi).
              </div>
            )}

            {migrationProgress && (
              <p className="text-xs font-semibold text-[#6366F1]">
                Jarayon: {migrationProgress.done} / {migrationProgress.total}
              </p>
            )}
            {migrationError && (
              <div className="rounded-[12px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 text-xs text-[#B91C1C] dark:text-red-300">
                {migrationError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={migrating}
                onClick={() => setMigrationModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-sm cursor-pointer"
              >
                Yopish
              </button>
              <button
                type="button"
                disabled={migrating || migrationPlan.drafts.length === 0}
                onClick={executeMigration}
                className="px-5 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
              >
                {migrating ? 'Ko‘chirilmoqda...' : `${migrationPlan.drafts.length} ta yozuvni ko‘chirish`}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Biriktiruvni o‘chirish"
        description={
          deleteTarget
            ? `${deleteTarget.teacherName} — ${deleteTarget.subjectTitle} (${deleteTarget.groupName}) biriktiruvini o‘chirishni tasdiqlaysizmi?`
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
