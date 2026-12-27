import { useEffect, useState } from 'react';

interface AppSplashScreenProps {
  open: boolean;
  onFinish: () => void;
}

export function AppSplashScreen({ open, onFinish }: AppSplashScreenProps) {
  const [fading, setFading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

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
      aria-label="Đang khởi động Hualolend"
      onClick={() => {
        setFading(true);
        window.setTimeout(onFinish, 180);
      }}
      className={`fixed inset-0 z-[80] flex flex-col items-center justify-between px-6 py-10 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2.5rem+env(safe-area-inset-bottom))] bg-[#F7F7F5] dark:bg-[#0F172A] transition-opacity duration-300 cursor-pointer select-none ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="h-4" aria-hidden="true" />

      <div className="flex flex-col items-center text-center space-y-5 max-w-sm">
        <div className="w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center animate-soft-float">
          {!imgFailed ? (
            <>
              <img
                src="/src/assets/images/lumi_companion_light_1797778666238.jpg"
                alt="Lumi - Linh vật Hualolend"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-contain mix-blend-multiply brightness-[1.06] contrast-[1.08] dark:hidden"
              />
              <img
                src="/src/assets/images/lumi_companion_dark_1797778664709.jpg"
                alt="Lumi - Linh vật Hualolend"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-contain mix-blend-lighten hidden dark:block"
              />
            </>
          ) : (
            <div className="w-24 h-24 rounded-3xl bg-[#2563EB] flex items-center justify-center font-display-serif text-[36px] font-bold text-white">
              L
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <h1 className="font-[family-name:var(--font-display)] text-[34px] font-bold tracking-[-0.035em] text-[#0B1220] dark:text-[#F4F7FB]">
            Hualo<span className="text-[#2563EB] dark:text-[#60A5FA]">lend</span>
          </h1>
          <p className="text-[14.5px] font-medium text-[#566074] dark:text-[#93A1B8] leading-relaxed text-balance">
            Camera học từ vựng &amp; Hualo Video song ngữ
          </p>
        </div>

        <div className="w-36 h-1.5 rounded-full bg-[#0F172A]/[0.08] dark:bg-white/[0.1] overflow-hidden">
          <div className="h-full w-full bg-[#2563EB] rounded-full animate-splash-progress" />
        </div>
      </div>

      <p className="text-[12.5px] font-medium text-[#566074] dark:text-[#93A1B8]">
        Chạm bất kỳ để bắt đầu
      </p>
    </div>
  );
}
