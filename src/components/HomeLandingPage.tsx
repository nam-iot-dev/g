import {
  ArrowRight,
  BookmarkCheck,
  Camera,
  CheckCircle2,
  Chrome,
  Film,
  Play,
  Volume2,
} from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import cameraScanImg from '../assets/images/hualolend_camera_scan_1797848335496.jpg';
import lumiCompanionDark from '../assets/images/lumi_companion_dark_1797778664709.jpg';
import lumiCompanionLight from '../assets/images/lumi_companion_light_1797778666238.jpg';
import { ROUTE_PATHS, type AppRoute } from '../utils/router';

interface HomeLandingPageProps {
  wordCount: number;
  wordbookCount: number;
  onNavigate: (route: AppRoute) => void;
}

const HERO_BENEFITS = [
  'Học tiếng Anh qua video YouTube, Netflix và bài báo web thực tế',
  'Xem phụ đề song ngữ Anh – Việt kèm phiên âm IPA chuẩn US/UK',
  'Chụp đồ vật bằng Camera AI để học từ vựng ngay quanh bạn',
  'Tra từ, dịch đoạn Inline và tóm tắt AI ngay trên trình duyệt Chrome',
  'Lưu từ vựng vào Sổ từ và ghi nhớ lâu bằng thuật toán FSRS',
];

const HERO_DEMO_WORDS: Record<
  string,
  { phonetic: string; pos: string; meaning: string }
> = {
  momentum: {
    phonetic: '/məˈmen.təm/',
    pos: 'danh từ',
    meaning: 'đà tiến triển, động lực phát triển',
  },
  consistent: {
    phonetic: '/kənˈsɪs.tənt/',
    pos: 'tính từ',
    meaning: 'kiên định, đều đặn mỗi ngày',
  },
  habits: {
    phonetic: '/ˈhæb.ɪts/',
    pos: 'danh từ',
    meaning: 'những thói quen hằng ngày',
  },
};

const PLATFORMS = [
  'YouTube',
  'Netflix',
  'Coursera',
  'Udemy',
  'Web Articles',
];

export function HomeLandingPage({
  wordCount,
  wordbookCount,
  onNavigate,
}: HomeLandingPageProps) {
  const [heroWord, setHeroWord] = useState<'momentum' | 'consistent' | 'habits'>(
    'momentum',
  );
  const [quizAnswer, setQuizAnswer] = useState<string>('a great deal');

  const handleLink = (route: AppRoute) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(route);
  };

  const activeDemo = HERO_DEMO_WORDS[heroWord];

  return (
    <div className="w-full bg-white dark:bg-[#070A12]">
      {/* HERO — Energetic eJOY-inspired split stage */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F0F9FF] via-white to-white dark:from-[#0B1528] dark:via-[#070A12] dark:to-[#070A12]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-6 space-y-6">
            <h1 className="font-[family-name:var(--font-display)] text-[clamp(2.35rem,4.4vw,3.75rem)] font-bold leading-[1.08] tracking-[-0.03em] text-[#0B1220] dark:text-white [text-wrap:balance]">
              Hệ sinh thái học tiếng Anh từ mọi thứ bạn xem và đọc
            </h1>

            <ul className="space-y-3 text-[15.5px] sm:text-[16px] text-[#334155] dark:text-[#CBD5E1]">
              {HERO_BENEFITS.map((text) => (
                <li key={text} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="w-5 h-5 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{text}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-3.5 pt-3">
              <a
                href={ROUTE_PATHS.camera}
                onClick={handleLink('camera')}
                className="min-h-[50px] px-7 py-3 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold inline-flex items-center gap-2 shadow-[0_10px_24px_-12px_rgba(37,99,235,0.6)] transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0"
              >
                <span>Bắt đầu học ngay</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <a
                href={ROUTE_PATHS.extension}
                onClick={handleLink('extension')}
                className="min-h-[50px] px-6 py-3 rounded-full border border-[var(--border-hairline)] bg-white dark:bg-[#0F172A] hover:border-[#2563EB]/45 dark:hover:border-[#60A5FA]/45 text-[#0B1220] dark:text-white text-[15px] font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Chrome className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                <span>Tiện ích Chrome</span>
              </a>
            </div>
          </div>

          {/* Right Interactive Product Showcase Frame */}
          <div className="lg:col-span-6">
            <div className="relative rounded-3xl bg-gradient-to-br from-[#0F2952] via-[#1E3A8A] to-[#0C4A6E] p-5 sm:p-7 text-white shadow-[0_28px_60px_-24px_rgba(15,41,82,0.55)]">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-[13px] text-[#BAE6FD]">
                  <span className="font-semibold">
                    Đồng bộ từ vựng &amp; tiến độ trên mọi thiết bị
                  </span>
                  <span className="font-mono text-[12px] text-[#FDE047] tabular-nums">
                    Hualo Video
                  </span>
                </div>

                {/* Mock Laptop Screen — Interactive Video Dual Sub */}
                <div className="rounded-2xl bg-[#071120] border border-white/15 overflow-hidden shadow-lg">
                  <div className="px-4 py-2.5 bg-[#0F1E36] border-b border-white/10 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[#CBD5E1] flex items-center gap-1.5">
                      <Play className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15]" aria-hidden="true" />
                      <span>YouTube Dual-Sub · Shadowing</span>
                    </span>
                    <span className="text-[11.5px] font-mono text-[#7DD3FC] tabular-nums">
                      01:24 / 04:10
                    </span>
                  </div>

                  <div className="p-5 sm:p-6 space-y-4">
                    <p className="text-[13px] text-[#93C5FD]">
                      Bấm vào từ nổi bật bên dưới để xem nghĩa nhanh:
                    </p>
                    <p className="text-[19px] sm:text-[21px] font-bold leading-relaxed text-white">
                      Build real{' '}
                      <button
                        type="button"
                        onClick={() => setHeroWord('momentum')}
                        className={`px-1.5 py-0.5 rounded-lg cursor-pointer transition-colors ${
                          heroWord === 'momentum'
                            ? 'bg-[#FACC15] text-[#0B1220]'
                            : 'bg-white/15 text-[#FDE047] hover:bg-white/25'
                        }`}
                      >
                        momentum
                      </button>{' '}
                      with{' '}
                      <button
                        type="button"
                        onClick={() => setHeroWord('consistent')}
                        className={`px-1.5 py-0.5 rounded-lg cursor-pointer transition-colors ${
                          heroWord === 'consistent'
                            ? 'bg-[#FACC15] text-[#0B1220]'
                            : 'bg-white/15 text-[#FDE047] hover:bg-white/25'
                        }`}
                      >
                        consistent
                      </button>{' '}
                      daily{' '}
                      <button
                        type="button"
                        onClick={() => setHeroWord('habits')}
                        className={`px-1.5 py-0.5 rounded-lg cursor-pointer transition-colors ${
                          heroWord === 'habits'
                            ? 'bg-[#FACC15] text-[#0B1220]'
                            : 'bg-white/15 text-[#FDE047] hover:bg-white/25'
                        }`}
                      >
                        habits
                      </button>.
                    </p>
                    <p className="text-[14.5px] font-medium text-[#BAE6FD]">
                      Tạo đà tiến bộ thực sự bằng những thói quen đều đặn mỗi ngày.
                    </p>
                  </div>
                </div>

                {/* Overlapping Lookup Result Card + Mobile Deck Preview */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
                  <div className="sm:col-span-7 rounded-2xl bg-white text-[#0B1220] p-4 shadow-md flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[18px] font-bold text-[#0B1220] leading-tight">
                          {heroWord}
                        </p>
                        <p className="text-[12.5px] font-mono text-[#0284C7] font-semibold">
                          {activeDemo.phonetic} · {activeDemo.pos}
                        </p>
                      </div>
                      <span className="w-8 h-8 rounded-full bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-[13.5px] font-medium text-[#334155]">
                      {activeDemo.meaning}
                    </p>
                  </div>

                  <div className="sm:col-span-5 rounded-2xl bg-white/12 backdrop-blur-md border border-white/18 text-white p-4 flex flex-col justify-between gap-2">
                    <p className="text-[12px] font-medium text-[#BAE6FD]">
                      Kho từ đồng bộ
                    </p>
                    <div className="space-y-0.5 tabular-nums">
                      <p className="text-[24px] font-bold leading-none">
                        {wordCount} từ
                      </p>
                      <p className="text-[12.5px] text-white/80">
                        trong {wordbookCount} sổ từ vựng
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* REFINED ARCHITECTURAL HIGHLIGHT STRIP */}
      <section className="w-full bg-[#F8FAFC] dark:bg-[#0C1220] text-[#0B1220] dark:text-white border-y border-[var(--border-hairline)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-7 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
          <div>
            <p className="font-[family-name:var(--font-display)] text-[24px] sm:text-[26px] font-bold leading-none tabular-nums">
              4 trụ cột
            </p>
            <p className="text-[13.5px] mt-1.5 text-[#566074] dark:text-[#93A1B8]">
              Camera, Video, Extension &amp; FSRS
            </p>
          </div>
          <div>
            <p className="font-[family-name:var(--font-display)] text-[24px] sm:text-[26px] font-bold leading-none tabular-nums">
              {wordCount} từ
            </p>
            <p className="text-[13.5px] mt-1.5 text-[#566074] dark:text-[#93A1B8]">
              Đã sẵn sàng trong kho cá nhân
            </p>
          </div>
          <div>
            <p className="font-[family-name:var(--font-display)] text-[24px] sm:text-[26px] font-bold leading-none tabular-nums">
              {wordbookCount} sổ từ
            </p>
            <p className="text-[13.5px] mt-1.5 text-[#566074] dark:text-[#93A1B8]">
              Phân loại gọn theo chủ đề
            </p>
          </div>
          <div>
            <p className="font-[family-name:var(--font-display)] text-[24px] sm:text-[26px] font-bold leading-none">
              Web &amp; Chrome
            </p>
            <p className="text-[13.5px] mt-1.5 text-[#566074] dark:text-[#93A1B8]">
              Đồng bộ tức thì kèm mốc video
            </p>
          </div>
        </div>
      </section>

      {/* STORY BAND 1: Video Dual-Sub & Speaking Fluency */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        <div className="lg:col-span-6 order-2 lg:order-1">
          <div className="rounded-3xl bg-gradient-to-br from-[#E0F2FE] via-[#DBEAFE] to-[#FEF9C3] dark:from-[#0F1F3A] dark:via-[#14294D] dark:to-[#1E293B] p-6 sm:p-8">
            <div className="rounded-2xl bg-[#0B1528] text-white p-5 sm:p-6 space-y-4 shadow-xl">
              <div className="flex items-center justify-between text-[12.5px] text-[#7DD3FC]">
                <span className="font-semibold">Phụ đề song ngữ · A2 → C1</span>
                <span className="font-mono tabular-nums">Phím tắt: A S D R L</span>
              </div>
              <div className="rounded-xl bg-[#132544] p-4 space-y-2 border border-white/10">
                <p className="text-[16.5px] font-bold leading-snug">
                  “The best way to predict the future is to create it.”
                </p>
                <p className="text-[13.5px] text-[#FDE047]">
                  Cách tốt nhất để dự đoán tương lai là tự tay kiến tạo nên nó.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-center text-[12.5px] font-semibold">
                <div className="py-2.5 rounded-xl bg-white/10 text-white">
                  Nghe chậm
                </div>
                <div className="py-2.5 rounded-xl bg-[#0284C7] text-white">
                  Lặp câu (L)
                </div>
                <div className="py-2.5 rounded-xl bg-[#FACC15] text-[#0B1220]">
                  Lưu câu
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 order-1 lg:order-2 space-y-6">
          <h2 className="font-[family-name:var(--font-display)] text-[clamp(1.85rem,3.3vw,2.65rem)] font-bold leading-[1.12] text-[#0B1220] dark:text-white [text-wrap:balance]">
            Luyện nghe nói tự nhiên qua Video song ngữ
          </h2>

          <div className="rounded-3xl bg-[#E0F2FE]/80 dark:bg-[#0F1F3A] p-6 sm:p-7 space-y-4">
            <p className="text-[16px] font-bold text-[#0B1220] dark:text-white">
              Tự tin phản xạ tiếng Anh chỉ với 10 phút xem video mỗi ngày
            </p>
            <ul className="space-y-2.5 text-[15px] text-[#1E293B] dark:text-[#CBD5E1]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-1" aria-hidden="true" />
                <span>Xem video YouTube với phụ đề Anh – Việt đồng bộ và làm mờ tiếng Việt</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-1" aria-hidden="true" />
                <span>Luyện Shadowing tự dừng cuối câu, lặp câu và chép chính tả tương tác</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-1" aria-hidden="true" />
                <span>Bấm trực tiếp vào bất kỳ từ nào để nghe giọng US/UK và lưu mốc giây</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-1" aria-hidden="true" />
                <span>Xuất toàn bộ phụ đề ra tệp .SRT hoặc .TXT chỉ bằng một chạm</span>
              </li>
            </ul>
          </div>

          <a
            href={ROUTE_PATHS.video}
            onClick={handleLink('video')}
            className="min-h-[48px] px-6 py-3 rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#0B1220] text-[15px] font-bold inline-flex items-center gap-2 transition-all hover:-translate-y-0.5 whitespace-nowrap"
          >
            <span>Mở Hualo Video</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* STORY BAND 2: Camera Dex — Real World Vocabulary Capture */}
      <section className="w-full bg-[#F8FAFC] dark:bg-[#0B101D] border-y border-[var(--border-hairline)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6">
            <h2 className="font-[family-name:var(--font-display)] text-[clamp(1.85rem,3.3vw,2.65rem)] font-bold leading-[1.12] text-[#0B1220] dark:text-white [text-wrap:balance]">
              Chụp đồ vật quanh bạn bằng Camera AI
            </h2>

            <div className="rounded-3xl bg-[#E0F2FE]/80 dark:bg-[#0F1F3A] p-6 sm:p-7 space-y-4">
              <p className="text-[16px] font-bold text-[#0B1220] dark:text-white [text-wrap:balance]">
                Biến bàn học, quán cà phê hay chuyến du lịch thành bài học trực quan
              </p>
              <ul className="space-y-2.5 text-[15px] text-[#1E293B] dark:text-[#CBD5E1]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-1" aria-hidden="true" />
                  <span>Nhận diện đồ vật bằng hình ảnh thực tế và gợi ý từ vựng sát ngữ cảnh</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-1" aria-hidden="true" />
                  <span>Kèm câu ví dụ song ngữ, phát âm chuẩn và từ đồng nghĩa thông dụng</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0284C7] dark:text-[#38BDF8] shrink-0 mt-1" aria-hidden="true" />
                  <span>Lưu ngay thành thẻ flashcard có ảnh thật để ghi nhớ sâu bằng thị giác</span>
                </li>
              </ul>
            </div>

            <a
              href={ROUTE_PATHS.camera}
              onClick={handleLink('camera')}
              className="min-h-[48px] px-6 py-3 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-[15px] font-bold inline-flex items-center gap-2 transition-all hover:-translate-y-0.5 whitespace-nowrap"
            >
              <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mở Camera</span>
            </a>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="rounded-3xl overflow-hidden shadow-[0_24px_56px_-24px_rgba(15,23,42,0.28)] border border-[var(--border-hairline)] bg-[#E2E8F0] dark:bg-[#0F172A]">
              <img
                src={cameraScanImg}
                alt="Người học dùng điện thoại chụp ly cà phê và sổ tay bằng Camera"
                referrerPolicy="no-referrer"
                className="w-full aspect-[4/3] object-cover"
              />
            </div>

            <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-5 sm:left-5 rounded-2xl bg-white/96 dark:bg-[#0F172A]/95 text-[#0B1220] dark:text-white p-4 shadow-xl border border-[#0284C7]/20 max-w-[260px]">
              <p className="text-[12px] font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                Đã nhận diện
              </p>
              <p className="text-[19px] font-bold leading-tight mt-0.5">
                ceramic mug
              </p>
              <p className="text-[12.5px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                /səˈræm.ɪk mʌɡ/
              </p>
              <p className="text-[13.5px] font-medium mt-1">
                ly gốm uống cà phê
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SUPPORTED PLATFORMS STRIP */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 border-b border-[var(--border-hairline)]">
        <div className="flex flex-wrap items-center justify-center gap-x-8 sm:gap-x-12 gap-y-4">
          <span className="text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            Hoạt động mượt mà trên nhiều nền tảng:
          </span>
          {PLATFORMS.map((name) => (
            <span
              key={name}
              className="font-[family-name:var(--font-display)] text-[19px] sm:text-[21px] font-bold tracking-[-0.02em] text-[#334155] dark:text-[#CBD5E1]"
            >
              {name}
            </span>
          ))}
        </div>
      </section>

      {/* STORY BAND 3: Remember Vocabulary Forever (FSRS Quiz Mockup) */}
      <section className="w-full bg-[#F8FAFC] dark:bg-[#0B101D] border-b border-[var(--border-hairline)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6">
            <h2 className="font-[family-name:var(--font-display)] text-[clamp(1.85rem,3.3vw,2.65rem)] font-bold leading-[1.12] text-[#0B1220] dark:text-white [text-wrap:balance]">
              Ghi nhớ từ vựng bền vững bằng thuật toán FSRS
            </h2>

            <div className="rounded-3xl bg-[#FEF9C3]/85 dark:bg-[#1E2433] p-6 sm:p-7 space-y-4">
              <p className="text-[16px] font-bold text-[#0B1220] dark:text-white">
                Nhắc ôn đúng lúc sắp quên để từ vựng đi sâu vào trí nhớ dài hạn
              </p>
              <ul className="space-y-2.5 text-[15px] text-[#1E293B] dark:text-[#CBD5E1]">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D97706] dark:text-[#FACC15] shrink-0 mt-1" aria-hidden="true" />
                  <span>Gom toàn bộ từ từ Camera, Video và tiện ích Chrome về cùng một Sổ từ</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D97706] dark:text-[#FACC15] shrink-0 mt-1" aria-hidden="true" />
                  <span>Lặp lại ngắt quãng FSRS tự tính lịch ôn tối ưu cho từng thẻ học</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#D97706] dark:text-[#FACC15] shrink-0 mt-1" aria-hidden="true" />
                  <span>Ôn nhanh bằng trắc nghiệm ngữ cảnh, lật thẻ và nghe điền từ</span>
                </li>
              </ul>
            </div>

            <a
              href={ROUTE_PATHS.review}
              onClick={handleLink('review')}
              className="min-h-[48px] px-6 py-3 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-[15px] font-bold inline-flex items-center gap-2 transition-all hover:-translate-y-0.5 whitespace-nowrap"
            >
              <span>Bắt đầu ôn tập FSRS</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-3xl bg-white dark:bg-[#0F172A] border border-[var(--border-hairline)] p-6 sm:p-8 shadow-[0_24px_56px_-28px_rgba(15,23,42,0.22)] space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#0284C7] dark:text-[#38BDF8]">
                  Điền vào chỗ trống · Luyện tập FSRS
                </span>
                <span className="text-[12.5px] font-mono text-[#059669] dark:text-[#34D399] font-semibold tabular-nums">
                  Ôn lại sau 5 ngày
                </span>
              </div>

              <p className="text-[19px] sm:text-[21px] font-bold leading-relaxed text-[#0B1220] dark:text-white">
                Our English fluency has improved{' '}
                <span className="underline decoration-[#0284C7] decoration-2 underline-offset-4 text-[#0284C7] dark:text-[#38BDF8]">
                  {quizAnswer}
                </span>{' '}
                over the last few months.
              </p>

              <div className="grid grid-cols-2 gap-3">
                {[
                  'a great deal',
                  'in the light of',
                  'appeal to',
                  'be known to',
                ].map((choice) => {
                  const selected = quizAnswer === choice;
                  const correct = choice === 'a great deal';
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setQuizAnswer(choice)}
                      className={`min-h-[46px] px-4 rounded-xl text-[14px] font-semibold text-left cursor-pointer transition-colors border ${
                        selected && correct
                          ? 'bg-[#10B981] border-[#059669] text-white'
                          : selected
                            ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                            : 'bg-[#F8FAFC] dark:bg-[#1E293B] border-[var(--border-hairline)] text-[#0B1220] dark:text-[#F4F7FB] hover:border-[#0284C7]'
                      }`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 flex items-center gap-2 text-[13px] text-[#475569] dark:text-[#94A3B8]">
                <BookmarkCheck className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
                <span>
                  {quizAnswer === 'a great deal'
                    ? 'Chính xác! "a great deal" nghĩa là rất nhiều, tiến bộ vượt bậc.'
                    : 'Thử chọn phương án diễn tả mức độ tiến bộ rất nhiều nhé.'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PRODUCT SUITE — 3 Vibrant Showcase Cards (like eJOY "Our Product") */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-12">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-[clamp(1.9rem,3.4vw,2.75rem)] font-bold text-[#0B1220] dark:text-white">
            Sản phẩm trong hệ sinh thái Hualolend
          </h2>
          <p className="text-[16px] text-[#475569] dark:text-[#94A3B8]">
            Một kho từ vựng duy nhất đồng bộ xuyên suốt ứng dụng web, máy ảnh học từ và tiện ích Chrome.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 items-stretch">
          {/* Card 1 */}
          <a
            href={ROUTE_PATHS.camera}
            onClick={handleLink('camera')}
            className="group rounded-3xl p-7 bg-[#E0F2FE] dark:bg-[#0F1F3A] border border-[#BAE6FD] dark:border-[#1E3A5F] flex flex-col justify-between gap-6 transition-all hover:-translate-y-1 hover:shadow-lg"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#0284C7] text-white flex items-center justify-center shadow-sm">
                <Camera className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="font-[family-name:var(--font-display)] text-[22px] font-bold text-[#0B1220] dark:text-white">
                Camera &amp; Sổ từ
              </h3>
              <p className="text-[15px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                Quét đồ vật thực tế, lưu flashcard kèm ảnh thật và quản lý trọn bộ sổ từ theo từng chủ đề hằng ngày.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#0284C7] dark:text-[#38BDF8]">
              <span>Mở Camera</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </a>

          {/* Card 2 */}
          <a
            href={ROUTE_PATHS.extension}
            onClick={handleLink('extension')}
            className="group rounded-3xl p-7 bg-[#FEF9C3] dark:bg-[#232013] border border-[#FDE047] dark:border-[#4D4219] flex flex-col justify-between gap-6 transition-all hover:-translate-y-1 hover:shadow-lg"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#EAB308] text-[#0B1220] flex items-center justify-center shadow-sm">
                <Chrome className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="font-[family-name:var(--font-display)] text-[22px] font-bold text-[#0B1220] dark:text-white">
                Hualolend Extension
              </h3>
              <p className="text-[15px] leading-relaxed text-[#334155] dark:text-[#E2E8F0]">
                Phụ đề song ngữ YouTube/Netflix, dịch Inline dưới từng đoạn web và tóm tắt AI 1 chạm ngay trên trình duyệt.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#A16207] dark:text-[#FACC15]">
              <span>Xem &amp; tải Extension</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </a>

          {/* Card 3 */}
          <a
            href={ROUTE_PATHS.video}
            onClick={handleLink('video')}
            className="group rounded-3xl p-7 bg-[#DCFCE7] dark:bg-[#0D261F] border border-[#BBF7D0] dark:border-[#1B4A3C] flex flex-col justify-between gap-6 transition-all hover:-translate-y-1 hover:shadow-lg"
          >
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#059669] text-white flex items-center justify-center shadow-sm">
                <Film className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="font-[family-name:var(--font-display)] text-[22px] font-bold text-[#0B1220] dark:text-white">
                Hualo Video &amp; Ôn tập FSRS
              </h3>
              <p className="text-[15px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                Xem video song ngữ trên màn hình lớn, luyện Shadowing từng câu và ôn tập FSRS bất cứ lúc nào.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#047857] dark:text-[#34D399]">
              <span>Mở Hualo Video</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </span>
          </a>
        </div>
      </section>

      {/* BOLD ROYAL-BLUE FINAL CTA BANNER */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24">
        <div className="rounded-[2rem] bg-gradient-to-r from-[#0284C7] via-[#2563EB] to-[#1E3A8A] text-white p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row items-center justify-between gap-8 shadow-[0_24px_60px_-24px_rgba(37,99,235,0.65)]">
          <div className="flex flex-col sm:flex-row items-center sm:items-start text-center sm:text-left gap-6 max-w-2xl">
            <div className="w-20 h-20 rounded-2xl bg-white/95 p-1.5 shrink-0 shadow-md flex items-center justify-center overflow-hidden">
              <img
                src={lumiCompanionLight}
                alt="Linh vật Lumi"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain scale-105 dark:hidden"
              />
              <img
                src={lumiCompanionDark}
                alt="Linh vật Lumi"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain scale-105 hidden dark:block"
              />
            </div>
            <div className="space-y-2">
              <h2 className="font-[family-name:var(--font-display)] text-[28px] sm:text-[34px] font-bold leading-tight [text-wrap:balance]">
                Sẵn sàng nâng cấp trải nghiệm học tiếng Anh với Hualolend?
              </h2>
              <p className="text-[16px] text-[#DBEAFE]">
                Bắt đầu quét từ vựng, xem video song ngữ hoặc cài tiện ích Chrome Hualolend ngay hôm nay.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <a
              href={ROUTE_PATHS.camera}
              onClick={handleLink('camera')}
              className="min-h-[50px] px-7 py-3 rounded-full bg-[#FACC15] hover:bg-[#EAB308] text-[#0B1220] text-[15px] font-bold inline-flex items-center gap-2 transition-all hover:-translate-y-0.5 whitespace-nowrap"
            >
              <span>Bắt đầu ngay</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
            <a
              href={ROUTE_PATHS.guides}
              onClick={handleLink('guides')}
              className="min-h-[50px] px-6 py-3 rounded-full border-2 border-white/40 hover:border-white text-white text-[15px] font-semibold inline-flex items-center transition-colors whitespace-nowrap"
            >
              <span>Xem hướng dẫn</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
