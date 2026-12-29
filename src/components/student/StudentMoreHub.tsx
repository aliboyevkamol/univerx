import {
  Bell,
  BookMarked,
  CalendarClock,
  ChevronRight,
  ClipboardList,
  Compass,
  GraduationCap,
  KeyRound,
  MessageSquare,
  Search,
  User,
} from 'lucide-react';
import { PageHeader } from '../ui/Primitives';

export function StudentMoreHub({ onOpen }: { onOpen: (section: string) => void }) {
  const items = [
    { id: 'assignments', label: 'Topshiriqlar', desc: 'Berilgan topshiriqlar, mustaqil ishlar va otrabotka holati', icon: ClipboardList },
    { id: 'study', label: 'O‘qish (ishchi muhit)', desc: 'Konspekt, referat, taqdimot va mustaqil ish hujjatlari', icon: GraduationCap },
    { id: 'search', label: 'Qidiruv', desc: 'Fan, topshiriq, material, jadval va e’lonlar bo‘yicha tezkor qidiruv', icon: Search },
    { id: 'notifications', label: 'Bildirishnomalar', desc: 'Jadval o‘zgarishlari, topshiriq eslatmalari va muhim xabarlar', icon: Bell },
    { id: 'library', label: 'O‘quv kutubxonasi', desc: 'Barcha ma’ruzalar, taqdimotlar va saqlangan materiallar', icon: BookMarked },
    { id: 'messages', label: 'Xabarlar', desc: 'O‘qituvchilar bilan shaxsiy va fan muhokamalari', icon: MessageSquare },
    { id: 'announcements', label: 'E’lonlar', desc: 'Universitet, fakultet va guruh xabarlari', icon: Bell },
    { id: 'consultations', label: 'Konsultatsiyalar', desc: 'O‘qituvchi bilan uchrashuv vaqtini band qilish', icon: CalendarClock },
    { id: 'campus', label: 'Kampus va imkoniyatlar', desc: 'Tadbirlar, grantlar, klublar va amaliyotlar', icon: Compass },
    { id: 'verify_teacher', label: 'O‘qituvchi kodi bilan tasdiqlash', desc: 'Ma’muriyat bergan bir martalik 6 xonali kod orqali tasdiqlash', icon: KeyRound },
    { id: 'profile', label: 'Profil va sozlamalar', desc: 'Hisob ma’lumotlari, qorong‘i rejim va bildirishnomalar', icon: User },
  ];

  return (
    <div className="space-y-5 animate-ux-enter max-w-3xl">
      <PageHeader
        title="Boshqa bo‘limlar"
        subtitle="Topshiriqlar, o‘qish hujjatlari, muloqot, e’lonlar, konsultatsiyalar va sozlamalar."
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
              <div className="w-11 h-11 rounded-[12px] bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#6366F1] dark:text-indigo-300 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display font-semibold text-sm sm:text-base text-[#0F172A] dark:text-white">
                  {item.label}
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 truncate">
                  {item.desc}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
