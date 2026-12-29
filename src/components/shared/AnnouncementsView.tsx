import React, { useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { Bell, Plus } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { useApp } from '../AppContext';
import { AnnouncementLevel, formatShortDate } from '../../types/univerx';
import { EmptyState, inputClass, labelClass, Modal, PageHeader, textareaClass } from '../ui/Primitives';

const LEVEL_LABELS: Record<AnnouncementLevel, string> = {
  university: 'Universitet',
  faculty: 'Fakultet',
  group: 'Guruh',
  subject: 'Fan',
  individual: 'Shaxsiy',
};

export function AnnouncementsView() {
  const { profile, workspaceRole, isActualAdmin, announcements, refreshData, showToast } = useApp();
  const canCreate = workspaceRole === 'teacher' || workspaceRole === 'admin';
  const [filter, setFilter] = useState<'all' | AnnouncementLevel>('all');
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [level, setLevel] = useState<AnnouncementLevel>(isActualAdmin ? 'university' : 'group');
  const [targetName, setTargetName] = useState('');
  const [priority, setPriority] = useState<'normal' | 'important'>('normal');

  const filtered = filter === 'all' ? announcements : announcements.filter((a) => a.level === filter);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'announcements', id), {
        universityId: profile.universityId,
        level,
        targetName: targetName.trim() || LEVEL_LABELS[level],
        title: title.trim(),
        body: body.trim(),
        authorId: profile.uid,
        authorName: profile.displayName,
        priority,
        createdAt: new Date().toISOString(),
      });
      await writeAuditLog(profile, 'announcement.published', 'announcement', `"${title.trim()}" e’loni (${level}) chop etildi`, id);
      showToast('E’lon chop etildi');
      setShowModal(false);
      setTitle('');
      setBody('');
      setTargetName('');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="E’lonlar"
        subtitle="Universitet, fakultet, guruh va fan bo‘yicha rasmiy xabarnomalar."
        action={
          canCreate ? (
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              E’lon qo‘shish
            </button>
          ) : undefined
        }
      />

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/80 overflow-x-auto max-w-full w-fit no-scrollbar">
        {(['all', 'university', 'faculty', 'group', 'subject'] as const).map((lvl) => (
          <button
            key={lvl}
            type="button"
            aria-pressed={filter === lvl}
            onClick={() => setFilter(lvl)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer min-h-[36px] ${
              filter === lvl
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            {lvl === 'all' ? 'Barchasi' : LEVEL_LABELS[lvl]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="E’lonlar topilmadi"
          description="Tanlangan toifa bo‘yicha hozircha e’lonlar mavjud emas."
        />
      ) : (
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
          {filtered.map((a) => (
            <article key={a.id} className="p-5 sm:p-6 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span className="font-semibold text-[#4F46E5] dark:text-[#818CF8]">
                  {LEVEL_LABELS[a.level]}
                </span>
                {a.targetName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{a.targetName}</span>
                  </>
                )}
                {a.priority === 'important' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#D97706] dark:text-[#FBBF24]">Muhim</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono-num tabular-nums">{formatShortDate(a.createdAt)}</span>
              </div>
              <h3 className="font-display font-semibold text-base sm:text-lg text-[#0F172A] dark:text-white leading-snug">
                {a.title}
              </h3>
              <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed max-w-3xl whitespace-pre-line">
                {a.body}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] pt-1">
                Muallif: {a.authorName}
              </p>
            </article>
          ))}
        </div>
      )}

      <Modal open={showModal} title="Yangi e’lon chop etish" onClose={() => setShowModal(false)}>
        <form onSubmit={handlePublish} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Daraja</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as AnnouncementLevel)}
                className={inputClass}
              >
                {isActualAdmin && <option value="university">Universitet</option>}
                {isActualAdmin && <option value="faculty">Fakultet</option>}
                <option value="group">Guruh</option>
                <option value="subject">Fan</option>
                <option value="individual">Shaxsiy</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Muhimlik</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'normal' | 'important')}
                className={inputClass}
              >
                <option value="normal">Oddiy</option>
                <option value="important">Muhim</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass}>Manzil nomi</label>
            <input
              type="text"
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              placeholder="Masalan: KI-210 yoki Barcha fakultetlar"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Sarlavha</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="E’lon sarlavhasi"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Xabar matni</label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Batafsil ma’lumot yozing..."
              className={textareaClass}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-sm font-medium text-[#475569] dark:text-[#CBD5E1] cursor-pointer min-h-[44px]"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              Chop etish
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
