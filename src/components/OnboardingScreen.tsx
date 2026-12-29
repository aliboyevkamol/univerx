import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { BrandLogo } from './BrandMark';

export const ONBOARDING_STORAGE_KEY = 'univerx_onboarding_completed';

interface Slide {
  id: string;
  title: string;
  description: string;
  illustration: React.ReactNode;
}

/** Slide 1: Isometric mobile ecosystem matching Stitch 02._onboarding_01_ekotizim */
function EcosystemIllustration() {
  return (
    <svg viewBox="0 0 360 270" className="w-full h-full max-w-[300px]" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="st1-phone" x1="130" y1="40" x2="230" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="st1-screen" x1="136" y1="50" x2="220" y2="195" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      {/* Subtle isometric platform */}
      <path d="M180 175 L258 212 L180 248 L102 212 Z" fill="#F1F5F9" stroke="#E2E8F0" strokeWidth="1.5" />
      <path d="M102 212 L180 248 V256 L102 220 Z" fill="#E2E8F0" />
      <path d="M258 212 L180 248 V256 L258 220 Z" fill="#CBD5E1" />
      {/* Connector lines */}
      <path d="M135 125 L82 95 M135 155 L78 175 M225 110 L282 88 M225 150 L284 166" stroke="#A5B4FC" strokeWidth="1.8" strokeDasharray="4 4" />
      {/* Left top floating card */}
      <rect x="28" y="64" width="76" height="52" rx="10" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="38" y="76" width="22" height="22" rx="6" fill="#EEF2FF" />
      <rect x="66" y="78" width="28" height="6" rx="3" fill="#6366F1" fillOpacity="0.6" />
      <rect x="66" y="90" width="22" height="5" rx="2.5" fill="#CBD5E1" />
      {/* Left bottom floating card */}
      <rect x="32" y="148" width="78" height="48" rx="10" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="42" y="160" width="44" height="7" rx="3.5" fill="#64748B" fillOpacity="0.35" />
      <rect x="42" y="173" width="58" height="6" rx="3" fill="#CBD5E1" />
      {/* Right top floating card */}
      <rect x="254" y="60" width="78" height="52" rx="10" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="264" y="72" width="58" height="10" rx="5" fill="#FAF5FF" />
      <rect x="264" y="88" width="40" height="6" rx="3" fill="#A855F7" fillOpacity="0.6" />
      {/* Right bottom floating card */}
      <rect x="252" y="142" width="80" height="50" rx="10" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <circle cx="272" cy="167" r="10" fill="#EEF2FF" />
      <rect x="288" y="160" width="32" height="6" rx="3" fill="#6366F1" fillOpacity="0.55" />
      <rect x="288" y="171" width="24" height="5" rx="2.5" fill="#CBD5E1" />
      {/* Center phone */}
      <rect x="134" y="34" width="92" height="178" rx="20" fill="url(#st1-phone)" />
      <rect x="140" y="42" width="80" height="162" rx="15" fill="url(#st1-screen)" />
      <rect x="164" y="48" width="32" height="6" rx="3" fill="#0F172A" fillOpacity="0.4" />
      {/* Mini app cards inside phone */}
      <rect x="149" y="66" width="62" height="40" rx="9" fill="#FFFFFF" fillOpacity="0.22" />
      <rect x="155" y="75" width="36" height="6" rx="3" fill="#FFFFFF" />
      <rect x="155" y="87" width="48" height="5" rx="2.5" fill="#FFFFFF" fillOpacity="0.65" />
      <rect x="149" y="114" width="28" height="28" rx="8" fill="#FFFFFF" fillOpacity="0.92" />
      <rect x="183" y="114" width="28" height="28" rx="8" fill="#FFFFFF" fillOpacity="0.92" />
      <rect x="149" y="150" width="62" height="22" rx="7" fill="#FFFFFF" fillOpacity="0.92" />
      <rect x="149" y="180" width="62" height="14" rx="7" fill="#FFFFFF" fillOpacity="0.26" />
    </svg>
  );
}

/** Slide 2: Schedule & timetable */
function ScheduleIllustration() {
  return (
    <svg viewBox="0 0 360 270" className="w-full h-full max-w-[290px]" fill="none" aria-hidden="true">
      <rect x="74" y="42" width="212" height="186" rx="20" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="74" y="42" width="212" height="48" rx="20" fill="#6366F1" />
      <rect x="74" y="72" width="212" height="18" fill="#6366F1" />
      <rect x="98" y="60" width="84" height="10" rx="5" fill="#FFFFFF" fillOpacity="0.95" />
      <rect x="234" y="58" width="28" height="14" rx="7" fill="#FFFFFF" fillOpacity="0.28" />
      <rect x="94" y="108" width="172" height="44" rx="12" fill="#EEF2FF" stroke="#6366F1" strokeWidth="1.5" />
      <rect x="108" y="121" width="52" height="7" rx="3.5" fill="#6366F1" />
      <rect x="108" y="133" width="112" height="6" rx="3" fill="#0F172A" fillOpacity="0.6" />
      <rect x="94" y="164" width="172" height="44" rx="12" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="108" y="177" width="44" height="7" rx="3.5" fill="#64748B" fillOpacity="0.5" />
      <rect x="108" y="189" width="98" height="6" rx="3" fill="#0F172A" fillOpacity="0.45" />
    </svg>
  );
}

/** Slide 3: Assignments & materials */
function ToolsIllustration() {
  return (
    <svg viewBox="0 0 360 270" className="w-full h-full max-w-[290px]" fill="none" aria-hidden="true">
      <rect x="64" y="54" width="108" height="74" rx="16" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="80" y="72" width="32" height="32" rx="9" fill="#EEF2FF" />
      <rect x="120" y="78" width="36" height="7" rx="3.5" fill="#0F172A" fillOpacity="0.7" />
      <rect x="120" y="91" width="24" height="5" rx="2.5" fill="#94A3B8" />
      <rect x="188" y="54" width="108" height="74" rx="16" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="204" y="72" width="32" height="32" rx="9" fill="#FAF5FF" />
      <rect x="244" y="78" width="36" height="7" rx="3.5" fill="#A855F7" fillOpacity="0.8" />
      <rect x="244" y="91" width="24" height="5" rx="2.5" fill="#94A3B8" />
      <rect x="64" y="144" width="108" height="74" rx="16" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="80" y="162" width="32" height="32" rx="9" fill="#DBEAFE" />
      <rect x="120" y="168" width="36" height="7" rx="3.5" fill="#1D4ED8" fillOpacity="0.75" />
      <rect x="120" y="181" width="24" height="5" rx="2.5" fill="#94A3B8" />
      <rect x="188" y="144" width="108" height="74" rx="16" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="204" y="162" width="32" height="32" rx="9" fill="#DCFCE7" />
      <rect x="244" y="168" width="36" height="7" rx="3.5" fill="#15803D" fillOpacity="0.75" />
      <rect x="244" y="181" width="24" height="5" rx="2.5" fill="#94A3B8" />
    </svg>
  );
}

/** Slide 4: Ready to start */
function ReadyIllustration() {
  return (
    <svg viewBox="0 0 360 270" className="w-full h-full max-w-[290px]" fill="none" aria-hidden="true">
      <circle cx="180" cy="135" r="88" fill="#EEF2FF" />
      <circle cx="180" cy="135" r="60" fill="#6366F1" />
      <path d="M156 135 L173 152 L206 118" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const SLIDES: Slide[] = [
  {
    id: 'ecosystem',
    title: 'Universitet hayoti — bir joyda',
    description:
      'Talabalar va o‘qituvchilar uchun yagona raqamli makon. Universitet yangiliklari, guruhlar va o‘quv jarayoni endi doimo qo‘lingizda.',
    illustration: <EcosystemIllustration />,
  },
  {
    id: 'schedule',
    title: 'Dars jadvali doimo qo‘l ostida',
    description:
      'Kunlik va haftalik dars jadvallari, auditoriyalar hamda o‘zgarishlar haqida o‘z vaqtida xabardor bo‘ling.',
    illustration: <ScheduleIllustration />,
  },
  {
    id: 'tools',
    title: 'O‘quv vositalari va topshiriqlar',
    description:
      'Prezentatsiya, mustaqil ish, konspekt, referat va barcha fan materiallari bitta tartibli kutubxonada.',
    illustration: <ToolsIllustration />,
  },
  {
    id: 'ready',
    title: 'Boshlashga tayyormisiz?',
    description:
      'Rolingizni tanlab tizimga kiring va universitet kundalik jarayonlarini oson boshqaring.',
    illustration: <ReadyIllustration />,
  },
];

export function OnboardingScreen({ onFinish }: { onFinish: () => void }) {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  const complete = () => {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
    onFinish();
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] px-5 py-6 sm:p-10">
      {/* Top row matching Stitch 02._onboarding_01_ekotizim */}
      <div className="w-full max-w-md mx-auto flex items-center justify-between">
        <BrandLogo size="sm" />
        <button
          type="button"
          onClick={complete}
          className="inline-flex items-center min-h-[40px] text-sm font-medium text-[#475569] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:text-white transition-colors cursor-pointer px-2"
        >
          O‘tkazib yuborish
        </button>
      </div>

      {/* Centered framed illustration + bold headline + muted subtitle */}
      <div
        key={slide.id}
        className="w-full max-w-md mx-auto flex-1 flex flex-col items-center justify-center text-center animate-ux-enter py-6"
      >
        <div className="w-full rounded-[20px] bg-[#F8FAFC] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-6 mb-8 flex items-center justify-center aspect-[4/3]">
          {slide.illustration}
        </div>

        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[#0F172A] dark:text-white leading-[1.18] max-w-xs">
          {slide.title}
        </h1>
        <p className="mt-3.5 text-[15px] text-[#475569] dark:text-slate-300 leading-relaxed max-w-[330px]">
          {slide.description}
        </p>
      </div>

      {/* Bottom 4 dots (active pill elongated #6366F1) + full-width solid #6366F1 CTA */}
      <div className="w-full max-w-md mx-auto space-y-5 pb-safe">
        <div
          className="flex items-center justify-center gap-2"
          role="tablist"
          aria-label="Onboarding sahifalari"
        >
          {SLIDES.map((s, i) => {
            const active = i === index;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${i + 1}-sahifa`}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                  active
                    ? 'w-7 bg-[#6366F1] dark:bg-[#818CF8]'
                    : 'w-2 bg-[#CBD5E1] dark:bg-slate-600 hover:bg-[#94A3B8]'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => (isLast ? complete() : setIndex((i) => i + 1))}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[14px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-[15px] font-semibold transition-colors cursor-pointer min-h-[52px]"
        >
          <span>{isLast ? 'Boshlash' : 'Davom etish'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
