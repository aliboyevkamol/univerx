import { useState } from 'react';
import { Bookmark, BookmarkCheck, ExternalLink, FileText, Search } from 'lucide-react';
import { useApp } from '../AppContext';
import { MaterialType, safeUrl } from '../../types/univerx';
import { EmptyState } from '../ui/Primitives';

const BOOKMARKS_KEY = 'univerx_saved_materials_v1';
const FORMATS: ('All' | MaterialType)[] = ['All', 'PDF', 'DOCX', 'PPTX', 'Video', 'Link'];

/**
 * Matches Stitch s05._so_nggi_o_quv_hujjatlar and spec 5.12 Kutubxona oynasi.
 * Bookmarks are persisted locally in localStorage.
 */
export function StudentLibrary() {
  const { materials, subjects } = useApp();
  const [search, setSearch] = useState('');
  const [format, setFormat] = useState<'All' | MaterialType>('All');
  const [subjectId, setSubjectId] = useState<string>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(BOOKMARKS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const toggleSave = (id: string) => {
    const next = savedIds.includes(id)
      ? savedIds.filter((x) => x !== id)
      : [...savedIds, id];
    setSavedIds(next);
    try {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const filtered = materials.filter((m) => {
    if (savedOnly && !savedIds.includes(m.id)) return false;
    if (format !== 'All' && m.fileType !== format) return false;
    if (subjectId !== 'all' && m.subjectId !== subjectId) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        m.title.toLowerCase().includes(q) ||
        (m.topic || '').toLowerCase().includes(q) ||
        (m.subjectTitle || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5 animate-ux-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-bold tracking-tight text-[#0F172A] dark:text-white">
            O‘quv kutubxonasi
          </h1>
          <p className="text-[13px] text-[#475569] dark:text-slate-400 mt-0.5">
            Barcha fanlar bo‘yicha ma’ruzalar, taqdimotlar va qo‘llanmalar ({materials.length})
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSavedOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border cursor-pointer whitespace-nowrap ${
            savedOnly
              ? 'bg-[#6366F1] border-[#6366F1] text-white'
              : 'bg-[#FFFFFF] dark:bg-[#1E293B] border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-slate-300'
          }`}
        >
          <BookmarkCheck className="w-3.5 h-3.5" />
          Saqlangan ({savedIds.length})
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Material yoki mavzu bo‘yicha qidirish..."
            className="w-full h-11 pl-10 pr-4 rounded-[12px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-sm"
          />
        </div>
        <select
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          className="h-11 px-3.5 rounded-[12px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-sm sm:w-56"
        >
          <option value="all">Barcha fanlar</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {FORMATS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFormat(f)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
              format === f
                ? 'bg-[#6366F1] text-white'
                : 'bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-slate-300'
            }`}
          >
            {f === 'All' ? 'Barchasi' : f}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Materiallar topilmadi"
          description="Qidiruv so‘zini yoki tanlangan filtrlarni o‘zgartirib ko‘ring."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((mat) => {
            const url = safeUrl(mat.url);
            const isSaved = savedIds.includes(mat.id);
            return (
              <div
                key={mat.id}
                className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 flex items-start gap-3.5"
              >
                <div className="w-11 h-11 rounded-[12px] bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#6366F1] dark:text-indigo-300 flex items-center justify-center shrink-0 text-[11px] font-mono-num font-bold">
                  {mat.fileType}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-[11px] font-medium text-[#64748B] dark:text-slate-400 truncate">
                    {mat.subjectTitle || 'Umumiy'} · {mat.topic || 'Mavzu'}
                  </p>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-white leading-snug">
                    {mat.title}
                  </p>
                  <div className="flex items-center gap-3 pt-1">
                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline"
                      >
                        Ochish <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleSave(mat.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] dark:text-slate-400 hover:text-[#4F46E5] cursor-pointer"
                    >
                      {isSaved ? <BookmarkCheck className="w-3.5 h-3.5 text-[#6366F1]" /> : <Bookmark className="w-3.5 h-3.5" />}
                      {isSaved ? 'Saqlangan' : 'Saqlash'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
