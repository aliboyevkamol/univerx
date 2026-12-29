import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GraduationCap,
  Moon,
  ShieldCheck,
  Sun,
  UserSquare2,
} from 'lucide-react';
import { auth, getFriendlyError, googleProvider } from '../lib/firebase';
import { useTheme } from '../lib/theme';
import { BrandLogo } from './BrandMark';

/**
 * Matches Stitch 06._rol_tanlash -> 07._talaba_kirishi:
 * Clean 2-step flow: Role Selection -> Sign-In (Google Sign-In live, Phone/Email info note honest).
 * Note: Selecting a role only sets the intended UX flow; actual server permissions remain enforced
 * by Firestore security rules and Admin assignment.
 */
export function AuthScreen({ onReplayOnboarding }: { onReplayOnboarding?: () => void }) {
  const { resolved, setTheme } = useTheme();
  const [step, setStep] = useState<'role' | 'login'>('role');
  const [selectedRole, setSelectedRole] = useState<'student' | 'teacher'>('student');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(getFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  if (step === 'role') {
    return (
      <div className="min-h-screen flex flex-col justify-between bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] px-5 py-6 sm:p-10">
        {/* Top bar */}
        <div className="w-full max-w-md mx-auto flex items-center justify-between gap-2">
          <BrandLogo size="sm" />
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1]">
              O‘zbekcha
            </span>
            <button
              type="button"
              onClick={() => setTheme(resolved === 'dark' ? 'light' : 'dark')}
              aria-label="Mavzuni almashtirish"
              className="w-10 h-10 rounded-full border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              {resolved === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Role selection cards */}
        <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-center py-8 space-y-6 animate-ux-enter">
          <div className="space-y-2">
            <h1 className="text-[28px] font-bold tracking-tight text-[#0F172A] dark:text-white leading-[1.18]">
              UniverX platformasiga xush kelibsiz
            </h1>
            <p className="text-[15px] text-[#475569] dark:text-slate-300">
              Davom etish uchun tizimdagi rolingizni tanlang.
            </p>
          </div>

          <div className="space-y-3.5">
            {/* Talaba card */}
            <button
              type="button"
              aria-pressed={selectedRole === 'student'}
              onClick={() => setSelectedRole('student')}
              className={`w-full text-left rounded-[16px] p-4 flex items-start gap-3.5 border transition-colors cursor-pointer ${
                selectedRole === 'student'
                  ? 'border-[#4F46E5] bg-[#EEF2FF]/60 dark:bg-[#312E81]/30 dark:border-[#818CF8]'
                  : 'border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] hover:border-[#CBD5E1]'
              }`}
            >
              <div
                className={`w-12 h-12 rounded-[14px] flex items-center justify-center shrink-0 ${
                  selectedRole === 'student'
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300'
                }`}
              >
                <GraduationCap className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-base font-semibold text-[#0F172A] dark:text-white">
                  Talaba
                </p>
                <p className="text-[13px] text-[#475569] dark:text-slate-300 leading-snug">
                  Dars jadvali, fanlar, topshiriqlar va o‘quv materiallari bilan ishlash uchun.
                </p>
              </div>
              <span
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                  selectedRole === 'student'
                    ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5] dark:border-[#818CF8] dark:bg-[#312E81] dark:text-[#C7D2FE]'
                    : 'border-[#CBD5E1] dark:border-slate-600'
                }`}
              >
                {selectedRole === 'student' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </span>
            </button>

            {/* O'qituvchi card */}
            <button
              type="button"
              aria-pressed={selectedRole === 'teacher'}
              onClick={() => setSelectedRole('teacher')}
              className={`w-full text-left rounded-[16px] p-4 flex items-start gap-3.5 border transition-colors cursor-pointer ${
                selectedRole === 'teacher'
                  ? 'border-[#4F46E5] bg-[#EEF2FF]/60 dark:bg-[#312E81]/30 dark:border-[#818CF8]'
                  : 'border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] hover:border-[#CBD5E1]'
              }`}
            >
              <div
                className={`w-12 h-12 rounded-[14px] flex items-center justify-center shrink-0 ${
                  selectedRole === 'teacher'
                    ? 'bg-[#4F46E5] text-white'
                    : 'bg-[#F1F5F9] dark:bg-slate-800 text-[#475569] dark:text-slate-300'
                }`}
              >
                <UserSquare2 className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-base font-semibold text-[#0F172A] dark:text-white">
                  O‘qituvchi
                </p>
                <p className="text-[13px] text-[#475569] dark:text-slate-300 leading-snug">
                  Guruhlar, dars materiallari va topshiriqlarni boshqarish. Universitet tasdig‘i talab etiladi.
                </p>
              </div>
              <span
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                  selectedRole === 'teacher'
                    ? 'border-[#4F46E5] bg-[#EEF2FF] text-[#4F46E5] dark:border-[#818CF8] dark:bg-[#312E81] dark:text-[#C7D2FE]'
                    : 'border-[#CBD5E1] dark:border-slate-600'
                }`}
              >
                {selectedRole === 'teacher' && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </span>
            </button>

            {/* Info banner matching Stitch 06._rol_tanlash */}
            <div className="rounded-[14px] bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-3.5 flex items-start gap-2.5 text-[13px] text-[#475569] dark:text-slate-300 leading-snug">
              <ShieldCheck className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8] shrink-0 mt-0.5" />
              <span>
                O‘qituvchi va administrator vakolatlari universitet administratori tomonidan tasdiqlanadi.
              </span>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="w-full max-w-md mx-auto space-y-3 pb-safe">
          <button
            type="button"
            onClick={() => setStep('login')}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[15px] font-semibold transition-colors cursor-pointer min-h-[52px]"
          >
            <span>Davom etish</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {onReplayOnboarding && (
            <button
              type="button"
              onClick={onReplayOnboarding}
              className="w-full text-center text-xs font-medium text-[#64748B] hover:text-[#4F46E5] dark:text-slate-400 cursor-pointer py-1"
            >
              Tanishtiruvni qayta ko‘rish
            </button>
          )}
        </div>
      </div>
    );
  }

  // Step 2: Sign-In Screen matching Stitch 07._talaba_kirishi
  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] px-5 py-6 sm:p-10">
      {/* Top back circle + role pill */}
      <div className="w-full max-w-md mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={() => setStep('role')}
          aria-label="Orqaga"
          className="w-10 h-10 rounded-full border border-[#E2E8F0] dark:border-[#334155] flex items-center justify-center text-[#0F172A] dark:text-white hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EEF2FF] dark:bg-[#312E81]/60 text-xs font-semibold text-[#4F46E5] dark:text-[#C7D2FE]">
          {selectedRole === 'student' ? (
            <GraduationCap className="w-3.5 h-3.5" />
          ) : (
            <UserSquare2 className="w-3.5 h-3.5" />
          )}
          {selectedRole === 'student' ? 'Talaba' : 'O‘qituvchi'}
        </span>
      </div>

      {/* Main form card */}
      <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-center py-8 space-y-6 animate-ux-enter">
        <div className="space-y-2">
          <h1 className="text-[28px] font-bold tracking-tight text-[#0F172A] dark:text-white leading-tight">
            Hisobga kirish
          </h1>
          <p className="text-[15px] text-[#475569] dark:text-slate-300">
            {selectedRole === 'student'
              ? 'Talaba kabinetiga kirish uchun Google hisobingizdan foydalaning.'
              : 'O‘qituvchi kabinetiga kirish uchun Google hisobingizdan foydalaning.'}
          </p>
        </div>

        {error && (
          <div className="rounded-[12px] border border-[#FECACA] dark:border-red-900/60 bg-[#FEE2E2]/70 dark:bg-red-950/40 p-3.5 text-sm text-[#B91C1C] dark:text-red-300">
            {error}
          </div>
        )}

        <div className="rounded-[16px] bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-2 text-[13px] text-[#475569] dark:text-slate-300 leading-relaxed">
          <p className="font-semibold text-[#0F172A] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
            Telefon va Email orqali kirish
          </p>
          <p>
            Hozirda Google orqali kirish to‘liq faol. SMS (OTP) va email/parol provayderlari Firebase Console sozlamalarida yoqilgach faollashadi.
          </p>
        </div>
      </div>

      {/* Bottom primary Google Sign-In button */}
      <div className="w-full max-w-md mx-auto space-y-3 pb-safe">
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-[14px] bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 text-white text-[15px] font-semibold transition-colors cursor-pointer min-h-[52px]"
        >
          <span>{loading ? 'Kirilmoqda...' : 'Google orqali kirish'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        <p className="text-center text-xs text-[#64748B] dark:text-slate-400">
          Davom etish orqali foydalanish shartlariga rozilik bildirasiz.
        </p>
      </div>
    </div>
  );
}
