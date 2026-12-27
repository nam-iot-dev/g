import { useEffect, useState } from 'react';
import lumiCompanionDark from '../assets/images/lumi_companion_dark_1797778664709.jpg';
import {
  getLumiCameraMessages,
  pickLumiMessage,
  type CameraScanMode,
  type LumiCameraState,
} from '../utils/lumiMessages';

interface LumiCameraOverlayProps {
  state: LumiCameraState;
  scanMode: CameraScanMode;
  huntMeaningVi?: string;
  foundWord?: string;
  foundMeaningVi?: string;
  deckCount?: number;
  /** Compact corner placement for dense views like result/scanning frames */
  compact?: boolean;
  className?: string;
}

export function LumiCameraOverlay({
  state,
  scanMode,
  huntMeaningVi,
  foundWord,
  foundMeaningVi,
  deckCount,
  compact = false,
  className = '',
}: LumiCameraOverlayProps) {
  const [lineIndex, setLineIndex] = useState(0);
  const [hopping, setHopping] = useState(false);

  // Reset line index smoothly whenever mode or phase changes
  useEffect(() => {
    setLineIndex(0);
  }, [state, scanMode, huntMeaningVi, foundWord]);

  const ctx = {
    state,
    scanMode,
    huntMeaningVi,
    foundWord,
    foundMeaningVi,
    deckCount,
  };
  const allLines = getLumiCameraMessages(ctx);
  const message = pickLumiMessage(ctx, lineIndex);
  const canCycle = allLines.length > 1;

  const handleTapLumi = () => {
    if (canCycle) {
      setLineIndex((prev) => (prev + 1) % allLines.length);
    }
    setHopping(true);
    window.setTimeout(() => setHopping(false), 320);
  };

  const ringClass =
    state === 'scanning'
      ? 'ring-[#38BDF8] shadow-[0_0_24px_rgba(56,189,248,0.65)]'
      : state === 'error'
        ? 'ring-[#FB7185] shadow-[0_0_18px_rgba(251,113,133,0.45)]'
        : state === 'found'
          ? 'ring-[#34D399] shadow-[0_0_20px_rgba(52,211,153,0.5)]'
          : huntMeaningVi
            ? 'ring-[#FACC15] shadow-[0_0_20px_rgba(250,204,21,0.45)]'
            : 'ring-white/60 shadow-[0_10px_28px_rgba(0,0,0,0.45)]';

  const avatarSize = compact
    ? 'w-12 h-12 sm:w-14 sm:h-14'
    : 'w-14 h-14 sm:w-[76px] sm:h-[76px]';

  return (
    <div
      className={`pointer-events-auto flex items-end gap-2.5 sm:gap-3 ${className}`}
    >
      {/* Lumi Speech Bubble — right inside the frame next to the mascot */}
      <button
        type="button"
        onClick={handleTapLumi}
        aria-label="Nghe gợi ý tiếp theo từ Lumi"
        className={`relative text-left rounded-2xl bg-[#0B1528]/88 backdrop-blur-md border border-white/20 text-white shadow-xl cursor-pointer transition-all hover:bg-[#0F1F3A]/95 focus-visible:outline-2 focus-visible:outline-white ${
          compact
            ? 'max-w-[205px] sm:max-w-[240px] px-3 py-2'
            : 'max-w-[215px] sm:max-w-[265px] px-3.5 py-2.5 sm:px-4 sm:py-3'
        }`}
      >
        <p className="text-[11px] font-bold text-[#FDE047] leading-none mb-1 flex items-center justify-between gap-2">
          <span>Lumi</span>
          {canCycle && (
            <span className="font-medium text-white/60 text-[10px]">
              Chạm đổi câu
            </span>
          )}
        </p>
        <p
          className={`font-medium text-white/95 leading-snug ${
            compact ? 'text-[12px] sm:text-[12.5px]' : 'text-[12.5px] sm:text-[13.5px]'
          }`}
        >
          {message}
        </p>
        {/* Subtle right speech-bubble tail pointing toward Lumi */}
        <span
          aria-hidden="true"
          className="absolute -right-1.5 bottom-3.5 w-3 h-3 rotate-45 bg-[#0B1528]/88 border-r border-t border-white/20"
        />
      </button>

      {/* Interactive Living Lumi Avatar */}
      <button
        type="button"
        onClick={handleTapLumi}
        aria-label="Tương tác với linh vật Lumi"
        className={`relative ${avatarSize} rounded-full overflow-hidden bg-[#0E1729] ring-2 ${ringClass} shrink-0 cursor-pointer transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
          hopping
            ? 'scale-110 -translate-y-1.5 -rotate-3'
            : state === 'scanning'
              ? 'animate-bounce'
              : 'animate-soft-float hover:scale-105'
        }`}
      >
        <img
          src={lumiCompanionDark}
          alt="Linh vật Lumi đồng hành trong khung camera"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-110"
        />
      </button>
    </div>
  );
}
