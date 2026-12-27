import { ArrowRight } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { ROUTE_PATHS, type AppRoute } from '../utils/router';

interface GuidesPageProps {
  onNavigate: (route: AppRoute) => void;
}

type GuideCategory = 'all' | 'video' | 'reading' | 'memory';

interface GuideItem {
  id: string;
  category: Exclude<GuideCategory, 'all'>;
  categoryLabel: string;
  readTime: string;
  title: string;
  excerpt: string;
  steps: string[];
  actionLabel: string;
  actionRoute: AppRoute;
}

const GUIDE_ITEMS: GuideItem[] = [
  {
    id: 'daily-15min',
    category: 'memory',
    categoryLabel: 'Ghi nhớ FSRS',
    readTime: '3 phút đọc',
    title: 'Lộ trình 15 phút mỗi ngày với trọn bộ Hualolend',
    excerpt:
      'Kết hợp Camera, xem 1 clip ngắn trên Hualo Video và ôn thẻ đến hạn để duy trì phản xạ tiếng Anh đều đặn.',
    steps: [
      'Dành 5 phút đầu ôn hết thẻ đến hạn trong mục Ôn tập FSRS để củng cố trí nhớ dài hạn.',
      'Dành 7 phút xem 1 video ngắn trên Hualo Video hoặc YouTube có bật phụ đề song ngữ, bấm lưu tối đa 3–5 từ thực sự hữu ích.',
      'Dành 3 phút cuối chụp 1 đồ vật quanh bàn học bằng Camera hoặc lướt đọc một bài báo tiếng Anh với tiện ích Chrome.',
    ],
    actionLabel: 'Bắt đầu ôn tập FSRS',
    actionRoute: 'review',
  },
  {
    id: 'shadowing-hotkeys',
    category: 'video',
    categoryLabel: 'Video & Nghe',
    readTime: '4 phút đọc',
    title: 'Luyện Shadowing hiệu quả bằng phím tắt trên YouTube',
    excerpt:
      'Cách dùng bộ phím A, S, D, R, L và chế độ làm mờ tiếng Việt để cải thiện ngữ điệu và khả năng nghe tự nhiên.',
    steps: [
      'Mở một video YouTube có phụ đề rõ ràng và bật chế độ phụ đề song ngữ từ tiện ích Hualolend.',
      'Nhấn R để bật tự dừng cuối mỗi câu, nghe thật kỹ rồi nhại lại đúng nhịp và trọng âm trước khi sang câu tiếp.',
      'Chuyển sang chế độ Mờ VI (phím V) ở lần xem thứ hai để não tự đoán nghĩa trước khi rê chuột kiểm tra.',
      'Xuất phụ đề .SRT hoặc .TXT ngay trong ngăn Transcript nếu bạn muốn in ra ôn lại.',
    ],
    actionLabel: 'Mở Hualo Video',
    actionRoute: 'video',
  },
  {
    id: 'web-bilingual',
    category: 'reading',
    categoryLabel: 'Đọc hiểu Web',
    readTime: '3 phút đọc',
    title: 'Đọc báo tiếng Anh dài mà không phải tra từng từ thủ công',
    excerpt:
      'Sử dụng dịch song ngữ Inline và tóm tắt AI của tiện ích Chrome để nắm trọn ý chính trước khi lưu từ vựng CEFR.',
    steps: [
      'Với bài báo tiếng Anh trên web, nhấn Dịch song ngữ (Inline) trong tiện ích Chrome để hiển thị tiếng Việt ngay dưới mỗi đoạn.',
      'Dùng nút Tóm tắt AI 1 chạm để xem nhanh các ý chính tiếng Việt và danh sách từ vựng trọng tâm.',
      'Bấm chọn lưu các từ hữu ích vào đúng sổ từ vựng để ôn lại theo lịch FSRS trên web.',
    ],
    actionLabel: 'Xem tiện ích Chrome',
    actionRoute: 'extension',
  },
  {
    id: 'extension-wordbooks',
    category: 'memory',
    categoryLabel: 'Ghi nhớ FSRS',
    readTime: '2 phút đọc',
    title: 'Tổ chức sổ từ theo chủ đề để không bị ngợp',
    excerpt:
      'Mẹo chọn đúng sổ từ ngay trong popup Extension giúp tách biệt từ vựng giao tiếp hằng ngày, video và tài liệu chuyên ngành.',
    steps: [
      'Tạo các sổ từ rõ mục tiêu như Hualo Video, Giao tiếp công sở, hoặc Đọc hiểu Web.',
      'Mở popup Chrome Extension, chọn sẵn sổ từ mặc định trước khi bắt đầu phiên xem video hoặc đọc báo.',
      'Khi ôn tập FSRS, lọc theo từng sổ từ để tập trung vào chủ đề bạn cần dùng trước.',
    ],
    actionLabel: 'Quản lý Bộ sưu tập',
    actionRoute: 'wordbooks',
  },
];

const CATEGORIES: { id: GuideCategory; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'video', label: 'Video & Nghe' },
  { id: 'reading', label: 'Đọc hiểu Web' },
  { id: 'memory', label: 'Ghi nhớ FSRS' },
];

export function GuidesPage({ onNavigate }: GuidesPageProps) {
  const [category, setCategory] = useState<GuideCategory>('all');
  const [activeGuideId, setActiveGuideId] = useState<string>(GUIDE_ITEMS[0].id);

  const visibleGuides =
    category === 'all' ? GUIDE_ITEMS : GUIDE_ITEMS.filter((g) => g.category === category);
  const activeGuide =
    visibleGuides.find((g) => g.id === activeGuideId) ?? visibleGuides[0] ?? GUIDE_ITEMS[0];

  const handleLink = (route: AppRoute) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(route);
  };

  return (
    <div className="w-full bg-white dark:bg-[#070A12]">
      <section className="bg-gradient-to-b from-[#E0F2FE]/80 via-[#F0F9FF] to-white dark:from-[#0B1933] dark:via-[#081020] dark:to-[#070A12] border-b border-[#E2E8F0] dark:border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-4">
          <p className="text-[13.5px] font-bold text-[#0284C7] dark:text-[#38BDF8]">
            Cẩm nang học tập Hualolend
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-[clamp(2.1rem,4vw,3.2rem)] font-bold leading-tight text-[#0B1220] dark:text-white max-w-3xl [text-wrap:balance]">
            Hướng dẫn &amp; phương pháp học hiệu quả
          </h1>
          <p className="text-[16px] leading-relaxed text-[#334155] dark:text-[#CBD5E1] max-w-2xl">
            Những quy trình thực tế giúp bạn kết hợp mượt mà tiện ích Chrome, Camera, Video song ngữ và FSRS mỗi ngày.
          </p>

          <div
            role="tablist"
            aria-label="Chủ đề hướng dẫn"
            className="pt-2 inline-flex flex-wrap p-1 rounded-full bg-white/90 dark:bg-[#0F172A] border border-[#BAE6FD] dark:border-white/15 gap-1 shadow-xs"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={category === cat.id}
                onClick={() => setCategory(cat.id)}
                className={`min-h-[38px] px-4 rounded-full text-[13.5px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  category === cat.id
                    ? 'bg-[#0284C7] text-white'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1220] dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-5 space-y-3">
          {visibleGuides.map((guide) => {
            const selected = guide.id === activeGuide.id;
            return (
              <button
                key={guide.id}
                type="button"
                onClick={() => setActiveGuideId(guide.id)}
                className={`w-full rounded-2xl p-5 text-left space-y-1.5 cursor-pointer transition-all border ${
                  selected
                    ? 'bg-[#E0F2FE]/80 dark:bg-[#0F1F3A] border-[#0284C7] dark:border-[#38BDF8] shadow-sm'
                    : 'bg-[#F8FAFC] dark:bg-[#0B101D] border-[#E2E8F0] dark:border-white/10 hover:border-[#7DD3FC]'
                }`}
              >
                <div className="text-[12.5px] text-[#475569] dark:text-[#94A3B8] flex items-center gap-2">
                  <span
                    className={
                      selected ? 'font-bold text-[#0284C7] dark:text-[#38BDF8]' : 'font-semibold'
                    }
                  >
                    {guide.categoryLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{guide.readTime}</span>
                </div>
                <h2 className="text-[17.5px] font-bold text-[#0B1220] dark:text-white leading-snug">
                  {guide.title}
                </h2>
                <p className="text-[14px] text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {guide.excerpt}
                </p>
              </button>
            );
          })}
        </div>

        <article className="lg:col-span-7 rounded-3xl border border-[#BAE6FD] dark:border-white/10 bg-[#F0F9FF]/60 dark:bg-[#0B101D] p-6 sm:p-9 space-y-6 shadow-sm">
          <div className="space-y-2 border-b border-[#BAE6FD]/80 dark:border-white/10 pb-5">
            <div className="text-[13px] text-[#475569] dark:text-[#94A3B8] flex items-center gap-2">
              <span className="font-bold text-[#0284C7] dark:text-[#38BDF8]">
                {activeGuide.categoryLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeGuide.readTime}</span>
            </div>
            <h2 className="font-[family-name:var(--font-display)] text-[26px] sm:text-[32px] font-bold leading-tight text-[#0B1220] dark:text-white">
              {activeGuide.title}
            </h2>
            <p className="text-[15.5px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
              {activeGuide.excerpt}
            </p>
          </div>

          <ol className="space-y-4">
            {activeGuide.steps.map((stepText, idx) => (
              <li key={idx} className="flex items-start gap-4">
                <span className="w-7 h-7 rounded-full bg-[#0284C7] text-white font-mono text-[12.5px] font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <p className="text-[15.5px] leading-[1.65] text-[#0B1220] dark:text-[#F4F7FB]">
                  {stepText}
                </p>
              </li>
            ))}
          </ol>

          <div className="pt-4 border-t border-[#BAE6FD]/80 dark:border-white/10">
            <a
              href={ROUTE_PATHS[activeGuide.actionRoute]}
              onClick={handleLink(activeGuide.actionRoute)}
              className="min-h-[48px] px-6 py-3 rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#0B1220] text-[15px] font-bold inline-flex items-center gap-2 transition-all hover:-translate-y-0.5 whitespace-nowrap"
            >
              <span>{activeGuide.actionLabel}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </article>
      </section>
    </div>
  );
}
