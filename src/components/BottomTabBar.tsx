import {
  BookMarked,
  Camera,
  ChevronDown,
  Cloud,
  CloudOff,
  Compass,
  Film,
  LogIn,
  LogOut,
  Moon,
  Presentation,
  Settings,
  Sun,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DailyGoal, TabId, ThemeMode } from '../types/card';
import { PWAInstallButton } from './PWAInstallButton';

export interface AuthUserSummary {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface BottomTabBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenSavedWords?: () => void;
  onOpenPitchSlide?: () => void;
  authUser?: AuthUserSummary | null;
  authBusy?: boolean;
  onSignInGoogle?: () => void;
  onSignOutGoogle?: () => void;
  deckCount: number;
  dueCount?: number;
  todayCount?: number;
  dailyGoal?: DailyGoal;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onNotifyInfo?: (text: string) => void;
}

const MOBILE_TABS: { id: TabId; label: string; icon: typeof Camera }[] = [
  { id: 'capture', label: 'Camera Dex', icon: Camera },
  { id: 'video', label: 'Video eJOY', icon: Film },
  { id: 'learn', label: 'Lộ trình', icon: Compass },
  { id: 'deck', label: 'Sổ từ', icon: BookMarked },
];

const DESKTOP_TABS: { id: TabId; label: string; icon: typeof Camera }[] = [
  { id: 'capture', label: 'Camera Dex', icon: Camera },
  { id: 'video', label: 'Video eJOY', icon: Film },
  { id: 'learn', label: 'Lộ trình', icon: Compass },
  { id: 'deck', label: 'Sổ từ', icon: BookMarked },
];

function BrandMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="10" fill="#2563EB" />
      <path
        d="M9 13V10C9 9.45 9.45 9 10 9H13M23 9H26C26.55 9 27 9.45 27 10V13M27 23V26C27 26.55 26.55 27 26 27H23M13 27H10C9.45 27 9 26.55 9 26V23"
        stroke="white"
        strokeOpacity="0.65"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M15.2 13.5L22.8 18L15.2 22.5V13.5Z" fill="white" />
    </svg>
  );
}

export function BottomTabBar({
  activeTab,
  onSelectTab,
  onOpenSavedWords,
  onOpenPitchSlide,
  authUser,
  authBusy = false,
  onSignInGoogle,
  onSignOutGoogle,
  deckCount,
  dueCount = 0,
  todayCount = 0,
  dailyGoal = 10,
  themeMode,
  onToggleTheme,
  onNotifyInfo,
}: BottomTabBarProps) {
  const [accountOpen, setAccountOpen] = useState(false);
  const accountPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (accountPopoverRef.current && !accountPopoverRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

  const goalPct = Math.min(100, Math.round((todayCount / Math.max(1, dailyGoal)) * 100));
  const ringRadius = 14;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - goalPct / 100);
  const isDark = themeMode === 'dark';

  const firstDisplayName =
    authUser?.displayName?.trim().split(/\s+/).slice(-1)[0] ||
    authUser?.email?.split('@')[0] ||
    'Tài khoản';

  return (
    <>
      {/* Mobile compact sticky top header (consumer App Store style) */}
      <header className="md:hidden sticky top-0 z-30 h-12 px-3 bg-white/95 dark:bg-[#090D16]/95 backdrop-blur-md border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelectTab('capture')}
          className="min-h-[44px] flex items-center gap-2 font-[family-name:var(--font-display)] text-[17px] font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BrandMark />
          <span>LinguaLens</span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenSavedWords && (
            <button
              type="button"
              onClick={onOpenSavedWords}
              aria-label="Mở từ vựng đã lưu"
              className="min-h-[36px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookMarked className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{deckCount} từ</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang chế độ Tối'}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer transition-colors"
          >
            {isDark ? (
              <Sun className="w-[17px] h-[17px] text-[#FBBF24]" aria-hidden="true" />
            ) : (
              <Moon className="w-[17px] h-[17px]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab(activeTab === 'settings' ? 'capture' : 'settings')}
            aria-label="Cài đặt"
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl cursor-pointer transition-colors ${
              activeTab === 'settings'
                ? 'text-[#2563EB] dark:text-[#60A5FA] bg-[#2563EB]/10 dark:bg-[#3B82F6]/15'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
            }`}
          >
            <Settings className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Điều hướng chính"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-t border-[var(--border-hairline)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-[60px] px-1.5 py-1 gap-1">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const showDueBadge = tab.id === 'deck' && dueCount > 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-h-[46px] min-w-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 px-1 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB] ${
                  isActive
                    ? 'bg-[#EFF6FF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] font-bold'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white font-medium'
                }`}
              >
                <span className="relative inline-flex">
                  <Icon
                    className="w-[19px] h-[19px] shrink-0"
                    strokeWidth={isActive ? 2.4 : 1.8}
                    aria-hidden="true"
                  />
                  {showDueBadge && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#E11D48] text-white text-[10px] font-bold leading-4 text-center tabular-nums">
                      {dueCount > 99 ? '99+' : dueCount}
                    </span>
                  )}
                </span>
                <span className="text-[11px] leading-none whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Desktop 3-Zone Clean Sticky Studio Top Navigation */}
      <header className="hidden md:block sticky top-0 z-30 w-full bg-white/90 dark:bg-[#090D16]/90 backdrop-blur-md border-b border-[var(--border-hairline)]">
        <div className="max-w-[1360px] mx-auto h-15 px-6 lg:px-8 flex items-center justify-between gap-6">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => onSelectTab('capture')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
          >
            <BrandMark />
            <span className="font-[family-name:var(--font-display)] text-[20px] font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap">
              LinguaLens
            </span>
          </button>

          {/* Zone 2: Crisp Nav Links */}
          <nav
            aria-label="Điều hướng máy tính"
            className="flex items-stretch h-15 gap-1 lg:gap-1.5 min-w-0"
          >
            {DESKTOP_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const showDueBadge = tab.id === 'deck' && dueCount > 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative px-2.5 lg:px-3.5 text-[14px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                    isActive
                      ? 'text-[#2563EB] dark:text-[#60A5FA] font-semibold'
                      : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white font-medium'
                  }`}
                >
                  <span>{tab.label}</span>
                  {showDueBadge && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#E11D48] text-white text-[11px] font-bold leading-none tabular-nums">
                      {dueCount > 99 ? '99+' : dueCount}
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-2.5 right-2.5 h-[2px] bg-[#2563EB] dark:bg-[#60A5FA] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Saved Words, Slide & Account Popover */}
          <div className="flex items-center gap-2 shrink-0">
            {onOpenSavedWords && (
              <button
                type="button"
                onClick={onOpenSavedWords}
                className="min-h-[36px] px-3 rounded-lg border border-[var(--border-hairline)] bg-white dark:bg-[#111827] hover:border-[#2563EB]/50 text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <BookMarked className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                <span>Từ đã lưu</span>
                <span className="text-[12px] font-bold tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
                  {deckCount}
                </span>
              </button>
            )}

            <div ref={accountPopoverRef} className="relative pl-1">
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                aria-expanded={accountOpen}
                aria-label="Tài khoản, tiến độ và cài đặt"
                className="min-h-[36px] pl-1.5 pr-2.5 rounded-full border border-[var(--border-hairline)] bg-white dark:bg-[#111827] hover:border-[#2563EB]/45 dark:hover:border-[#60A5FA]/45 flex items-center gap-2 cursor-pointer transition-colors"
              >
                {authUser?.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={firstDisplayName}
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="relative w-7 h-7 shrink-0 flex items-center justify-center">
                    <svg className="w-7 h-7 -rotate-90" viewBox="0 0 34 34" aria-hidden="true">
                      <circle
                        cx="17"
                        cy="17"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        className="text-slate-200 dark:text-slate-700"
                      />
                      <circle
                        cx="17"
                        cy="17"
                        r={ringRadius}
                        fill="none"
                        stroke="#2563EB"
                        className="dark:stroke-[#60A5FA]"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                      />
                    </svg>
                    <span className="absolute text-[9px] font-bold tabular-nums text-[#0F172A] dark:text-white">
                      {goalPct}
                    </span>
                  </div>
                )}

                <span className="hidden lg:inline text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap">
                  {firstDisplayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8] shrink-0" aria-hidden="true" />
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] shadow-xl p-4 space-y-3.5 z-50">
                  <div className="space-y-2 pb-3 border-b border-[var(--border-hairline)]">
                    {authUser ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-[#0F172A] dark:text-white truncate">
                            {authUser.displayName || 'Học viên LinguaLens'}
                          </p>
                          <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {authUser.email}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] dark:text-[#34D399] shrink-0">
                          <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cloud</span>
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[#0F172A] dark:text-white">
                            Đồng bộ đám mây
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                            <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Trên máy</span>
                          </span>
                        </div>
                        {onSignInGoogle && (
                          <button
                            type="button"
                            disabled={authBusy}
                            onClick={() => {
                              onSignInGoogle();
                              setAccountOpen(false);
                            }}
                            className="w-full min-h-[38px] px-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
                          >
                            <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{authBusy ? 'Đang đăng nhập...' : 'Đăng nhập Google'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 pt-1">
                    {onNotifyInfo && (
                      <div className="pb-1">
                        <PWAInstallButton compact onNotifyInfo={onNotifyInfo} />
                      </div>
                    )}
                    {onOpenPitchSlide && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenPitchSlide();
                          setAccountOpen(false);
                        }}
                        className="w-full min-h-[38px] px-3 rounded-xl hover:bg-[#EFF6FF] dark:hover:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] text-[13px] font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <Presentation className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Slide P-Innovation 2027 (PDF)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onToggleTheme}
                      className="w-full min-h-[38px] px-3 rounded-xl hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[13px] font-medium text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      {isDark ? (
                        <Sun className="w-4 h-4 text-[#FBBF24]" aria-hidden="true" />
                      ) : (
                        <Moon className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                      )}
                      <span>{isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang chế độ Tối'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectTab('settings');
                        setAccountOpen(false);
                      }}
                      className={`w-full min-h-[38px] px-3 rounded-xl text-[13px] font-medium flex items-center gap-2 cursor-pointer transition-colors ${
                        activeTab === 'settings'
                          ? 'bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA] font-semibold'
                          : 'hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9]'
                      }`}
                    >
                      <Settings className="w-4 h-4" aria-hidden="true" />
                      <span>Cài đặt ứng dụng</span>
                    </button>

                    {authUser && onSignOutGoogle && (
                      <button
                        type="button"
                        onClick={() => {
                          onSignOutGoogle();
                          setAccountOpen(false);
                        }}
                        className="w-full min-h-[38px] px-3 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[13px] font-medium text-[#E11D48] dark:text-[#FB7185] flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Đăng xuất Google</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
