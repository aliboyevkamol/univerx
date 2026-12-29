import { BrandLogo } from './BrandMark';

/**
 * Matches Stitch 01._splash_screen:
 * Ultra-minimal crisp white (or deep navy dark) canvas, centered bordered official UniverX logo card,
 * Uzbek tagline, and bottom circular spinner with "Yuklanmoqda...".
 */
export function SplashScreen({ label = 'Yuklanmoqda...' }: { label?: string }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#FFFFFF] dark:bg-[#0F172A] px-6 py-12"
      role="status"
      aria-live="polite"
    >
      {/* Top spacer for vertical balance */}
      <div className="h-12" />

      {/* Center official UniverX logo pill & tagline */}
      <div className="flex flex-col items-center text-center animate-ux-scale">
        <div className="rounded-[20px] bg-white border border-[#E2E8F0] dark:border-slate-700 px-8 py-5 shadow-[0_4px_20px_-6px_rgba(15,23,42,0.06)]">
          <BrandLogo size="lg" className="!bg-transparent !p-0 !shadow-none" />
        </div>
        <p className="mt-5 text-[15px] font-medium text-[#475569] dark:text-slate-300">
          Mustaqil universitet raqamli ekotizimi
        </p>
      </div>

      {/* Bottom clean circular spinner */}
      <div className="flex flex-col items-center gap-2.5 pb-2">
        <div
          aria-hidden="true"
          className="w-8 h-8 rounded-full border-[3px] border-[#E2E8F0] dark:border-slate-700 border-t-[#4F46E5] dark:border-t-[#818CF8] animate-spin"
        />
        <p className="text-xs font-medium text-[#475569] dark:text-slate-400">
          {label}
        </p>
      </div>
    </div>
  );
}
