import React, { useState } from 'react';
import { deleteDoc, doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { ArrowRightLeft, Plus, Trash2, Users } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { buildTeachingAssignmentDrafts } from '../../lib/migration';
import { ClassType, TeachingAssignment } from '../../types/univerx';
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
 * Links Subject + Teacher (+ optional co-teachers) + Group (+ optional Subgroup) + Semester + Lesson Type.
 * Includes a safe non-destructive migration action from legacy subjects/timetable records.
 */
export function AdminTeachingAssignments() {
  const {
    profile,
    canAdminWrite,
    subjects,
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
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [subgroupId, setSubgroupId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [lessonType, setLessonType] = useState<ClassType>("Ma'ruza");
  const [migrating, setMigrating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TeachingAssignment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const teachers = directoryUsers.filter(
    (u) => u.role === 'teacher' || u.role === 'department_admin' || u.role === 'faculty_admin' || u.role === 'university_admin' || u.role === 'university_owner' || u.role === 'admin' || u.role === 'platform_admin'
  );

  const openCreate = () => {
    setSubjectId(subjects[0]?.id || '');
    setTeacherId(teachers[0]?.uid || profile?.uid || '');
    setGroupId(groups[0]?.id || '');
    setSubgroupId('');
    setSemesterId(semesters.find((s) => s.isCurrent)?.id || semesters[0]?.id || '');
    setLessonType("Ma'ruza");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !canAdminWrite) return;
    const sub = subjects.find((s) => s.id === subjectId);
    const teacher = teachers.find((t) => t.uid === teacherId) || profile;
    const grp = groups.find((g) => g.id === groupId);
    if (!sub || !grp) {
      showToast('Avval fan va guruhni tanlang.', 'error');
      return;
    }
    const sg = subgroups.find((x) => x.id === subgroupId);
    const sem = semesters.find((x) => x.id === semesterId);
    const now = new Date().toISOString();
    const id = `ta_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    try {
      await setDoc(doc(db, 'teachingAssignments', id), {
        universityId: profile.universityId,
        facultyId: sub.facultyId || grp.facultyId || '',
        departmentId: sub.departmentId || '',
        subjectId: sub.id,
        subjectTitle: sub.title,
        teacherId: teacher.uid,
        teacherName: teacher.displayName,
        groupId: grp.id,
        groupName: grp.name,
        subgroupId: sg?.id || '',
        subgroupName: sg?.name || '',
        semesterId: sem?.id || '',
        semesterLabel: sem?.name || '',
        lessonType,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });
      await writeAuditLog(
        profile,
        'teaching_assignment.created',
        'teachingAssignment',
        `${teacher.displayName} -> ${sub.title} (${grp.name}, ${lessonType})`,
        id
      );
      showToast('Biriktiruv saqlandi');
      setModalOpen(false);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const handleMigrateLegacy = async () => {
    if (!profile || !canAdminWrite) return;
    const drafts = buildTeachingAssignmentDrafts(
      profile.universityId,
      subjects,
      groups,
      timetable,
      teachingAssignments
    );
    if (drafts.length === 0) {
      showToast('Migratsiya qilinadigan yangi eski yozuv topilmadi.', 'info');
      return;
    }
    setMigrating(true);
    try {
      const batch = writeBatch(db);
      drafts.slice(0, 100).forEach((d, idx) => {
        const id = `ta_mig_${Date.now()}_${idx}`;
        batch.set(doc(db, 'teachingAssignments', id), d);
      });
      await batch.commit();
      await writeAuditLog(
        profile,
        'teaching_assignment.migrated',
        'teachingAssignment',
        `Migrated ${Math.min(drafts.length, 100)} records non-destructively from legacy subjects/timetable.`
      );
      showToast(`${Math.min(drafts.length, 100)} ta biriktiruv migratsiya qilindi`);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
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
        subtitle="Fan, o‘qituvchi, guruh, kichik guruh, semestr va mashg‘ulot turini ko‘pga-ko‘p (M:N) tartibda boshqaring."
        action={
          canAdminWrite ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMigrateLegacy}
                disabled={migrating}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs font-semibold text-[#0F172A] dark:text-white cursor-pointer min-h-[42px]"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-[#6366F1]" />
                {migrating ? 'Migratsiya...' : 'Eski fanlardan ko‘chirish'}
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

      {teachingAssignments.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Hozircha biriktiruvlar yo‘q"
          description="Eski fan va dars jadvalidan zarar yetkazmasdan ko‘chiring yoki yangi biriktiruv yarating."
          actionLabel={canAdminWrite ? 'Yangi biriktiruv' : undefined}
          onAction={canAdminWrite ? openCreate : undefined}
        />
      ) : (
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#E2E8F0] dark:divide-[#334155] overflow-hidden">
          {teachingAssignments.map((ta) => (
            <div key={ta.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  <span className="font-semibold text-[#6366F1] dark:text-indigo-300">{ta.lessonType}</span> · {ta.groupName}
                  {ta.subgroupName ? ` (${ta.subgroupName})` : ''}
                  {ta.semesterLabel ? ` · ${ta.semesterLabel}` : ''}
                </p>
                <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                  {ta.subjectTitle}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  {ta.teacherName} · {ta.status === 'active' ? 'Faol' : 'Arxivlangan'}
                </p>
              </div>
              {canAdminWrite && (
                <div className="flex items-center gap-2 shrink-0">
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
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="Yangi o‘qituvchi biriktiruvi" onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Fan</label>
              <select required value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputClass}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>O‘qituvchi</label>
              <select required value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className={inputClass}>
                {teachers.map((t) => (
                  <option key={t.uid} value={t.uid}>{t.displayName}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Guruh</label>
              <select required value={groupId} onChange={(e) => setGroupId(e.target.value)} className={inputClass}>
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
              <label className={labelClass}>Semestr (ixtiyoriy)</label>
              <select value={semesterId} onChange={(e) => setSemesterId(e.target.value)} className={inputClass}>
                <option value="">Tanlanmagan</option>
                {semesters.map((sem) => (
                  <option key={sem.id} value={sem.id}>{sem.name}</option>
                ))}
              </select>
            </div>
          </div>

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
              className="px-5 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer"
            >
              Saqlash
            </button>
          </div>
        </form>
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
