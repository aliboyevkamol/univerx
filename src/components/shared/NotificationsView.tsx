import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Shield,
} from 'lucide-react';
import { useApp } from '../AppContext';
import { formatUzDate } from '../../lib/i18n';
import { EmptyState } from '../ui/Primitives';

const READ_KEY = 'univerx_read_notifications_v1';

type NotifKind = 'all' | 'timetable' | 'assignment' | 'announcement' | 'system';

interface NotifItem {
  id: string;
  kind: Exclude<NotifKind, 'all'>;
  title: string;
  body: string;
  date?: string;
  target: string;
  urgent?: boolean;
}

/**
 * Matches Stitch s08._bildirishnomalar, s09._bildirishnoma_tafsiloti,
 * t08._bildirishnomalar, and a02._tizim_bildirishnomalari.
 */
export function NotificationsView({ onNavigate }: { onNavigate: (target: string) => void }) {
  const { timetable, assignments, announcements, auditLogs, isActualAdmin, workspaceRole } = useApp();
  const [filter, setFilter] = useState<NotifKind>('all');
  const [selected, setSelected] = useState<NotifItem | null>(null);
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(READ_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const persistRead = (next: string[]) => {
    setReadIds(next);
    try {
      window.localStorage.setItem(READ_KEY, JSON.stringify(next.slice(0, 200)));
    } catch {
      // ignore
    }
  };

  const items = useMemo<NotifItem[]>(() => {
    const out: NotifItem[] = [];
    timetable
      .filter((t) => t.hasChange)
      .forEach((t) =>
        out.push({
          id: `tt_${t.id}`,
          kind: 'timetable',
          title: `Jadval o‘zgardi: ${t.subjectTitle}`,
          body: `${t.originalClassroom || 'Oldingi xona'} → ${t.classroom}. ${t.changeNote || 'Dars jadvalidagi yangilanish.'}`,
          target: 'timetable',
          urgent: true,
        })
      );
    assignments
      .filter((a) => !a.isTemplate)
      .slice(0, 8)
      .forEach((a) =>
        out.push({
          id: `asg_${a.id}`,
          kind: 'assignment',
          title: `Topshiriq: ${a.title}`,
          body: `${a.type}${a.subjectTitle ? ` · ${a.subjectTitle}` : ''}. Topshirish muddati: ${formatUzDate(a.dueDate, true)}.`,
          date: a.createdAt || a.dueDate,
          target: 'assignments',
        })
      );
    announcements.forEach((an) =>
      out.push({
        id: `an_${an.id}`,
        kind: 'announcement',
        title: an.title,
        body: an.body,
        date: an.createdAt,
        target: workspaceRole === 'admin' ? 'announcements' : 'more:announcements',
        urgent: an.priority === 'important',
      })
    );
    if (isActualAdmin && workspaceRole === 'admin') {
      auditLogs.slice(0, 6).forEach((log) =>
        out.push({
          id: `aud_${log.id}`,
          kind: 'system',
          title: log.action,
          body: `${log.details || ''} (${log.actorName})`,
          date: log.createdAt,
          target: 'audit',
        })
      );
    }
    return out;
  }, [timetable, assignments, announcements, auditLogs, isActualAdmin, workspaceRole]);

  const filtered = items.filter((i) => filter === 'all' || i.kind === filter);
  const unreadCount = items.filter((i) => !readIds.includes(i.id)).length;

  const openNotif = (item: NotifItem) => {
    setSelected(item);
    if (!readIds.includes(item.id)) {
      persistRead([...readIds, item.id]);
    }
  };

  const markAllRead = () => {
    persistRead(Array.from(new Set([...readIds, ...items.map((i) => i.id)])));
  };

  const metaFor = (kind: NotifItem['kind']) => {
    switch (kind) {
      case 'timetable':
        return { Icon: AlertTriangle, bg: 'bg-[#FEF3C7] dark:bg-amber-500/20', text: 'text-[#B45309] dark:text-amber-300', label: 'Jadval' };
      case 'assignment':
        return { Icon: ClipboardList, bg: 'bg-[#EEF2FF] dark:bg-indigo-500/20', text: 'text-[#4F46E5] dark:text-indigo-300', label: 'Topshiriq' };
      case 'system':
        return { Icon: Shield, bg: 'bg-[#F1F5F9] dark:bg-slate-800', text: 'text-[#475569] dark:text-slate-300', label: 'Tizim' };
      default:
        return { Icon: Bell, bg: 'bg-[#DBEAFE] dark:bg-blue-500/20', text: 'text-[#1D4ED8] dark:text-blue-300', label: 'E’lon' };
    }
  };

  // Stitch s09._bildirishnoma_tafsiloti
  if (selected) {
    const meta = metaFor(selected.kind);
    const Icon = meta.Icon;
    return (
      <div className="space-y-5 animate-ux-enter max-w-2xl mx-auto">
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] dark:text-slate-300 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Bildirishnomalarga qaytish
        </button>

        <div className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className={`w-12 h-12 rounded-[14px] ${meta.bg} ${meta.text} flex items-center justify-center shrink-0`}>
              <Icon className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8]">
                {meta.label}
                {selected.urgent ? ' · Muhim' : ''}
              </span>
              <h1 className="text-xl font-bold text-[#0F172A] dark:text-white leading-snug mt-0.5">
                {selected.title}
              </h1>
              {selected.date && (
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                  {formatUzDate(selected.date, true)}
                </p>
              )}
            </div>
          </div>

          <p className="text-[15px] text-[#334155] dark:text-slate-200 leading-relaxed whitespace-pre-line border-t border-[#E2E8F0] dark:border-[#334155] pt-4">
            {selected.body}
          </p>

          <button
            type="button"
            onClick={() => onNavigate(selected.target)}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-[12px] bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer"
          >
            <span>Tegishli bo‘limni ochish</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const tabs: { id: NotifKind; label: string }[] = [
    { id: 'all', label: `Barchasi (${items.length})` },
    { id: 'timetable', label: 'Jadval' },
    { id: 'assignment', label: 'Topshiriq' },
    { id: 'announcement', label: 'E’lon' },
    ...(workspaceRole === 'admin' ? [{ id: 'system' as NotifKind, label: 'Tizim' }] : []),
  ];

  return (
    <div className="space-y-5 animate-ux-enter max-w-3xl mx-auto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[26px] sm:text-[28px] font-bold tracking-tight text-[#0F172A] dark:text-white leading-tight">
            Bildirishnomalar
          </h1>
          <p className="text-[13px] text-[#475569] dark:text-slate-400 mt-0.5">
            {unreadCount > 0 ? `${unreadCount} ta o‘qilmagan xabar` : 'Barcha bildirishnomalar o‘qilgan'}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8] cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4" />
            Hammasini o‘qish
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
              filter === t.id
                ? 'bg-[#4F46E5] text-white'
                : 'bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Bildirishnomalar yo‘q"
          description="Jadval o‘zgarishlari, topshiriqlar va muhim e’lonlar shu yerda ko‘rinadi."
        />
      ) : (
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
          {filtered.map((item) => {
            const meta = metaFor(item.kind);
            const Icon = meta.Icon;
            const unread = !readIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openNotif(item)}
                className={`w-full text-left p-4 flex items-start gap-3.5 transition-colors cursor-pointer ${
                  unread
                    ? 'bg-[#EEF2FF]/45 dark:bg-[#312E81]/20 hover:bg-[#EEF2FF]/70'
                    : 'hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40'
                }`}
              >
                <div className={`w-10 h-10 rounded-[11px] ${meta.bg} ${meta.text} flex items-center justify-center shrink-0 mt-0.5`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {unread && <span className="w-2 h-2 rounded-full bg-[#4F46E5] shrink-0" />}
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                      {item.title}
                    </p>
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 line-clamp-2 mt-1">
                    {item.body}
                  </p>
                  {item.date && (
                    <p className="text-[11px] text-[#94A3B8] mt-1">
                      {formatUzDate(item.date, true)}
                    </p>
                  )}
                </div>
                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0 mt-2" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
