import { Menu, Moon, Sun, X } from 'lucide-react';
import { useEffect, useState, type MouseEvent } from 'react';
import lumiCompanionDark from '../assets/images/lumi_companion_dark_1797778664709.jpg';
import lumiCompanionLight from '../assets/images/lumi_companion_light_1797778666238.jpg';
import type { ThemeMode } from '../types/card';
import { ROUTE_PATHS, type AppRoute } from '../utils/router';

interface PublicHeaderProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
}

const PUBLIC_NAV_ITEMS: { route: AppRoute; label: string }[] = [
  { route: 'home', label: 'Trang chủ' },
  { route: 'extension', label: 'Tiện ích Chrome' },
  { route: 'guides', label: 'Hướng dẫn' },
  { route: 'video', label: 'Hualo Video' },
];

export function PublicHeader({
  activeRoute,
  onNavigate,
  themeMode,
  onToggleTheme,
}: PublicHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const isDark = themeMode === 'dark';

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const handleLink = (route: AppRoute) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-[#070A12]/92 backdrop-blur-xl border-b border-[#E2E8F0] dark:border-white/10">
      <div className="max-w-[1280px] mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <a
          href={ROUTE_PATHS.home}
          onClick={handleLink('home')}
          className="flex items-center gap-2.5 shrink-0 focus-visible:outline-2 focus-visible:outline-[#0284C7] rounded-lg"
        >
          <span className="w-9 h-9 rounded-xl overflow-hidden bg-[#E0F2FE] dark:bg-[#0F1F3A] flex items-center justify-center shrink-0">
            <img
              src={lumiCompanionLight}
              alt="Linh vật Lumi"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain scale-110 dark:hidden"
            />
            <img
              src={lumiCompanionDark}
              alt="Linh vật Lumi"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain scale-110 hidden dark:block"
            />
          </span>
          <span className="font-[family-name:var(--font-display)] text-[20px] font-bold tracking-[-0.03em] text-[#0B1220] dark:text-white whitespace-nowrap">
            Hualolend
          </span>
        </a>

        <nav aria-label="Điều hướng hệ sinh thái" className="hidden md:flex items-center gap-8">
          {PUBLIC_NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <a
                key={item.route}
                href={ROUTE_PATHS[item.route]}
                onClick={handleLink(item.route)}
                aria-current={isActive ? 'page' : undefined}
                className={`h-16 inline-flex items-center text-[14.5px] whitespace-nowrap border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                  isActive
                    ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#0B1220] dark:text-white font-semibold'
                    : 'border-transparent text-[#566074] dark:text-[#93A1B8] hover:text-[#0B1220] dark:hover:text-white font-medium'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang chế độ Tối'}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#566074] dark:text-[#93A1B8] hover:text-[#0B1220] dark:hover:text-white hover:bg-[#0F172A]/[0.05] dark:hover:bg-white/[0.08] cursor-pointer transition-colors"
          >
            {isDark ? (
              <Sun className="w-[18px] h-[18px] text-[#FBBF24]" aria-hidden="true" />
            ) : (
              <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
            )}
          </button>

          <a
            href={ROUTE_PATHS.camera}
            onClick={handleLink('camera')}
            className="hidden sm:inline-flex min-h-[40px] px-5 py-2 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold items-center whitespace-nowrap transition-colors"
          >
            Mở ứng dụng
          </a>

          <button
            type="button"
            aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden min-w-[42px] min-h-[42px] rounded-xl flex items-center justify-center text-[#0B1220] dark:text-[#F4F7FB] hover:bg-[#0F172A]/[0.05] dark:hover:bg-white/[0.08] cursor-pointer"
          >
            {menuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="md:hidden border-t border-[var(--border-hairline)] bg-[#FAF9F5] dark:bg-[#0B101D] px-4 py-3 space-y-1"
        >
          {PUBLIC_NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <a
                key={item.route}
                href={ROUTE_PATHS[item.route]}
                onClick={handleLink(item.route)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] px-3 rounded-xl flex items-center text-[15px] transition-colors ${
                  isActive
                    ? 'bg-[#2563EB]/[0.08] text-[#2563EB] dark:text-[#60A5FA] font-semibold'
                    : 'text-[#0B1220] dark:text-[#F4F7FB] font-medium hover:bg-[#0F172A]/[0.04] dark:hover:bg-white/[0.06]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <a
            href={ROUTE_PATHS.camera}
            onClick={handleLink('camera')}
            className="mt-2 min-h-[44px] w-full px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold flex items-center justify-center transition-colors"
          >
            Mở ứng dụng
          </a>
        </nav>
      )}
    </header>
  );
}
