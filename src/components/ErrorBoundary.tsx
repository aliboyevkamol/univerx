import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('UniverX UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A] p-6">
          <div className="max-w-md w-full rounded-[20px] bg-[#FFFFFF] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] p-8 text-center">
            <div className="w-12 h-12 rounded-[14px] bg-red-50 dark:bg-red-950/50 text-[#EF4444] flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-lg font-bold text-[#0F172A] dark:text-white">
              Kutilmagan xatolik yuz berdi
            </h1>
            <p className="mt-2 text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              Ilovada kutilmagan texnik xatolik aniqlandi. Xavfsiz davom etish uchun sahifani yangilang.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#6366F1] hover:bg-[#4F46E5] text-white text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
