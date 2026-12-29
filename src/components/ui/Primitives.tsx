import React, { ReactNode, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileWarning,
  Inbox,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { SubmissionStatus, SUBMISSION_STATUS_META } from '../../types/univerx';

export const inputClass =
  'w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#6366F1] dark:focus:ring-[#818CF8] focus:border-transparent transition-colors';

export const textareaClass =
  'w-full p-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#6366F1] dark:focus:ring-[#818CF8] focus:border-transparent transition-colors';

export const labelClass =
  'block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5';

export function PrimaryButton({
  children,
  className = '',
  gradient = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { gradient?: boolean }) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[12px] text-white text-sm font-semibold transition-all duration-150 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap min-h-[44px] ${
        gradient
          ? 'ux-brand-gradient ux-brand-shadow hover:opacity-95'
          : 'bg-[#6366F1] hover:bg-[#4F46E5] shadow-sm'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-sm font-medium text-[#0F172A] dark:text-slate-100 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/80 transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap min-h-[44px] ${className}`}
    >
      {children}
    </button>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-[17px] font-semibold text-[#0F172A] dark:text-white tracking-tight">
        {title}
      </h2>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="text-[13px] font-semibold text-[#6366F1] dark:text-[#818CF8] hover:underline transition-colors cursor-pointer whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function NotificationButton({
  count,
  onClick,
}: {
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={count > 0 ? `Bildirishnomalar (${count} ta o‘qilmagan)` : 'Bildirishnomalar'}
      className="relative w-10 h-10 rounded-full bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-[#0F172A] dark:text-slate-200 hover:border-[#6366F1]/50 transition-colors cursor-pointer shrink-0"
    >
      <Bell className="w-[18px] h-[18px]" />
      {count > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  );
}

export function UniversityInfoCard({
  universityName,
  facultyName,
  groupName,
  courseYear,
  semester,
  academicYear,
  city,
}: {
  universityName: string;
  facultyName?: string;
  groupName?: string;
  courseYear?: number;
  semester?: string;
  academicYear?: string;
  city?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="w-full text-left p-5 flex items-start justify-between gap-4 cursor-pointer hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40 transition-colors"
        aria-expanded={expanded}
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-[12px] bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#6366F1] dark:text-indigo-300 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#6366F1] dark:text-[#818CF8]">
              {semester || 'Faol semestr'}
              {academicYear ? ` · ${academicYear}` : ''}
            </p>
            <h2 className="font-display font-semibold text-base text-[#0F172A] dark:text-white leading-snug mt-0.5 truncate">
              {universityName}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 truncate">
              {[
                facultyName,
                courseYear ? `${courseYear}-kurs` : null,
                groupName,
              ]
                .filter(Boolean)
                .join(' · ') || 'Profil bo‘limida fakultet va guruhingizni kiriting'}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#64748B] dark:text-slate-400 shrink-0 mt-1 transition-transform duration-200 ${
            expanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {expanded && (
        <div className="px-5 pb-4 pt-3 border-t border-[#E2E8F0] dark:border-[#334155] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#F8FAFC] dark:bg-[#0F172A]/60">
          <div>
            <p className="text-[#64748B] dark:text-slate-400">Fakultet</p>
            <p className="font-semibold text-[#0F172A] dark:text-white mt-0.5 truncate">{facultyName || '—'}</p>
          </div>
          <div>
            <p className="text-[#64748B] dark:text-slate-400">Guruh</p>
            <p className="font-semibold text-[#0F172A] dark:text-white mt-0.5">{groupName || '—'}</p>
          </div>
          <div>
            <p className="text-[#64748B] dark:text-slate-400">Kurs</p>
            <p className="font-semibold text-[#0F172A] dark:text-white mt-0.5 tabular-nums">{courseYear ? `${courseYear}-kurs` : '—'}</p>
          </div>
          <div>
            <p className="text-[#64748B] dark:text-slate-400">Shahar</p>
            <p className="font-semibold text-[#0F172A] dark:text-white mt-0.5 truncate">{city || 'Asosiy kampus'}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function QuickActionCard({
  icon: Icon,
  label,
  subtitle,
  tone = 'indigo',
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  subtitle?: string;
  tone?: 'indigo' | 'purple' | 'blue' | 'navy';
  onClick: () => void;
}) {
  const toneCls = {
    indigo: 'bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#6366F1] dark:text-indigo-300',
    purple: 'bg-[#FAF5FF] dark:bg-purple-500/20 text-[#7E22CE] dark:text-purple-300',
    blue: 'bg-[#DBEAFE] dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-300',
    navy: 'bg-[#F1F5F9] dark:bg-slate-800 text-[#0F172A] dark:text-slate-200',
  }[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 hover:border-[#6366F1]/50 active:scale-[0.98] transition-all duration-150 cursor-pointer flex flex-col gap-3 min-h-[104px]"
    >
      <div className={`w-10 h-10 rounded-[11px] flex items-center justify-center transition-transform duration-150 group-hover:scale-105 ${toneCls}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="font-display font-semibold text-sm text-[#0F172A] dark:text-white leading-tight">
          {label}
        </p>
        {subtitle && (
          <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 truncate">
            {subtitle}
          </p>
        )}
      </div>
    </button>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E2E8F0] dark:border-[#334155]">
      <div className="min-w-0">
        <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-[#0F172A] dark:text-white leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-[13px] sm:text-sm text-[#475569] dark:text-slate-400 leading-relaxed max-w-2xl">
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true" aria-label="Yuklanmoqda">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-5 space-y-3"
        >
          <div className="ux-skeleton h-3.5 w-24 rounded-md" />
          <div className="ux-skeleton h-5 w-3/4 rounded-md" />
          <div className="ux-skeleton h-3.5 w-full rounded-md" />
          <div className="ux-skeleton h-3.5 w-2/3 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div
      className="divide-y divide-[#E2E8F0] dark:divide-[#334155] rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden"
      aria-busy="true"
      aria-label="Yuklanmoqda"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="p-4 flex items-center gap-4">
          <div className="ux-skeleton w-10 h-10 rounded-[11px] shrink-0" />
          <div className="flex-1 space-y-2 min-w-0">
            <div className="ux-skeleton h-4 w-2/5 rounded-md" />
            <div className="ux-skeleton h-3 w-3/5 rounded-md" />
          </div>
          <div className="ux-skeleton h-4 w-16 rounded-md shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function TimetableSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Jadval yuklanmoqda">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="flex gap-4 p-4 rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155]"
        >
          <div className="w-16 shrink-0 space-y-2">
            <div className="ux-skeleton h-4 w-12 rounded-md" />
            <div className="ux-skeleton h-3 w-10 rounded-md" />
          </div>
          <div className="flex-1 space-y-2">
            <div className="ux-skeleton h-5 w-1/2 rounded-md" />
            <div className="ux-skeleton h-3.5 w-3/4 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-dashed border-[#CBD5E1] dark:border-[#334155]">
      <div className="w-12 h-12 rounded-[14px] bg-[#EEF2FF] dark:bg-indigo-500/20 flex items-center justify-center text-[#6366F1] dark:text-indigo-300 mb-3.5">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-white">
        {title}
      </h3>
      <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400 max-w-sm leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <PrimaryButton onClick={onAction} className="mt-5">
          {actionLabel}
        </PrimaryButton>
      )}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[14px] border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 p-4 text-sm text-[#B91C1C] dark:text-red-300"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#EF4444]" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#FFFFFF] dark:bg-[#0F172A] border border-red-200 dark:border-red-800 text-[#B91C1C] dark:text-red-300 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950 transition-colors shrink-0 whitespace-nowrap cursor-pointer min-h-[38px]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Qayta urinish
        </button>
      )}
    </div>
  );
}

export function StatusLabel({ status }: { status: SubmissionStatus }) {
  const meta = SUBMISSION_STATUS_META[status];
  const Icon =
    status === 'accepted'
      ? CheckCircle2
      : status === 'rejected'
      ? XCircle
      : status === 'revision_requested'
      ? RotateCcw
      : status === 'submitted' || status === 'under_review'
      ? FileWarning
      : Clock;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${meta.textClass}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {meta.label}
    </span>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0F172A]/55 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-ux-scale w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-t-[24px] sm:rounded-[20px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] shadow-2xl`}
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#CBD5E1] dark:bg-slate-600 mx-auto mt-2.5" aria-hidden="true" />
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-5 sm:px-6 py-4 bg-[#FFFFFF]/95 dark:bg-[#1E293B]/95 backdrop-blur border-b border-[#E2E8F0] dark:border-[#334155]">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Oynani yopish"
            className="w-10 h-10 rounded-[12px] flex items-center justify-center text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = 'Tasdiqlash',
  cancelLabel = 'Bekor qilish',
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel} maxWidth="max-w-sm">
      <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">{description}</p>
      <div className="flex justify-end gap-2 mt-6">
        <SecondaryButton onClick={onCancel} disabled={busy}>{cancelLabel}</SecondaryButton>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className={`px-4 py-2.5 rounded-[12px] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 min-h-[44px] ${
            destructive ? 'bg-[#EF4444] hover:bg-red-600' : 'bg-[#6366F1] hover:bg-[#4F46E5]'
          }`}
        >
          {busy ? 'Bajarilmoqda...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function LoadingOverlay({ visible, label = 'O‘zgarishlar saqlanmoqda...' }: { visible: boolean; label?: string }) {
  if (!visible) return null;
  return (
    <div className="fixed inset-0 z-[70] bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-4" role="status" aria-live="polite">
      <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] px-6 py-5 shadow-2xl flex items-center gap-3.5">
        <span className="w-5 h-5 rounded-full border-2 border-[#6366F1]/25 border-t-[#6366F1] dark:border-t-[#818CF8] animate-spin" />
        <span className="text-sm font-medium text-[#0F172A] dark:text-white">{label}</span>
      </div>
    </div>
  );
}

export function Toast({
  message,
  tone = 'success',
  onClose,
}: {
  message: string | null;
  tone?: 'success' | 'error' | 'info';
  onClose: () => void;
}) {
  if (!message) return null;
  const toneClass =
    tone === 'error'
      ? 'border-red-200 dark:border-red-900 bg-[#FFFFFF] dark:bg-[#1E293B] text-[#EF4444]'
      : tone === 'info'
      ? 'border-blue-200 dark:border-blue-900 bg-[#FFFFFF] dark:bg-[#1E293B] text-[#3B82F6]'
      : 'border-emerald-200 dark:border-emerald-900 bg-[#FFFFFF] dark:bg-[#1E293B] text-[#188841]';

  return (
    <div className="fixed top-4 right-4 z-[60] animate-ux-enter max-w-sm" role="status" aria-live="polite">
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-[14px] border shadow-lg text-sm font-medium ${toneClass}`}
      >
        <span className="text-[#0F172A] dark:text-slate-100 leading-snug">{message}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Xabarni yopish"
          className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function Avatar({
  name,
  photoURL,
  size = 'md',
}: {
  name: string;
  photoURL?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims = {
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-14 h-14 text-lg',
  }[size];
  const initials = (name || 'UX')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('');

  if (photoURL) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${dims} rounded-[12px] object-cover shrink-0 border border-[#E2E8F0] dark:border-[#334155]`}
      />
    );
  }
  return (
    <div
      className={`${dims} rounded-[12px] shrink-0 flex items-center justify-center font-display font-bold bg-[#6366F1] text-white shadow-sm`}
    >
      {initials}
    </div>
  );
}
