import { Wifi, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    let timer: number | null = null;
    const handleOffline = () => {
      setIsOnline(false);
      setJustReconnected(false);
    };
    const handleOnline = () => {
      setIsOnline(true);
      setJustReconnected(true);
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => setJustReconnected(false), 3000);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  if (isOnline && !justReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`px-4 py-2.5 text-[15px] font-medium flex items-center justify-center gap-2 border-b ${
        !isOnline
          ? 'bg-[#FEF3C7] text-[#D97706] dark:bg-[#291D0B] dark:text-[#FBBF24] border-[#D97706]/25 dark:border-[#FBBF24]/25'
          : 'bg-[#059669]/12 text-[#059669] dark:bg-[#34D399]/15 dark:text-[#34D399] border-[#059669]/25 dark:border-[#34D399]/25'
      }`}
    >
      {!isOnline ? (
        <>
          <WifiOff className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Đang ngoại tuyến — Vẫn xem và ôn bộ thẻ đã lưu</span>
        </>
      ) : (
        <>
          <Wifi className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Đã kết nối lại mạng</span>
        </>
      )}
    </div>
  );
}
