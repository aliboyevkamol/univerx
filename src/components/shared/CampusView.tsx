import { useState } from 'react';
import { Calendar, Compass, ExternalLink, MapPin } from 'lucide-react';
import { useApp } from '../AppContext';
import { CampusCategory, safeUrl } from '../../types/univerx';
import { EmptyState, PageHeader } from '../ui/Primitives';

const CATEGORIES: ('All' | CampusCategory)[] = ['All', 'Event', 'Scholarship', 'Internship', 'Club', 'Sports', 'Job'];

const CATEGORY_LABELS: Record<'All' | CampusCategory, string> = {
  All: 'Barchasi',
  Event: 'Tadbir',
  Scholarship: 'Grant',
  Internship: 'Amaliyot',
  Club: 'Klub',
  Sports: 'Sport',
  Job: 'Vakansiya',
};

export function CampusView() {
  const { campusEvents } = useApp();
  const [category, setCategory] = useState<'All' | CampusCategory>('All');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const items = category === 'All' ? campusEvents : campusEvents.filter((e) => e.category === category);

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Kampus va imkoniyatlar"
        subtitle="Universitet tadbirlari, talaba klublari, sport, grantlar, amaliyot va bo‘sh ish o‘rinlari."
      />

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/80 overflow-x-auto max-w-full w-fit no-scrollbar">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={category === cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer min-h-[36px] ${
              category === cat
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="Ushbu toifada e’lonlar yo‘q"
          description="Universitet ma’muriyati tadbirlar, klublar va grantlarni shu yerda joylaydi."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((ev) => {
            const ext = safeUrl(ev.externalUrl);
            const showImage = Boolean(ev.imageUrl && !brokenImages[ev.id]);
            return (
              <article
                key={ev.id}
                className="group rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden flex flex-col"
              >
                {showImage ? (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#F1F5F9] dark:bg-slate-800">
                    <img
                      src={ev.imageUrl}
                      alt={ev.title}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenImages((prev) => ({ ...prev, [ev.id]: true }))}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                ) : (
                  <div className="h-24 bg-gradient-to-br from-[#F1F5F9] to-indigo-50/70 dark:from-slate-800 dark:to-indigo-950/40 flex items-end p-5">
                    <span className="font-display text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8]">
                      {CATEGORY_LABELS[ev.category]}
                    </span>
                  </div>
                )}

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                      <span className="font-semibold text-[#4F46E5] dark:text-[#818CF8]">
                        {CATEGORY_LABELS[ev.category]}
                      </span>
                      {ev.organizer && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{ev.organizer}</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-white leading-snug">
                      {ev.title}
                    </h3>
                    <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed line-clamp-3">
                      {ev.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    <div className="space-y-1 min-w-0">
                      <p className="inline-flex items-center gap-1.5 truncate">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        {ev.dateLabel}
                      </p>
                      {ev.location && (
                        <p className="flex items-center gap-1.5 truncate">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          {ev.location}
                        </p>
                      )}
                    </div>
                    {ext && (
                      <a
                        href={ext}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#4F46E5] dark:text-[#818CF8] font-semibold shrink-0 hover:underline"
                      >
                        Batafsil
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
