import {
  BookMarked,
  Camera,
  ChevronDown,
  Cloud,
  CloudOff,
  Film,
  LogIn,
  LogOut,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { DailyGoal, TabId, ThemeMode } from '../types/card';
import type { AppRoute } from '../utils/router';
import { PWAInstallButton } from './PWAInstallButton';

export interface AuthUserSummary {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface BottomTabBarProps {
  activeTab: TabId;
  activeRoute?: AppRoute;
  onSelectTab: (tab: TabId) => void;
  onNavigateRoute?: (route: AppRoute) => void;
  onOpenSavedWords?: () => void;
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

const MOBILE_TABS: { route: AppRoute; label: string; icon: typeof Camera }[] = [
  { route: 'camera', label: 'Camera', icon: Camera },
  { route: 'video', label: 'Video', icon: Film },
  { route: 'wordbooks', label: 'Bộ sưu tập', icon: BookMarked },
];

const DESKTOP_TABS: { route: AppRoute; label: string; icon: typeof Camera }[] = [
  { route: 'camera', label: 'Camera', icon: Camera },
  { route: 'video', label: 'Video', icon: Film },
  { route: 'wordbooks', label: 'Bộ sưu tập', icon: BookMarked },
];

function BrandMark() {
  const [failed, setFailed] = useState(false);
  return (
    <span className="w-9 h-9 rounded-xl overflow-hidden bg-[#F7F7F5] dark:bg-[#0F172A] flex items-center justify-center shrink-0">
      {!failed ? (
        <>
          <img
            src="/src/assets/images/lumi_companion_light_1797778666238.jpg"
            alt="Linh vật Lumi"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-contain scale-110 dark:hidden"
          />
          <img
            src="/src/assets/images/lumi_companion_dark_1797778664709.jpg"
            alt="Linh vật Lumi"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-contain scale-110 hidden dark:block"
          />
        </>
      ) : (
        <span className="text-[15px] font-bold text-[#2563EB] dark:text-[#60A5FA]">L</span>
      )}
    </span>
  );
}

export function BottomTabBar({
  activeTab,
  activeRoute,
  onSelectTab,
  onNavigateRoute,
  onOpenSavedWords,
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
  const currentRoute: AppRoute =
    activeRoute ||
    (activeTab === 'capture'
      ? 'camera'
      : activeTab === 'video'
        ? 'video'
        : activeTab === 'deck'
          ? 'wordbooks'
          : activeTab === 'learn'
            ? 'learn'
            : 'settings');

  const navigate = (route: AppRoute) => {
    if (onNavigateRoute) {
      onNavigateRoute(route);
      return;
    }
    if (route === 'camera') onSelectTab('capture');
    else if (route === 'video') onSelectTab('video');
    else if (route === 'wordbooks' || route === 'review') onSelectTab('deck');
    else if (route === 'learn') onSelectTab('learn');
    else if (route === 'settings') onSelectTab('settings');
  };
  const [accountOpen, setAccountOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const accountPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [authUser?.photoURL]);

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
      {/* Mobile compact sticky top header */}
      <header className="md:hidden sticky top-0 z-30 h-[54px] pt-[env(safe-area-inset-top)] px-3.5 bg-[#F3F2EC]/88 dark:bg-[#070A12]/86 backdrop-blur-xl border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 box-content">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="min-h-[44px] flex items-center gap-2 font-[family-name:var(--font-display)] text-[17px] font-bold tracking-tight text-[#0B1220] dark:text-[#F4F7FB] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BrandMark />
          <span>Hualolend</span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenSavedWords && (
            <button
              type="button"
              onClick={onOpenSavedWords}
              aria-label="Mở từ vựng đã lưu"
              className="min-h-[40px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-white/80 dark:bg-[#0F1523]/80 hover:border-[#2563EB]/45 text-[#0B1220] dark:text-[#F4F7FB] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <BookMarked className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">{deckCount} từ</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang chế độ Tối'}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#5B667A] dark:text-[#93A1B8] hover:text-[#0B1220] dark:hover:text-white hover:bg-[#0F172A]/[0.05] dark:hover:bg-white/[0.08] cursor-pointer transition-colors"
          >
            {isDark ? (
              <Sun className="w-[18px] h-[18px] text-[#FBBF24]" aria-hidden="true" />
            ) : (
              <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab(activeTab === 'settings' ? 'capture' : 'settings')}
            aria-label="Cài đặt"
            aria-current={activeTab === 'settings' ? 'page' : undefined}
            className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl cursor-pointer transition-colors ${
              activeTab === 'settings'
                ? 'text-[#2563EB] dark:text-[#60A5FA] bg-[#2563EB]/10 dark:bg-[#60A5FA]/15'
                : 'text-[#5B667A] dark:text-[#93A1B8] hover:text-[#0B1220] dark:hover:text-white hover:bg-[#0F172A]/[0.05] dark:hover:bg-white/[0.08]'
            }`}
          >
            <Settings className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile bottom tab dock */}
      <nav
        aria-label="Điều hướng chính"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF9F5]/92 dark:bg-[#0B101D]/90 backdrop-blur-xl border-t border-[var(--border-hairline)] pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_28px_rgba(15,23,42,0.07)] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.45)]"
      >
        <div className="grid grid-cols-3 h-[64px] px-2 py-1.5 gap-1">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive =
              currentRoute === tab.route ||
              (tab.route === 'wordbooks' && currentRoute === 'review');
            const showDueBadge = tab.route === 'wordbooks' && dueCount > 0;
            return (
              <button
                key={tab.route}
                type="button"
                onClick={() => navigate(tab.route)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-h-[48px] min-w-[44px] rounded-2xl flex flex-col items-center justify-center gap-1 px-1 transition-all cursor-pointer active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#2563EB] ${
                  isActive
                    ? 'bg-[#2563EB]/[0.09] dark:bg-[#60A5FA]/[0.14] text-[#2563EB] dark:text-[#60A5FA] font-semibold'
                    : 'text-[#5B667A] dark:text-[#93A1B8] hover:text-[#0B1220] dark:hover:text-white font-medium'
                }`}
              >
                <span className="relative inline-flex">
                  <Icon
                    className="w-[20px] h-[20px] shrink-0"
                    strokeWidth={isActive ? 2.3 : 1.75}
                    aria-hidden="true"
                  />
                  {showDueBadge && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#E11D48] text-white text-[10px] font-bold leading-[17px] text-center tabular-nums ring-2 ring-white dark:ring-[#0B101D]">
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

      {/* Desktop 3-Zone Frosted Studio Top Navigation */}
      <header className="hidden md:block sticky top-0 z-30 w-full bg-[#F3F3F0]/90 dark:bg-[#070A12]/88 backdrop-blur-xl border-b border-[var(--border-hairline)]">
        <div className="max-w-[1360px] mx-auto h-16 px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
          >
            <BrandMark />
            <span className="font-[family-name:var(--font-display)] text-[20px] font-bold tracking-[-0.03em] text-[#0B1220] dark:text-[#F4F7FB] whitespace-nowrap">
              Hualolend
            </span>
          </button>

          {/* Zone 2: Clean Text Navigation Links */}
          <nav
            aria-label="Điều hướng máy tính"
            className="flex items-center gap-8 min-w-0"
          >
            {DESKTOP_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive =
                currentRoute === tab.route ||
                (tab.route === 'wordbooks' && currentRoute === 'review');
              const showDueBadge = tab.route === 'wordbooks' && dueCount > 0;
              return (
                <button
                  key={tab.route}
                  type="button"
                  onClick={() => navigate(tab.route)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-16 px-1 text-[14.5px] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                    isActive
                      ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#0B1220] dark:text-white font-semibold'
                      : 'border-transparent text-[#566074] dark:text-[#93A1B8] hover:text-[#0B1220] dark:hover:text-white font-medium'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'opacity-60'
                    }`}
                    strokeWidth={isActive ? 2.1 : 1.75}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                  {showDueBadge && (
                    <span className="text-[12px] font-medium text-[#566074] dark:text-[#93A1B8] tabular-nums">
                      ({dueCount > 99 ? '99+' : dueCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Clean Account & Theme Control */}
          <div className="flex items-center gap-2 shrink-0">
            <div ref={accountPopoverRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((v) => !v)}
                aria-expanded={accountOpen}
                aria-label="Tài khoản, tiến độ và cài đặt"
                className="min-h-[40px] pl-1.5 pr-3 rounded-full border border-transparent hover:border-[var(--border-hairline)] bg-transparent hover:bg-white/80 dark:hover:bg-[#111827] flex items-center gap-2 cursor-pointer transition-colors"
              >
                {authUser?.photoURL && !avatarFailed ? (
                  <img
                    src={authUser.photoURL}
                    alt={firstDisplayName}
                    onError={() => setAvatarFailed(true)}
                    className="w-7 h-7 rounded-full object-cover shrink-0"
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
                <div className="absolute right-0 mt-2 w-72 rounded-3xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] shadow-xl p-4 space-y-3.5 z-50">
                  <div className="space-y-2 pb-3 border-b border-[var(--border-hairline)]">
                    {authUser ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-[#0F172A] dark:text-white truncate">
                            {authUser.displayName || 'Học viên Hualolend'}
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
                            className="duo-btn-blue w-full min-h-[42px] px-3.5 rounded-2xl text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
