import React, { useMemo, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FilePlus2,
  FileText,
  Users,
} from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { formatUzDate } from '../../lib/i18n';
import { resolveTeacherScope } from '../../lib/migration';
import { useApp } from '../AppContext';
import { Group, MaterialType, safeUrl, UserProfile } from '../../types/univerx';
import { Avatar, EmptyState, Modal, StatusLabel } from '../ui/Primitives';

type GroupTab = 'students' | 'subjects' | 'materials' | 'assignments' | 'announcements';

/**
 * Teacher Classes & Groups view strictly scoped by `teachingAssignments`
 * (falling back cleanly to legacy `subject.teacherId` until migrated).
 */
export function TeacherClasses() {
  const {
    profile,
    isActualAdmin,
    faculties,
    subjects,
    teachingAssignments,
    groups,
    directoryUsers,
    materials,
    assignments,
    submissions,
    announcements,
    refreshData,
    showToast,
  } = useApp();

  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [groupTab, setGroupTab] = useState<GroupTab>('students');
  const [selectedStudent, setSelectedStudent] = useState<UserProfile | null>(null);

  const [showAddMat, setShowAddMat] = useState(false);
  const [subjectId, setSubjectId] = useState('');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [fileType, setFileType] = useState<MaterialType>('PDF');
  const [url, setUrl] = useState('');

  const scope = useMemo(() => {
    if (!profile) {
      return { subjectIds: new Set<string>(), groupIds: new Set<string>(), assignments: [], usingLegacyFallback: true };
    }
    return resolveTeacherScope(profile.uid, subjects, teachingAssignments);
  }, [profile, subjects, teachingAssignments]);

  const scopedSubjects = useMemo(() => {
    if (isActualAdmin) return subjects;
    return subjects.filter((s) => scope.subjectIds.has(s.id));
  }, [isActualAdmin, subjects, scope.subjectIds]);

  const scopedGroups = useMemo(() => {
    if (isActualAdmin) return groups;
    return groups.filter((g) => scope.groupIds.has(g.id));
  }, [isActualAdmin, groups, scope.groupIds]);

  const scopedMaterials = useMemo(() => {
    if (isActualAdmin) return materials;
    return materials.filter((m) => scope.subjectIds.has(m.subjectId) || m.uploadedBy === profile?.uid);
  }, [isActualAdmin, materials, scope.subjectIds, profile?.uid]);

  const allStudents = directoryUsers.filter((u) => u.role === 'student');

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const clean = safeUrl(url.trim());
    if (!clean) {
      showToast('Iltimos, to‘g‘ri HTTPS yoki HTTP havola kiriting.', 'error');
      return;
    }
    const sub = scopedSubjects.find((s) => s.id === subjectId) || scopedSubjects[0];
    if (!sub) {
      showToast('Sizga biriktirilgan fan topilmadi. Ma’muriyat bilan bog‘laning.', 'error');
      return;
    }
    const id = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'learningMaterials', id), {
        universityId: profile.universityId,
        facultyId: sub.facultyId || '',
        subjectId: sub.id,
        subjectTitle: sub.title,
        topic: topic.trim() || 'Umumiy',
        title: title.trim(),
        fileType,
        fileSize: 'Havola',
        url: clean,
        uploadedBy: profile.uid,
        uploaderName: profile.displayName,
        createdAt: new Date().toISOString(),
      });
      showToast('O‘quv materiali joylandi');
      setShowAddMat(false);
      setTitle('');
      setTopic('');
      setUrl('');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  // Stitch t18–t25: Dedicated Group Detail Screen
  if (selectedGroup) {
    const gFac = faculties.find((f) => f.id === selectedGroup.facultyId);
    const gStudents = allStudents.filter(
      (s) => s.groupId === selectedGroup.id || s.groupName === selectedGroup.name
    );
    const gSubjects = scopedSubjects.filter(
      (s) =>
        (s.groupIds || []).includes(selectedGroup.id) ||
        scope.assignments.some((ta) => ta.groupId === selectedGroup.id && ta.subjectId === s.id)
    );
    const gSubjectIds = new Set(gSubjects.map((s) => s.id));
    const gMaterials = materials.filter((m) => gSubjectIds.has(m.subjectId));
    const gAssignments = assignments.filter(
      (a) => !a.isTemplate && ((a.targetGroupIds || []).includes(selectedGroup.id) || gSubjectIds.has(a.subjectId))
    );
    const gAnnouncements = announcements.filter(
      (an) => an.level === 'university' || (an.targetName || '').includes(selectedGroup.name)
    );

    const tabs: { id: GroupTab; label: string }[] = [
      { id: 'students', label: `Talabalar (${gStudents.length})` },
      { id: 'subjects', label: `Fanlar (${gSubjects.length})` },
      { id: 'materials', label: `Materiallar (${gMaterials.length})` },
      { id: 'assignments', label: `Topshiriqlar (${gAssignments.length})` },
      { id: 'announcements', label: 'E’lonlar' },
    ];

    const studentSubs = selectedStudent
      ? submissions.filter((s) => s.studentId === selectedStudent.uid)
      : [];

    return (
      <div className="space-y-5 animate-ux-enter">
        <button
          type="button"
          onClick={() => setSelectedGroup(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Guruhlarga qaytish
        </button>

        <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">{selectedGroup.name}</h1>
            <p className="text-sm text-[#475569] dark:text-slate-300 mt-0.5">
              {selectedGroup.courseYear}-kurs{gFac ? ` · ${gFac.name}` : ''}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#EEF2FF] dark:bg-[#312E81] text-xs font-semibold text-[#6366F1] dark:text-[#C7D2FE]">
            {selectedGroup.studentCount || gStudents.length} talaba
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setGroupTab(t.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                groupTab === t.id
                  ? 'bg-[#6366F1] text-white'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {groupTab === 'students' && (
          gStudents.length === 0 ? (
            <EmptyState icon={Users} title="Talabalar ro‘yxati bo‘sh" description="Bu guruhga biriktirilgan talabalar shu yerda ko‘rinadi." />
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
              {gStudents.map((st) => (
                <button
                  key={st.uid}
                  type="button"
                  onClick={() => setSelectedStudent(st)}
                  className="w-full text-left p-4 flex items-center gap-3.5 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <Avatar name={st.displayName} photoURL={st.photoURL} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">{st.displayName}</p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      {submissions.filter((x) => x.studentId === st.uid).length} ta topshirilgan ish
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                </button>
              ))}
            </div>
          )
        )}

        {groupTab === 'subjects' && (
          gSubjects.length === 0 ? (
            <EmptyState icon={BookOpen} title="Fanlar biriktirilmagan" description="Bu guruhga hali fanlar biriktirilmagan." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {gSubjects.map((s) => (
                <div key={s.id} className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-1">
                  <p className="text-xs font-mono-num font-semibold text-[#6366F1] dark:text-[#818CF8]">{s.code}</p>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-white">{s.title}</p>
                </div>
              ))}
            </div>
          )
        )}

        {groupTab === 'materials' && (
          gMaterials.length === 0 ? (
            <EmptyState icon={FileText} title="Materiallar yo‘q" description="Bu guruh uchun o‘quv materiallari hali yuklanmagan." />
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
              {gMaterials.map((m) => (
                <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono-num text-[#6366F1] dark:text-[#818CF8]">{m.fileType} · {m.subjectTitle}</p>
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">{m.title}</p>
                  </div>
                  {safeUrl(m.url) && (
                    <a href={safeUrl(m.url)!} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] shrink-0">
                      Ochish
                    </a>
                  )}
                </div>
              ))}
            </div>
          )
        )}

        {groupTab === 'assignments' && (
          gAssignments.length === 0 ? (
            <EmptyState icon={ClipboardList} title="Topshiriqlar yo‘q" description="Bu guruh uchun hali topshiriqlar yaratilmagan." />
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
              {gAssignments.map((a) => (
                <div key={a.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#6366F1] dark:text-[#818CF8] font-medium">{a.type}</p>
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">{a.title}</p>
                  </div>
                  <span className="text-xs font-mono-num text-[#64748B] shrink-0">{formatUzDate(a.dueDate, false)}</span>
                </div>
              ))}
            </div>
          )
        )}

        {groupTab === 'announcements' && (
          gAnnouncements.length === 0 ? (
            <EmptyState icon={Bell} title="E’lonlar yo‘q" description="Bu guruhga tegishli e’lonlar hali joylanmagan." />
          ) : (
            <div className="space-y-3">
              {gAnnouncements.map((an) => (
                <div key={an.id} className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-1">
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-white">{an.title}</p>
                  <p className="text-xs text-[#475569] dark:text-slate-300">{an.body}</p>
                </div>
              ))}
            </div>
          )
        )}

        {/* Stitch t20: Talaba tafsilotlari Modal */}
        <Modal
          open={Boolean(selectedStudent)}
          title="Talaba tafsilotlari"
          onClose={() => setSelectedStudent(null)}
        >
          {selectedStudent && (
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <Avatar name={selectedStudent.displayName} photoURL={selectedStudent.photoURL} size="md" />
                <div>
                  <p className="text-base font-bold text-[#0F172A] dark:text-white">{selectedStudent.displayName}</p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {selectedStudent.groupName || selectedGroup.name} · {selectedStudent.status === 'active' ? 'Faol' : selectedStudent.status}
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-[#334155]">
                <p className="text-xs font-semibold text-[#475569] dark:text-slate-300">
                  Topshiriqlar tarixi ({studentSubs.length})
                </p>
                {studentSubs.length === 0 ? (
                  <p className="text-xs text-[#64748B] dark:text-slate-400">Hozircha topshirilgan ishlar yo‘q.</p>
                ) : (
                  studentSubs.map((sub) => (
                    <div key={sub.id} className="rounded-[12px] bg-[#F8FAFC] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-3 flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[#0F172A] dark:text-white truncate">
                        {sub.assignmentTitle || sub.assignmentId}
                      </span>
                      <StatusLabel status={sub.status} />
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-ux-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-bold tracking-tight text-[#0F172A] dark:text-white leading-tight">
            Guruhlarim va darslar
          </h1>
          <p className="text-[13px] text-[#475569] dark:text-slate-400 mt-0.5">
            Ma’muriyat tomonidan biriktirilgan ({scopedGroups.length} guruh · {scopedSubjects.length} fan)
          </p>
        </div>
        <button
          type="button"
          disabled={scopedSubjects.length === 0}
          onClick={() => {
            setSubjectId(scopedSubjects[0]?.id || '');
            setShowAddMat(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
        >
          <FilePlus2 className="w-4 h-4" />
          Material qo‘shish
        </button>
      </div>

      {!isActualAdmin && scope.usingLegacyFallback && scopedSubjects.length > 0 && (
        <div className="rounded-[12px] bg-[#EFF6FF] dark:bg-blue-500/10 border border-[#BFDBFE] dark:border-blue-500/30 px-4 py-2.5 text-xs text-[#1D4ED8] dark:text-blue-200">
          Eslatma: biriktiruvlar avvalgi fan ro‘yxati asosida ko‘rsatilmoqda. Administrator “Biriktiruvlar” bo‘limida yangi jadvalga o‘tkazishi mumkin.
        </div>
      )}

      {scopedGroups.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Biriktirilgan guruhlar yo‘q"
          description="Universitet ma’muriyati sizga fan va guruh biriktirganida, ular shu yerda ko‘rinadi."
        />
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {scopedGroups.map((g) => {
            const fac = faculties.find((f) => f.id === g.facultyId);
            const gSubjects = scopedSubjects.filter(
              (s) =>
                (s.groupIds || []).includes(g.id) ||
                scope.assignments.some((ta) => ta.groupId === g.id && ta.subjectId === s.id)
            );
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSelectedGroup(g);
                  setGroupTab('students');
                }}
                className="text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-3 hover:border-[#6366F1]/50 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[18px] font-bold text-[#0F172A] dark:text-white">{g.name}</h3>
                  <span className="px-2.5 py-1 rounded-full bg-[#EEF2FF] dark:bg-[#312E81] text-[11px] font-semibold text-[#6366F1] dark:text-[#C7D2FE]">
                    {g.studentCount ? `${g.studentCount} talaba` : `${g.courseYear}-kurs`}
                  </span>
                </div>
                <p className="text-sm text-[#475569] dark:text-slate-300 truncate">
                  {gSubjects.map((s) => s.title).join(', ') || 'Biriktirilgan fanlar'}
                </p>
                <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
                  <span>{g.courseYear}-kurs{fac ? ` · ${fac.name}` : ''}</span>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                </div>
              </button>
            );
          })}
        </section>
      )}

      {scopedMaterials.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[17px] font-semibold text-[#0F172A] dark:text-white">
            O‘quv materiallari ({scopedMaterials.length})
          </h2>
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
            {scopedMaterials.map((m) => {
              const link = safeUrl(m.url);
              return (
                <div key={m.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-[#64748B] dark:text-slate-400">
                      <span className="font-mono-num font-semibold text-[#6366F1] dark:text-[#818CF8]">{m.fileType}</span> · {m.subjectTitle}
                    </p>
                    <p className="font-semibold text-sm text-[#0F172A] dark:text-white truncate">{m.title}</p>
                  </div>
                  {link && (
                    <a href={link} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] inline-flex items-center gap-1 shrink-0 hover:underline">
                      Ochish <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <Modal open={showAddMat} title="O‘quv materiali joylash" onClose={() => setShowAddMat(false)}>
        <form onSubmit={handleAddMaterial} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">Fan</label>
            <select required value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-full h-11 px-3 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm">
              {scopedSubjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">Format</label>
              <select value={fileType} onChange={(e) => setFileType(e.target.value as MaterialType)} className="w-full h-11 px-3 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm">
                {(['PDF', 'DOCX', 'PPTX', 'Image', 'Video', 'Audio', 'Link'] as MaterialType[]).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">Mavzu</label>
              <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="masalan: 4-hafta" className="w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">Sarlavha</label>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Material nomi" className="w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">Manba havolasi (HTTPS)</label>
            <input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." className="w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAddMat(false)} className="px-4 py-2.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] text-sm cursor-pointer">Bekor qilish</button>
            <button type="submit" className="px-5 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer">Joylash</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
