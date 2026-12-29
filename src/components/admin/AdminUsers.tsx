import { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { Search, ShieldAlert, UserCheck, Users } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import { useApp } from '../AppContext';
import { AccountStatus, UserProfile, UserRole } from '../../types/univerx';
import { Avatar, EmptyState, PageHeader } from '../ui/Primitives';

export function AdminUsers() {
  const { profile, directoryUsers, refreshData, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');

  const handleRoleChange = async (target: UserProfile, role: UserRole) => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, 'users', target.uid), { role, updatedAt: new Date().toISOString() });
      await writeAuditLog(profile, 'user.role_changed', 'user', `${target.displayName} roli: ${target.role} -> ${role}`, target.uid);
      showToast('Foydalanuvchi roli yangilandi');
      await refreshData();
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const handleStatusToggle = async (target: UserProfile) => {
    if (!profile || target.uid === profile.uid) {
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

  const filtered = directoryUsers
    .filter((u) => roleFilter === 'all' || u.role === roleFilter)
    .filter((u) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        (u.groupName || '').toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q)
      );
    });

  return (
    <div className="space-y-6 animate-ux-enter">
      <PageHeader
        title="Foydalanuvchilar va rollar"
        subtitle="O‘qituvchi yoki administrator rollarini tasdiqlang va hisob holatini boshqaring. Barcha o‘zgarishlar jurnalga yoziladi."
      />

      {/* Qidiruv va rol filtri */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ism, guruh yoki kafedra bo‘yicha qidirish..."
            aria-label="Foydalanuvchi qidirish"
            className="w-full h-10 pl-9 pr-3 rounded-[10px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] text-xs text-[#0F172A] dark:text-white"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F5F9] dark:bg-slate-800/80 overflow-x-auto max-w-full no-scrollbar">
          {([
            { id: 'all', label: 'Barchasi' },
            { id: 'student', label: 'Talabalar' },
            { id: 'teacher', label: 'O‘qituvchilar' },
            { id: 'admin', label: 'Adminlar' },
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
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] dark:border-[#334155] text-xs text-[#64748B] dark:text-[#94A3B8]">
                <th className="py-3.5 px-5 font-medium">Foydalanuvchi</th>
                <th className="py-3.5 px-4 font-medium">Guruh / Kafedra</th>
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
                  <td className="py-3.5 px-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {u.groupName || u.department || '—'}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        u.status === 'active'
                          ? 'text-[#16A34A] dark:text-[#4ADE80]'
                          : u.status === 'suspended'
                          ? 'text-[#DC2626] dark:text-[#F87171]'
                          : 'text-[#D97706] dark:text-[#FBBF24]'
                      }`}
                    >
                      {u.status === 'active' ? <UserCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                      {statusLabel(u.status)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      aria-label={`${u.displayName} roli`}
                      value={u.role}
                      onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                      className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-xs font-medium text-[#0F172A] dark:text-white"
                    >
                      <option value="student">Talaba</option>
                      <option value="teacher">O‘qituvchi</option>
                      <option value="admin">Universitet admini</option>
                      <option value="platform_admin">Platforma admini</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      type="button"
                      disabled={u.uid === profile?.uid}
                      onClick={() => handleStatusToggle(u)}
                      className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#DC2626] dark:hover:text-[#F87171] disabled:opacity-40 cursor-pointer min-h-[36px] px-2"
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
