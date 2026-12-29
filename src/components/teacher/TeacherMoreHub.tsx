import { Bell, CalendarClock, ChevronRight, Compass, Search, User } from 'lucide-react';
import { PageHeader } from '../ui/Primitives';

export function TeacherMoreHub({ onOpen }: { onOpen: (section: string) => void }) {
  const items = [
    { id: 'search', label: 'Qidiruv', desc: 'Fan, topshiriq, material, jadval va eʼlonlar boʻyicha qidiruv', icon: Search },
    { id: 'notifications', label: 'Bildirishnomalar', desc: 'Yangi topshirilgan ishlar, jadval va muhim xabarlar', icon: Bell },
    { id: 'consultations', label: 'Konsultatsiyalar', desc: 'Boʻsh vaqtlar jadvali va band qilingan uchrashuvlar', icon: CalendarClock },
    { id: 'announcements', label: 'Eʼlonlar', desc: 'Guruh, fan va universitet boʻyicha eʼlonlar', icon: Bell },
    { id: 'campus', label: 'Kampus va tadbirlar', desc: 'Tadbirlar, koʻrgazmalar va universitet hayoti', icon: Compass },
    { id: 'profile', label: 'Profil va sozlamalar', desc: 'Mavzu, bildirishnomalar va ish maydoni sozlamalari', icon: User },
  ];

  return (
    <div className="space-y-5 animate-ux-enter max-w-3xl">
      <PageHeader
        title="Boshqa"
        subtitle="Konsultatsiyalar, eʼlonlar, kampus tadbirlari va shaxsiy sozlamalar."
      />
      <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpen(item.id)}
              className="w-full text-left p-4 sm:p-5 flex items-center gap-4 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50 transition-colors cursor-pointer min-h-[68px]"
            >
              <div className="w-11 h-11 rounded-[12px] bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display font-semibold text-sm sm:text-base text-[#0F172A] dark:text-white">{item.label}</p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 truncate">{item.desc}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
