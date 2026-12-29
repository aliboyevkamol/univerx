import { useState } from 'react';
import { Copy, Eye, EyeOff, KeyRound, Plus, Trash2 } from 'lucide-react';
import { writeAuditLog } from '../../lib/dataService';
import { useApp } from '../AppContext';
import { EmptyState, Modal } from '../ui/Primitives';

interface TeacherCodeRecord {
  id: string;
  code: string;
  department: string;
  note: string;
  createdAt: string;
  status: 'active' | 'revoked';
}

const CODES_KEY = 'univerx_admin_teacher_codes_v1';

/**
 * Matches Stitch a38._o_qituvchi_kodlari_boshqaruvia and a39._o_qituvchi_kodi_yaratish.
 * Note: Stored locally in admin browser storage and audited to Firestore auditLogs
 * until a dedicated server-side invite verification endpoint is configured.
 */
export function AdminTeacherCodes() {
  const { profile, faculties, showToast } = useApp();
  const [codes, setCodes] = useState<TeacherCodeRecord[]>(() => {
    try {
      const raw = window.localStorage.getItem(CODES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [department, setDepartment] = useState('');
  const [note, setNote] = useState('');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  const persist = (next: TeacherCodeRecord[]) => {
    setCodes(next);
    try {
      window.localStorage.setItem(CODES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const generateCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const digits = String(Math.floor(100000 + Math.random() * 900000));
    const rec: TeacherCodeRecord = {
      id: `tc_${Date.now()}`,
      code: digits,
      department: department.trim() || faculties[0]?.name || 'Umumiy kafedra',
      note: note.trim(),
      createdAt: new Date().toISOString(),
      status: 'active',
    };
    persist([rec, ...codes]);
    setRevealed((r) => ({ ...r, [rec.id]: true }));
    await writeAuditLog(profile, 'teacher_code.created', 'security', `Generated verification code for ${rec.department}`, rec.id).catch(() => {});
    showToast('6 xonali tasdiqlash kodi yaratildi');
    setModalOpen(false);
    setNote('');
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast('Kod nusxalandi');
    } catch {
      showToast('Nusxalab bo‘lmadi', 'error');
    }
  };

  const revokeCode = (id: string) => {
    persist(codes.map((c) => (c.id === id ? { ...c, status: 'revoked' } : c)));
    showToast('Kod bekor qilindi', 'info');
  };

  const removeCode = (id: string) => {
    persist(codes.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-5 animate-ux-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-[#0F172A] dark:text-white">
            O‘qituvchi kodlari boshqaruvi
          </h1>
          <p className="text-[13px] text-[#475569] dark:text-slate-400 mt-0.5">
            Yangi o‘qituvchilarni tasdiqlash uchun 6 xonali bir martalik kodlar yaratish va boshqarish.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDepartment(faculties[0]?.name || '');
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer whitespace-nowrap min-h-[42px]"
        >
          <Plus className="w-4 h-4" />
          Kod yaratish
        </button>
      </div>

      <div className="rounded-[14px] bg-[#EEF2FF]/70 dark:bg-[#312E81]/30 border border-[#C7D2FE] dark:border-indigo-900/60 p-4 text-xs text-[#3730A3] dark:text-indigo-200 leading-relaxed">
        Yaratilgan kodlar administrator jurnalida (Audit Logs) qayd etiladi va brauzer xotirasida saqlanadi. Haqiqiy avtomatik rol tasdiqlash uchun server tomonidagi tekshiruv endpointini ulash talab etiladi — hozirda foydalanuvchi rolini “Foydalanuvchilar” bo‘limidan darhol tasdiqlashingiz mumkin.
      </div>

      {codes.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="Hozircha kodlar yaratilmagan"
          description="Yangi o‘qituvchi uchun 6 xonali tasdiqlash kodini yaratish tugmasini bosing."
          actionLabel="Yangi kod yaratish"
          onAction={() => setModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {codes.map((rec) => {
            const show = revealed[rec.id];
            return (
              <div
                key={rec.id}
                className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono-num text-[22px] font-semibold tracking-[0.18em] text-[#0F172A] dark:text-white">
                      {show ? rec.code : '••• •••'}
                    </p>
                    <p className="text-xs text-[#475569] dark:text-slate-300 mt-1">
                      {rec.department}
                      {rec.note ? ` · ${rec.note}` : ''}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      rec.status === 'active'
                        ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-[#FEE2E2] text-[#B91C1C] dark:bg-red-500/20 dark:text-red-300'
                    }`}
                  >
                    {rec.status === 'active' ? 'Faol' : 'Bekor qilingan'}
                  </span>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#334155] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRevealed((r) => ({ ...r, [rec.id]: !r[rec.id] }))}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] dark:text-slate-300 hover:text-[#4F46E5] cursor-pointer"
                    >
                      {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {show ? 'Yashirish' : 'Ko‘rish'}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyCode(rec.code)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#4F46E5] dark:text-[#818CF8] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Nusxalash
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    {rec.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => revokeCode(rec.id)}
                        className="text-xs font-medium text-[#B45309] dark:text-amber-300 cursor-pointer"
                      >
                        Bekor qilish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeCode(rec.id)}
                      aria-label="O‘chirish"
                      className="text-[#94A3B8] hover:text-[#EF4444] cursor-pointer p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Stitch a39 Modal: O'qituvchi kodi yaratish */}
      <Modal open={modalOpen} title="Yangi o‘qituvchi kodi yaratish" onClose={() => setModalOpen(false)}>
        <form onSubmit={generateCode} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">
              Fakultet / Kafedra
            </label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="masalan: Dasturiy injiniring"
              className="w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">
              Izoh (ixtiyoriy)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="O‘qituvchi ism-sharifi"
              className="w-full h-11 px-3.5 rounded-[12px] border border-[#E2E8F0] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] text-sm"
            />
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
              className="px-5 py-2.5 rounded-[12px] bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-semibold cursor-pointer"
            >
              6 xonali kod yaratish
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
