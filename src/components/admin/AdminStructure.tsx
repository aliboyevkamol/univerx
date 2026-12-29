import React, { useState } from 'react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Building2, Plus, Trash2 } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { useApp } from '../AppContext';
import { ConfirmationDialog, EmptyState, inputClass, labelClass, Modal, PageHeader } from '../ui/Primitives';

type StructTab =
  | 'faculties'
  | 'departments'
  | 'programs'
  | 'years'
  | 'semesters'
  | 'groups'
  | 'subgroups'
  | 'subjects'
  | 'classrooms';

export function AdminStructure() {
  const {
    profile,
    canAdminWrite,
    faculties,
    departments,
    studyPrograms,
    academicYears,
    semesters,
    groups,
    subgroups,
    subjects,
    classrooms,
    directoryUsers,
    refreshData,
    showToast,
  } = useApp();

  const [subTab, setSubTab] = useState<StructTab>('faculties');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ col: string; id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [yearId, setYearId] = useState('');
  const [courseYear, setCourseYear] = useState(1);
  const [degreeLevel, setDegreeLevel] = useState<'bachelor' | 'master' | 'doctorate'>('bachelor');
  const [durationYears, setDurationYears] = useState(4);
  const [semNumber, setSemNumber] = useState(1);
  const [isCurrent, setIsCurrent] = useState(true);
  const [teacherId, setTeacherId] = useState('');
  const [building, setBuilding] = useState('A-bino');
  const [roomType, setRoomType] = useState<'Lecture' | 'Lab' | 'Seminar' | 'Auditorium'>('Lecture');

  const teachers = directoryUsers.filter(
    (u) => u.role === 'teacher' || u.role === 'admin' || u.role === 'platform_admin' || u.role === 'university_admin' || u.role === 'university_owner'
  );

  const openModal = () => {
    setName('');
    setCode('');
    setFacultyId(faculties[0]?.id || '');
    setGroupId(groups[0]?.id || '');
    setYearId(academicYears[0]?.id || '');
    setTeacherId(teachers[0]?.uid || profile?.uid || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !canAdminWrite) return;
    const uniId = profile.universityId;
    const id = `${subTab.slice(0, 3)}_${Date.now()}`;
    try {
      if (subTab === 'faculties') {
        await setDoc(doc(db, 'faculties', id), { universityId: uniId, name: name.trim(), code: code.trim().toUpperCase(), deanName: '' });
      } else if (subTab === 'departments') {
        await setDoc(doc(db, 'departments', id), { universityId: uniId, facultyId: facultyId || faculties[0]?.id || 'default', name: name.trim(), code: code.trim().toUpperCase(), headName: '' });
      } else if (subTab === 'programs') {
        await setDoc(doc(db, 'studyPrograms', id), {
          universityId: uniId,
          facultyId: facultyId || faculties[0]?.id || 'default',
          name: name.trim(),
          code: code.trim().toUpperCase(),
          degreeLevel,
          durationYears: Number(durationYears),
        });
      } else if (subTab === 'years') {
        await setDoc(doc(db, 'academicYears', id), { universityId: uniId, label: name.trim(), isCurrent });
      } else if (subTab === 'semesters') {
        await setDoc(doc(db, 'semesters', id), {
          universityId: uniId,
          academicYearId: yearId || academicYears[0]?.id || 'default',
          name: name.trim(),
          number: Number(semNumber),
          isCurrent,
        });
      } else if (subTab === 'groups') {
        await setDoc(doc(db, 'groups', id), { universityId: uniId, facultyId: facultyId || faculties[0]?.id || 'default', name: name.trim().toUpperCase(), courseYear: Number(courseYear), studentCount: 0 });
      } else if (subTab === 'subgroups') {
        await setDoc(doc(db, 'subgroups', id), { universityId: uniId, groupId: groupId || groups[0]?.id || 'default', name: name.trim(), studentCount: 0 });
      } else if (subTab === 'subjects') {
        const t = teachers.find((u) => u.uid === teacherId) || profile;
        await setDoc(doc(db, 'subjects', id), {
          universityId: uniId,
          facultyId: facultyId || '',
          code: code.trim().toUpperCase(),
          title: name.trim(),
          description: '',
          teacherId: t.uid,
          teacherName: t.displayName,
          credits: 4,
          groupIds: groups.map((g) => g.id).slice(0, 2),
        });
      } else {
        await setDoc(doc(db, 'classrooms', id), { universityId: uniId, building: building.trim(), room: name.trim(), capacity: 35, type: roomType });
      }
      await writeAuditLog(profile, `${subTab}.created`, subTab, `${name.trim()} yaratildi`, id);
      showToast('Yozuv yaratildi');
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
      await deleteDoc(doc(db, deleteTarget.col, deleteTarget.id));
      await writeAuditLog(profile, `${deleteTarget.col}.deleted`, deleteTarget.col, `${deleteTarget.label} o‘chirildi`, deleteTarget.id);
      showToast('Yozuv o‘chirildi');
      setDeleteTarget(null);
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const tabMeta: Record<StructTab, { label: string; addLabel: string; count: number }> = {
    faculties: { label: 'Fakultetlar', addLabel: 'Fakultet qo‘shish', count: faculties.length },
    departments: { label: 'Kafedralar', addLabel: 'Kafedra qo‘shish', count: departments.length },
    programs: { label: 'Yo‘nalishlar', addLabel: 'Yo‘nalish qo‘shish', count: studyPrograms.length },
    years: { label: 'O‘quv yillari', addLabel: 'O‘quv yili qo‘shish', count: academicYears.length },
    semesters: { label: 'Semestrlar', addLabel: 'Semestr qo‘shish', count: semesters.length },
    groups: { label: 'Guruhlar', addLabel: 'Guruh qo‘shish', count: groups.length },
    subgroups: { label: 'Kichik guruhlar', addLabel: 'Kichik guruh qo‘shish', count: subgroups.length },
    subjects: { label: 'Fanlar', addLabel: 'Fan qo‘shish', count: subjects.length },
    classrooms: { label: 'Auditoriyalar', addLabel: 'Auditoriya qo‘shish', count: classrooms.length },
  };

  const roomTypeLabel = (t: string) => {
    if (t === 'Lecture') return 'Ma’ruza';
    if (t === 'Lab') return 'Laboratoriya';
    if (t === 'Seminar') return 'Seminar';
    return 'Katta zal';
  };

  const degreeLabel = (d: string) =>
    d === 'bachelor' ? 'Bakalavr' : d === 'master' ? 'Magistratura' : 'Doktorantura';

  const rowDeleteBtn = (col: string, id: string, label: string) =>
    canAdminWrite ? (
      <button
        type="button"
        onClick={() => setDeleteTarget({ col, id, label })}
        aria-label={`${label} o‘chirish`}
        className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    ) : null;

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Universitet tuzilmasi"
        subtitle="Fakultet, kafedra, ta’lim yo‘nalishi, o‘quv yili, semestr, guruh, kichik guruh, fan va auditoriyalar."
        action={
          canAdminWrite ? (
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              {tabMeta[subTab].addLabel}
            </button>
          ) : undefined
        }
      />

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/80 overflow-x-auto max-w-full no-scrollbar">
        {(Object.keys(tabMeta) as StructTab[]).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={subTab === t}
            onClick={() => setSubTab(t)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
              subTab === t
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            {tabMeta[t].label} ({tabMeta[t].count})
          </button>
        ))}
      </div>

      {tabMeta[subTab].count === 0 ? (
        <EmptyState
          icon={Building2}
          title={`${tabMeta[subTab].label} topilmadi`}
          description="Boshlash uchun yangi yozuv qo‘shing."
          actionLabel={canAdminWrite ? tabMeta[subTab].addLabel : undefined}
          onAction={canAdminWrite ? openModal : undefined}
        />
      ) : (
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#E2E8F0] dark:divide-[#334155] overflow-hidden">
          {subTab === 'faculties' && faculties.map((f) => (
            <div key={f.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{f.name}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] font-mono-num">{f.code}{f.deanName ? ` · ${f.deanName}` : ''}</p>
              </div>
              {rowDeleteBtn('faculties', f.id, f.name)}
            </div>
          ))}
          {subTab === 'departments' && departments.map((d) => (
            <div key={d.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{d.name}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]"><span className="font-mono-num">{d.code}</span> · {faculties.find((f) => f.id === d.facultyId)?.name || d.facultyId}</p>
              </div>
              {rowDeleteBtn('departments', d.id, d.name)}
            </div>
          ))}
          {subTab === 'programs' && studyPrograms.map((p) => (
            <div key={p.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{p.name}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]"><span className="font-mono-num">{p.code}</span> · {degreeLabel(p.degreeLevel)} · {p.durationYears} yil</p>
              </div>
              {rowDeleteBtn('studyPrograms', p.id, p.name)}
            </div>
          ))}
          {subTab === 'years' && academicYears.map((y) => (
            <div key={y.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{y.label}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{y.isCurrent ? 'Joriy o‘quv yili' : 'Arxiv'}</p>
              </div>
              {rowDeleteBtn('academicYears', y.id, y.label)}
            </div>
          ))}
          {subTab === 'semesters' && semesters.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{s.name}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{s.number}-semestr · {academicYears.find((y) => y.id === s.academicYearId)?.label || ''} {s.isCurrent ? '· Joriy' : ''}</p>
              </div>
              {rowDeleteBtn('semesters', s.id, s.name)}
            </div>
          ))}
          {subTab === 'groups' && groups.map((g) => (
            <div key={g.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{g.name}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{g.courseYear}-kurs · {faculties.find((f) => f.id === g.facultyId)?.name || g.facultyId}</p>
              </div>
              {rowDeleteBtn('groups', g.id, g.name)}
            </div>
          ))}
          {subTab === 'subgroups' && subgroups.map((sg) => (
            <div key={sg.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{sg.name}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Guruh: {groups.find((g) => g.id === sg.groupId)?.name || sg.groupId}</p>
              </div>
              {rowDeleteBtn('subgroups', sg.id, sg.name)}
            </div>
          ))}
          {subTab === 'subjects' && subjects.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{s.title}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]"><span className="font-mono-num">{s.code}</span> · {s.teacherName}</p>
              </div>
              {rowDeleteBtn('subjects', s.id, s.title)}
            </div>
          ))}
          {subTab === 'classrooms' && classrooms.map((c) => (
            <div key={c.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{c.building}, {c.room}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{roomTypeLabel(c.type)} · Sig‘imi {c.capacity || 35}</p>
              </div>
              {rowDeleteBtn('classrooms', c.id, `${c.building} ${c.room}`)}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title={tabMeta[subTab].addLabel} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSave} className="space-y-4">
          {subTab === 'classrooms' ? (
            <>
              <div>
                <label className={labelClass}>Bino</label>
                <input required value={building} onChange={(e) => setBuilding(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Xona raqami</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="masalan: 208" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Xona turi</label>
                <select value={roomType} onChange={(e) => setRoomType(e.target.value as 'Lecture' | 'Lab' | 'Seminar' | 'Auditorium')} className={inputClass}>
                  <option value="Lecture">Ma’ruza</option>
                  <option value="Lab">Laboratoriya</option>
                  <option value="Seminar">Seminar</option>
                  <option value="Auditorium">Katta zal</option>
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className={labelClass}>{subTab === 'years' ? 'O‘quv yili (masalan: 2026-2027)' : 'Nomi'}</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
              </div>
              {(subTab === 'faculties' || subTab === 'departments' || subTab === 'programs' || subTab === 'subjects') && (
                <div>
                  <label className={labelClass}>Kodi</label>
                  <input required value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} />
                </div>
              )}
              {(subTab === 'departments' || subTab === 'programs' || subTab === 'groups' || subTab === 'subjects') && faculties.length > 0 && (
                <div>
                  <label className={labelClass}>Fakultet</label>
                  <select value={facultyId} onChange={(e) => setFacultyId(e.target.value)} className={inputClass}>
                    {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </div>
              )}
              {subTab === 'programs' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Daraja</label>
                    <select value={degreeLevel} onChange={(e) => setDegreeLevel(e.target.value as 'bachelor' | 'master' | 'doctorate')} className={inputClass}>
                      <option value="bachelor">Bakalavr</option>
                      <option value="master">Magistratura</option>
                      <option value="doctorate">Doktorantura</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Muddati (yil)</label>
                    <input type="number" min={1} max={8} value={durationYears} onChange={(e) => setDurationYears(Number(e.target.value))} className={inputClass} />
                  </div>
                </div>
              )}
              {subTab === 'semesters' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>O‘quv yili</label>
                    <select value={yearId} onChange={(e) => setYearId(e.target.value)} className={inputClass}>
                      {academicYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Semestr raqami</label>
                    <input type="number" min={1} max={12} value={semNumber} onChange={(e) => setSemNumber(Number(e.target.value))} className={inputClass} />
                  </div>
                </div>
              )}
              {(subTab === 'years' || subTab === 'semesters') && (
                <label className="flex items-center gap-2 text-xs text-[#475569] dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={isCurrent} onChange={(e) => setIsCurrent(e.target.checked)} className="w-4 h-4 rounded text-[#6366F1]" />
                  Joriy sifatida belgilash
                </label>
              )}
              {subTab === 'subgroups' && (
                <div>
                  <label className={labelClass}>Asosiy guruh</label>
                  <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={inputClass}>
                    {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                </div>
              )}
              {subTab === 'groups' && (
                <div>
                  <label className={labelClass}>Kurs</label>
                  <input type="number" min={1} max={6} value={courseYear} onChange={(e) => setCourseYear(Number(e.target.value))} className={inputClass} />
                </div>
              )}
              {subTab === 'subjects' && (
                <div>
                  <label className={labelClass}>Biriktirilgan o‘qituvchi</label>
                  <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className={inputClass}>
                    {teachers.map((t) => <option key={t.uid} value={t.uid}>{t.displayName}</option>)}
                  </select>
                </div>
              )}
            </>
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
              className="px-5 py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Yozuvni o‘chirish"
        description={deleteTarget ? `«${deleteTarget.label}» yozuvini butunlay o‘chirishni tasdiqlaysizmi?` : ''}
        confirmLabel="Ha, o‘chirish"
        cancelLabel="Bekor qilish"
        destructive
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
