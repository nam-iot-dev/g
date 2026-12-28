import { Maximize2, Palette, RefreshCw, Smile, Sparkles, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import {
  CARTOON_PALETTES,
  getCartoonReactionLine,
  pickCartoonPalette,
  resolveCartoonMotif,
} from '../utils/cartoonCard';
import { useCartoonIllustration } from '../utils/cartoonArtCache';
import { hasBuiltInMotifArt, renderMotifArt } from './CartoonMotifArt';

interface CartoonStickerStageProps {
  word: string;
  meaningVi?: string;
  /** Cropped photo of this object (kept for backward compatibility as fallback original photo) */
  objectPhotoUrl?: string | null;
  /** Full original scene photo shown in the top-right corner PiP thumbnail */
  originalPhotoUrl?: string | null;
  /** Currently showing cartoon or original photo */
  viewMode: 'cartoon' | 'original';
  onChangeViewMode: (mode: 'cartoon' | 'original') => void;
  /** Optional custom content when in original mode (e.g. bounding boxes & numbered pins in scene mode) */
  renderOriginalView?: () => ReactNode;
  aspectClass?: string;
  /** Small hint label in PiP corner */
  originalPipLabel?: string;
}

export function CartoonStickerStage({
  word,
  meaningVi = '',
  objectPhotoUrl,
  originalPhotoUrl,
  viewMode,
  onChangeViewMode,
  renderOriginalView,
  aspectClass = 'aspect-square',
  originalPipLabel = 'Ảnh gốc',
}: CartoonStickerStageProps) {
  const [paletteOffset, setPaletteOffset] = useState(0);
  const [showEyes, setShowEyes] = useState(true);
  const [preferAiArt, setPreferAiArt] = useState(false);
  const [showOriginalModal, setShowOriginalModal] = useState(false);

  const resolvedMotif = useMemo(
    () => resolveCartoonMotif(word, meaningVi),
    [word, meaningVi],
  );
  const hasVectorArt = hasBuiltInMotifArt(resolvedMotif);

  const shouldFetchAi = viewMode === 'cartoon' && (!hasVectorArt || preferAiArt);
  const { dataUrl: aiCartoonUrl, loading: aiCartoonLoading, regenerate: regenerateAiCartoon } =
    useCartoonIllustration(word, meaningVi, shouldFetchAi);

  const palette = useMemo(
    () => pickCartoonPalette(word, paletteOffset),
    [word, paletteOffset],
  );
  const reaction = useMemo(
    () => getCartoonReactionLine(word, paletteOffset),
    [word, paletteOffset],
  );

  const pipThumb = originalPhotoUrl || objectPhotoUrl || '';
  const showAiImage = (!hasVectorArt || preferAiArt) && Boolean(aiCartoonUrl);
  const showBuiltInVector = hasVectorArt && !showAiImage && !(preferAiArt && aiCartoonLoading);

  const handleCycleColor = () => {
    setPaletteOffset((prev) => (prev + 1) % CARTOON_PALETTES.length);
  };

  return (
    <div className="space-y-2.5">
      <div
        className={`relative w-full ${aspectClass} rounded-3xl overflow-hidden border border-[var(--border-hairline)] shadow-md`}
        style={
          viewMode === 'cartoon'
            ? { backgroundColor: palette.bg }
            : undefined
        }
      >
        {viewMode === 'original' ? (
          renderOriginalView ? (
            renderOriginalView()
          ) : (
            <img
              src={pipThumb}
              alt={`Ảnh gốc của ${word}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover bg-[#0B1220]"
            />
          )
        ) : (
          /* FULL-BLEED CARTOON ILLUSTRATION STAGE — Original photo stays tucked in top-right PiP */
          <div
            key={`${word}-${palette.id}-${showAiImage ? 'ai' : showBuiltInVector ? 'vec' : 'wait'}`}
            className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
            style={{ backgroundColor: palette.bg }}
          >
            {/* Soft organic pop blob framing the cartoon subject */}
            <div
              aria-hidden="true"
              className="w-[78%] h-[78%] rounded-[42%_58%_54%_46%/48%_44%_56%_52%] opacity-90 shadow-inner"
              style={{ backgroundColor: palette.blob }}
            />

            {/* Floating decorative sparkles */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="absolute bottom-[28%] left-[9%] w-6 h-6 animate-sparkle-twinkle"
              fill={palette.badgeBg}
            >
              <path d="M12 0L14.9 9.1L24 12L14.9 14.9L12 24L9.1 14.9L0 12L9.1 9.1L12 0Z" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="absolute bottom-[18%] right-[11%] w-5 h-5 animate-sparkle-twinkle"
              style={{ animationDelay: '0.8s' }}
              fill="#FFFFFF"
            >
              <path d="M12 0L14.9 9.1L24 12L14.9 14.9L12 24L9.1 14.9L0 12L9.1 9.1L12 0Z" />
            </svg>
            <span
              aria-hidden="true"
              className="absolute top-[24%] left-[12%] w-3.5 h-3.5 rounded-full"
              style={{ backgroundColor: palette.bgAccent, border: `2.5px solid ${palette.stroke}` }}
            />

            {/* Center Cartoon Subject occupying majority of the visual area */}
            <div className="absolute inset-0 flex items-center justify-center p-6 pt-10 sm:p-8 sm:pt-10 animate-sticker-pop">
              {showAiImage && aiCartoonUrl ? (
                <img
                  src={aiCartoonUrl}
                  alt={`Tranh hoạt hình minh họa cho từ ${word}`}
                  className="w-full h-full max-w-[300px] max-h-[300px] object-contain drop-shadow-[0_12px_0_rgba(15,23,42,0.14)]"
                />
              ) : showBuiltInVector ? (
                <svg
                  viewBox="0 0 240 240"
                  role="img"
                  aria-label={`Ảnh hoạt họa minh họa cho từ ${word}`}
                  className="w-full h-full max-w-[300px] max-h-[300px] drop-shadow-[0_12px_0_rgba(15,23,42,0.14)]"
                >
                  {renderMotifArt(resolvedMotif, showEyes, palette.stroke)}
                </svg>
              ) : aiCartoonLoading ? (
                <div className="flex flex-col items-center justify-center text-center gap-2.5 px-6 py-4">
                  <div
                    className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-sm animate-pulse"
                    style={{
                      backgroundColor: '#FFFFFF',
                      border: `3.5px solid ${palette.stroke}`,
                    }}
                  >
                    <Sparkles
                      className="w-8 h-8 animate-spin"
                      style={{ color: palette.badgeBg, animationDuration: '2.8s' }}
                      aria-hidden="true"
                    />
                  </div>
                  <p
                    className="text-[13px] font-bold tracking-tight"
                    style={{ color: palette.stroke }}
                  >
                    Đang vẽ tranh hoạt hình…
                  </p>
                </div>
              ) : (
                /* Clean typographic cartoon badge fallback (never wraps original photo in a border) */
                <div
                  className="flex flex-col items-center justify-center text-center gap-2 px-6 py-5 rounded-3xl shadow-[0_10px_0_rgba(15,23,42,0.14)] max-w-[240px]"
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: `4px solid ${palette.stroke}`,
                  }}
                >
                  <Sparkles
                    className="w-10 h-10"
                    style={{ color: palette.badgeBg }}
                    aria-hidden="true"
                  />
                  <span
                    className="font-display-serif text-[26px] font-bold leading-tight break-words"
                    style={{ color: palette.stroke }}
                  >
                    {word}
                  </span>
                  {meaningVi && (
                    <span className="text-[13px] font-semibold text-[#475569] leading-snug">
                      {meaningVi}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Playful Reaction Comic Stamp in bottom-left */}
            <div
              className="absolute bottom-3 left-3 px-2.5 py-1 rounded-xl text-[11px] font-black tracking-wide shadow-[0_4px_0_rgba(15,23,42,0.22)] -rotate-2 pointer-events-none"
              style={{
                backgroundColor: palette.badgeBg,
                color: palette.badgeText,
                border: `2.5px solid ${palette.stroke}`,
              }}
            >
              {reaction}
            </div>
          </div>
        )}

        {/* Top-Left: Clean 1-Tap Switcher between Cartoon & Original */}
        <div className="absolute top-2.5 left-2.5 z-30 inline-flex items-center p-0.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 shadow-md">
          <button
            type="button"
            onClick={() => onChangeViewMode('cartoon')}
            aria-pressed={viewMode === 'cartoon'}
            className={`min-h-[30px] px-2.5 rounded-lg text-[12px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === 'cartoon'
                ? 'bg-white text-[#0B1220]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Hoạt họa</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode('original')}
            aria-pressed={viewMode === 'original'}
            className={`min-h-[30px] px-2.5 rounded-lg text-[12px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
              viewMode === 'original'
                ? 'bg-white text-[#0B1220]'
                : 'text-white/85 hover:text-white'
            }`}
          >
            Ảnh gốc
          </button>
        </div>

        {/* TOP-RIGHT PiP Corner Thumbnail of the ORIGINAL Photo (shown in cartoon mode) */}
        {viewMode === 'cartoon' && pipThumb && (
          <button
            type="button"
            data-testid="original-photo-pip"
            onClick={() => onChangeViewMode('original')}
            onDoubleClick={() => setShowOriginalModal(true)}
            aria-label={`Mở xem lại ${originalPipLabel}`}
            title={`Chạm để xem lại ${originalPipLabel}`}
            className="group absolute top-2.5 right-2.5 z-30 w-[64px] h-[64px] sm:w-[78px] sm:h-[78px] rounded-2xl overflow-hidden bg-[#0B1220] ring-[3px] ring-white shadow-[0_8px_20px_rgba(15,23,42,0.32)] cursor-pointer transition-transform hover:scale-105 active:scale-95"
          >
            <img
              src={pipThumb}
              alt={originalPipLabel}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-1 py-0.5 text-[10px] font-bold text-white flex items-center justify-center gap-0.5">
              <Maximize2 className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              <span>{originalPipLabel}</span>
            </span>
          </button>
        )}
      </div>

      {/* Playful Cartoon Controls Bar below the canvas */}
      {viewMode === 'cartoon' && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 px-1">
          <button
            type="button"
            onClick={handleCycleColor}
            title={`Đổi màu nền (${palette.labelVi})`}
            aria-label="Đổi màu nền hoạt họa"
            className="min-h-[32px] px-2.5 rounded-xl bg-[var(--surface-1)] hover:bg-[var(--surface-2)] text-[var(--ink-primary)] border border-[var(--border-hairline)] shadow-xs text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Màu nền</span>
          </button>
          {showBuiltInVector && (
            <button
              type="button"
              onClick={() => setShowEyes((v) => !v)}
              aria-pressed={showEyes}
              title="Bật/tắt mắt cười hoạt họa"
              aria-label="Bật hoặc tắt mắt cười hoạt họa"
              className={`min-h-[32px] px-2.5 rounded-xl border shadow-xs text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 whitespace-nowrap ${
                showEyes
                  ? 'bg-[#0B1220] text-[#FDE047] border-[#0B1220]'
                  : 'bg-[var(--surface-1)] text-[var(--ink-secondary)] border-[var(--border-hairline)] hover:bg-[var(--surface-2)]'
              }`}
            >
              <Smile className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Mắt cười</span>
            </button>
          )}
          {hasVectorArt ? (
            <button
              type="button"
              onClick={() => {
                if (preferAiArt) {
                  setPreferAiArt(false);
                } else {
                  setPreferAiArt(true);
                }
              }}
              aria-pressed={preferAiArt}
              disabled={aiCartoonLoading}
              title={preferAiArt ? 'Dùng lại nét vẽ mặc định' : 'Tạo tranh hoạt hình mới bằng AI'}
              aria-label={preferAiArt ? 'Dùng lại nét vẽ mặc định' : 'Tạo tranh hoạt hình bằng AI'}
              className="min-h-[32px] px-2.5 rounded-xl bg-[var(--surface-1)] hover:bg-[var(--surface-2)] text-[var(--ink-primary)] border border-[var(--border-hairline)] shadow-xs text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 whitespace-nowrap disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{preferAiArt ? 'Nét gốc' : 'Tranh AI'}</span>
            </button>
          ) : null}
          {(!hasVectorArt || preferAiArt) && (
            <button
              type="button"
              onClick={regenerateAiCartoon}
              disabled={aiCartoonLoading}
              title="Vẽ lại tranh hoạt hình khác"
              aria-label="Vẽ lại tranh hoạt hình khác"
              className="min-h-[32px] px-2.5 rounded-xl bg-[var(--surface-1)] hover:bg-[var(--surface-2)] text-[var(--ink-primary)] border border-[var(--border-hairline)] shadow-xs text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${aiCartoonLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Vẽ lại</span>
            </button>
          )}
        </div>
      )}

      {/* Lightbox Modal to inspect the Original Photo cleanly */}
      {showOriginalModal && pipThumb && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={originalPipLabel}
          onClick={() => setShowOriginalModal(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full rounded-3xl overflow-hidden bg-[#0B1220] border border-white/15 shadow-2xl"
          >
            <img
              src={pipThumb}
              alt={originalPipLabel}
              referrerPolicy="no-referrer"
              className="w-full max-h-[80dvh] object-contain"
            />
            <button
              type="button"
              onClick={() => setShowOriginalModal(false)}
              aria-label="Đóng ảnh gốc"
              className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
