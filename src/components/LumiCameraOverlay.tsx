import { useEffect, useRef, useState } from 'react';
import {
  getLumiCameraMessages,
  pickLumiMessage,
  type CameraScanMode,
  type LumiCameraState,
} from '../utils/lumiMessages';

export interface LumiPoint {
  /** Horizontal percentage within the camera stage (12–88) */
  x: number;
  /** Vertical percentage within the camera stage (24–78) */
  y: number;
  seq: number;
}

interface LumiCameraOverlayProps {
  state: LumiCameraState;
  scanMode: CameraScanMode;
  huntMeaningVi?: string;
  foundWord?: string;
  foundMeaningVi?: string;
  deckCount?: number;
  maxSceneObjects?: number;
  /** Compact sizing for dense mobile/scanning overlays */
  compact?: boolean;
  /** 'none' stays inline, 'gentle' hovers gently, 'wide' roams freely inside a relative parent stage */
  roam?: 'none' | 'gentle' | 'wide';
  /** Optional tap-to-walk target coordinate sent by parent camera frame */
  moveTarget?: LumiPoint | null;
  className?: string;
}

interface Waypoint {
  x: number;
  y: number;
}

const ROAM_WAYPOINTS: Waypoint[] = [
  { x: 24, y: 66 },
  { x: 74, y: 58 },
  { x: 52, y: 40 },
  { x: 28, y: 46 },
  { x: 72, y: 68 },
  { x: 48, y: 62 },
];

function LumiAnimatedOwl({
  moving,
  excited,
  flashing,
  scanning,
  sizeClass,
}: {
  moving: boolean;
  excited: boolean;
  flashing: boolean;
  scanning: boolean;
  sizeClass: string;
}) {
  return (
    <div className={`relative ${sizeClass} select-none`}>
      {/* Dynamic ground shadow shrinks slightly when Lumi hops */}
      <span
        aria-hidden="true"
        className={`absolute left-1/2 -bottom-0.5 -translate-x-1/2 rounded-full bg-black/40 blur-[3px] transition-all duration-200 ${
          moving || excited ? 'w-[58%] h-2.5 opacity-45 scale-x-85' : 'w-[72%] h-3 opacity-60'
        }`}
      />

      <svg
        viewBox="0 0 120 120"
        className={`w-full h-full overflow-visible drop-shadow-[0_10px_18px_rgba(6,14,32,0.52)] ${
          moving || excited || scanning ? 'lumi-walk-bob' : 'lumi-idle-breathe'
        }`}
        aria-hidden="true"
      >
        {/* Tail feathers */}
        <path
          d="M28 84 Q12 86 16 97 Q25 99 36 92 Z"
          fill="#1D4ED8"
          stroke="#0F172A"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />

        {/* Little slate feet — scamper alternately while walking */}
        <g className={moving ? 'lumi-foot-a' : ''}>
          <path
            d="M44 98 L40 109 M44 98 L44 111 M44 98 L49 109"
            stroke="#334155"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>
        <g className={moving ? 'lumi-foot-b' : ''}>
          <path
            d="M72 98 L68 109 M72 98 L72 111 M72 98 L77 109"
            stroke="#334155"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </g>

        {/* Waving / flapping left wing */}
        <g className={moving || excited || scanning ? 'lumi-wing-flap' : 'lumi-wing-wave'}>
          <path
            d="M84 62 Q107 48 111 32 Q115 44 108 55 Q113 55 106 66 Q99 77 84 74 Z"
            fill="#2563EB"
            stroke="#0F172A"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M91 58 Q103 49 106 40"
            fill="none"
            stroke="#60A5FA"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>

        {/* Main round blue owl body + ear tufts */}
        <path
          d="M27 32 C22 18, 30 17, 41 27 C52 21, 68 21, 79 27 C90 17, 98 18, 93 32 C100 44, 100 72, 86 90 C74 102, 46 102, 34 90 C20 72, 20 44, 27 32 Z"
          fill="#2563EB"
          stroke="#0F172A"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />

        {/* Subtle blue highlight crest */}
        <path
          d="M39 30 C52 24, 68 24, 81 30"
          fill="none"
          stroke="#60A5FA"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* Fuzzy white heart-shaped face mask */}
        <path
          d="M31 48 C31 33, 52 30, 60 41 C68 30, 89 33, 89 48 C89 63, 73 67, 60 64 C47 67, 31 63, 31 48 Z"
          fill="#F8FAFC"
        />

        {/* Fuzzy white belly */}
        <ellipse cx="60" cy="81" rx="22" ry="16" fill="#F8FAFC" />
        <path
          d="M46 69 Q52 75 56 69 Q60 75 64 69 Q68 75 74 69"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Blinking golden-amber eyes */}
        <g className="lumi-eye-blink">
          {/* Left eye */}
          <circle cx="46" cy="48" r="10.5" fill="#F59E0B" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="46" cy="48" r="6" fill="#451A03" />
          <circle cx="43.2" cy="45" r="2.8" fill="#FFFFFF" />
          <circle cx="48.5" cy="51" r="1.4" fill="#FEF3C7" />
          {/* Right eye */}
          <circle cx="74" cy="48" r="10.5" fill="#F59E0B" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="74" cy="48" r="6" fill="#451A03" />
          <circle cx="71.2" cy="45" r="2.8" fill="#FFFFFF" />
          <circle cx="76.5" cy="51" r="1.4" fill="#FEF3C7" />
        </g>

        {/* Big round silver glasses */}
        <g fill="none" stroke="#CBD5E1" strokeWidth="3.2">
          <circle cx="46" cy="48" r="14" />
          <circle cx="74" cy="48" r="14" />
          <path d="M60 46 Q60 44 60 48" stroke="#94A3B8" strokeWidth="3" />
          <line x1="32" y1="45" x2="23" y2="41" strokeLinecap="round" />
          <line x1="88" y1="45" x2="97" y2="41" strokeLinecap="round" />
        </g>

        {/* Expressive golden beak (opens slightly when excited/talking) */}
        <g>
          <path
            d="M53 55 Q60 51 67 55 Q65 66 60 70 Q55 66 53 55 Z"
            fill="#FBBF24"
            stroke="#0F172A"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {(excited || moving) && (
            <ellipse cx="60" cy="61.5" rx="4.2" ry="3.2" fill="#9A3412" />
          )}
        </g>

        {/* Right wing holding the cute mini silver camera */}
        <g className={moving ? 'lumi-wing-cam-flap' : ''}>
          <path
            d="M36 62 Q15 66 17 82 Q24 91 41 79 Z"
            fill="#1D4ED8"
            stroke="#0F172A"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Mini Camera */}
          <g transform="translate(27, 65) rotate(-8)">
            <rect x="0" y="3" width="22" height="15" rx="4" fill="#E2E8F0" stroke="#0F172A" strokeWidth="2.4" />
            <rect x="6" y="0" width="8" height="4" rx="1.5" fill="#94A3B8" stroke="#0F172A" strokeWidth="2" />
            <circle cx="11" cy="10.5" r="4.5" fill="#0F172A" />
            <circle cx="11" cy="10.5" r="2.6" fill="#38BDF8" />
            <circle cx="9.8" cy="9.4" r="1" fill="#FFFFFF" />
            {(flashing || scanning) && (
              <circle
                cx="18"
                cy="6"
                r="4"
                fill="#FEF08A"
                className="lumi-flash-pop"
              />
            )}
          </g>
        </g>
      </svg>

      {/* Joyful sparkle burst when tapped or landing */}
      {excited && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span className="lumi-sparkle-pop absolute -top-2 left-2 text-[#FDE047] text-[15px] font-black">✦</span>
          <span className="lumi-sparkle-pop absolute -top-1 right-0 text-[#38BDF8] text-[17px] font-black">★</span>
          <span className="lumi-sparkle-pop absolute bottom-3 -right-2 text-[#F472B6] text-[14px] font-black">✦</span>
        </div>
      )}
    </div>
  );
}

export function LumiCameraOverlay({
  state,
  scanMode,
  huntMeaningVi,
  foundWord,
  foundMeaningVi,
  deckCount,
  maxSceneObjects,
  compact = false,
  roam = 'none',
  moveTarget = null,
  className = '',
}: LumiCameraOverlayProps) {
  const [lineIndex, setLineIndex] = useState(0);
  const [pos, setPos] = useState<Waypoint>({ x: 52, y: 66 });
  const [facingRight, setFacingRight] = useState(true);
  const [moving, setMoving] = useState(false);
  const [excited, setExcited] = useState(false);
  const [flashing, setFlashing] = useState(false);
  const [paused, setPaused] = useState(false);
  const waypointIdxRef = useRef(0);
  const moveTimerRef = useRef<number | null>(null);
  const lastSeqRef = useRef<number>(-1);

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
    maxSceneObjects,
  };
  const allLines = getLumiCameraMessages(ctx);
  const message = pickLumiMessage(ctx, lineIndex);
  const canCycle = allLines.length > 1;

  const moveTo = (next: Waypoint, triggerBurst = false) => {
    setPos((prev) => {
      if (Math.abs(next.x - prev.x) > 1.5) {
        setFacingRight(next.x > prev.x);
      }
      return next;
    });
    setMoving(true);
    if (moveTimerRef.current) window.clearTimeout(moveTimerRef.current);
    moveTimerRef.current = window.setTimeout(() => {
      setMoving(false);
      if (triggerBurst) {
        setExcited(true);
        setFlashing(true);
        window.setTimeout(() => {
          setExcited(false);
          setFlashing(false);
        }, 560);
      }
    }, 1050);
  };

  // React immediately when user taps anywhere inside the camera preview stage
  useEffect(() => {
    if (!moveTarget || moveTarget.seq === lastSeqRef.current) return;
    lastSeqRef.current = moveTarget.seq;
    const clampedX = Math.min(84, Math.max(16, moveTarget.x));
    const clampedY = Math.min(72, Math.max(24, moveTarget.y));
    moveTo({ x: clampedX, y: clampedY }, true);
    if (canCycle) {
      setLineIndex((prev) => (prev + 1) % allLines.length);
    }
  }, [allLines.length, canCycle, moveTarget]);

  // Autonomous playful 2D roaming inside the camera frame
  useEffect(() => {
    if (roam !== 'wide' || paused || state === 'scanning' || state === 'error') {
      return;
    }
    const id = window.setInterval(() => {
      waypointIdxRef.current = (waypointIdxRef.current + 1) % ROAM_WAYPOINTS.length;
      const wp = ROAM_WAYPOINTS[waypointIdxRef.current];
      moveTo(wp, false);
      if (canCycle && waypointIdxRef.current % 2 === 0) {
        setLineIndex((prev) => (prev + 1) % allLines.length);
      }
    }, 4200);
    return () => window.clearInterval(id);
  }, [allLines.length, canCycle, paused, roam, state]);

  useEffect(() => {
    return () => {
      if (moveTimerRef.current) window.clearTimeout(moveTimerRef.current);
    };
  }, []);

  const handleTapLumi = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canCycle) {
      setLineIndex((prev) => (prev + 1) % allLines.length);
    }
    setExcited(true);
    setFlashing(true);
    window.setTimeout(() => {
      setExcited(false);
      setFlashing(false);
    }, 600);
  };

  const sizeClass = compact
    ? 'w-[74px] h-[74px] sm:w-[88px] sm:h-[88px]'
    : 'w-[92px] h-[92px] sm:w-[114px] sm:h-[114px]';

  // Flip speech bubble cleanly based on which side of the frame Lumi is on
  const bubbleOnLeft = roam === 'wide' ? pos.x >= 50 : true;

  const content = (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`pointer-events-auto inline-flex items-end gap-2 ${
        bubbleOnLeft ? 'flex-row' : 'flex-row-reverse'
      }`}
    >
      {/* Speech Bubble attached beside Lumi */}
      <button
        type="button"
        onClick={handleTapLumi}
        aria-label="Nghe gợi ý tiếp theo từ Lumi"
        className={`relative text-left rounded-2xl bg-[#0B1528]/90 backdrop-blur-md border border-white/25 text-white shadow-xl cursor-pointer transition-colors hover:bg-[#0F2142]/96 focus-visible:outline-2 focus-visible:outline-white ${
          compact
            ? 'max-w-[168px] sm:max-w-[225px] px-2.5 py-1.5 sm:px-3 sm:py-2'
            : 'max-w-[185px] sm:max-w-[250px] px-3 py-2 sm:px-3.5 sm:py-2.5'
        }`}
      >
        <p className="text-[10.5px] font-bold text-[#FDE047] leading-none mb-1 flex items-center justify-between gap-2">
          <span>Lumi</span>
          {roam === 'wide' ? (
            <span className="font-medium text-white/60 text-[9.5px] hidden sm:inline">
              Chạm khung gọi mình
            </span>
          ) : (
            canCycle && (
              <span className="font-medium text-white/60 text-[9.5px]">Chạm đổi</span>
            )
          )}
        </p>
        <p
          className={`font-medium text-white/95 leading-snug ${
            compact ? 'text-[11.5px] sm:text-[12.5px]' : 'text-[12px] sm:text-[13px]'
          }`}
        >
          {message}
        </p>
        <span
          aria-hidden="true"
          className={`absolute bottom-3.5 w-2.5 h-2.5 rotate-45 bg-[#0B1528]/90 border-white/25 ${
            bubbleOnLeft
              ? '-right-[6px] border-r border-t'
              : '-left-[6px] border-l border-b'
          }`}
        />
      </button>

      {/* Living Articulated Animated Lumi Owl */}
      <button
        type="button"
        onClick={handleTapLumi}
        aria-label="Tương tác với linh vật Lumi"
        className={`relative shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-transform duration-300 ${
          excited ? 'scale-118 -translate-y-2' : 'hover:scale-108'
        }`}
        style={{
          transform: `${facingRight ? 'scaleX(1)' : 'scaleX(-1)'} ${
            moving ? (facingRight ? 'rotate(7deg)' : 'rotate(-7deg)') : 'rotate(0deg)'
          }`,
        }}
      >
        <LumiAnimatedOwl
          moving={moving}
          excited={excited}
          flashing={flashing}
          scanning={state === 'scanning'}
          sizeClass={sizeClass}
        />
      </button>
    </div>
  );

  if (roam === 'wide') {
    return (
      <div
        className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-[1050ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${className}`}
        style={{
          left: `${pos.x}%`,
          top: `${pos.y}%`,
        }}
      >
        {content}
      </div>
    );
  }

  return (
    <div
      className={`pointer-events-auto inline-flex items-end ${
        roam === 'gentle' ? 'animate-soft-float' : ''
      } ${className}`}
    >
      {content}
    </div>
  );
}
