import { useEffect, useState } from 'react';

interface AppSplashScreenProps {
  open: boolean;
  onFinish: () => void;
}

export function AppSplashScreen({ open, onFinish }: AppSplashScreenProps) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!open) {
      setFading(false);
      return;
    }
    const fadeTimer = window.setTimeout(() => {
      setFading(true);
    }, 950);
    const doneTimer = window.setTimeout(() => {
      onFinish();
    }, 1250);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [open, onFinish]);

  if (!open) return null;

  return (
    <div
      role="status"
      aria-label="Đang khởi động LinguaLens"
      onClick={() => {
        setFading(true);
        window.setTimeout(onFinish, 180);
      }}
      className={`fixed inset-0 z-[80] flex flex-col items-center justify-between px-6 py-10 bg-gradient-to-b from-[#EFF6FF] via-[#FFFFFF] to-[#F8FAFC] dark:from-[#0B1325] dark:via-[#090D16] dark:to-[#090D16] transition-opacity duration-300 cursor-pointer select-none ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="h-4" aria-hidden="true" />

      <div className="flex flex-col items-center text-center space-y-5 max-w-xs">
        <div className="relative">
          <div className="w-28 h-28 rounded-[32px] bg-[#2563EB] p-1.5 shadow-2xl shadow-[#2563EB]/25 border-b-[6px] border-[#1D4ED8] animate-combo-pop">
            <img
              src="/assets/mascot/lumi_avatar.jpg"
              alt="Lumi - Linh vật LinguaLens"
              className="w-full h-full rounded-[26px] object-cover bg-white"
            />
          </div>
          <span className="absolute -top-2.5 -right-3 px-2.5 py-0.5 rounded-full bg-[#16A34A] text-white text-[11px] font-bold shadow-md border-b-2 border-[#15803D]">
            LinguaDex
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-[family-name:var(--font-display)] text-[32px] font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
            Lingua<span className="text-[#2563EB] dark:text-[#60A5FA]">Lens</span>
          </h1>
          <p className="text-[15px] font-medium text-[#475569] dark:text-[#94A3B8] leading-snug">
            Chụp đồ vật quanh bạn · Xem video song ngữ &amp; Lộ trình vui mỗi ngày
          </p>
        </div>

        <div className="w-44 h-2 rounded-full bg-[#E2E8F0] dark:bg-[#1E293B] overflow-hidden p-0.5">
          <div className="h-full w-full bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#16A34A] rounded-full animate-pulse" />
        </div>
      </div>

      <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
        Chạm bất kỳ để bắt đầu ngay
      </p>
    </div>
  );
}
