import React, { useState } from 'react';
import { ArrowLeft, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useApp } from './AppContext';

/**
 * Teacher 6-digit code verification screen.
 * Calls the configured server endpoint (`VITE_TEACHER_VERIFY_ENDPOINT`) with the
 * Firebase ID token in the Authorization header.
 *
 * STRICT SECURITY RULE: NEVER verifies teacher codes client-side and NEVER grants
 * the teacher role from frontend code.
 */
export function TeacherVerifyCodeView({ onClose }: { onClose?: () => void }) {
  const { firebaseUser, profile, refreshData, showToast } = useApp();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const endpoint = (import.meta.env.VITE_TEACHER_VERIFY_ENDPOINT || '').trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = code.replace(/\D/g, '').slice(0, 6);
    if (cleaned.length !== 6) {
      setError('Iltimos, 6 xonali tasdiqlash kodini to‘liq kiriting.');
      return;
    }
    if (!endpoint) {
      setError(
        'Server tekshiruv xizmati hali sozlanmagan. Universitet administratoridan profilingizni “Foydalanuvchilar” bo‘limida tasdiqlashni so‘rang.'
      );
      return;
    }
    if (!firebaseUser) {
      setError('Avval hisobingizga kiring.');
      return;
    }

    setLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken(true);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          code: cleaned,
          ...(profile?.universityId ? { universityId: profile.universityId } : {}),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        verified?: boolean;
        error?: string;
      };
      if (!res.ok || !payload.verified) {
        setError(payload.error || 'Tasdiqlash kodi qabul qilinmadi.');
        return;
      }
      setSuccess(true);
      showToast('O‘qituvchi maqomi tasdiqlandi! Sahifa yangilanmoqda...');
      await refreshData();
      window.setTimeout(() => {
        window.location.reload();
      }, 900);
    } catch {
      setError('Server bilan bog‘lanishda xatolik yuz berdi. Qayta urinib ko‘ring.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-5 animate-ux-enter">
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Orqaga
        </button>
      )}

      <div className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 space-y-5">
        <div className="w-12 h-12 rounded-[14px] bg-indigo-50 dark:bg-indigo-500/20 text-[#6366F1] dark:text-indigo-300 flex items-center justify-center">
          <KeyRound className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
            O‘qituvchi kodini tasdiqlash
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
            Universitet administratori taqdim etgan 6 xonali bir martalik kodni kiriting.
          </p>
        </div>

        {!endpoint && (
          <div className="rounded-[12px] bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-3.5 text-xs text-[#92400E] dark:text-amber-200 flex items-start gap-2.5 leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Avtomatik server tekshiruvi (`VITE_TEACHER_VERIFY_ENDPOINT`) hali ulanmagan. Xavfsizlik talabi sababli kodlar brauzerda tekshirilmaydi. Hozircha administrator profilingizni qo‘lda tasdiqlashi kerak.
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-[12px] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-3 text-xs text-[#B91C1C] dark:text-red-300">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-[12px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 p-3 text-xs text-[#15803D] dark:text-emerald-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            Muvaffaqiyatli tasdiqlandi!
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            className="w-full h-14 text-center font-mono-num text-2xl font-bold tracking-[0.4em] rounded-[14px] border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
          />

          <button
            type="submit"
            disabled={loading || success || code.length !== 6}
            className="w-full h-12 rounded-[14px] bg-[#6366F1] hover:bg-[#4F46E5] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {loading ? 'Tekshirilmoqda...' : 'Kodni tasdiqlash'}
          </button>
        </form>
      </div>
    </div>
  );
}
