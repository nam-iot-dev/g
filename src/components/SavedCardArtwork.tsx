import { Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useCartoonIllustration } from '../utils/cartoonArtCache';
import { pickCartoonPalette, resolveCartoonMotif } from '../utils/cartoonCard';
import { hasBuiltInMotifArt, renderMotifArt } from './CartoonMotifArt';

interface SavedCardArtworkProps {
  word: string;
  meaningVi?: string;
  originalPhotoUrl?: string | null;
  /** Visual density preset matching Deck grid, Dex tile, or compact list thumbnail */
  size?: 'grid' | 'tile' | 'thumb';
  className?: string;
  onOriginalError?: () => void;
}

/**
 * Displays a saved vocabulary item's main cartoon illustration with the original
 * captured photo tucked cleanly into the top-right corner.
 */
export function SavedCardArtwork({
  word,
  meaningVi = '',
  originalPhotoUrl,
  size = 'grid',
  className = '',
  onOriginalError,
}: SavedCardArtworkProps) {
  const [thumbFailed, setThumbFailed] = useState(false);

  const motif = useMemo(() => resolveCartoonMotif(word, meaningVi), [word, meaningVi]);
  const hasBuiltIn = hasBuiltInMotifArt(motif);
  const palette = useMemo(() => pickCartoonPalette(word, 0), [word]);

  const { dataUrl: aiCartoonUrl, loading: aiLoading } = useCartoonIllustration(
    word,
    meaningVi,
    !hasBuiltIn,
  );

  const showOriginalCorner = Boolean(originalPhotoUrl) && !thumbFailed;

  const pipSizeClass =
    size === 'thumb'
      ? 'top-0.5 right-0.5 w-6 h-6 rounded-md ring-[1.5px]'
      : size === 'tile'
        ? 'top-1.5 right-1.5 w-9 h-9 rounded-lg ring-2'
        : 'top-2 right-2 w-12 h-12 sm:w-14 sm:h-14 rounded-xl ring-[2.5px]';

  const artPaddingClass =
    size === 'thumb'
      ? 'p-1.5'
      : size === 'tile'
        ? 'p-2'
        : 'p-3 sm:p-4';

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center overflow-hidden select-none ${className}`}
      style={{ backgroundColor: palette.bg }}
    >
      {/* Organic pastel pop blob */}
      <div
        aria-hidden="true"
        className="absolute w-[78%] h-[78%] rounded-[44%_56%_52%_48%/48%_46%_54%_52%] opacity-90"
        style={{ backgroundColor: palette.blob }}
      />

      {/* Main cartoon artwork */}
      <div className={`relative z-10 w-full h-full flex items-center justify-center ${artPaddingClass}`}>
        {hasBuiltIn ? (
          <svg
            viewBox="0 0 240 240"
            role="img"
            aria-label={`Ảnh hoạt họa của từ ${word}`}
            className="w-full h-full drop-shadow-[0_6px_0_rgba(15,23,42,0.12)]"
          >
            {renderMotifArt(motif, true, palette.stroke)}
          </svg>
        ) : aiCartoonUrl ? (
          <img
            src={aiCartoonUrl}
            alt={`Tranh hoạt hình của từ ${word}`}
            className="w-full h-full object-contain drop-shadow-[0_6px_0_rgba(15,23,42,0.12)]"
          />
        ) : aiLoading ? (
          <Sparkles
            className={`${size === 'thumb' ? 'w-5 h-5' : 'w-8 h-8'} animate-pulse`}
            style={{ color: palette.badgeBg }}
            aria-hidden="true"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-2">
            {size === 'thumb' ? (
              <span
                className="font-display-serif text-[16px] font-bold uppercase"
                style={{ color: palette.stroke }}
              >
                {word.slice(0, 2)}
              </span>
            ) : (
              <>
                <Sparkles
                  className="w-5 h-5 mb-0.5"
                  style={{ color: palette.badgeBg }}
                  aria-hidden="true"
                />
                <span
                  className="font-display-serif text-[15px] sm:text-[18px] font-bold leading-tight truncate max-w-full"
                  style={{ color: palette.stroke }}
                >
                  {word}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Original photo corner badge in TOP-RIGHT */}
      {showOriginalCorner && originalPhotoUrl && (
        <div
          data-testid={`saved-original-corner-${size}`}
          title="Ảnh gốc"
          className={`absolute z-20 overflow-hidden bg-[#0B1220] ring-white shadow-[0_4px_12px_rgba(15,23,42,0.3)] ${pipSizeClass}`}
        >
          <img
            src={originalPhotoUrl}
            alt={`Ảnh gốc của ${word}`}
            referrerPolicy="no-referrer"
            onError={() => {
              setThumbFailed(true);
              onOriginalError?.();
            }}
            className="w-full h-full object-cover"
          />
        </div>
      )}
    </div>
  );
}
