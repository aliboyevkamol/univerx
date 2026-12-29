import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  ClipboardList,
  GraduationCap,
  Home,
  KeyRound,
  LayoutGrid,
  MessageSquare,
  Shield,
  Users,
} from 'lucide-react';
import { uz } from '../lib/i18n';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  /** Marks the center elevated circular gradient FAB matching the UniverX signature dock */
  isCenter?: boolean;
}

export function getStudentNavItems(badges: { assignments?: number; messages?: number; announcements?: number }): NavItem[] {
  return [
    { id: 'home', label: uz.nav.home, icon: Home },
    { id: 'timetable', label: uz.nav.timetable, icon: Calendar },
    { id: 'study', label: 'O‘qish', icon: GraduationCap, isCenter: true },
    { id: 'subjects', label: uz.nav.subjects, icon: BookOpen },
    {
      id: 'more',
      label: uz.nav.more,
      icon: LayoutGrid,
      badge: (badges.assignments || 0) + (badges.messages || 0) + (badges.announcements || 0),
    },
  ];
}

export function getTeacherNavItems(badges: { reviews?: number; messages?: number }): NavItem[] {
  return [
    { id: 'home', label: uz.nav.home, icon: Home },
    { id: 'classes', label: uz.nav.classes, icon: Calendar },
    { id: 'assignments', label: uz.nav.assignments, icon: GraduationCap, badge: badges.reviews, isCenter: true },
    { id: 'messages', label: uz.nav.messages, icon: MessageSquare, badge: badges.messages },
    { id: 'more', label: uz.nav.more, icon: LayoutGrid },
  ];
}

export function getAdminNavItems(): NavItem[] {
  return [
    { id: 'overview', label: uz.nav.home, icon: Home },
    { id: 'structure', label: 'Tuzilma', icon: BookOpen },
    { id: 'timetable', label: uz.nav.timetable, icon: GraduationCap, isCenter: true },
    { id: 'users', label: 'Xodimlar', icon: Users },
    { id: 'audit', label: uz.nav.more, icon: Shield },
  ];
}

export const ADMIN_SIDEBAR_ITEMS: { id: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: uz.nav.overview, icon: Home },
  { id: 'structure', label: uz.nav.structure, icon: BookOpen },
  { id: 'teaching', label: 'Biriktiruvlar', icon: Users },
  { id: 'users', label: uz.nav.users, icon: Users },
  { id: 'timetable', label: uz.nav.timetable, icon: Calendar },
  { id: 'import', label: 'CSV Import', icon: ClipboardList },
  { id: 'announcements', label: uz.nav.announcements, icon: Bell },
  { id: 'teachercodes', label: 'O‘qituvchi kodlari', icon: KeyRound },
  { id: 'reports', label: uz.nav.reports, icon: ClipboardList },
  { id: 'audit', label: uz.nav.audit, icon: Shield },
];

/**
 * Signature UniverX Floating Bottom Navigation Dock.
 * Matches the reference design: soft curved floating white/dark bar with a subtle
 * centered notch, elevated circular purple-indigo graduation-cap button, and
 * rounded gradient active tile for the selected tab.
 */
export function FloatingBottomNav({
  items,
  activeId,
  onSelect,
}: {
  items: NavItem[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  const [pulseId, setPulseId] = useState<string | null>(null);

  useEffect(() => {
    setPulseId(activeId);
    const t = window.setTimeout(() => setPulseId(null), 240);
    return () => window.clearTimeout(t);
  }, [activeId]);

  const handlePress = (id: string) => {
    if (id !== activeId && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore unsupported haptic feedback
      }
    }
    onSelect(id);
  };

  return (
    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none px-3 pb-safe">
      <nav
        aria-label="Asosiy navigatsiya"
        className="pointer-events-auto relative mx-auto max-w-[460px] mt-5"
      >
        {/* Subtle soft lavender dock surface with upward wave hump */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-[28px] bg-white/95 dark:bg-[#111A2E]/95 backdrop-blur-xl border border-[#E2E8F0]/90 dark:border-indigo-900/40 shadow-[0_14px_38px_-10px_rgba(99,102,241,0.24)]"
        />

        <div className="relative grid grid-cols-5 items-end px-2 py-2 gap-1">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;
            const showBadge = typeof item.badge === 'number' && item.badge > 0;

            if (item.isCenter) {
              return (
                <div key={item.id} className="relative flex flex-col items-center justify-end h-[56px]">
                  <button
                    type="button"
                    onClick={() => handlePress(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={item.label}
                    className={`absolute -top-7 w-[60px] h-[60px] rounded-full bg-gradient-to-br from-[#6366F1] via-[#7C3AED] to-[#A855F7] text-white flex items-center justify-center ring-[5px] ring-white dark:ring-[#111A2E] shadow-[0_12px_28px_-6px_rgba(124,58,237,0.62)] transition-transform duration-200 cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                      isActive ? 'scale-105' : 'hover:scale-105'
                    } ${pulseId === item.id ? 'scale-110' : ''}`}
                  >
                    <Icon className="w-[26px] h-[26px]" />
                    {showBadge && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[19px] h-[19px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums ring-2 ring-white dark:ring-[#111A2E]">
                        {item.badge! > 9 ? '9+' : item.badge}
                      </span>
                    )}
                  </button>
                  <span
                    className={`text-[10px] leading-none tracking-tight whitespace-nowrap truncate max-w-full mt-auto pt-1 ${
                      isActive
                        ? 'font-bold text-[#6366F1] dark:text-indigo-300'
                        : 'font-medium text-[#64748B] dark:text-slate-400'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePress(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={item.label}
                className={`relative z-10 flex flex-col items-center justify-center min-h-[56px] px-1 py-1.5 rounded-[18px] transition-all duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] ${
                  isActive
                    ? 'bg-gradient-to-br from-[#6366F1] to-[#8B5CF6] text-white shadow-[0_8px_20px_-6px_rgba(99,102,241,0.65)]'
                    : 'text-[#475569] dark:text-slate-400 hover:bg-[#F1F5F9]/80 dark:hover:bg-slate-800/50'
                }`}
              >
                <span
                  className={`relative flex items-center justify-center transition-transform duration-200 ${
                    isActive ? '-translate-y-0.5' : ''
                  } ${pulseId === item.id ? 'scale-110' : ''}`}
                >
                  <Icon className="w-[20px] h-[20px]" />
                  {showBadge && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center leading-none tabular-nums ${
                        isActive ? 'bg-white text-[#6366F1]' : 'bg-[#EF4444] text-white'
                      }`}
                    >
                      {item.badge! > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </span>
                <span
                  className={`mt-1 text-[10px] leading-none tracking-tight whitespace-nowrap truncate max-w-full ${
                    isActive ? 'font-semibold text-white' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
