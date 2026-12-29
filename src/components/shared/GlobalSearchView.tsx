import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Calendar,
  ChevronRight,
  ClipboardList,
  FileText,
  GraduationCap,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { DAY_NAMES, STUDY_DOCUMENT_TYPES } from '../../types/univerx';
import { EmptyState } from '../ui/Primitives';

type FilterKey = 'all' | 'study' | 'subjects' | 'assignments' | 'materials' | 'timetable' | 'announcements';

interface SearchResult {
  id: string;
  kind: Exclude<FilterKey, 'all'>;
  title: string;
  subtitle: string;
  target: string;
}

/**
 * Matches Stitch s07._qidiruv:
 * Unified cross-module real-time search over Subjects, Assignments, Materials, Timetable, and Announcements.
 */
export function GlobalSearchView({
  onBack,
  onNavigate,
}: {
  onBack?: () => void;
  onNavigate: (target: string) => void;
}) {
  const { subjects, assignments, materials, timetable, announcements, studyDocuments } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');

  const allItems = useMemo<SearchResult[]>(() => {
    const out: SearchResult[] = [];
    studyDocuments.forEach((doc) => {
      const meta = STUDY_DOCUMENT_TYPES.find((t) => t.type === doc.type);
      out.push({
        id: `doc_${doc.id}`,
        kind: 'study',
        title: doc.title,
        subtitle: `${meta?.label || doc.type}${doc.subjectTitle ? ` · ${doc.subjectTitle}` : ''}`,
        target: 'study',
      });
    });
    subjects.forEach((s) =>
      out.push({
        id: `sub_${s.id}`,
        kind: 'subjects',
        title: s.title,
        subtitle: `${s.code} · ${s.teacherName}`,
        target: 'subjects',
      })
    );
    assignments
      .filter((a) => !a.isTemplate)
      .forEach((a) =>
        out.push({
          id: `asg_${a.id}`,
          kind: 'assignments',
          title: a.title,
          subtitle: `${a.type}${a.subjectTitle ? ` · ${a.subjectTitle}` : ''}`,
          target: 'assignments',
        })
      );
    materials.forEach((m) =>
      out.push({
        id: `mat_${m.id}`,
        kind: 'materials',
        title: m.title,
        subtitle: `${m.fileType} · ${m.subjectTitle || m.topic || 'Material'}`,
        target: 'more:library',
      })
    );
    timetable.forEach((t) =>
      out.push({
        id: `tt_${t.id}`,
        kind: 'timetable',
        title: t.subjectTitle,
        subtitle: `${DAY_NAMES[t.dayOfWeek] || ''} ${t.startTime} · ${t.classroom} · ${t.teacherName}`,
        target: 'timetable',
      })
    );
    announcements.forEach((an) =>
      out.push({
        id: `an_${an.id}`,
        kind: 'announcements',
        title: an.title,
        subtitle: an.body.slice(0, 90),
        target: 'more:announcements',
      })
    );
    return out;
  }, [subjects, assignments, materials, timetable, announcements, studyDocuments]);

  const trimmed = query.trim().toLowerCase();
  const results = allItems.filter((item) => {
    if (filter !== 'all' && item.kind !== filter) return false;
    if (!trimmed) return true;
    return (
      item.title.toLowerCase().includes(trimmed) ||
      item.subtitle.toLowerCase().includes(trimmed)
    );
  });

  const getIcon = (kind: SearchResult['kind']) => {
    switch (kind) {
      case 'study':
        return { Icon: GraduationCap, bg: 'bg-[#EEF2FF] dark:bg-indigo-500/20', text: 'text-[#6366F1] dark:text-indigo-300', label: 'O‘qish hujjati' };
      case 'subjects':
        return { Icon: BookOpen, bg: 'bg-[#EEF2FF] dark:bg-indigo-500/20', text: 'text-[#6366F1] dark:text-indigo-300', label: 'Fan' };
      case 'assignments':
        return { Icon: ClipboardList, bg: 'bg-[#FEF3C7] dark:bg-amber-500/20', text: 'text-[#B45309] dark:text-amber-300', label: 'Topshiriq' };
      case 'materials':
        return { Icon: FileText, bg: 'bg-[#FAF5FF] dark:bg-purple-500/20', text: 'text-[#7E22CE] dark:text-purple-300', label: 'Material' };
      case 'timetable':
        return { Icon: Calendar, bg: 'bg-[#DBEAFE] dark:bg-blue-500/20', text: 'text-[#1D4ED8] dark:text-blue-300', label: 'Dars' };
      default:
        return { Icon: Bell, bg: 'bg-[#DCFCE7] dark:bg-emerald-500/20', text: 'text-[#15803D] dark:text-emerald-300', label: 'E’lon' };
    }
  };

  const tabs: { id: FilterKey; label: string }[] = [
    { id: 'all', label: 'Barchasi' },
    { id: 'study', label: 'O‘qish' },
    { id: 'subjects', label: 'Fanlar' },
    { id: 'assignments', label: 'Topshiriqlar' },
    { id: 'materials', label: 'Materiallar' },
    { id: 'timetable', label: 'Darslar' },
    { id: 'announcements', label: 'E’lonlar' },
  ];

  return (
    <div className="space-y-5 animate-ux-enter max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Orqaga"
            className="w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-[#0F172A] dark:text-white cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Fan, topshiriq, dars, material yoki e’lon qidirish..."
            className="w-full h-12 pl-11 pr-10 rounded-[14px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-sm text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Tozalash"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Category pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
              filter === t.id
                ? 'bg-[#6366F1] text-white'
                : 'bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Hech narsa topilmadi"
          description="Boshqa kalit so‘z bilan urinib ko‘ring yoki filtrni o‘zgartiring."
        />
      ) : (
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
          {results.slice(0, 30).map((item) => {
            const meta = getIcon(item.kind);
            const Icon = meta.Icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="w-full text-left p-4 flex items-center gap-3.5 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                <div className={`w-10 h-10 rounded-[11px] ${meta.bg} ${meta.text} flex items-center justify-center shrink-0`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                    {meta.label}
                  </p>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 truncate mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
