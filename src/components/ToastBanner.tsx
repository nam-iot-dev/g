import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import type { ToastMessage } from '../types/card';

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  const variantStyles = {
    success: 'bg-[#059669] text-white',
    error: 'bg-[#E11D48] text-white',
    info: 'bg-[#0F172A] text-[#F1F5F9] dark:bg-[#1E293B] dark:text-[#F1F5F9] border border-[var(--border-hairline)]',
  }[toast.variant];

  const Icon =
    toast.variant === 'success'
      ? CheckCircle2
      : toast.variant === 'error'
        ? AlertCircle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-50 flex justify-center md:justify-end pointer-events-none"
    >
      <div
        onClick={onDismiss}
        className={`pointer-events-auto w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl shadow-xl cursor-pointer transition-transform active:scale-[0.99] ${variantStyles}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span className="text-[15px] font-medium leading-snug">{toast.text}</span>
        </div>
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toast.onAction?.();
              onDismiss();
            }}
            className="min-h-[40px] px-3 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-white"
          >
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
