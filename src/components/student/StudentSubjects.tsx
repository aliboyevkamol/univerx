import { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  ChevronRight,
  ClipboardList,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  FileText,
  Network,
  Search,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { formatUzDate } from '../../lib/i18n';
import { MaterialType, safeUrl, Subject } from '../../types/univerx';
import { Avatar, CardSkeleton, EmptyState } from '../ui/Primitives';

const MAT_TYPES: ('All' | MaterialType)[] = ['All', 'PDF', 'DOCX', 'PPTX', 'Video', 'Link'];

const SUBJECT_STYLES = [
  { icon: Code2, bg: 'bg-[#DBEAFE] dark:bg-blue-500/20', text: 'text-[#1D4ED8] dark:text-blue-300' },
  { icon: Database, bg: 'bg-[#FAF5FF] dark:bg-purple-500/20', text: 'text-[#7E22CE] dark:text-purple-300' },
  { icon: Network, bg: 'bg-[#DCFCE7] dark:bg-emerald-500/20', text: 'text-[#15803D] dark:text-emerald-300' },
  { icon: Cpu, bg: 'bg-[#FEF3C7] dark:bg-amber-500/20', text: 'text-[#B45309] dark:text-amber-300' },
  { icon: BookOpen, bg: 'bg-[#EEF2FF] dark:bg-indigo-500/20', text: 'text-[#4F46E5] dark:text-indigo-300' },
];

type DetailTab = 'info' | 'teacher' | 'materials' | 'assignments' | 'announcements';

/**
 * Matches Stitch s17–s24:
 * Subjects list + tabbed Subject Detail screen covering:
 * s19 (Fan haqida), s20 (O'qituvchi), s21 (O'quv materiallari), s22 (Topshiriqlar), s23 (E'lonlar).
 */
export function StudentSubjects() {
  const { university, subjects, materials, assignments, announcements, dataLoading } = useApp();
  const [selected, setSelected] = useState<Subject | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('materials');
  const [search, setSearch] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'All' | MaterialType>('All');

  if (selected) {
    const subMaterials = materials
      .filter((m) => m.subjectId === selected.id)
      .filter((m) => typeFilter === 'All' || m.fileType === typeFilter)
      .filter((m) => m.title.toLowerCase().includes(search.toLowerCase()));
    const subAssignments = assignments.filter((a) => a.subjectId === selected.id && !a.isTemplate);
    const subAnnouncements = announcements.filter(
      (an) =>
        an.level === 'university' ||
        (an.targetName || '').toLowerCase().includes(selected.title.toLowerCase())
    );

    const tabs: { id: DetailTab; label: string }[] = [
      { id: 'info', label: 'Fan haqida' },
      { id: 'teacher', label: 'O‘qituvchi' },
      { id: 'materials', label: `Materiallar (${subMaterials.length})` },
      { id: 'assignments', label: `Topshiriqlar (${subAssignments.length})` },
      { id: 'announcements', label: 'E’lonlar' },
    ];

    return (
      <div className="space-y-5 animate-ux-enter">
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Fanlarga qaytish
        </button>

        {/* Subject Hero Card (s18) */}
        <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 sm:p-6 space-y-2">
          <p className="text-xs font-mono-num font-semibold text-[#4F46E5] dark:text-[#818CF8]">
            {selected.code} · {selected.credits || 4} kredit
          </p>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">{selected.title}</h1>
          <p className="text-sm text-[#475569] dark:text-slate-300">{selected.teacherName}</p>
        </div>

        {/* 5 Stitch Sub-screen Tabs (s19–s23) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDetailTab(t.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer min-h-[38px] transition-colors ${
                detailTab === t.id
                  ? 'bg-[#4F46E5] text-white'
                  : 'bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1] hover:border-[#4F46E5]/50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {detailTab === 'info' && (
          <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 space-y-3 text-sm">
            <h2 className="font-semibold text-[#0F172A] dark:text-white">Fan haqida ma’lumot</h2>
            <p className="text-[#475569] dark:text-slate-300 leading-relaxed">
              {selected.description ||
                `${selected.title} fani bo‘yicha ma’ruzalar, amaliy mashg‘ulotlar, o‘quv materiallari va topshiriqlar ushbu bo‘limda jamlangan.`}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-[#E2E8F0] dark:border-[#334155] text-xs">
              <div>
                <p className="text-[#64748B] dark:text-slate-400">Fan kodi</p>
                <p className="font-mono-num font-semibold text-[#0F172A] dark:text-white mt-0.5">{selected.code}</p>
              </div>
              <div>
                <p className="text-[#64748B] dark:text-slate-400">Kredit</p>
                <p className="font-semibold text-[#0F172A] dark:text-white mt-0.5">{selected.credits || 4} kredit</p>
              </div>
              <div>
                <p className="text-[#64748B] dark:text-slate-400">Mas’ul o‘qituvchi</p>
                <p className="font-semibold text-[#0F172A] dark:text-white mt-0.5">{selected.teacherName}</p>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'teacher' && (
          <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 flex items-center gap-4">
            <Avatar name={selected.teacherName} size="lg" />
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8]">Fan o‘qituvchisi</p>
              <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">{selected.teacherName}</h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                {selected.title} · Maslahat va savollar uchun Xabarlar yoki Konsultatsiyalar bo‘limiga o‘ting.
              </p>
            </div>
          </div>
        )}

        {detailTab === 'materials' && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Material qidirish..."
                  className="w-full h-10 pl-9 pr-3 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs"
                />
              </div>
              <div className="flex items-center gap-1 p-1 rounded-[10px] bg-[#F1F5F9] dark:bg-slate-800">
                {MAT_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      typeFilter === t
                        ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                        : 'text-[#64748B] dark:text-slate-400'
                    }`}
                  >
                    {t === 'All' ? 'Barchasi' : t}
                  </button>
                ))}
              </div>
            </div>

            {subMaterials.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="Materiallar topilmadi"
                description="Ushbu fan bo‘yicha ma’ruzalar va qo‘llanmalar shu yerda ko‘rinadi."
              />
            ) : (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
                {subMaterials.map((mat) => {
                  const url = safeUrl(mat.url);
                  return (
                    <div key={mat.id} className="p-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-[11px] bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center shrink-0 text-[11px] font-mono-num font-bold">
                          {mat.fileType}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-[#0F172A] dark:text-white truncate">{mat.title}</p>
                          <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                            {mat.topic || 'Umumiy'} · {mat.fileSize || 'Manba'}
                          </p>
                        </div>
                      </div>
                      {url && (
                        <a
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8] shrink-0 whitespace-nowrap"
                        >
                          Ochish <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {detailTab === 'assignments' && (
          subAssignments.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Faol topshiriqlar yo‘q"
              description="Ushbu fandan yangi topshiriq berilganda shu yerda ko‘rinadi."
            />
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
              {subAssignments.map((a) => (
                <div key={a.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#4F46E5] dark:text-[#818CF8]">{a.type}</p>
                    <p className="font-semibold text-sm text-[#0F172A] dark:text-white truncate">{a.title}</p>
                  </div>
                  <span className="text-xs font-mono-num text-[#64748B] dark:text-slate-400 shrink-0">
                    {formatUzDate(a.dueDate, false)}
                  </span>
                </div>
              ))}
            </div>
          )
        )}

        {detailTab === 'announcements' && (
          subAnnouncements.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="Fan e’lonlari yo‘q"
              description="O‘qituvchi tomonidan joylangan e’lonlar shu yerda ko‘rinadi."
            />
          ) : (
            <div className="space-y-3">
              {subAnnouncements.map((an) => (
                <div key={an.id} className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-1">
                  <p className="text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8]">{an.authorName}</p>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-white">{an.title}</p>
                  <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">{an.body}</p>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    );
  }

  const filteredSubjects = subjects.filter(
    (s) =>
      s.title.toLowerCase().includes(search.toLowerCase()) ||
      s.teacherName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5 animate-ux-enter">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-bold tracking-tight text-[#0F172A] dark:text-white leading-tight">
            Fanlar
          </h1>
          <p className="text-[13px] text-[#475569] dark:text-slate-400 mt-0.5">
            {university?.semester || 'Faol semestr'} · {subjects.length} ta faol fan
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSearch((v) => !v)}
          aria-label="Qidirish"
          className="w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-[#0F172A] dark:text-slate-200 cursor-pointer shrink-0"
        >
          <Search className="w-[18px] h-[18px]" />
        </button>
      </div>

      {showSearch && (
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Fan yoki o‘qituvchi bo‘yicha qidirish..."
          className="w-full h-11 px-4 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-sm"
        />
      )}

      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
        <span className="font-semibold text-[#0F172A] dark:text-white">
          Barcha fanlar · {filteredSubjects.length} ta
        </span>
        {search.trim() && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="font-semibold text-[#4F46E5] dark:text-[#818CF8] hover:underline cursor-pointer"
          >
            Tozalash
          </button>
        )}
      </div>

      {dataLoading ? (
        <CardSkeleton count={3} />
      ) : filteredSubjects.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Fanlar topilmadi"
          description="Fakultet tomonidan guruhingizga biriktirilgan fanlar shu yerda ko‘rinadi."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredSubjects.map((sub, idx) => {
            const style = SUBJECT_STYLES[idx % SUBJECT_STYLES.length];
            const Icon = style.icon;
            const matCount = materials.filter((m) => m.subjectId === sub.id).length;
            const asgCount = assignments.filter((a) => a.subjectId === sub.id && !a.isTemplate).length;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setSelected(sub);
                  setDetailTab('materials');
                }}
                className="text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-3 hover:border-[#4F46E5]/50 transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3.5">
                  <div className={`w-11 h-11 rounded-[12px] ${style.bg} ${style.text} flex items-center justify-center shrink-0`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[16px] font-semibold text-[#0F172A] dark:text-white leading-snug">
                      {sub.title}
                    </h3>
                    <p className="text-[13px] text-[#64748B] dark:text-slate-400 mt-0.5 truncate">
                      {sub.teacherName}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0 mt-1" />
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-2 border-t border-[#E2E8F0]/80 dark:border-[#334155] text-xs">
                  <span className="font-medium text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                    {matCount} ta material
                  </span>
                  <span className="text-[#CBD5E1] dark:text-slate-600" aria-hidden="true">·</span>
                  {asgCount > 0 ? (
                    <span className="font-semibold text-[#B45309] dark:text-[#FBBF24] tabular-nums">
                      {asgCount} ta topshiriq
                    </span>
                  ) : (
                    <span className="font-medium text-[#15803D] dark:text-[#4ADE80]">
                      Topshiriqlar bajarilgan
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
