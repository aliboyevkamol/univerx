import { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { Search, ShieldAlert, UserCheck, Users } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { useApp } from '../AppContext';
import {
  AccountStatus,
  hasAdminAccess,
  isPlatformAdminRole,
  ROLE_LABELS,
  UserProfile,
  UserRole,
} from '../../types/univerx';
import { Avatar, EmptyState, PageHeader } from '../ui/Primitives';

const ASSIGNABLE_ROLES: UserRole[] = [
  'student',
  'teacher',
  'university_owner',
  'university_admin',
  'faculty_admin',
  'department_admin',
  'read_only_admin',
  'platform_admin',
];

export function AdminUsers() {
  const { profile, canAdminWrite, groups, directoryUsers, refreshData, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'pending' | 'student' | 'teacher' | 'admins'>('all');

  const isPlatform = isPlatformAdminRole(profile?.role) || profile?.role === 'admin';

  const handleRoleChange = async (target: UserProfile, role: UserRole) => {
    if (!profile || !canAdminWrite) return;
    if ((role === 'platform_admin' || role === 'admin') && !isPlatform) {
      showToast('Faqat platforma administratori bu rolni bera oladi.', 'error');
      return;
    }
    try {
      await updateDoc(doc(db, 'users', target.uid), { role, updatedAt: new Date().toISOString() });
      await writeAuditLog(profile, 'user.role_changed', 'user', `${target.displayName} roli: ${target.role} -> ${role}`, target.uid);
      showToast('Foydalanuvchi roli yangilandi');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const handleGroupChange = async (target: UserProfile, groupId: string) => {
    if (!profile || !canAdminWrite) return;
    const grp = groups.find((g) => g.id === groupId);
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        groupId: grp?.id || '',
        groupName: grp?.name || '',
        facultyId: grp?.facultyId || target.facultyId || '',
        updatedAt: new Date().toISOString(),
      });
      await writeAuditLog(
        profile,
        'user.group_assigned',
        'user',
        `${target.displayName} guruhi -> ${grp?.name || 'biriktirilmagan'}`,
        target.uid
      );
      showToast('Talaba guruhi yangilandi');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const handleApprovePending = async (target: UserProfile) => {
    if (!profile || !canAdminWrite) return;
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        status: 'active',
        updatedAt: new Date().toISOString(),
      });
      await writeAuditLog(profile, 'user.approved', 'user', `${target.displayName} tasdiqlandi (pending -> active)`, target.uid);
      showToast('Foydalanuvchi tasdiqlandi');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const handleToggleVerifiedTeacher = async (target: UserProfile) => {
    if (!profile || !canAdminWrite || target.role === 'teacher') return;
    const current = Array.isArray(target.verifiedRoles) ? target.verifiedRoles : [];
    const hasTeacher = current.includes('teacher');
    const next = hasTeacher ? current.filter((r) => r !== 'teacher') : [...current, 'teacher'];
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        verifiedRoles: next,
        updatedAt: new Date().toISOString(),
      });
      await writeAuditLog(
        profile,
        'user.verified_roles_changed',
        'user',
        `${target.displayName} o‘qituvchi vakolati: ${hasTeacher ? 'olib tashlandi' : 'berildi'}`,
        target.uid
      );
      showToast(hasTeacher ? 'O‘qituvchi vakolati olib tashlandi' : 'O‘qituvchi vakolati biriktirildi');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const handleStatusToggle = async (target: UserProfile) => {
    if (!profile || !canAdminWrite) return;
    if (target.uid === profile.uid) {
      showToast('O‘z faol administrator hisobingizni bloklay olmaysiz.', 'info');
      return;
    }
    const nextStatus: AccountStatus = target.status === 'suspended' ? 'active' : 'suspended';
    try {
      await updateDoc(doc(db, 'users', target.uid), { status: nextStatus, updatedAt: new Date().toISOString() });
      await writeAuditLog(profile, 'user.status_changed', 'user', `${target.displayName} holati: ${target.status} -> ${nextStatus}`, target.uid);
      showToast(nextStatus === 'active' ? 'Hisob faollashtirildi' : 'Hisob vaqtincha bloklandi');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const statusLabel = (status: AccountStatus) => {
    if (status === 'active') return 'Faol';
    if (status === 'suspended') return 'Bloklangan';
    return 'Kutilmoqda';
  };

  const pendingCount = directoryUsers.filter((u) => u.status === 'pending' || u.status === 'registered').length;

  const filtered = directoryUsers
    .filter((u) => {
      if (roleFilter === 'all') return true;
      if (roleFilter === 'pending') return u.status === 'pending' || u.status === 'registered';
      if (roleFilter === 'admins') return hasAdminAccess(u.role);
      if (roleFilter === 'teacher') return u.role === 'teacher' || (u.verifiedRoles || []).includes('teacher');
      return u.role === roleFilter;
    })
    .filter((u) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        (u.groupName || '').toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        (ROLE_LABELS[u.role] || '').toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Foydalanuvchilar va rollar"
        subtitle="8 darajali RBAC rollari va talaba guruhlarini faqat vakolatli administrator boshqaradi."
      />

      {/* Qidiruv va rol filtri */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ism, guruh, kafedra yoki rol bo‘yicha..."
            aria-label="Foydalanuvchi qidirish"
            className="w-full h-10 pl-9 pr-3 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs text-[#0F172A] dark:text-white"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/80 overflow-x-auto max-w-full no-scrollbar">
          {([
            { id: 'all', label: 'Barchasi' },
            { id: 'pending', label: `Kutilmoqda (${pendingCount})` },
            { id: 'student', label: 'Talabalar' },
            { id: 'teacher', label: 'O‘qituvchilar' },
            { id: 'admins', label: 'Adminlar' },
          ] as const).map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={roleFilter === f.id}
              onClick={() => setRoleFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[34px] ${
                roleFilter === f.id
                  ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Foydalanuvchilar topilmadi"
          description="Qidiruv yoki rol filtrini o‘zgartirib ko‘ring."
        />
      ) : (
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] overflow-hidden overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#334155] text-xs text-[#64748B] dark:text-[#94A3B8]">
                <th className="py-3.5 px-5 font-medium">Foydalanuvchi</th>
                <th className="py-3.5 px-4 font-medium">Guruh</th>
                <th className="py-3.5 px-4 font-medium">Holat</th>
                <th className="py-3.5 px-4 font-medium">Rol</th>
                <th className="py-3.5 px-5 font-medium text-right">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#334155] text-sm">
              {filtered.map((u) => (
                <tr key={u.uid} className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.displayName} photoURL={u.photoURL} size="sm" />
                      <span className="font-medium text-[#0F172A] dark:text-white">{u.displayName}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    {u.role === 'student' && canAdminWrite ? (
                      <select
                        aria-label={`${u.displayName} guruhi`}
                        value={u.groupId || ''}
                        onChange={(e) => handleGroupChange(u, e.target.value)}
                        className="h-9 px-2 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-xs text-[#0F172A] dark:text-white"
                      >
                        <option value="">Biriktirilmagan</option>
                        {groups.map((g) => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-[#64748B] dark:text-[#94A3B8]">{u.groupName || u.department || '—'}</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        u.status === 'active'
                          ? 'text-[#22C55E]'
                          : u.status === 'suspended'
                          ? 'text-[#EF4444]'
                          : 'text-[#F59E0B]'
                      }`}
                    >
                      {u.status === 'active' ? <UserCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                      {statusLabel(u.status)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      aria-label={`${u.displayName} roli`}
                      disabled={!canAdminWrite}
                      value={u.role}
                      onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                      className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-xs font-medium text-[#0F172A] dark:text-white disabled:opacity-60"
                    >
                      {ASSIGNABLE_ROLES.map((r) => (
                        <option key={r} value={r} disabled={r === 'platform_admin' && !isPlatform}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                      {u.role === 'admin' && <option value="admin">{ROLE_LABELS.admin}</option>}
                    </select>
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-2">
                    {canAdminWrite && (u.status === 'pending' || u.status === 'registered') && (
                      <button
                        type="button"
                        onClick={() => handleApprovePending(u)}
                        className="text-xs font-semibold text-[#22C55E] hover:underline cursor-pointer min-h-[36px] px-2"
                      >
                        Tasdiqlash
                      </button>
                    )}
                    {canAdminWrite && hasAdminAccess(u.role) && u.role !== 'read_only_admin' && (
                      <button
                        type="button"
                        onClick={() => handleToggleVerifiedTeacher(u)}
                        className="text-xs font-semibold text-[#6366F1] hover:underline cursor-pointer min-h-[36px] px-2"
                      >
                        {(u.verifiedRoles || []).includes('teacher') ? 'O‘qituvchilikdan olish' : '+ O‘qituvchi'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!canAdminWrite || u.uid === profile?.uid}
                      onClick={() => handleStatusToggle(u)}
                      className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-40 cursor-pointer min-h-[36px] px-2"
                    >
                      {u.status === 'suspended' ? 'Faollashtirish' : 'Bloklash'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
