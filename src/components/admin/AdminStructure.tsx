import React, { useState } from 'react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Building2, Plus, Trash2 } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { useApp } from '../AppContext';
import { ConfirmationDialog, EmptyState, inputClass, labelClass, Modal, PageHeader } from '../ui/Primitives';

export function AdminStructure() {
  const { profile, faculties, groups, subjects, classrooms, directoryUsers, refreshData, showToast } = useApp();
  const [subTab, setSubTab] = useState<'faculties' | 'groups' | 'subjects' | 'classrooms'>('faculties');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ col: string; id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Generic fields
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [courseYear, setCourseYear] = useState(1);
  const [teacherId, setTeacherId] = useState('');
  const [building, setBuilding] = useState('A-bino');
  const [roomType, setRoomType] = useState<'Lecture' | 'Lab' | 'Seminar' | 'Auditorium'>('Lecture');

  const teachers = directoryUsers.filter((u) => u.role === 'teacher' || u.role === 'admin' || u.role === 'platform_admin');

  const openModal = () => {
    setName('');
    setCode('');
    setFacultyId(faculties[0]?.id || '');
    setTeacherId(profile?.uid || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const uniId = profile.universityId;
    const id = `${subTab.slice(0, 3)}_${Date.now()}`;
    try {
      if (subTab === 'faculties') {
        await setDoc(doc(db, 'faculties', id), { universityId: uniId, name: name.trim(), code: code.trim().toUpperCase(), deanName: '' });
      } else if (subTab === 'groups') {
        await setDoc(doc(db, 'groups', id), { universityId: uniId, facultyId: facultyId || 'default', name: name.trim().toUpperCase(), courseYear: Number(courseYear), studentCount: 0 });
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
    if (!profile || !deleteTarget) return;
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

  const tabMeta: Record<typeof subTab, { label: string; addLabel: string }> = {
    faculties: { label: 'Fakultetlar', addLabel: 'Fakultet qo‘shish' },
    groups: { label: 'Guruhlar', addLabel: 'Guruh qo‘shish' },
    subjects: { label: 'Fanlar', addLabel: 'Fan qo‘shish' },
    classrooms: { label: 'Auditoriyalar', addLabel: 'Auditoriya qo‘shish' },
  };

  const roomTypeLabel = (t: string) => {
    if (t === 'Lecture') return 'Ma’ruza';
    if (t === 'Lab') return 'Laboratoriya';
    if (t === 'Seminar') return 'Seminar';
    return 'Katta zal';
  };

  const activeCount =
    subTab === 'faculties'
      ? faculties.length
      : subTab === 'groups'
      ? groups.length
      : subTab === 'subjects'
      ? subjects.length
      : classrooms.length;

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Universitet tuzilmasi"
        subtitle="Fakultetlar, akademik guruhlar, fanlar va auditoriyalarni boshqarish."
        action={
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            {tabMeta[subTab].addLabel}
          </button>
        }
      />

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/80 w-fit overflow-x-auto max-w-full no-scrollbar">
        {(['faculties', 'groups', 'subjects', 'classrooms'] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={subTab === t}
            onClick={() => setSubTab(t)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[36px] ${
              subTab === t
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            {tabMeta[t].label}
          </button>
        ))}
      </div>

      {activeCount === 0 ? (
        <EmptyState
          icon={Building2}
          title={`${tabMeta[subTab].label} topilmadi`}
          description="Boshlash uchun yangi yozuv qo‘shing."
          actionLabel={tabMeta[subTab].addLabel}
          onAction={openModal}
        />
      ) : (
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] divide-y divide-[#E2E8F0] dark:divide-[#334155] overflow-hidden">
          {subTab === 'faculties' && faculties.map((f) => (
            <div key={f.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{f.name}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] font-mono-num">{f.code}{f.deanName ? ` · ${f.deanName}` : ''}</p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget({ col: 'faculties', id: f.id, label: f.name })}
                aria-label={`${f.name} fakultetini o‘chirish`}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {subTab === 'groups' && groups.map((g) => (
            <div key={g.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{g.name}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{g.courseYear}-kurs · {faculties.find((f) => f.id === g.facultyId)?.name || g.facultyId}</p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget({ col: 'groups', id: g.id, label: g.name })}
                aria-label={`${g.name} guruhini o‘chirish`}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {subTab === 'subjects' && subjects.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{s.title}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]"><span className="font-mono-num">{s.code}</span> · {s.teacherName}</p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget({ col: 'subjects', id: s.id, label: s.title })}
                aria-label={`${s.title} fanini o‘chirish`}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {subTab === 'classrooms' && classrooms.map((c) => (
            <div key={c.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-sm text-[#0F172A] dark:text-white">{c.building}, {c.room}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{roomTypeLabel(c.type)} · Sig‘imi {c.capacity || 35}</p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget({ col: 'classrooms', id: c.id, label: `${c.building} ${c.room}` })}
                aria-label={`${c.building} ${c.room} auditoriyasini o‘chirish`}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-[#64748B] hover:text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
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
                <label className={labelClass}>Nomi</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
              </div>
              {(subTab === 'faculties' || subTab === 'subjects') && (
                <div>
                  <label className={labelClass}>Kodi</label>
                  <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder={subTab === 'faculties' ? 'masalan: KI' : 'masalan: CS202'} className={inputClass} />
                </div>
              )}
              {(subTab === 'groups' || subTab === 'subjects') && faculties.length > 0 && (
                <div>
                  <label className={labelClass}>Fakultet</label>
                  <select value={facultyId} onChange={(e) => setFacultyId(e.target.value)} className={inputClass}>
                    {faculties.map((f) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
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
                    {teachers.map((t) => (
                      <option key={t.uid} value={t.uid}>{t.displayName}</option>
                    ))}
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
              className="px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer min-h-[44px]"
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
