import React, { useState } from 'react';
import { Bell, LogOut, Monitor, Moon, Save, Shield, Sun } from 'lucide-react';
import { useApp } from '../AppContext';
import { useTheme } from '../../lib/theme';
import { NotificationPrefs, ThemeMode } from '../../types/univerx';
import { Avatar, inputClass, labelClass, PageHeader } from '../ui/Primitives';

const ROLE_LABELS: Record<string, string> = {
  student: 'Talaba',
  teacher: 'O‘qituvchi',
  admin: 'Admin',
  platform_admin: 'Platforma admini',
};

export function ProfileSettingsView() {
  const {
    profile,
    privateData,
    university,
    faculties,
    groups,
    isActualAdmin,
    workspaceRole,
    setWorkspaceRole,
    updateOwnProfile,
    updatePrivatePrefs,
    handleSignOut,
    showToast,
  } = useApp();
  const { theme, setTheme } = useTheme();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [groupId, setGroupId] = useState(profile?.groupId || '');
  const [facultyId, setFacultyId] = useState(profile?.facultyId || '');
  const [phone, setPhone] = useState(privateData?.phone || '');
  const [saving, setSaving] = useState(false);

  const prefs: NotificationPrefs = privateData?.notificationPrefs || {
    assignments: true,
    timetableChanges: true,
    messages: true,
    announcements: true,
    consultations: true,
    quietHours: false,
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSaving(true);
    try {
      const grp = groups.find((g) => g.id === groupId);
      await updateOwnProfile({
        displayName: displayName.trim().slice(0, 120),
        facultyId: facultyId || '',
        groupId: groupId || '',
        groupName: grp?.name || '',
      });
      await updatePrivatePrefs({ phone: phone.trim().slice(0, 32) });
      showToast('Profil sozlamalari saqlandi');
    } catch {
      showToast('O‘zgarishlarni saqlab bo‘lmadi', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleThemeChange = async (mode: ThemeMode) => {
    setTheme(mode);
    await updatePrivatePrefs({ theme: mode });
  };

  const togglePref = async (key: keyof NotificationPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    await updatePrivatePrefs({ notificationPrefs: next });
    showToast('Bildirishnoma sozlamasi yangilandi', 'info');
  };

  return (
    <div className="space-y-6 animate-ux-enter max-w-3xl">
      <PageHeader
        title="Profil va sozlamalar"
        subtitle="Akademik profil, ko‘rinish mavzusi va bildirishnomalarni boshqaring."
      />

      {/* Profil kartasi */}
      <section className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={profile?.displayName || 'Foydalanuvchi'} photoURL={profile?.photoURL} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-white truncate">
              {profile?.displayName}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
              {privateData?.email || 'Tasdiqlangan hisob'} ·{' '}
              <span className="font-semibold text-[#4F46E5] dark:text-[#818CF8]">
                {ROLE_LABELS[profile?.role || ''] || profile?.role}
              </span>
              {university ? ` · ${university.shortName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#334155] text-xs font-semibold text-[#DC2626] dark:text-[#F87171] hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer whitespace-nowrap min-h-[42px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Chiqish
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#E2E8F0] dark:border-[#334155]">
          <div>
            <label className={labelClass}>F.I.Sh.</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Telefon (maxfiy)</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998 90 123 45 67"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Fakultet</label>
            <select
              value={facultyId}
              onChange={(e) => setFacultyId(e.target.value)}
              className={inputClass}
            >
              <option value="">Fakultetni tanlang</option>
              {faculties.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Akademik guruh</label>
            <select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className={inputClass}
            >
              <option value="">Guruhni tanlang</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>{g.name} ({g.courseYear}-kurs)</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer min-h-[44px]"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saqlanmoqda...' : 'Profilni saqlash'}
            </button>
          </div>
        </form>
      </section>

      {/* Ko'rinish mavzusi */}
      <section className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 space-y-4">
        <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-white">
          Ko‘rinish mavzusi
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {([
            { id: 'light', label: 'Yorug‘', icon: Sun },
            { id: 'dark', label: 'Qorong‘i', icon: Moon },
            { id: 'system', label: 'Tizim', icon: Monitor },
          ] as const).map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleThemeChange(opt.id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-2 py-3 px-3 rounded-xl border text-sm font-medium transition-all cursor-pointer min-h-[48px] ${
                  active
                    ? 'border-[#4F46E5] bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#818CF8]'
                    : 'border-[#E2E8F0] dark:border-[#334155] text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F8FAFC] dark:hover:bg-slate-800/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bildirishnomalar */}
      <section className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
          <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-white">
            Bildirishnoma sozlamalari
          </h3>
        </div>
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#334155]">
          {([
            { key: 'assignments', label: 'Yangi topshiriq va muddatlar', desc: 'Muddat yaqinlashganda eslatma olish' },
            { key: 'timetableChanges', label: 'Jadval o‘zgarishlari', desc: 'Xona almashishi va ko‘chirilgan darslar' },
            { key: 'messages', label: 'Shaxsiy va guruh xabarlari', desc: 'O‘qituvchi javoblari va muhokamalar' },
            { key: 'announcements', label: 'Universitet e’lonlari', desc: 'Muhim fakultet va kampus xabarlari' },
            { key: 'consultations', label: 'Konsultatsiya tasdiqlari', desc: 'Eslatmalar va bekor qilishlar' },
            { key: 'quietHours', label: 'Sokin soatlar (22:00 – 07:00)', desc: 'Tunda shoshilinch bo‘lmagan bildirishnomalarni to‘xtatish' },
          ] as const).map((item) => (
            <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#0F172A] dark:text-white">{item.label}</p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{item.desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs[item.key]}
                aria-label={item.label}
                onClick={() => togglePref(item.key)}
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                  prefs[item.key] ? 'bg-[#4F46E5]' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    prefs[item.key] ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Admin portal almashtirgichi */}
      {isActualAdmin && (
        <section className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#7E22CE] dark:text-[#C084FC]" />
            <h3 className="font-display font-semibold text-base text-[#0F172A] dark:text-white">
              Administrator ishchi oynasi
            </h3>
          </div>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Tasdiqlangan administrator sifatida Talaba, O‘qituvchi va Admin interfeyslarini tekshirish uchun almashtirishingiz mumkin.
          </p>
          <div className="grid grid-cols-3 gap-2 pt-1">
            {(['admin', 'teacher', 'student'] as const).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={workspaceRole === r}
                onClick={() => setWorkspaceRole(r)}
                className={`py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer min-h-[42px] ${
                  workspaceRole === r
                    ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                    : 'border-[#E2E8F0] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-slate-800'
                }`}
              >
                {ROLE_LABELS[r]}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
