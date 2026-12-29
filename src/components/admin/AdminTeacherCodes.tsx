import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Check, Copy, KeyRound, Plus, ShieldCheck, XCircle } from 'lucide-react';
import { db, getFriendlyError } from '../../lib/firebase';
import { writeAuditLog } from '../../lib/dataService';
import {
  computeFallbackCodeLookupHash,
  generateSalt,
  generateSecureSixDigitCode,
  hashTeacherCode,
} from '../../lib/security';
import {
  canWriteAdmin,
  formatShortDate,
  TeacherInvitation,
} from '../../types/univerx';
import { useApp } from '../AppContext';
import { EmptyState, Modal } from '../ui/Primitives';

/**
 * Hardened Teacher Invitation Code Management.
 * - Zero localStorage persistence.
 * - Uses CSPRNG (`crypto.getRandomValues`) to generate 6-digit codes.
 * - Shows the plaintext code ONCE immediately upon creation.
 * - Stores ONLY the salted SHA-256 hash (`codeHash`) + metadata in Firestore `teacherInvitations`.
 * - Verification/consumption happens ONLY in the standalone Cloud Function (`functions/src/index.ts`).
 */
export function AdminTeacherCodes() {
  const { profile, firebaseUser, faculties, departments, showToast } = useApp();
  const canWrite = canWriteAdmin(profile?.role);

  const [invitations, setInvitations] = useState<TeacherInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [facultyId, setFacultyId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [departmentLabel, setDepartmentLabel] = useState('');
  const [invitedEmail, setInvitedEmail] = useState('');
  const [unassignedApproved, setUnassignedApproved] = useState(false);
  const [note, setNote] = useState('');
  const [ttlHours, setTtlHours] = useState(72);
  const [submitting, setSubmitting] = useState(false);

  // One-time plaintext reveal right after creation (cleared when closed)
  const [oneTimeCode, setOneTimeCode] = useState<{
    code: string;
    departmentLabel: string;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadInvitations = async () => {
    if (!profile?.universityId) return;
    setLoading(true);
    setLoadError(null);
    try {
      const q = query(
        collection(db, 'teacherInvitations'),
        where('universityId', '==', profile.universityId),
        limit(100)
      );
      const snap = await getDocs(q);
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherInvitation, 'id'>) }))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setInvitations(list);
    } catch (err) {
      setLoadError(getFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInvitations();
  }, [profile?.universityId]);

  const createEndpoint = (import.meta.env.VITE_TEACHER_INVITE_CREATE_ENDPOINT || '').trim();

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !canWrite) return;
    const cleanEmail = invitedEmail.trim().toLowerCase();
    if (!cleanEmail && !unassignedApproved) {
      showToast('O‘qituvchi email manzilini kiriting yoki biriktirilmagan taklif siyosatini tasdiqlang.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const selectedDept = departments.find((d) => d.id === departmentId);
      const selectedFac = faculties.find((f) => f.id === facultyId);
      const label =
        departmentLabel.trim() ||
        selectedDept?.name ||
        selectedFac?.name ||
        'Umumiy kafedra';

      // Preferred path: Server Cloud Function creates keyed HMAC lookup hash and returns code once
      if (createEndpoint && firebaseUser) {
        const idToken = await firebaseUser.getIdToken(true);
        const res = await fetch(createEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            universityId: profile.universityId,
            facultyId: facultyId || selectedDept?.facultyId || '',
            departmentId: departmentId || '',
            departmentLabel: label.slice(0, 120),
            invitedEmail: cleanEmail,
            unassignedApproved,
            note: note.trim().slice(0, 180),
            ttlHours: Math.max(1, ttlHours),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          id?: string;
          code?: string;
          expiresAt?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.code) {
          showToast(data.error || 'Serverda taklif kodi yaratib bo‘lmadi.', 'error');
          return;
        }
        await loadInvitations();
        setOneTimeCode({
          code: data.code,
          departmentLabel: label,
          expiresAt: data.expiresAt || new Date(Date.now() + ttlHours * 3600000).toISOString(),
        });
        setCopied(false);
        setModalOpen(false);
        setNote('');
        setInvitedEmail('');
        setUnassignedApproved(false);
        showToast('Kod serverda HMAC bilan yaratildi');
        return;
      }

      // Fallback when Cloud Function create endpoint is not yet deployed:
      // Still NEVER stores plaintext codes or server secrets in client/Firestore.
      const plaintext = generateSecureSixDigitCode();
      const salt = generateSalt(16);
      const codeHash = await hashTeacherCode(plaintext, salt);
      const codeLookupHash = await computeFallbackCodeLookupHash(profile.universityId, plaintext);
      const now = Date.now();
      const createdAt = new Date(now).toISOString();
      const expiresAt = new Date(now + Math.max(1, ttlHours) * 3600 * 1000).toISOString();

      const id = `ti_${now}_${salt.slice(0, 6)}`;
      const record: Omit<TeacherInvitation, 'id'> = {
        universityId: profile.universityId,
        facultyId: facultyId || selectedDept?.facultyId || '',
        departmentId: departmentId || '',
        departmentLabel: label.slice(0, 120),
        invitedEmail: cleanEmail,
        unassignedApproved,
        note: note.trim().slice(0, 180),
        codeLookupHash,
        codeHash,
        salt,
        status: 'active',
        expiresAt,
        maxAttempts: 5,
        attemptCount: 0,
        createdByUid: profile.uid,
        createdByName: profile.displayName,
        createdAt,
      };

      await setDoc(doc(db, 'teacherInvitations', id), record);
      await writeAuditLog(
        profile,
        'teacher_invitation.created',
        'teacherInvitation',
        `Created hashed 6-digit invitation for ${label}${cleanEmail ? ' (email-bound)' : ' (unassigned-approved)'}`,
        id
      ).catch(() => {});

      setInvitations((prev) => [{ id, ...record }, ...prev]);
      setOneTimeCode({ code: plaintext, departmentLabel: label, expiresAt });
      setCopied(false);
      setModalOpen(false);
      setNote('');
      setInvitedEmail('');
      setUnassignedApproved(false);
      showToast('Bir martalik kod yaratildi va xeshlangan holda saqlandi');
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (inv: TeacherInvitation) => {
    if (!profile || !canWrite) return;
    try {
      const revokedAt = new Date().toISOString();
      await updateDoc(doc(db, 'teacherInvitations', inv.id), {
        status: 'revoked',
        revokedAt,
      });
      await writeAuditLog(
        profile,
        'teacher_invitation.revoked',
        'teacherInvitation',
        `Revoked teacher invitation for ${inv.departmentLabel}`,
        inv.id
      ).catch(() => {});
      setInvitations((prev) =>
        prev.map((item) => (item.id === inv.id ? { ...item, status: 'revoked', revokedAt } : item))
      );
      showToast('Taklif kodi bekor qilindi', 'info');
    } catch (err) {
      showToast(getFriendlyError(err), 'error');
    }
  };

  const copyOneTime = async () => {
    if (!oneTimeCode) return;
    try {
      await navigator.clipboard.writeText(oneTimeCode.code);
      setCopied(true);
      showToast('Kod nusxalandi');
    } catch {
      showToast('Nusxalab bo‘lmadi', 'error');
    }
  };

  const statusMeta: Record<string, { label: string; cls: string }> = {
    active: {
      label: 'Faol',
      cls: 'bg-emerald-50 text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300',
    },
    used: {
      label: 'Ishlatilgan',
      cls: 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-500/20 dark:text-blue-300',
    },
    revoked: {
      label: 'Bekor qilingan',
      cls: 'bg-red-50 text-[#B91C1C] dark:bg-red-500/20 dark:text-red-300',
    },
    expired: {
      label: 'Muddati o‘tgan',
      cls: 'bg-amber-50 text-[#B45309] dark:bg-amber-500/20 dark:text-amber-300',
    },
  };

  const endpointConfigured = Boolean(import.meta.env.VITE_TEACHER_VERIFY_ENDPOINT);

  return (
    <div className="space-y-5 animate-ux-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-[#0F172A] dark:text-white">
            O‘qituvchi tasdiqlash kodlari
          </h1>
          <p className="text-[13px] text-[#64748B] dark:text-slate-400 mt-0.5">
            Ochiq kod faqat bir marta ko‘rsatiladi; bazada faqat tuzlangan SHA-256 xesh saqlanadi.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={() => {
              setFacultyId(faculties[0]?.id || '');
              setDepartmentId('');
              setDepartmentLabel(faculties[0]?.name || '');
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[42px]"
          >
            <Plus className="w-4 h-4" />
            Kod yaratish
          </button>
        )}
      </div>

      <div
        className={`rounded-[14px] border p-4 text-xs leading-relaxed flex items-start gap-2.5 ${
          endpointConfigured
            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200'
            : 'bg-indigo-50/70 dark:bg-[#312E81]/30 border-indigo-200 dark:border-indigo-900/60 text-indigo-900 dark:text-indigo-200'
        }`}
      >
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">
            {endpointConfigured
              ? 'Server tekshiruv endpointi ulangan'
              : 'Avtomatik tekshiruv serveri hali sozlanmagan'}
          </p>
          <p className="mt-0.5">
            {endpointConfigured
              ? 'O‘qituvchilar kiritgan 6 xonali kod server tomonida atomik tranzaksiya bilan tekshiriladi va bir martalik tarzda iste’mol qilinadi.'
              : 'Kodlar xavfsiz SHA-256 xesh ko‘rinishida Firestore `teacherInvitations` kolleksiyasiga yoziladi va brauzer xotirasida (localStorage) saqlanmaydi. Kodni o‘qituvchi ilovasidan avtomatik tekshirish uchun `functions/src/index.ts` Cloud Function joylashtirilishi va `VITE_TEACHER_VERIFY_ENDPOINT` kiritilishi kerak. Hozirda rol berishni “Foydalanuvchilar” bo‘limidan amalga oshirishingiz mumkin.'}
          </p>
        </div>
      </div>

      {loadError && (
        <div className="rounded-[12px] border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/40 p-3.5 text-sm text-[#EF4444]">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {[1, 2].map((i) => (
            <div key={i} className="h-28 rounded-[16px] ux-skeleton" />
          ))}
        </div>
      ) : invitations.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="Hozircha taklif kodlari yo‘q"
          description="Yangi o‘qituvchi uchun bir martalik xeshlangan 6 xonali tasdiqlash kodini yarating."
          actionLabel={canWrite ? 'Yangi kod yaratish' : undefined}
          onAction={canWrite ? () => setModalOpen(true) : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {invitations.map((inv) => {
            const isExpired = inv.status === 'active' && Date.parse(inv.expiresAt) < Date.now();
            const effectiveStatus = isExpired ? 'expired' : inv.status;
            const meta = statusMeta[effectiveStatus] || statusMeta.revoked;
            return (
              <div
                key={inv.id}
                className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono-num text-sm font-semibold text-[#0F172A] dark:text-white tracking-wider">
                      •••••• (xeshlangan)
                    </p>
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-white mt-1 truncate">
                      {inv.departmentLabel}
                    </p>
                    {inv.invitedEmail && (
                      <p className="text-xs text-[#6366F1] dark:text-indigo-300 mt-0.5 truncate">
                        Biriktirilgan: {inv.invitedEmail}
                      </p>
                    )}
                    {!inv.invitedEmail && inv.unassignedApproved && (
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                        Biriktirilmagan (tasdiqlangan siyosat)
                      </p>
                    )}
                    {inv.note && (
                      <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 truncate">
                        {inv.note}
                      </p>
                    )}
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${meta.cls}`}>
                    {meta.label}
                  </span>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2 text-[11px] text-[#64748B] dark:text-slate-400">
                  <span>
                    Muddati: {formatShortDate(inv.expiresAt)} · {inv.createdByName}
                  </span>
                  {canWrite && inv.status === 'active' && !isExpired && (
                    <button
                      type="button"
                      onClick={() => handleRevoke(inv)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#EF4444] hover:underline cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Bekor qilish
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create invitation modal */}
      <Modal
        open={modalOpen}
        title="Yangi o‘qituvchi taklif kodi"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          {faculties.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
                Fakultet
              </label>
              <select
                value={facultyId}
                onChange={(e) => {
                  const fid = e.target.value;
                  setFacultyId(fid);
                  const f = faculties.find((x) => x.id === fid);
                  if (f) setDepartmentLabel(f.name);
                }}
                className="w-full h-11 px-3 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
              >
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {departments.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
                Kafedra (ixtiyoriy)
              </label>
              <select
                value={departmentId}
                onChange={(e) => {
                  const did = e.target.value;
                  setDepartmentId(did);
                  const d = departments.find((x) => x.id === did);
                  if (d) setDepartmentLabel(d.name);
                }}
                className="w-full h-11 px-3 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
              >
                <option value="">Tanlanmagan</option>
                {departments
                  .filter((d) => !facultyId || d.facultyId === facultyId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
              Kafedra / yo‘nalish nomi
            </label>
            <input
              type="text"
              required
              value={departmentLabel}
              onChange={(e) => setDepartmentLabel(e.target.value)}
              placeholder="masalan: Dasturiy injiniring"
              className="w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
                Amal qilish muddati (soat)
              </label>
              <select
                value={ttlHours}
                onChange={(e) => setTtlHours(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
              >
                <option value={24}>24 soat</option>
                <option value={72}>3 kun</option>
                <option value={168}>7 kun</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
                Izoh (o‘qituvchi ismi)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ixtiyoriy"
                className="w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <div>
              <label className="block text-xs font-medium text-[#64748B] dark:text-slate-300 mb-1.5">
                O‘qituvchi email manzili (shaxsni bog‘lash — tavsiya etiladi)
              </label>
              <input
                type="email"
                value={invitedEmail}
                onChange={(e) => setInvitedEmail(e.target.value)}
                placeholder="oqtuvchi@universitet.uz"
                className="w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
              />
            </div>
            {!invitedEmail.trim() && (
              <label className="flex items-start gap-2 text-xs text-[#64748B] dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={unassignedApproved}
                  onChange={(e) => setUnassignedApproved(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#6366F1]"
                />
                <span>
                  Email ko‘rsatilmagan: ushbu bir martalik kod istalgan tasdiqlangan hisob tomonidan ishlatilishini admin sifatida tasdiqlayman.
                </span>
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] text-sm cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Yaratilmoqda...' : '6 xonali kod yaratish'}
            </button>
          </div>
        </form>
      </Modal>

      {/* One-time reveal modal */}
      <Modal
        open={Boolean(oneTimeCode)}
        title="Bir martalik tasdiqlash kodi"
        onClose={() => setOneTimeCode(null)}
      >
        {oneTimeCode && (
          <div className="space-y-4">
            <div className="rounded-[16px] bg-[#F1F5F9] dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-6 text-center space-y-2">
              <p className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                {oneTimeCode.departmentLabel}
              </p>
              <p className="font-mono-num text-[34px] font-bold tracking-[0.25em] text-[#6366F1] dark:text-indigo-300">
                {oneTimeCode.code}
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Amal qilish muddati: {formatShortDate(oneTimeCode.expiresAt)}
              </p>
            </div>
            <p className="text-xs text-[#B45309] dark:text-amber-300 leading-relaxed">
              Ushbu kod xavfsizlik sababli faqat bir marta ko‘rsatiladi. Oynani yopganingizdan so‘ng ochiq kodni qayta ko‘rib bo‘lmaydi — uni hozir nusxalab o‘qituvchiga yuboring.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={copyOneTime}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Nusxalandi' : 'Nusxalash'}
              </button>
              <button
                type="button"
                onClick={() => setOneTimeCode(null)}
                className="px-4 py-2.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] text-sm cursor-pointer"
              >
                Yopish
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
