import type { MouseEvent } from 'react';
import lumiCompanionDark from '../assets/images/lumi_companion_dark_1797778664709.jpg';
import lumiCompanionLight from '../assets/images/lumi_companion_light_1797778666238.jpg';
import { ROUTE_PATHS, type AppRoute } from '../utils/router';

interface SiteFooterProps {
  onNavigate: (route: AppRoute) => void;
  className?: string;
  showExtensionLinks?: boolean;
}

export function SiteFooter({
  onNavigate,
  className = '',
  showExtensionLinks = true,
}: SiteFooterProps) {
  const handleLink = (route: AppRoute) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <footer
      className={`border-t border-[#E2E8F0] dark:border-white/10 bg-[#F8FAFC] dark:bg-[#060910] text-[#475569] dark:text-[#94A3B8] ${className}`}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-3">
          <a
            href={ROUTE_PATHS.home}
            onClick={handleLink('home')}
            className="inline-flex items-center gap-2.5"
          >
            <span className="w-8 h-8 rounded-lg overflow-hidden bg-[#E0F2FE] dark:bg-[#0F1F3A] flex items-center justify-center shrink-0">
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
            <span className="font-[family-name:var(--font-display)] text-[19px] font-bold tracking-[-0.02em] text-[#0284C7] dark:text-[#38BDF8]">
              Hualolend
            </span>
          </a>
          <p className="text-[14px] leading-relaxed max-w-sm">
            {showExtensionLinks
              ? 'Hệ sinh thái học tiếng Anh từ đời thực: quét vật thể bằng Camera AI, xem video song ngữ trên Hualo Video, tra từ trên trình duyệt và ghi nhớ bền vững bằng FSRS.'
              : 'Không gian học tiếng Anh từ đời thực: quét vật thể bằng Camera AI, xem video song ngữ trên Hualo Video và ghi nhớ bền vững bằng FSRS.'}
          </p>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-[13px] font-semibold text-[#0B1220] dark:text-[#F4F7FB]">
            Sản phẩm
          </h3>
          <ul className="space-y-2 text-[14px]">
            <li>
              <a
                href={ROUTE_PATHS.camera}
                onClick={handleLink('camera')}
                className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
              >
                Camera
              </a>
            </li>
            <li>
              <a
                href={ROUTE_PATHS.video}
                onClick={handleLink('video')}
                className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
              >
                Hualo Video
              </a>
            </li>
            {showExtensionLinks && (
              <li>
                <a
                  href={ROUTE_PATHS.extension}
                  onClick={handleLink('extension')}
                  className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
                >
                  Tiện ích Chrome
                </a>
              </li>
            )}
          </ul>
        </div>

        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-[13px] font-semibold text-[#0B1220] dark:text-[#F4F7FB]">
            Học tập
          </h3>
          <ul className="space-y-2 text-[14px]">
            <li>
              <a
                href={ROUTE_PATHS.wordbooks}
                onClick={handleLink('wordbooks')}
                className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
              >
                Bộ sưu tập &amp; Sổ từ
              </a>
            </li>
            <li>
              <a
                href={ROUTE_PATHS.review}
                onClick={handleLink('review')}
                className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
              >
                Ôn tập FSRS
              </a>
            </li>
            <li>
              <a
                href={ROUTE_PATHS.learn}
                onClick={handleLink('learn')}
                className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
              >
                Lộ trình học tập
              </a>
            </li>
            <li>
              <a
                href={ROUTE_PATHS.guides}
                onClick={handleLink('guides')}
                className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
              >
                Hướng dẫn &amp; Mẹo học
              </a>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-3 space-y-3">
          <h3 className="text-[13px] font-semibold text-[#0B1220] dark:text-[#F4F7FB]">
            Tài nguyên &amp; Đồng bộ
          </h3>
          <ul className="space-y-2 text-[14px]">
            <li>
              <a
                href={ROUTE_PATHS.settings}
                onClick={handleLink('settings')}
                className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
              >
                Cài đặt &amp; Tài khoản Cloud
              </a>
            </li>
            <li>
              <a
                href={ROUTE_PATHS.pitch}
                onClick={handleLink('pitch')}
                className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
              >
                Bài thuyết trình (Pitch Deck)
              </a>
            </li>
            {showExtensionLinks && (
              <li>
                <a
                  href="/api/extension/download.zip"
                  download="hualolend-ejoy-extension.zip"
                  className="hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors"
                >
                  Tải Chrome Extension (.zip)
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-[var(--border-hairline)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
          <span>© 2026 Hualolend. Học tiếng Anh từ đời thực.</span>
          <div className="flex items-center gap-4">
            <a
              href={ROUTE_PATHS.home}
              onClick={handleLink('home')}
              className="hover:text-[#0B1220] dark:hover:text-white transition-colors"
            >
              Trang chủ
            </a>
            {showExtensionLinks && (
              <a
                href={ROUTE_PATHS.extension}
                onClick={handleLink('extension')}
                className="hover:text-[#0B1220] dark:hover:text-white transition-colors"
              >
                Extension
              </a>
            )}
            <a
              href={ROUTE_PATHS.guides}
              onClick={handleLink('guides')}
              className="hover:text-[#0B1220] dark:hover:text-white transition-colors"
            >
              Hướng dẫn
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
