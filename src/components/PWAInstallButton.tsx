import { Check, Download, Share, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onNotifyInfo: (text: string) => void;
  compact?: boolean;
  hideFallbackGuide?: boolean;
}

export function PWAInstallButton({
  onNotifyInfo,
  compact = false,
  hideFallbackGuide = false,
}: PWAInstallButtonProps) {
  const { canPromptInstall, isInstalled, isIos, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled) {
    return (
      <div
        className={`rounded-xl border border-[#059669]/30 bg-[#059669]/10 text-[#059669] dark:text-[#34D399] font-semibold inline-flex items-center gap-2 ${
          compact ? 'min-h-[36px] px-3 py-1.5 text-[12px] w-full justify-center' : 'min-h-[42px] px-4 py-2 text-[14px]'
        }`}
      >
        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Đã cài đặt trên thiết bị</span>
      </div>
    );
  }

  if (canPromptInstall) {
    return (
      <button
        type="button"
        onClick={async () => {
          const accepted = await promptInstall();
          if (accepted) {
            onNotifyInfo('Đang cài đặt Hualolend lên màn hình chính.');
          }
        }}
        className={`duo-btn-blue rounded-2xl font-semibold inline-flex items-center gap-2 cursor-pointer ${
          compact ? 'min-h-[40px] px-3.5 py-1.5 text-[13px] w-full justify-center' : 'min-h-[44px] px-5 py-2 text-[14px]'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Cài đặt lên điện thoại</span>
      </button>
    );
  }

  if (isIos) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIosGuide(true)}
          className={`rounded-xl border border-[#2563EB]/40 bg-[#EFF6FF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            compact ? 'min-h-[38px] px-3 py-1.5 text-[13px] w-full justify-center' : 'min-h-[42px] px-4 py-2 text-[14px]'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Cài lên iPhone / iPad</span>
        </button>

        {showIosGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-[70] bg-[#0F172A]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#111827] border border-[var(--border-hairline)] p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h3
                  id="ios-install-title"
                  className="text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  Cài Hualolend lên iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIosGuide(false)}
                  aria-label="Đóng hướng dẫn"
                  className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="space-y-2.5 text-[14px] text-[#334155] dark:text-[#CBD5E1]">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Mở ứng dụng bằng trình duyệt <strong>Safari</strong>, bấm biểu tượng{' '}
                    <Share className="inline w-4 h-4 text-[#2563EB] -mt-0.5" aria-hidden="true" />{' '}
                    <strong>Chia sẻ</strong> ở thanh dưới cùng.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Cuộn xuống chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong> → bấm <strong>Thêm</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="duo-btn-blue w-full min-h-[44px] rounded-2xl text-[14px] font-semibold cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (compact || hideFallbackGuide) return null;

  return (
    <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] text-[14px] text-[#475569] dark:text-[#94A3B8] space-y-1">
      <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
        Cài đặt trực tiếp lên điện thoại (PWA)
      </p>
      <p>
        Mở link ứng dụng trên <strong>Chrome (Android)</strong> → bấm menu ⋮ →{' '}
        <strong>Cài đặt ứng dụng</strong>, hoặc trên <strong>Safari (iPhone)</strong> →{' '}
        <strong>Chia sẻ → Thêm vào Màn hình chính</strong>.
      </p>
    </div>
  );
}
