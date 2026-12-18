import { Bell, Chrome, Cloud, CloudOff, Download, LogIn, LogOut, Presentation, Smartphone, Sparkles, Store, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type {
  AppSettings,
  DailyGoal,
  NewCardsPerDay,
  SpeechSpeed,
  ThemeMode,
} from '../types/card';
import type { AuthUserSummary } from './BottomTabBar';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsTabProps {
  settings: AppSettings;
  usageToday: number;
  dailyLimit: number;
  authUser?: AuthUserSummary | null;
  authBusy?: boolean;
  onSignInGoogle?: () => void;
  onSignOutGoogle?: () => void;
  onOpenExtensionStudio?: () => void;
  onOpenPitchSlide?: () => void;
  onPreviewSplash?: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onClearAllData: () => void;
  onNotifyInfo: (text: string) => void;
}

const NEW_CARD_OPTIONS: NewCardsPerDay[] = [5, 10, 20];
const DAILY_GOAL_OPTIONS: DailyGoal[] = [5, 10, 20, 30];
const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: 'system', label: 'Theo hệ thống' },
  { id: 'light', label: 'Sáng' },
  { id: 'dark', label: 'Tối' },
];
const SPEED_OPTIONS: { id: SpeechSpeed; label: string }[] = [
  { id: 'normal', label: 'Bình thường' },
  { id: 'slow', label: 'Chậm' },
];

export function SettingsTab({
  settings,
  usageToday,
  dailyLimit,
  authUser,
  authBusy = false,
  onSignInGoogle,
  onSignOutGoogle,
  onOpenExtensionStudio,
  onOpenPitchSlide,
  onPreviewSplash,
  onUpdateSettings,
  onClearAllData,
  onNotifyInfo,
}: SettingsTabProps) {
  const [confirmStep, setConfirmStep] = useState<'closed' | 'step1' | 'step2'>('closed');
  const [confirmText, setConfirmText] = useState('');

  const handleConfirmDeleteAll = () => {
    if (confirmText.trim().toUpperCase() !== 'XÓA') return;
    setConfirmStep('closed');
    setConfirmText('');
    onClearAllData();
  };

  const handleToggleReminder = async () => {
    if (settings.reminderEnabled) {
      onUpdateSettings({ ...settings, reminderEnabled: false });
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // Proceed gracefully
        }
      }
      if (Notification.permission === 'denied') {
        onNotifyInfo('Bạn đã chặn thông báo trình duyệt. Lịch nhắc vẫn được lưu trong ứng dụng.');
      } else {
        onNotifyInfo(`Đã bật nhắc học lúc ${settings.reminderTime} hàng ngày.`);
      }
    } else {
      onNotifyInfo(`Đã bật nhắc học lúc ${settings.reminderTime}.`);
    }

    onUpdateSettings({ ...settings, reminderEnabled: true });
  };

  return (
    <section
      aria-labelledby="settings-heading"
      className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-4rem)] px-4 py-5 md:px-8 md:py-7 space-y-6 max-w-3xl"
    >
      <header className="space-y-1">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8]">
          Tùy chỉnh hệ thống
        </p>
        <h1
          id="settings-heading"
          className="font-display-serif text-[26px] sm:text-[30px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
        >
          Cài đặt
        </h1>
        <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
          Tùy chỉnh mục tiêu hằng ngày, tốc độ đọc, giao diện và sao lưu dữ liệu.
        </p>
      </header>

      {/* P-Innovation 2027 Pitch Slide Launcher */}
      {onOpenPitchSlide && (
        <div className="studio-card rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 border border-[#2563EB]/30 bg-[#EFF6FF]/60 dark:bg-[#0F172A]">
          <div className="space-y-1 min-w-0 flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#2563EB] dark:text-[#60A5FA]">
              Cuộc thi P-Innovation 2027 · Đội Zeroo
            </p>
            <h2 className="text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Slide giới thiệu dự án LinguaLens (1 trang · 16:9 · PDF)
            </h2>
            <p className="text-[14px] text-[#475569] dark:text-[#94A3B8]">
              Đầy đủ 2 cột thuyết minh &amp; minh họa trực quan, cỡ chữ ≥ 18pt, sẵn sàng xuất file PDF nộp Ban Tổ chức.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPitchSlide}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors shrink-0"
          >
            <Presentation className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Mở Slide &amp; Xuất PDF</span>
          </button>
        </div>
      )}

      {/* Group 0: Cloud Account & Chrome Extension */}
      <div className="studio-card rounded-2xl overflow-hidden divide-y divide-[var(--border-hairline)]">
        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
              {authUser ? (
                <Cloud className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
              ) : (
                <CloudOff className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] shrink-0" aria-hidden="true" />
              )}
              <span>Tài khoản &amp; Đồng bộ đám mây (Firebase)</span>
            </h2>
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              {authUser
                ? `Đang đồng bộ tự động sổ từ vựng, thẻ FSRS và tiến độ cho ${authUser.email || authUser.displayName}.`
                : 'Đăng nhập Google để sao lưu & đồng bộ sổ từ vựng và Chrome Extension giữa mọi thiết bị.'}
            </p>
          </div>

          {authUser ? (
            <div className="flex items-center gap-3">
              {authUser.photoURL && (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Avatar'}
                  className="w-9 h-9 rounded-full object-cover border border-[var(--border-hairline)]"
                  referrerPolicy="no-referrer"
                />
              )}
              {onSignOutGoogle && (
                <button
                  type="button"
                  onClick={onSignOutGoogle}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#E11D48] hover:text-[#E11D48] dark:hover:text-[#FB7185] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              )}
            </div>
          ) : (
            onSignInGoogle && (
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignInGoogle}
                className="min-h-[42px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{authBusy ? 'Đang kết nối...' : 'Đăng nhập Google'}</span>
              </button>
            )
          )}
        </div>

        {onOpenExtensionStudio && (
          <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
                <Chrome className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                <span>LinguaLens eJOY Chrome Extension (MV3)</span>
              </h2>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                Tra từ bôi đen trên mọi trang web báo tiếng Anh &amp; gửi thẻ trực tiếp về Sổ từ của bạn.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenExtensionStudio}
                className="min-h-[40px] px-4 rounded-xl bg-[#0F172A] dark:bg-[#2563EB] hover:bg-[#1D4ED8] dark:hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Chrome className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Mở Extension Studio</span>
              </button>
              <a
                href="/api/extension/download.zip"
                download="lingualens-ejoy-extension.zip"
                className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                <span>Tải .ZIP</span>
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Group 1: Learning Goals & Schedule */}
      <div className="studio-card rounded-2xl overflow-hidden divide-y divide-[var(--border-hairline)]">
        <div className="p-5 sm:p-6 space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Ngôn ngữ học
          </h2>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              aria-pressed="true"
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] text-white text-[14px] font-semibold cursor-pointer"
            >
              Tiếng Anh
            </button>
            <button
              type="button"
              aria-disabled="true"
              onClick={() => onNotifyInfo('Tiếng Trung sẽ có ở bước sau')}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8] text-[14px] font-medium cursor-pointer"
            >
              Tiếng Trung · Sắp có
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Mục tiêu hoạt động mỗi ngày
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {DAILY_GOAL_OPTIONS.map((goal) => {
              const active = settings.dailyGoal === goal;
              return (
                <button
                  key={goal}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSettings({ ...settings, dailyGoal: goal })}
                  className={`min-h-[40px] min-w-[64px] px-4 py-2 rounded-xl text-[14px] font-semibold tabular-nums cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]'
                  }`}
                >
                  {goal} lượt
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Thẻ FSRS mới mỗi ngày
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {NEW_CARD_OPTIONS.map((count) => {
              const active = settings.newCardsPerDay === count;
              return (
                <button
                  key={count}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSettings({ ...settings, newCardsPerDay: count })}
                  className={`min-h-[40px] min-w-[64px] px-4 py-2 rounded-xl text-[14px] font-semibold tabular-nums cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]'
                  }`}
                >
                  {count} thẻ
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Nhắc học hàng ngày
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              aria-pressed={settings.reminderEnabled}
              onClick={() => void handleToggleReminder()}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                settings.reminderEnabled
                  ? 'bg-[#059669] text-white'
                  : 'border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]'
              }`}
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span>{settings.reminderEnabled ? 'Đang bật nhắc học' : 'Bật nhắc học'}</span>
            </button>

            <label htmlFor="reminder-time" className="sr-only">
              Giờ nhắc học
            </label>
            <input
              id="reminder-time"
              type="time"
              value={settings.reminderTime}
              onChange={(e) =>
                onUpdateSettings({ ...settings, reminderTime: e.target.value || '20:00' })
              }
              className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] tabular-nums [color-scheme:light] dark:[color-scheme:dark]"
            />
          </div>
        </div>
      </div>

      {/* Group 2: Display & Audio */}
      <div className="studio-card rounded-2xl overflow-hidden divide-y divide-[var(--border-hairline)]">
        <div className="p-5 sm:p-6 space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Chế độ hiển thị
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {THEME_OPTIONS.map((opt) => {
              const active = settings.themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSettings({ ...settings, themeMode: opt.id })}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-[14px] font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Tốc độ đọc mặc định
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {SPEED_OPTIONS.map((opt) => {
              const active = settings.speechSpeed === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSettings({ ...settings, speechSpeed: opt.id })}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-[14px] font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2563EB] text-white'
                      : 'border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Group 3: App & Data */}
      <div className="studio-card rounded-2xl overflow-hidden divide-y divide-[var(--border-hairline)]">
        <div className="p-5 sm:p-6 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
              <span>Ứng dụng trên điện thoại &amp; Store</span>
            </h2>
            {onPreviewSplash && (
              <button
                type="button"
                onClick={onPreviewSplash}
                className="min-h-[34px] px-3 rounded-lg border border-[var(--border-hairline)] hover:border-[#2563EB]/50 text-[12px] font-semibold text-[#2563EB] dark:text-[#60A5FA] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Xem màn hình khởi động</span>
              </button>
            )}
          </div>

          <PWAInstallButton onNotifyInfo={onNotifyInfo} />

          <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2 text-[13px] text-[#475569] dark:text-[#94A3B8]">
            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-1.5">
              <Store className="w-4 h-4 text-[#059669] dark:text-[#34D399]" aria-hidden="true" />
              <span>Đưa LinguaLens lên Google Play &amp; App Store</span>
            </p>
            <ul className="space-y-1.5 list-disc pl-4">
              <li>
                <strong>Chạy ngay trên điện thoại (PWA):</strong> Đã sẵn sàng biểu tượng, chế độ toàn màn hình và màn hình khởi động — mở link bằng Chrome (Android) hoặc Safari (iPhone) để cài lên màn hình chính.
              </li>
              <li>
                <strong>Đưa lên Google Play (Android):</strong> Dùng <strong>PWABuilder</strong> (Trusted Web Activity) nhập URL công khai của app để xuất gói <code>.aab</code> nộp thẳng Google Play Console.
              </li>
              <li>
                <strong>Đưa lên App Store &amp; Play Store bản Native:</strong> Đóng gói thư mục build <code>dist/</code> bằng <strong>Capacitor</strong> (<code>cap add ios</code> / <code>cap add android</code>) để xuất file <code>.ipa</code> và <code>.aab</code> giữ nguyên 100% giao diện &amp; camera.
              </li>
            </ul>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-2">
          <h2 className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Thông tin phiên bản
          </h2>
          <div className="space-y-1.5 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            <div className="flex items-center justify-between gap-3">
              <span>Ứng dụng</span>
              <span className="text-[#0F172A] dark:text-[#F1F5F9] font-semibold">
                LinguaLens · Đội Zeroo
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span>Lượt nhận diện hôm nay</span>
              <span className="text-[#0F172A] dark:text-[#F1F5F9] font-medium tabular-nums">
                {usageToday}/{dailyLimit}
              </span>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <button
            type="button"
            onClick={() => setConfirmStep('step1')}
            className="min-h-[44px] w-full sm:w-auto px-5 py-2 rounded-xl border border-[#E11D48]/35 text-[#E11D48] dark:text-[#FB7185] hover:bg-[#E11D48]/8 text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Xóa toàn bộ dữ liệu trên máy</span>
          </button>
        </div>
      </div>

      {/* Step 1 & Step 2 confirmation modal */}
      {confirmStep !== 'closed' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-data-title"
          className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111827] border border-[var(--border-hairline)] p-6 space-y-4 shadow-xl">
            <h2
              id="clear-data-title"
              className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]"
            >
              {confirmStep === 'step1'
                ? 'Xóa toàn bộ dữ liệu?'
                : 'Xác nhận lần cuối'}
            </h2>

            {confirmStep === 'step1' ? (
              <>
                <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                  Tất cả thẻ từ vựng, tiến độ ôn tập và cài đặt trên thiết bị này sẽ bị xóa vĩnh viễn.
                </p>
                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setConfirmStep('closed')}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmStep('step2')}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-[14px] font-semibold cursor-pointer"
                  >
                    Tiếp tục
                  </button>
                </div>
              </>
            ) : (
              <>
                <label
                  htmlFor="confirm-wipe-input"
                  className="block text-[15px] text-[#64748B] dark:text-[#94A3B8]"
                >
                  Nhập chữ <strong className="text-[#0F172A] dark:text-[#F1F5F9]">XÓA</strong> để xác nhận:
                </label>
                <input
                  id="confirm-wipe-input"
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="XÓA"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px]"
                />
                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmStep('closed');
                      setConfirmText('');
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={confirmText.trim().toUpperCase() !== 'XÓA'}
                    onClick={handleConfirmDeleteAll}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-40 text-white text-[14px] font-semibold cursor-pointer disabled:cursor-not-allowed"
                  >
                    Xác nhận xóa
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
