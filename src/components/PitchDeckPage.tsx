import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Film,
  Grid,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  DEMO_VIDEO_CUES,
  PITCH_ASSETS,
  PITCH_COMPARE_ROWS,
  PITCH_MVP_MODULES,
  PITCH_QA_ITEMS,
  PITCH_SLIDES,
  type PitchSlideMeta,
} from '../data/pitchDeckData';
import type { ThemeMode } from '../types/card';
import { copyTextSafe } from '../utils/clipboard';
import { exportPitchDeckToPptx } from '../utils/exportPitchPptx';
import {
  calculateCumulativeTimeSec,
  clampSlideIndex,
  DEFAULT_PITCH_CUSTOM_FIELDS,
  filterQaByKeyword,
  filterSlidesForMode,
  formatDeckTimer,
  getSlideProgressPercent,
  getTimerBudgetForMode,
  getTotalDurationSec,
  PITCH_CUSTOM_STORAGE_KEY,
  resolvePitchText,
  resolveSpeakerLabel,
  sanitizePitchCustomFields,
  type PitchCustomFields,
  type PitchMode,
} from '../utils/pitchDeckLogic';
import type { AppRoute } from '../utils/router';

interface PitchDeckPageProps {
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onNavigate: (route: AppRoute) => void;
  onNotifyInfo?: (msg: string) => void;
}

const SLIDE_MODE_STORAGE_KEY = 'hualolend_pitch_mode_v2';

function loadStoredCustomFields(): PitchCustomFields {
  if (typeof window === 'undefined') return DEFAULT_PITCH_CUSTOM_FIELDS;
  try {
    const raw = window.localStorage.getItem(PITCH_CUSTOM_STORAGE_KEY);
    if (!raw) return DEFAULT_PITCH_CUSTOM_FIELDS;
    return sanitizePitchCustomFields(JSON.parse(raw));
  } catch {
    return DEFAULT_PITCH_CUSTOM_FIELDS;
  }
}

function loadStoredMode(): PitchMode {
  if (typeof window === 'undefined') return 'fast7';
  try {
    const raw = window.localStorage.getItem(SLIDE_MODE_STORAGE_KEY);
    return raw === 'full' ? 'full' : 'fast7';
  } catch {
    return 'fast7';
  }
}

interface SlideContentProps {
  slide: PitchSlideMeta;
  custom: PitchCustomFields;
  onNavigate: (route: AppRoute) => void;
  onCopyDemoLink?: () => void;
  copiedLink?: boolean;
  qaQuery?: string;
  onQaQueryChange?: (value: string) => void;
  openQaId?: string | null;
  onToggleQa?: (id: string) => void;
  isPrint?: boolean;
  totalDisplayCount: number;
  slideDisplayNumber: string;
  // Local pre-recorded demo video props (interactive slide only)
  demoVideoUrl?: string | null;
  demoVideoName?: string | null;
  isVideoPlaying?: boolean;
  onSelectDemoVideo?: () => void;
  onClearDemoVideo?: () => void;
  onToggleDemoVideoPlay?: () => void;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  onVideoPlayStateChange?: (playing: boolean) => void;
}

function SlideCanvas({
  slide,
  custom,
  onNavigate,
  onCopyDemoLink,
  copiedLink,
  qaQuery = '',
  onQaQueryChange,
  openQaId = null,
  onToggleQa,
  isPrint = false,
  totalDisplayCount,
  slideDisplayNumber,
  demoVideoUrl = null,
  demoVideoName = null,
  isVideoPlaying = false,
  onSelectDemoVideo,
  onClearDemoVideo,
  onToggleDemoVideoPlay,
  videoRef,
  onVideoPlayStateChange,
}: SlideContentProps) {
  const brand = custom.brandName;
  const legacy = custom.legacyName;
  const speakerA = custom.speakerAName;
  const speakerB = custom.speakerBName;
  const speakerName = resolveSpeakerLabel(slide.speakerRole, speakerA, speakerB);
  const titleText = resolvePitchText(slide.title, brand, legacy, speakerA, speakerB);
  const subtitleText = resolvePitchText(slide.subtitle, brand, legacy, speakerA, speakerB);
  const isFriendTurn = slide.speakerRole === 'A';

  const filteredQa = useMemo(() => filterQaByKeyword(PITCH_QA_ITEMS, qaQuery), [qaQuery]);

  const cardSurface = isPrint
    ? 'border border-slate-200 bg-slate-50/90'
    : 'border border-slate-900/10 bg-white/75 dark:border-white/10 dark:bg-[#11192b]/85';

  const softSurface = isPrint
    ? 'border border-slate-200 bg-slate-50'
    : 'border border-slate-900/8 bg-slate-50/85 dark:border-white/8 dark:bg-[#141d31]/80';

  const mutedText = isPrint ? 'text-slate-600' : 'text-slate-600 dark:text-slate-400';
  const bodyText = isPrint ? 'text-slate-700' : 'text-slate-700 dark:text-slate-300';
  const headingText = isPrint ? 'text-slate-950' : 'text-[#0B1220] dark:text-[#F4F7FB]';
  const hairline = isPrint ? 'border-slate-200' : 'border-slate-900/10 dark:border-white/10';
  const divideLine = isPrint ? 'divide-slate-200' : 'divide-slate-900/10 dark:divide-white/10';
  const accentText = isPrint ? 'text-blue-700' : 'text-[#2563EB] dark:text-[#60A5FA]';
  const speakerTagClass = isFriendTurn
    ? isPrint
      ? 'text-slate-700'
      : 'text-slate-700 dark:text-slate-300'
    : isPrint
      ? 'text-blue-700'
      : 'text-[#2563EB] dark:text-[#60A5FA]';

  const outerClass = isPrint
    ? 'pitch-print-slide flex h-full w-full flex-col justify-between bg-white px-12 py-9 text-slate-950'
    : 'studio-card flex w-full flex-col justify-between rounded-[22px] px-5 py-5 sm:px-9 sm:py-7 lg:px-11 lg:py-8 min-h-[470px] lg:min-h-[545px] transition-colors';

  return (
    <article className={outerClass} data-slide-id={slide.id}>
      {/* Slide header hairline */}
      <header className={`flex items-center justify-between gap-4 border-b pb-3.5 ${hairline}`}>
        <div className="flex min-w-0 items-center gap-2.5 text-[12px] tracking-[0.06em] uppercase sm:text-[12.5px]">
          <span className={`font-mono font-semibold tabular-nums ${accentText}`}>
            {slide.indexLabel}
          </span>
          <span className="text-slate-300 dark:text-slate-700">/</span>
          <span className={`truncate font-medium ${mutedText}`}>{slide.sectionLabel}</span>
          <span className="hidden text-slate-300 dark:text-slate-700 sm:inline">·</span>
          <span className={`hidden shrink-0 font-semibold sm:inline ${speakerTagClass}`}>
            {speakerName}
          </span>
        </div>
        <span className={`shrink-0 font-display-serif text-[14px] font-bold tracking-tight ${headingText}`}>
          {brand}
        </span>
      </header>

      {/* Main slide content */}
      <div className="flex flex-1 flex-col justify-center py-5 sm:py-6">
        {/* 01 · COVER */}
        {slide.id === 'cover' && (
          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-5 lg:col-span-6">
              <div className="space-y-3">
                <div className="h-[3px] w-14 rounded-full bg-[#2563EB]" aria-hidden="true" />
                <p className={`text-[13px] font-medium tracking-[0.02em] ${accentText}`}>
                  Thuyết trình sản phẩm EdTech · 4 phút 30 giây + phản biện
                </p>
                <h1
                  className={`font-display-serif text-[46px] font-bold leading-[1.02] tracking-[-0.035em] sm:text-[58px] lg:text-[64px] ${headingText}`}
                >
                  {titleText}
                </h1>
                <p className={`max-w-[440px] text-[18px] leading-[1.45] sm:text-[21px] ${bodyText}`}>
                  {subtitleText}
                </p>
              </div>

              <div className={`grid max-w-[460px] grid-cols-2 gap-3 border-t pt-4 ${hairline}`}>
                <div>
                  <p className={`text-[11px] font-semibold uppercase tracking-[0.06em] ${mutedText}`}>
                    Slide 01 – 04
                  </p>
                  <p className={`mt-0.5 text-[14px] font-semibold ${headingText}`}>{speakerA}</p>
                  <p className={`text-[12px] ${mutedText}`}>Giới thiệu & đọc theo video</p>
                </div>
                <div>
                  <p className={`text-[11px] font-semibold uppercase tracking-[0.06em] ${accentText}`}>
                    Slide 05 – 08
                  </p>
                  <p className={`mt-0.5 text-[14px] font-semibold ${headingText}`}>{speakerB}</p>
                  <p className={`text-[12px] ${mutedText}`}>Khác biệt, kinh doanh & chốt</p>
                </div>
              </div>

              <p className={`text-[12.5px] ${mutedText}`}>
                {custom.teamName} · Tên đăng ký cũ:{' '}
                <span className={`font-medium ${headingText}`}>{legacy}</span>
              </p>
            </div>

            <div className="lg:col-span-6">
              <div
                className={`overflow-hidden rounded-[18px] border ${hairline} bg-slate-100 dark:bg-slate-900`}
              >
                <img
                  src={PITCH_ASSETS.ecosystemHeroDesk}
                  alt={`Bàn học ${brand}`}
                  className="aspect-[16/11] w-full object-cover"
                />
              </div>
            </div>
          </div>
        )}

        {/* 02 · PROBLEM */}
        {slide.id === 'problem' && (
          <div className="space-y-6">
            <div className="max-w-[780px] space-y-2">
              <h2
                className={`font-display-serif text-[28px] font-bold leading-[1.15] sm:text-[36px] lg:text-[40px] ${headingText}`}
              >
                {titleText}
              </h2>
              <p className={`text-[15px] leading-[1.55] sm:text-[17px] ${mutedText}`}>
                {subtitleText}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {[
                {
                  num: '01',
                  heading: 'Học thuộc rồi vẫn quên ngoài đời',
                  detail:
                    'Nhìn thẻ từ hay sách vở thì nhớ mặt chữ, nhưng gặp đúng đồ vật thật trước mặt lại không bật ra được.',
                },
                {
                  num: '02',
                  heading: 'App dịch xem xong là tắt ngay',
                  detail:
                    'Tra nhanh nghĩa tiếng Việt nhưng không có nghe đọc, câu ví dụ hay bài tập nhỏ để giữ từ lại lâu.',
                },
                {
                  num: '03',
                  heading: 'Cầm điện thoại rất dễ xao nhãng',
                  detail:
                    'Học sinh mở máy học tiếng Anh vài phút lại dễ bị cuốn vào mạng xã hội, tin nhắn và trò chơi.',
                },
              ].map((item) => (
                <div key={item.num} className={`flex flex-col rounded-2xl p-5 sm:p-6 ${cardSurface}`}>
                  <span className={`font-mono text-[13px] font-semibold tabular-nums ${accentText}`}>
                    {item.num}
                  </span>
                  <h3 className={`mt-3 text-[18px] font-semibold leading-[1.3] ${headingText}`}>
                    {item.heading}
                  </h3>
                  <p className={`mt-2.5 text-[14px] leading-[1.6] ${bodyText}`}>{item.detail}</p>
                </div>
              ))}
            </div>

            <p className={`border-t pt-3.5 text-[12.5px] italic ${hairline} ${mutedText}`}>
              Ghi chú khảo sát thật: {custom.surveyNote}
            </p>
          </div>
        )}

        {/* 03 · SOLUTION */}
        {slide.id === 'solution' && (
          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-5 lg:col-span-7">
              <div className="space-y-2">
                <h2
                  className={`font-display-serif text-[28px] font-bold leading-[1.15] sm:text-[35px] ${headingText}`}
                >
                  {titleText}
                </h2>
                <p className={`text-[15px] ${mutedText}`}>{subtitleText}</p>
              </div>

              <div className={`divide-y ${divideLine}`}>
                {[
                  {
                    num: '01',
                    title: 'Chụp đồ vật thật quanh mình',
                    desc: 'Chụp cái bàn, tách cà phê hay trang sách là máy tự tách từng món và hiện ngay từ tiếng Anh kèm nghĩa.',
                  },
                  {
                    num: '02',
                    title: 'Nghe đọc & làm câu hỏi nhanh',
                    desc: 'Nghe giọng Anh-Mỹ hoặc Anh-Anh chậm rõ, rồi bấm 1 câu trắc nghiệm nhỏ để nhớ từ ngay tại chỗ.',
                  },
                  {
                    num: '03',
                    title: 'Lưu lại ôn cùng video song ngữ',
                    desc: 'Từ đã học tự nằm chung với phần xem video có phụ đề tiếng Anh – tiếng Việt để gặp lại mỗi ngày.',
                  },
                ].map((step) => (
                  <div key={step.num} className="flex gap-4 py-4 first:pt-2 last:pb-2">
                    <span
                      className={`mt-0.5 shrink-0 font-mono text-[13px] font-semibold tabular-nums ${accentText}`}
                    >
                      {step.num}
                    </span>
                    <div>
                      <h3 className={`text-[17px] font-semibold ${headingText}`}>{step.title}</h3>
                      <p className={`mt-1 text-[14px] leading-[1.55] ${bodyText}`}>{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div
                className={`overflow-hidden rounded-[18px] border ${hairline} bg-slate-100 dark:bg-slate-900`}
              >
                <img
                  src={PITCH_ASSETS.hualolendCameraScan}
                  alt="Quét vật thể học tiếng Anh"
                  className="aspect-[4/4] w-full object-cover"
                />
              </div>
            </div>
          </div>
        )}

        {/* 04 · VIDEO DEMO (Pre-recorded local video + 3 easy voiceover lines) */}
        {slide.id === 'demo' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="space-y-1">
                <h2
                  className={`font-display-serif text-[26px] font-bold leading-[1.15] sm:text-[32px] ${headingText}`}
                >
                  {titleText}
                </h2>
                <p className={`text-[14px] ${mutedText}`}>{subtitleText}</p>
              </div>
              {!isPrint && (
                <button
                  type="button"
                  onClick={() => onNavigate('camera')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/12 px-3 py-1.5 text-[12px] font-medium text-slate-700 transition hover:border-[#2563EB]/40 hover:text-[#2563EB] dark:border-white/12 dark:text-slate-300 dark:hover:border-[#60A5FA]/50 dark:hover:text-[#60A5FA]"
                >
                  Chưa quay? Mở app demo trực tiếp
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
              {/* Left: Local Video Slot */}
              <div className="space-y-2.5 lg:col-span-7">
                <div
                  className={`relative overflow-hidden rounded-2xl border ${hairline} bg-[#0B1220]`}
                >
                  {!isPrint && demoVideoUrl ? (
                    <video
                      ref={videoRef}
                      src={demoVideoUrl}
                      controls
                      playsInline
                      poster={PITCH_ASSETS.dexDeskScannerScene}
                      onPlay={() => onVideoPlayStateChange?.(true)}
                      onPause={() => onVideoPlayStateChange?.(false)}
                      onEnded={() => onVideoPlayStateChange?.(false)}
                      className="aspect-video w-full bg-black object-contain"
                    />
                  ) : (
                    <div className="relative aspect-video w-full overflow-hidden">
                      <img
                        src={PITCH_ASSETS.dexDeskScannerScene}
                        alt="Khung chờ video demo"
                        className="h-full w-full object-cover opacity-55"
                      />
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-t from-[#0B1220]/90 via-[#0B1220]/45 to-[#0B1220]/30 p-5 text-center text-white">
                        <Film className="h-8 w-8 text-blue-300" />
                        <p className="mt-2.5 font-display-serif text-[17px] font-semibold sm:text-[19px]">
                          {isPrint
                            ? 'Khung phát video demo quay sẵn (~60 giây)'
                            : 'Gắn video demo đã quay ở nhà (~60 giây)'}
                        </p>
                        <p className="mt-1 max-w-[380px] text-[12.5px] text-slate-200/90">
                          {isPrint
                            ? 'Trong bản PowerPoint (.pptx), dùng Insert → Video để chèn file .mp4 vào khung này.'
                            : 'Chọn file .mp4 / .mov / .webm từ máy. Video phát thẳng trên trình duyệt, không cần upload hay mạng.'}
                        </p>
                        {!isPrint && (
                          <button
                            type="button"
                            onClick={onSelectDemoVideo}
                            className="duo-btn-blue mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold"
                          >
                            <Upload className="h-4 w-4" />
                            Chọn video demo (.mp4 / .mov)
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {!isPrint && demoVideoUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                    <div className="flex min-w-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={onToggleDemoVideoPlay}
                        className="duo-btn-blue inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold"
                      >
                        {isVideoPlaying ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            Tạm dừng
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" />
                            Phát video
                          </>
                        )}
                      </button>
                      <span className={`truncate ${mutedText}`}>{demoVideoName}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={onSelectDemoVideo}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-900/12 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 hover:border-[#2563EB]/40 dark:border-white/12 dark:text-slate-300"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Đổi video
                      </button>
                      <button
                        type="button"
                        onClick={onClearDemoVideo}
                        aria-label="Xóa video demo"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-900/12 px-2.5 py-1.5 text-[12px] font-medium text-slate-600 hover:border-rose-400 hover:text-rose-600 dark:border-white/12 dark:text-slate-400 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Xóa
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: 3 super simple voiceover lines for the friend */}
              <div className="space-y-2.5 lg:col-span-5">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <p className={`text-[12px] font-semibold uppercase tracking-[0.06em] ${accentText}`}>
                    3 câu dễ đọc cho {speakerA}
                  </p>
                  <span className={`text-[11.5px] ${mutedText}`}>{speakerB} bấm phát</span>
                </div>
                {DEMO_VIDEO_CUES.map((cue) => (
                  <div key={cue.id} className={`rounded-xl p-3.5 ${softSurface}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-mono text-[11.5px] font-semibold tabular-nums ${accentText}`}>
                        {cue.time}
                      </span>
                    </div>
                    <p className={`mt-1 text-[13.5px] font-medium leading-[1.45] ${headingText}`}>
                      {cue.lineForFriend}
                    </p>
                    <p className={`mt-1.5 text-[11.5px] ${mutedText}`}>
                      {resolvePitchText(cue.actionForHost, brand, legacy, speakerA, speakerB)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 05 · COMPARE (Tôi) */}
        {slide.id === 'compare' && (
          <div className="space-y-5">
            <div className="max-w-[780px] space-y-1.5">
              <h2
                className={`font-display-serif text-[26px] font-bold leading-[1.15] sm:text-[34px] ${headingText}`}
              >
                {titleText}
              </h2>
              <p className={`text-[14.5px] sm:text-[16px] ${mutedText}`}>{subtitleText}</p>
            </div>

            <div className={`overflow-x-auto rounded-2xl border ${hairline}`}>
              <table className="w-full min-w-[600px] border-collapse text-left text-[13.5px] sm:text-[14px]">
                <thead>
                  <tr className={`border-b ${hairline} bg-slate-100/80 dark:bg-white/[0.04]`}>
                    <th className={`px-4 py-3.5 font-semibold ${headingText}`}>Tiêu chí</th>
                    <th className={`px-4 py-3.5 font-medium ${mutedText}`}>Từ điển / Google Lens</th>
                    <th className={`px-4 py-3.5 font-medium ${mutedText}`}>App flashcard cũ</th>
                    <th
                      className={`px-4 py-3.5 font-bold ${
                        isPrint
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#2563EB]/10 text-[#2563EB] dark:bg-[#60A5FA]/15 dark:text-[#60A5FA]'
                      }`}
                    >
                      {brand}
                    </th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${divideLine}`}>
                  {PITCH_COMPARE_ROWS.map((row) => (
                    <tr key={row.criterion}>
                      <td className={`px-4 py-3.5 font-semibold ${headingText}`}>{row.criterion}</td>
                      <td className={`px-4 py-3.5 ${mutedText}`}>{row.lens}</td>
                      <td className={`px-4 py-3.5 ${mutedText}`}>{row.flashcard}</td>
                      <td
                        className={`px-4 py-3.5 font-semibold ${
                          isPrint
                            ? 'bg-blue-50 text-slate-950'
                            : 'bg-[#2563EB]/[0.05] text-[#0B1220] dark:bg-[#60A5FA]/[0.08] dark:text-[#F4F7FB]'
                        }`}
                      >
                        {row.ours}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className={`text-[14px] font-semibold sm:text-[15px] ${accentText}`}>
              Dịch là để hiểu trong 1 giây — học theo ngữ cảnh thật là để nhớ và dùng được lâu dài.
            </p>
          </div>
        )}

        {/* 06 · ROADMAP + BUSINESS MODEL (Tôi) */}
        {slide.id === 'roadmap_biz' && (
          <div className="space-y-5">
            <div className="max-w-[820px] space-y-1.5">
              <h2
                className={`font-display-serif text-[26px] font-bold leading-[1.15] sm:text-[33px] ${headingText}`}
              >
                {titleText}
              </h2>
              <p className={`text-[14px] sm:text-[15.5px] ${mutedText}`}>{subtitleText}</p>
            </div>

            <div className="grid gap-5 lg:grid-cols-12 lg:items-stretch">
              {/* Left: 2 clear stages + 2 real product visuals */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-6">
                <div className={`divide-y rounded-2xl border ${hairline} ${divideLine} ${softSurface} px-5`}>
                  {[
                    {
                      step: '01',
                      label: 'Hiện tại · Ứng dụng web chạy thật',
                      desc: 'Dùng ngay trên điện thoại & máy tính: Camera AI + linh vật Lumi + đổi đồ vật thành hình hoạt họa (ảnh gốc ở góc nhỏ), Hualo Video song ngữ có IPA và ôn tập ngắt quãng.',
                    },
                    {
                      step: '02',
                      label: 'Tiếp theo · Cho người dùng thử thật',
                      desc: 'Mời 10–20 học sinh, phụ huynh và giáo viên dùng thử để đo độ hứng thú và chi phí AI thực tế trước khi làm thiết bị riêng.',
                    },
                    {
                      step: '03',
                      label: 'Dài hạn · Thiết bị cầm tay không xao nhãng',
                      desc: 'Camera học tập nhỏ gọn không có mạng xã hội hay game, giúp phụ huynh yên tâm cho con tự học tiếng Anh.',
                    },
                  ].map((stage) => (
                    <div key={stage.step} className="flex gap-3.5 py-3.5">
                      <span
                        className={`mt-0.5 shrink-0 font-mono text-[12px] font-semibold tabular-nums ${accentText}`}
                      >
                        {stage.step}
                      </span>
                      <div>
                        <p className={`text-[14px] font-semibold ${headingText}`}>{stage.label}</p>
                        <p className={`mt-0.5 text-[12.5px] leading-[1.45] ${bodyText}`}>{stage.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className={`overflow-hidden rounded-xl border ${hairline}`}>
                    <img
                      src={PITCH_ASSETS.hualoDexHandheldV3}
                      alt="Ý tưởng thiết bị cầm tay"
                      className="aspect-[16/10] w-full object-cover"
                    />
                  </div>
                  <div className={`overflow-hidden rounded-xl border ${hairline}`}>
                    <img
                      src={PITCH_ASSETS.hualolendPocketCam}
                      alt="Ý tưởng camera học tập bỏ túi"
                      className="aspect-[16/10] w-full object-cover"
                    />
                  </div>
                </div>
              </div>

              {/* Right: Plain-language Customer, Pricing & Cost Control */}
              <div className={`flex flex-col justify-between divide-y rounded-2xl p-5 sm:p-6 lg:col-span-6 ${cardSurface} ${divideLine}`}>
                {[
                  {
                    label: 'Ai là người trả tiền?',
                    value: custom.targetCustomer,
                  },
                  {
                    label: 'Giá bán dự kiến',
                    value: custom.pricingNote,
                  },
                  {
                    label: 'Chi phí vận hành hiện tại',
                    value:
                      'Chưa tốn chi phí sản xuất phần cứng vì đang chạy bản web. Chi phí chính là gọi AI (nhận diện ảnh, đọc giọng nói) và lưu trữ đám mây — sẽ đo chính xác khi có người dùng thử thật.',
                  },
                  {
                    label: 'Cách tránh lỗ phí AI',
                    value:
                      'Giới hạn số lượt quét miễn phí mỗi ngày và dùng lại bộ từ điển đã lưu sẵn trước khi gọi AI mới.',
                  },
                ].map((block) => (
                  <div key={block.label} className="py-3 first:pt-0 last:pb-0">
                    <p className={`text-[12px] font-semibold uppercase tracking-[0.05em] ${accentText}`}>
                      {block.label}
                    </p>
                    <p className={`mt-1 text-[13.5px] leading-[1.5] ${bodyText}`}>{block.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 07 · REAL TEST RESULTS & 6-MONTH PLAN (Tôi) */}
        {slide.id === 'plan_close' && (
          <div className="grid items-center gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="space-y-4 lg:col-span-8">
              <div className="space-y-1.5">
                <h2
                  className={`font-display-serif text-[25px] font-bold leading-[1.15] sm:text-[32px] ${headingText}`}
                >
                  {titleText}
                </h2>
                <p className={`text-[14px] ${mutedText}`}>{subtitleText}</p>
              </div>

              {/* Real measured test results strip (27/12/2026) */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  { num: '118/118', label: 'Kiểm thử tự động đạt', sub: '0 lỗi · ~5,9s' },
                  { num: '5/5', label: 'Ảnh 1 vật đúng', sub: '1,6–2,9 giây' },
                  { num: '5/5', label: 'Ảnh cảnh đủ 4 vật', sub: '2,6–3,4 giây' },
                  { num: '3,2s', label: 'OCR trang sách', sub: '1 ca biểu đồ chậm*' },
                ].map((m) => (
                  <div
                    key={m.label}
                    className={`rounded-xl border px-3 py-2.5 ${hairline} ${softSurface}`}
                  >
                    <p className={`font-mono text-[19px] font-bold tabular-nums leading-tight ${accentText}`}>
                      {m.num}
                    </p>
                    <p className={`mt-1 text-[12px] font-semibold leading-snug ${headingText}`}>
                      {m.label}
                    </p>
                    <p className={`mt-0.5 text-[11px] leading-snug ${mutedText}`}>{m.sub}</p>
                  </div>
                ))}
              </div>
              <p className={`text-[11.5px] leading-relaxed ${mutedText}`}>
                *Đo thật ngày 27/12/2026 trên bộ ảnh mẫu nội bộ: ảnh biểu đồ ít chữ phản hồi chậm (143,8s) → đã đưa vào mục ưu tiên sửa ngay. Chưa tính ảnh chụp thực địa bằng điện thoại.
              </p>

              {/* 6-month plan */}
              <div className={`divide-y border-t ${hairline} ${divideLine}`}>
                {[
                  {
                    time: 'Tháng 1 – 2',
                    desc: 'Sửa lỗi OCR chậm, cho 10–20 học sinh & giáo viên dùng thử thật và đo tỷ lệ quay lại học.',
                  },
                  {
                    time: 'Tháng 3 – 4',
                    desc: 'Đo chi phí AI thật trên từng người dùng và khảo sát mức giá trung tâm/phụ huynh sẵn sàng trả.',
                  },
                  {
                    time: 'Tháng 5 – 6',
                    desc: 'Thiết kế mẫu camera cầm tay đầu tiên & chạy thử tại 1–2 lớp học nhỏ.',
                  },
                ].map((item) => (
                  <div key={item.time} className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[112px_1fr] sm:gap-4">
                    <span className={`font-mono text-[12.5px] font-semibold tabular-nums ${accentText}`}>
                      {item.time}
                    </span>
                    <p className={`text-[13.5px] leading-[1.45] ${bodyText}`}>{item.desc}</p>
                  </div>
                ))}
              </div>

              <div className={`flex flex-wrap items-center justify-between gap-2 border-t pt-3 ${hairline}`}>
                <p className={`text-[12.5px] ${mutedText}`}>
                  <strong className={headingText}>{custom.teamName}</strong> · Mong muốn góp ý từ thầy cô & mentor về kiểm chứng thị trường, EdTech và thiết bị cầm tay.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 lg:col-span-4">
              <div className={`overflow-hidden rounded-[18px] border ${hairline}`}>
                <img
                  src={PITCH_ASSETS.hualolendDeskBrand}
                  alt={`Không gian học tập ${brand}`}
                  className="aspect-[4/4.2] w-full object-cover"
                />
              </div>
              {!isPrint && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('camera')}
                    className="duo-btn-blue inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold"
                  >
                    Mở ứng dụng
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onCopyDemoLink}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-900/12 px-3 py-2 text-[13px] font-medium text-slate-700 transition hover:border-[#2563EB]/40 hover:text-[#2563EB] dark:border-white/12 dark:text-slate-200 dark:hover:border-[#60A5FA]/50"
                  >
                    {copiedLink ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    {copiedLink ? 'Đã chép' : 'Link demo'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 08 · MASTER ONE-SLIDE SUMMARY (dùng riêng 1 slide duy nhất để thuyết trình toàn bộ dự án) */}
        {slide.id === 'one_pager' && (
          <div className="flex h-full flex-col justify-between gap-4">
            {/* Top hero banner */}
            <div className="grid items-center gap-4 lg:grid-cols-12">
              <div className="space-y-1.5 lg:col-span-9">
                <p className={`text-[11.5px] font-semibold uppercase tracking-[0.07em] ${accentText}`}>
                  Tóm tắt toàn dự án trong 1 slide duy nhất
                </p>
                <h2
                  className={`font-display-serif text-[26px] font-bold leading-[1.12] sm:text-[34px] ${headingText}`}
                >
                  {brand} — Chụp thế giới quanh bạn, học tiếng Anh bằng hoạt họa
                </h2>
                <p className={`text-[13.5px] leading-[1.45] sm:text-[14.5px] ${mutedText}`}>
                  Khép kín 3 bước: <strong className={headingText}>Chụp đồ vật thật</strong> → <strong className={headingText}>Đổi sang hình hoạt họa dễ nhớ &amp; luyện đọc</strong> → <strong className={headingText}>Ôn cùng video song ngữ &amp; lịch lặp lại ngắt quãng</strong>.
                </p>
              </div>
              <div className="hidden lg:col-span-3 lg:block">
                <div className={`overflow-hidden rounded-2xl border ${hairline}`}>
                  <img
                    src={PITCH_ASSETS.hualolendCameraScan}
                    alt={`Camera học từ vựng ${brand}`}
                    className="aspect-[16/10] w-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* 4 balanced pillars */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {/* 1. Problem & Difference */}
              <div className={`flex flex-col justify-between rounded-2xl border p-4 ${hairline} ${softSurface}`}>
                <div className="space-y-2">
                  <p className={`font-mono text-[11px] font-semibold uppercase tracking-[0.05em] ${accentText}`}>
                    01 · Vấn đề &amp; Khác biệt
                  </p>
                  <p className={`text-[13px] leading-[1.48] ${bodyText}`}>
                    Học sinh học thuộc nhiều từ nhưng gặp đồ vật thật vẫn quên; cầm điện thoại học lại dễ sa vào game và mạng xã hội.
                  </p>
                  <p className={`border-t pt-2 text-[12.5px] font-semibold leading-[1.42] ${hairline} ${headingText}`}>
                    Khác app dịch chỉ tra 1 giây: {brand} biến vật thật thành cả bài học nhớ lâu.
                  </p>
                </div>
              </div>

              {/* 2. Product running today */}
              <div className={`flex flex-col justify-between rounded-2xl border p-4 ${hairline} ${softSurface}`}>
                <div className="space-y-2">
                  <p className={`font-mono text-[11px] font-semibold uppercase tracking-[0.05em] ${accentText}`}>
                    02 · Sản phẩm đã chạy
                  </p>
                  <ul className={`space-y-1.5 text-[12.5px] leading-[1.4] ${bodyText}`}>
                    <li><strong className={headingText}>Camera AI + Lumi:</strong> khung lớn, linh vật chuyển động tương tác ngay trong khung hình.</li>
                    <li><strong className={headingText}>Ảnh hoạt họa nền màu:</strong> thay ảnh thật để kích thích trí nhớ, vẫn giữ <em>Ảnh gốc</em> ở góc nhỏ để mở lại.</li>
                    <li><strong className={headingText}>Hualo Video song ngữ:</strong> phiên âm IPA ngay giữa câu đang phát + lặp câu &amp; ôn tập FSRS.</li>
                  </ul>
                </div>
              </div>

              {/* 3. Real test evidence */}
              <div className={`flex flex-col justify-between rounded-2xl border p-4 ${hairline} ${softSurface}`}>
                <div className="space-y-2">
                  <p className={`font-mono text-[11px] font-semibold uppercase tracking-[0.05em] ${accentText}`}>
                    03 · Số đo thật (27/12)
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { k: '118/118', v: 'Test tự động' },
                      { k: '5/5', v: '1 vật (1,6–2,9s)' },
                      { k: '5/5', v: 'Cảnh đủ 4 vật' },
                      { k: '3,2s', v: 'OCR trang sách' },
                    ].map((s) => (
                      <div key={s.v} className={`rounded-lg px-2 py-1.5 ${cardSurface}`}>
                        <p className={`font-mono text-[14px] font-bold tabular-nums leading-none ${accentText}`}>
                          {s.k}
                        </p>
                        <p className={`mt-0.5 text-[10.5px] leading-tight ${mutedText}`}>{s.v}</p>
                      </div>
                    ))}
                  </div>
                  <p className={`text-[11px] leading-snug ${mutedText}`}>
                    *Đã phát hiện 1 ca OCR biểu đồ chậm (143,8s) → ưu tiên sửa ngay. Chưa khảo sát ngoài đời.
                  </p>
                </div>
              </div>

              {/* 4. Customers & Next steps */}
              <div className={`flex flex-col justify-between rounded-2xl border p-4 ${hairline} ${softSurface}`}>
                <div className="space-y-2">
                  <p className={`font-mono text-[11px] font-semibold uppercase tracking-[0.05em] ${accentText}`}>
                    04 · Khách hàng &amp; Kế hoạch
                  </p>
                  <p className={`text-[12.5px] leading-[1.42] ${bodyText}`}>
                    <strong className={headingText}>Trả tiền đầu tiên:</strong> trung tâm Anh ngữ → mở rộng phụ huynh &amp; người học cá nhân → thiết bị cầm tay ít xao nhãng.
                  </p>
                  <ol className={`space-y-1 border-t pt-2 text-[12px] leading-[1.38] ${hairline} ${bodyText}`}>
                    <li><strong>1.</strong> Cho 10–20 học sinh/giáo viên thử &amp; sửa lỗi OCR chậm.</li>
                    <li><strong>2.</strong> Đo chi phí AI thật &amp; chốt giá sau khi khảo sát.</li>
                    <li><strong>3.</strong> Thiết kế mẫu cầm tay &amp; thử tại lớp học nhỏ.</li>
                  </ol>
                </div>
              </div>
            </div>

            {/* Bottom takeaway strip */}
            <div className={`flex flex-wrap items-center justify-between gap-3 border-t pt-3 ${hairline}`}>
              <p className={`text-[12.5px] font-medium ${headingText}`}>
                “Dịch là để hiểu 1 giây — <span className={accentText}>học qua hình hoạt họa &amp; ngữ cảnh thật</span> mới là để nhớ lâu.”
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[12px] ${mutedText}`}>{custom.teamName}</span>
                {!isPrint && (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate('camera')}
                      className="duo-btn-blue inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-semibold"
                    >
                      Mở Camera demo
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onCopyDemoLink}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-900/12 px-2.5 py-1.5 text-[12px] font-medium text-slate-700 transition hover:border-[#2563EB]/40 hover:text-[#2563EB] dark:border-white/12 dark:text-slate-200"
                    >
                      {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedLink ? 'Đã chép' : 'Chép link'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* P1 · BACKUP MVP */}
        {slide.id === 'mvp' && (
          <div className="space-y-5">
            <div className="max-w-[780px] space-y-1.5">
              <h2
                className={`font-display-serif text-[26px] font-bold leading-[1.15] sm:text-[34px] ${headingText}`}
              >
                {titleText}
              </h2>
              <p className={`text-[14.5px] ${mutedText}`}>{subtitleText}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {PITCH_MVP_MODULES.map((mod) => (
                <div
                  key={mod.title}
                  className={`flex flex-col justify-between gap-3 rounded-2xl p-5 ${cardSurface}`}
                >
                  <div>
                    <h3 className={`text-[17px] font-semibold ${headingText}`}>{mod.title}</h3>
                    <p className={`mt-1.5 text-[13.5px] leading-[1.55] ${bodyText}`}>{mod.summary}</p>
                  </div>
                  {!isPrint && (
                    <button
                      type="button"
                      onClick={() => onNavigate(mod.route)}
                      className={`inline-flex w-fit items-center gap-1 text-[13px] font-semibold hover:underline ${accentText}`}
                    >
                      Mở tính năng
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <p className={`border-t pt-3.5 text-[12.5px] ${hairline} ${mutedText}`}>
              Nền tảng: Web app cài đặt lên màn hình chính iPhone / Android (PWA) · Đồng bộ Google &
              Firestore · Giao diện Sáng / Tối.
            </p>
          </div>
        )}

        {/* P2 · BACKUP Q&A */}
        {slide.id === 'qa' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <h2
                  className={`font-display-serif text-[25px] font-bold leading-[1.15] sm:text-[31px] ${headingText}`}
                >
                  {titleText}
                </h2>
                <p className={`text-[14px] ${mutedText}`}>{subtitleText}</p>
              </div>
              {!isPrint && (
                <label className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={qaQuery}
                    onChange={(e) => onQaQueryChange?.(e.target.value)}
                    placeholder="Tìm nhanh: đối thủ, api, phần cứng..."
                    className="w-full rounded-xl border border-slate-900/12 bg-white py-2 pl-9 pr-3 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none dark:border-white/12 dark:bg-[#0B1220] dark:text-slate-100"
                  />
                </label>
              )}
            </div>

            {isPrint ? (
              <div className="grid grid-cols-2 gap-3.5">
                {PITCH_QA_ITEMS.map((item) => (
                  <div key={item.id} className={`rounded-xl p-3.5 ${softSurface}`}>
                    <p className={`text-[12.5px] font-semibold ${accentText}`}>{item.question}</p>
                    <p className={`mt-1 text-[11.5px] leading-[1.45] ${bodyText}`}>
                      {item.shortAnswer}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {filteredQa.map((item) => {
                  const isOpen = openQaId === item.id;
                  return (
                    <div key={item.id} className={`overflow-hidden rounded-xl ${cardSurface}`}>
                      <button
                        type="button"
                        onClick={() => onToggleQa?.(item.id)}
                        className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left"
                      >
                        <div>
                          <p className={`text-[13.5px] font-semibold leading-[1.35] ${headingText}`}>
                            {item.question}
                          </p>
                          <p className={`mt-1 text-[12.5px] leading-[1.45] ${accentText}`}>
                            {item.shortAnswer}
                          </p>
                        </div>
                        {isOpen ? (
                          <ChevronUp className={`mt-0.5 h-4 w-4 shrink-0 ${mutedText}`} />
                        ) : (
                          <ChevronDown className={`mt-0.5 h-4 w-4 shrink-0 ${mutedText}`} />
                        )}
                      </button>
                      {isOpen && (
                        <div className={`border-t px-4 py-3 text-[12.5px] leading-[1.55] ${hairline} ${bodyText}`}>
                          {item.detail}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredQa.length === 0 && (
                  <p className={`col-span-full py-6 text-center text-[13.5px] ${mutedText}`}>
                    Không tìm thấy câu hỏi khớp từ khóa “{qaQuery}”.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Slide footer hairline */}
      <footer
        className={`flex items-center justify-between gap-4 border-t pt-3 text-[12px] ${hairline} ${mutedText}`}
      >
        <span className="truncate">
          {brand} · Học tiếng Anh từ đời thực
        </span>
        <span className="shrink-0 font-mono tabular-nums">
          {slideDisplayNumber} / {String(totalDisplayCount).padStart(2, '0')}
        </span>
      </footer>
    </article>
  );
}

export function PitchDeckPage({
  themeMode,
  onToggleTheme,
  onNavigate,
  onNotifyInfo,
}: PitchDeckPageProps) {
  const [custom, setCustom] = useState<PitchCustomFields>(() => loadStoredCustomFields());
  const [mode, setMode] = useState<PitchMode>(() => loadStoredMode());
  const [slideIndex, setSlideIndex] = useState(0);
  const [showNotes, setShowNotes] = useState(false);
  const [showOverview, setShowOverview] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [remainingSec, setRemainingSec] = useState(() => getTimerBudgetForMode(loadStoredMode()));
  const [copiedLink, setCopiedLink] = useState(false);
  const [qaQuery, setQaQuery] = useState('');
  const [openQaId, setOpenQaId] = useState<string | null>(PITCH_QA_ITEMS[0]?.id ?? null);
  const [isExporting, setIsExporting] = useState(false);
  const [deckNotice, setDeckNotice] = useState<string | null>(null);

  // Local pre-recorded demo video state (100% client-side, zero upload)
  const [demoVideoUrl, setDemoVideoUrl] = useState<string | null>(null);
  const [demoVideoName, setDemoVideoName] = useState<string | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const notesRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (showNotes) {
      window.requestAnimationFrame(() => {
        notesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  }, [showNotes]);

  const visibleSlides = useMemo(() => filterSlidesForMode(PITCH_SLIDES, mode), [mode]);
  const mainSlides = useMemo(() => PITCH_SLIDES.filter((s) => s.includeInMain), []);
  const backupSlides = useMemo(() => PITCH_SLIDES.filter((s) => !s.includeInMain), []);

  const safeIndex = clampSlideIndex(slideIndex, visibleSlides.length);
  const currentSlide = visibleSlides[safeIndex] ?? visibleSlides[0];
  const durations = useMemo(() => visibleSlides.map((s) => s.durationSec), [visibleSlides]);
  const totalSec = useMemo(() => getTotalDurationSec(durations), [durations]);
  const cumulativeSec = useMemo(
    () => calculateCumulativeTimeSec(durations, safeIndex),
    [durations, safeIndex],
  );
  const progressPct = useMemo(
    () => getSlideProgressPercent(safeIndex, visibleSlides.length),
    [safeIndex, visibleSlides.length],
  );

  const showNotice = useCallback(
    (msg: string) => {
      setDeckNotice(msg);
      onNotifyInfo?.(msg);
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = window.setTimeout(() => {
        setDeckNotice(null);
      }, 4500);
    },
    [onNotifyInfo],
  );

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Revoke previous object URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (demoVideoUrl) {
        URL.revokeObjectURL(demoVideoUrl);
      }
    };
  }, [demoVideoUrl]);

  // Persist custom fields & mode
  useEffect(() => {
    try {
      window.localStorage.setItem(PITCH_CUSTOM_STORAGE_KEY, JSON.stringify(custom));
    } catch {
      // Ignore storage quota issues
    }
  }, [custom]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SLIDE_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota issues
    }
  }, [mode]);

  // Countdown timer loop
  useEffect(() => {
    if (!timerRunning) return;
    const handle = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(handle);
  }, [timerRunning]);

  // Track fullscreen state
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleModeChange = useCallback((nextMode: PitchMode) => {
    setMode(nextMode);
    setSlideIndex(0);
    setTimerRunning(false);
    setRemainingSec(getTimerBudgetForMode(nextMode));
  }, []);

  const goPrev = useCallback(() => {
    setSlideIndex((prev) => clampSlideIndex(prev - 1, visibleSlides.length));
  }, [visibleSlides.length]);

  const goNext = useCallback(() => {
    setSlideIndex((prev) => clampSlideIndex(prev + 1, visibleSlides.length));
  }, [visibleSlides.length]);

  const jumpToSlideId = useCallback(
    (id: PitchSlideMeta['id']) => {
      const idxInVisible = visibleSlides.findIndex((s) => s.id === id);
      if (idxInVisible >= 0) {
        setSlideIndex(idxInVisible);
        setShowOverview(false);
        return;
      }
      // If jumping to a backup slide (P1/P2) while in fast7 mode, switch cleanly to full mode
      const fullIdx = PITCH_SLIDES.findIndex((s) => s.id === id);
      if (fullIdx >= 0) {
        setMode('full');
        setRemainingSec(getTimerBudgetForMode('full'));
        setSlideIndex(fullIdx);
        setShowOverview(false);
      }
    },
    [visibleSlides],
  );

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      showNotice('Trình duyệt không hỗ trợ toàn màn hình ở chế độ này.');
    }
  }, [showNotice]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === 'Escape') {
        if (showOverview) setShowOverview(false);
        else if (showCustomize) setShowCustomize(false);
        else if (showNotes) setShowNotes(false);
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setShowNotes((prev) => !prev);
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setShowOverview((prev) => !prev);
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setTimerRunning((prev) => !prev);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        jumpToSlideId('qa');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, jumpToSlideId, showCustomize, showNotes, showOverview, toggleFullscreen]);

  const handleVideoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      showNotice('Vui lòng chọn file video (.mp4, .mov hoặc .webm).');
      e.target.value = '';
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    setDemoVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextUrl;
    });
    setDemoVideoName(file.name);
    setIsVideoPlaying(false);
    showNotice(`Đã gắn video “${file.name}”. Bấm Phát video khi trình bày slide 04.`);
    e.target.value = '';
  };

  const handleClearDemoVideo = () => {
    setDemoVideoUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setDemoVideoName(null);
    setIsVideoPlaying(false);
  };

  const handleToggleDemoVideoPlay = async () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        await el.play();
      } catch {
        showNotice('Hãy bấm trực tiếp nút Play trên khung video.');
      }
    } else {
      el.pause();
    }
  };

  const handleDownloadPptx = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const fileName = await exportPitchDeckToPptx(custom, true);
      showNotice(
        `Đã tải ${fileName} (kèm lời nói ở phần Speaker Notes). Mở bằng PowerPoint / Google Slides rồi chèn video .mp4 vào slide 04.`,
      );
    } catch {
      showNotice('Không thể tạo file PowerPoint lúc này. Bạn có thể thử nút PDF bên cạnh.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyDemoLink = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const ok = await copyTextSafe(`${origin}/camera`);
    if (ok) {
      setCopiedLink(true);
      showNotice('Đã chép link trang Camera demo.');
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const timerLow = remainingSec <= 30 && remainingSec > 0;
  const timerDone = remainingSec === 0;
  const speakerLabel = resolveSpeakerLabel(
    currentSlide.speakerRole,
    custom.speakerAName,
    custom.speakerBName,
  );
  const currentScript = resolvePitchText(
    currentSlide.speakerScript,
    custom.brandName,
    custom.legacyName,
    custom.speakerAName,
    custom.speakerBName,
  );
  const currentTip = resolvePitchText(
    currentSlide.speakerTip,
    custom.brandName,
    custom.legacyName,
    custom.speakerAName,
    custom.speakerBName,
  );
  const currentHandoff = currentSlide.handoffCue
    ? resolvePitchText(
        currentSlide.handoffCue,
        custom.brandName,
        custom.legacyName,
        custom.speakerAName,
        custom.speakerBName,
      )
    : null;

  return (
    <div className="bg-optical-shell min-h-screen text-[#0B1220] dark:text-[#F4F7FB]">
      {/* Hidden local video file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleVideoFileChange}
      />

      {/* Interactive presenter UI (hidden on print) */}
      <div className="pitch-no-print flex min-h-screen flex-col">
        {/* Progress hairline */}
        <div className="h-[2.5px] w-full bg-slate-900/5 dark:bg-white/5">
          <div
            className="h-full bg-[#2563EB] transition-all duration-300 dark:bg-[#60A5FA]"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Top Presenter Bar — clean and overflow-free down to 390px */}
        <header className="sticky top-0 z-30 border-b border-slate-900/8 bg-[#f3f3f0]/90 backdrop-blur-md dark:border-white/8 dark:bg-[#070a12]/90">
          <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-5">
            {/* Left: Back + Brand */}
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                aria-label="Quay lại trang chủ"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-900/10 bg-white/80 text-slate-700 transition hover:border-[#2563EB]/40 hover:text-[#2563EB] dark:border-white/10 dark:bg-[#11192b] dark:text-slate-200 dark:hover:border-[#60A5FA]/50"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="hidden min-w-0 sm:block">
                <p className="truncate font-display-serif text-[15px] font-bold leading-none">
                  {custom.brandName}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {mode === 'fast7' ? 'Bản chính · 8 slide' : 'Bản đầy đủ · 10 slide'}
                </p>
              </div>
            </div>

            {/* Center: Pager + Desktop Timer */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <div className="flex items-center rounded-xl border border-slate-900/10 bg-white/80 p-0.5 dark:border-white/10 dark:bg-[#11192b]">
                <button
                  type="button"
                  onClick={goPrev}
                  disabled={safeIndex === 0}
                  aria-label="Slide trước"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[54px] text-center font-mono text-[12.5px] font-semibold tabular-nums">
                  {String(safeIndex + 1).padStart(2, '0')}/
                  {String(visibleSlides.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  disabled={safeIndex === visibleSlides.length - 1}
                  aria-label="Slide sau"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="hidden items-center gap-1 rounded-xl border border-slate-900/10 bg-white/80 px-2 py-1 dark:border-white/10 dark:bg-[#11192b] md:flex">
                <button
                  type="button"
                  onClick={() => setTimerRunning((prev) => !prev)}
                  aria-label={timerRunning ? 'Tạm dừng đồng hồ' : 'Bắt đầu đồng hồ'}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
                >
                  {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <span
                  className={`min-w-[48px] text-center font-mono text-[13px] font-semibold tabular-nums ${
                    timerDone
                      ? 'text-rose-600 dark:text-rose-400'
                      : timerLow
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {formatDeckTimer(remainingSec)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setRemainingSec(getTimerBudgetForMode(mode));
                  }}
                  aria-label="Đặt lại đồng hồ"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Right: Tools + Export PPTX */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => jumpToSlideId('one_pager')}
                title="Mở ngay Slide 08 tổng kết duy nhất"
                className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2.5 text-[12.5px] font-semibold transition cursor-pointer ${
                  currentSlide.id === 'one_pager'
                    ? 'border-[#2563EB] bg-[#2563EB] text-white'
                    : 'border-slate-900/10 bg-white/80 text-slate-700 hover:border-[#2563EB]/40 hover:text-[#2563EB] dark:border-white/10 dark:bg-[#11192b] dark:text-slate-200'
                }`}
              >
                <span>Slide tổng</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNotes((prev) => !prev)}
                aria-label="Bật tắt lời nói"
                title="Lời nói (N)"
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[12.5px] font-medium transition ${
                  showNotes
                    ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:border-[#60A5FA] dark:bg-[#60A5FA]/15 dark:text-[#60A5FA]'
                    : 'border-slate-900/10 bg-white/80 text-slate-700 hover:border-[#2563EB]/40 dark:border-white/10 dark:bg-[#11192b] dark:text-slate-200'
                }`}
              >
                <span className="hidden lg:inline">Lời nói</span>
                <span className="font-mono text-[11px] opacity-75">N</span>
              </button>

              <button
                type="button"
                onClick={() => setShowOverview(true)}
                aria-label="Tổng quan slide"
                title="Tổng quan (G)"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/10 bg-white/80 text-slate-700 transition hover:border-[#2563EB]/40 dark:border-white/10 dark:bg-[#11192b] dark:text-slate-200"
              >
                <Grid className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowCustomize(true)}
                aria-label="Tùy chỉnh thông tin"
                title="Tùy chỉnh"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/10 bg-white/80 text-slate-700 transition hover:border-[#2563EB]/40 dark:border-white/10 dark:bg-[#11192b] dark:text-slate-200"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadPptx()}
                disabled={isExporting}
                aria-label="Tải PowerPoint (.pptx)"
                className="duo-btn-blue inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-semibold disabled:opacity-65"
              >
                {isExporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">{isExporting ? 'Đang xuất...' : 'Tải PPTX'}</span>
                <span className="sm:hidden">PPTX</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                aria-label="In hoặc lưu PDF"
                title="Lưu PDF"
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white/80 px-2.5 text-[12.5px] font-medium text-slate-700 transition hover:border-[#2563EB]/40 dark:border-white/10 dark:bg-[#11192b] dark:text-slate-200 sm:inline-flex"
              >
                <Printer className="h-4 w-4" />
                <span className="hidden lg:inline">PDF</span>
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Đổi giao diện sáng tối"
                className="hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-900/10 bg-white/80 text-slate-700 transition hover:border-[#2563EB]/40 dark:border-white/10 dark:bg-[#11192b] dark:text-slate-200 sm:inline-flex"
              >
                {themeMode === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                title="Toàn màn hình (F)"
                className="hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-900/10 bg-white/80 text-slate-700 transition hover:border-[#2563EB]/40 dark:border-white/10 dark:bg-[#11192b] dark:text-slate-200 md:inline-flex"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Inline subtle toast notice */}
        {deckNotice && (
          <div className="mx-auto mt-3 w-full max-w-[1200px] px-4 sm:px-6">
            <div className="flex items-start justify-between gap-3 rounded-xl border border-[#2563EB]/25 bg-[#2563EB]/[0.07] px-4 py-2.5 text-[13px] text-[#0B1220] dark:border-[#60A5FA]/30 dark:bg-[#60A5FA]/10 dark:text-[#F4F7FB]">
              <span>{deckNotice}</span>
              <button
                type="button"
                onClick={() => setDeckNotice(null)}
                aria-label="Đóng thông báo"
                className="shrink-0 opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Main 16:9 Stage */}
        <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center gap-4 px-3 py-4 sm:px-6 sm:py-6">
          <SlideCanvas
            slide={currentSlide}
            custom={custom}
            onNavigate={onNavigate}
            onCopyDemoLink={() => void handleCopyDemoLink()}
            copiedLink={copiedLink}
            qaQuery={qaQuery}
            onQaQueryChange={setQaQuery}
            openQaId={openQaId}
            onToggleQa={(id) => setOpenQaId((prev) => (prev === id ? null : id))}
            totalDisplayCount={visibleSlides.length}
            slideDisplayNumber={String(safeIndex + 1).padStart(2, '0')}
            demoVideoUrl={demoVideoUrl}
            demoVideoName={demoVideoName}
            isVideoPlaying={isVideoPlaying}
            onSelectDemoVideo={() => fileInputRef.current?.click()}
            onClearDemoVideo={handleClearDemoVideo}
            onToggleDemoVideoPlay={() => void handleToggleDemoVideoPlay()}
            videoRef={videoRef}
            onVideoPlayStateChange={setIsVideoPlaying}
          />

          {/* Chapter Navigation Strip — shows turn split (1–4 Bạn cùng đội vs 5–7 Tôi) */}
          <nav
            aria-label="Danh sách slide"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-900/8 bg-white/75 px-3 py-2 dark:border-white/8 dark:bg-[#0f1523]/80"
          >
            <div className="flex flex-1 flex-wrap items-center gap-1">
              {visibleSlides.map((s, idx) => {
                const isActive = idx === safeIndex;
                const isFirstB = s.id === 'compare';
                const isFirstBackup = s.id === 'mvp';
                const roleAccent = s.speakerRole === 'A' ? 'bg-slate-600 dark:bg-slate-300' : 'bg-[#2563EB] dark:bg-[#60A5FA]';
                return (
                  <div key={s.id} className="flex items-center">
                    {(isFirstB || isFirstBackup) && (
                      <span
                        className="mx-1.5 hidden h-5 w-px bg-slate-900/12 dark:bg-white/12 sm:block"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => setSlideIndex(idx)}
                      className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] transition ${
                        isActive
                          ? 'bg-slate-900/8 font-semibold text-[#0B1220] dark:bg-white/10 dark:text-[#F4F7FB]'
                          : 'text-slate-500 hover:bg-slate-900/5 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100'
                      }`}
                    >
                      {isActive && (
                        <span
                          className={`absolute inset-x-2 top-0 h-[2px] rounded-full ${roleAccent}`}
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-mono text-[11px] tabular-nums">{s.indexLabel}</span>
                      <span className="hidden md:inline">{s.sectionLabel}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Right turn legend on desktop */}
            <div className="hidden shrink-0 items-center gap-3 pr-1 text-[11.5px] lg:flex">
              <span className="text-slate-600 dark:text-slate-400">
                <strong className="text-slate-900 dark:text-slate-200">1–4</strong> {custom.speakerAName}
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className="text-slate-600 dark:text-slate-400">
                <strong className="text-[#2563EB] dark:text-[#60A5FA]">5–8</strong> {custom.speakerBName}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {formatDeckTimer(cumulativeSec)} / {formatDeckTimer(totalSec)}
              </span>
            </div>
          </nav>

          {/* Mobile compact utility strip (timer + PDF + theme) */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-900/8 bg-white/75 px-3 py-2 sm:hidden dark:border-white/8 dark:bg-[#0f1523]/80">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTimerRunning((prev) => !prev)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-900/10 text-slate-700 dark:border-white/10 dark:text-slate-200"
                aria-label={timerRunning ? 'Tạm dừng đồng hồ' : 'Bắt đầu đồng hồ'}
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <span
                className={`font-mono text-[13px] font-semibold tabular-nums ${
                  timerDone
                    ? 'text-rose-600'
                    : timerLow
                      ? 'text-amber-600'
                      : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                {formatDeckTimer(remainingSec)}
              </span>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setRemainingSec(getTimerBudgetForMode(mode));
                }}
                aria-label="Đặt lại đồng hồ"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-900/10 px-2.5 text-[12px] font-medium text-slate-700 dark:border-white/10 dark:text-slate-200"
              >
                <Printer className="h-3.5 w-3.5" />
                PDF
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Đổi giao diện"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-900/10 text-slate-700 dark:border-white/10 dark:text-slate-200"
              >
                {themeMode === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Speaker Notes Drawer (docked below stage, never covers slide!) */}
          {showNotes && (
            <section
              ref={notesRef}
              aria-label="Lời nói thuyết trình"
              className="studio-card rounded-2xl p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/8 pb-3 dark:border-white/8">
                <div className="flex flex-wrap items-center gap-2 text-[12px] uppercase tracking-[0.06em]">
                  <span
                    className={`font-semibold ${
                      currentSlide.speakerRole === 'A'
                        ? 'text-slate-800 dark:text-slate-200'
                        : 'text-[#2563EB] dark:text-[#60A5FA]'
                    }`}
                  >
                    Lượt nói · {speakerLabel}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    ~{currentSlide.durationSec}s (cộng dồn {formatDeckTimer(cumulativeSec)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNotes(false)}
                  aria-label="Đóng lời nói"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3.5 max-w-[920px] text-[15px] leading-[1.7] text-[#0B1220] sm:text-[16px] dark:text-[#F4F7FB]">
                {currentScript}
              </p>
              {currentHandoff && (
                <p className="mt-3 rounded-xl border border-[#2563EB]/20 bg-[#2563EB]/[0.06] px-3.5 py-2.5 text-[13px] font-medium text-[#1D4ED8] dark:border-[#60A5FA]/25 dark:bg-[#60A5FA]/10 dark:text-[#93C5FD]">
                  Chuyển lượt: {currentHandoff}
                </p>
              )}
              <p className="mt-2.5 text-[13px] text-slate-600 dark:text-slate-400">
                Mẹo: {currentTip}
              </p>
            </section>
          )}
        </main>

        {/* Overview Modal (G) — crisp non-wrapping 3-col grid */}
        {showOverview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
            onClick={() => setShowOverview(false)}
          >
            <div
              className="studio-card max-h-[88vh] w-full max-w-[920px] overflow-y-auto rounded-[22px] p-5 sm:p-7"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-900/10 pb-4 dark:border-white/10">
                <div>
                  <h2 className="font-display-serif text-[20px] font-bold">
                    Tổng quan slide ({mode === 'fast7' ? 'Bản 4:30' : 'Bản đầy đủ'})
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
                    Bấm vào bất kỳ slide nào để chuyển nhanh · Phím tắt: ← → chuyển slide, N lời nói, Q phụ lục hỏi đáp
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOverview(false)}
                  aria-label="Đóng tổng quan"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-900/10 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5">
                <p className="mb-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                  8 slide trình bày chính (có Slide 08 tổng kết duy nhất)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {mainSlides.map((s) => {
                    const isCurrent = currentSlide.id === s.id;
                    const who = resolveSpeakerLabel(
                      s.speakerRole,
                      custom.speakerAName,
                      custom.speakerBName,
                    );
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => jumpToSlideId(s.id)}
                        className={`flex flex-col rounded-xl border p-4 text-left transition ${
                          isCurrent
                            ? 'border-[#2563EB] bg-[#2563EB]/[0.06] dark:border-[#60A5FA] dark:bg-[#60A5FA]/10'
                            : 'border-slate-900/10 bg-white/70 hover:border-[#2563EB]/45 dark:border-white/10 dark:bg-[#141d31]/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11.5px]">
                          <span className="shrink-0 font-mono font-semibold tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
                            {s.indexLabel} · {formatDeckTimer(s.durationSec)}
                          </span>
                          <span
                            className={`truncate font-medium ${
                              s.speakerRole === 'A'
                                ? 'text-slate-600 dark:text-slate-400'
                                : 'text-[#2563EB] dark:text-[#60A5FA]'
                            }`}
                          >
                            {who}
                          </span>
                        </div>
                        <p className="mt-2 truncate text-[14.5px] font-semibold text-[#0B1220] dark:text-[#F4F7FB]">
                          {s.sectionLabel}
                        </p>
                        <p className="mt-1 line-clamp-2 text-[12.5px] leading-[1.4] text-slate-600 dark:text-slate-400">
                          {resolvePitchText(
                            s.title,
                            custom.brandName,
                            custom.legacyName,
                            custom.speakerAName,
                            custom.speakerBName,
                          )}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 border-t border-slate-900/10 pt-5 dark:border-white/10">
                <p className="mb-3 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400">
                  Slide dự phòng phản biện (bấm để mở ngay khi Hội đồng hỏi)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {backupSlides.map((s) => {
                    const isCurrent = currentSlide.id === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => jumpToSlideId(s.id)}
                        className={`flex flex-col rounded-xl border p-4 text-left transition ${
                          isCurrent
                            ? 'border-[#2563EB] bg-[#2563EB]/[0.06] dark:border-[#60A5FA] dark:bg-[#60A5FA]/10'
                            : 'border-slate-900/10 bg-slate-50/80 hover:border-[#2563EB]/45 dark:border-white/10 dark:bg-[#11192b]/80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11.5px]">
                          <span className="font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                            {s.indexLabel}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">Phản biện</span>
                        </div>
                        <p className="mt-1.5 text-[14.5px] font-semibold text-[#0B1220] dark:text-[#F4F7FB]">
                          {s.sectionLabel}
                        </p>
                        <p className="mt-1 text-[12.5px] text-slate-600 dark:text-slate-400">
                          {s.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Customize Modal */}
        {showCustomize && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
            onClick={() => setShowCustomize(false)}
          >
            <div
              className="studio-card max-h-[88vh] w-full max-w-[600px] overflow-y-auto rounded-[22px] p-5 sm:p-7"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-900/10 pb-3.5 dark:border-white/10">
                <h2 className="font-display-serif text-[20px] font-bold">
                  Tùy chỉnh bài thuyết trình
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCustomize(false)}
                  aria-label="Đóng tùy chỉnh"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/10 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-[13.5px]">
                {/* Mode toggle */}
                <div>
                  <label className="mb-1.5 block font-semibold">Chế độ trình bày</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'fast7' as PitchMode, label: 'Bản chính (8 slide gồm 1-slide tổng)' },
                      { id: 'full' as PitchMode, label: 'Đầy đủ (8 + 2 phụ lục)' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleModeChange(opt.id)}
                        className={`rounded-xl border px-3 py-2 text-[13px] font-medium transition ${
                          mode === opt.id
                            ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:border-[#60A5FA] dark:bg-[#60A5FA]/15 dark:text-[#60A5FA]'
                            : 'border-slate-900/10 hover:border-[#2563EB]/35 dark:border-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Brand toggle */}
                <div>
                  <label className="mb-1.5 block font-semibold">Tên thương hiệu hiển thị</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Hualolend', 'Hualo'] as const).map((brandOpt) => (
                      <button
                        key={brandOpt}
                        type="button"
                        onClick={() => setCustom((prev) => ({ ...prev, brandName: brandOpt }))}
                        className={`rounded-xl border px-3 py-2 text-[13px] font-semibold transition ${
                          custom.brandName === brandOpt
                            ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:border-[#60A5FA] dark:bg-[#60A5FA]/15 dark:text-[#60A5FA]'
                            : 'border-slate-900/10 hover:border-[#2563EB]/35 dark:border-white/10'
                        }`}
                      >
                        {brandOpt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-semibold">Người nói slide 1–4</span>
                    <input
                      type="text"
                      value={custom.speakerAName}
                      onChange={(e) =>
                        setCustom((prev) => ({ ...prev, speakerAName: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-900/12 bg-white px-3 py-2 focus:border-[#2563EB] focus:outline-none dark:border-white/12 dark:bg-[#0B1220]"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold">Người nói slide 5–8</span>
                    <input
                      type="text"
                      value={custom.speakerBName}
                      onChange={(e) =>
                        setCustom((prev) => ({ ...prev, speakerBName: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-900/12 bg-white px-3 py-2 focus:border-[#2563EB] focus:outline-none dark:border-white/12 dark:bg-[#0B1220]"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block font-semibold">Tên đội thi</span>
                  <input
                    type="text"
                    value={custom.teamName}
                    onChange={(e) => setCustom((prev) => ({ ...prev, teamName: e.target.value }))}
                    className="w-full rounded-xl border border-slate-900/12 bg-white px-3 py-2 focus:border-[#2563EB] focus:outline-none dark:border-white/12 dark:bg-[#0B1220]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block font-semibold">Tên & vai trò 2 thành viên</span>
                  <textarea
                    rows={2}
                    value={custom.membersLine}
                    onChange={(e) =>
                      setCustom((prev) => ({ ...prev, membersLine: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-900/12 bg-white px-3 py-2 focus:border-[#2563EB] focus:outline-none dark:border-white/12 dark:bg-[#0B1220]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block font-semibold">Ghi chú khảo sát thật (slide 02)</span>
                  <textarea
                    rows={2}
                    value={custom.surveyNote}
                    onChange={(e) => setCustom((prev) => ({ ...prev, surveyNote: e.target.value }))}
                    className="w-full rounded-xl border border-slate-900/12 bg-white px-3 py-2 focus:border-[#2563EB] focus:outline-none dark:border-white/12 dark:bg-[#0B1220]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block font-semibold">Khách hàng ưu tiên (slide 06)</span>
                  <input
                    type="text"
                    value={custom.targetCustomer}
                    onChange={(e) =>
                      setCustom((prev) => ({ ...prev, targetCustomer: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-900/12 bg-white px-3 py-2 focus:border-[#2563EB] focus:outline-none dark:border-white/12 dark:bg-[#0B1220]"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block font-semibold">Mức giá / Freemium (slide 06)</span>
                  <textarea
                    rows={2}
                    value={custom.pricingNote}
                    onChange={(e) =>
                      setCustom((prev) => ({ ...prev, pricingNote: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-900/12 bg-white px-3 py-2 focus:border-[#2563EB] focus:outline-none dark:border-white/12 dark:bg-[#0B1220]"
                  />
                </label>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-900/10 pt-4 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setCustom(DEFAULT_PITCH_CUSTOM_FIELDS)}
                  className="text-[12.5px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Đặt lại mặc định
                </button>
                <button
                  type="button"
                  onClick={() => setShowCustomize(false)}
                  className="duo-btn-blue rounded-xl px-5 py-2 text-[13.5px] font-semibold"
                >
                  Xong
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Print PDF view — 1 landscape slide per page */}
      <div className="pitch-print-only">
        {visibleSlides.map((s, idx) => (
          <div key={s.id} className="pitch-print-page">
            <SlideCanvas
              slide={s}
              custom={custom}
              onNavigate={onNavigate}
              isPrint
              totalDisplayCount={visibleSlides.length}
              slideDisplayNumber={String(idx + 1).padStart(2, '0')}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
