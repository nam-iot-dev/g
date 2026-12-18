import { Film, Pause, Play, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { speakEnglishWord, stopSpeaking } from '../utils/speech';
import { formatPlaybackTime } from '../utils/videoLogic';
import { loadYouTubeIframeApi, type YTPlayerInstance } from '../utils/youtubeApi';

interface EjoyYoutubeClipBarProps {
  youtubeId?: string;
  startSec: number;
  endSec: number;
  englishSentence: string;
  playbackRate: number;
  onNoVoice: () => void;
}

export function EjoyYoutubeClipBar({
  youtubeId,
  startSec,
  endSec,
  englishSentence,
  playbackRate,
  onNoVoice,
}: EjoyYoutubeClipBarProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const [ytReady, setYtReady] = useState(false);
  const [ytFailed, setYtFailed] = useState(false);
  const [clipPlaying, setClipPlaying] = useState(false);

  const rangeRef = useRef({ startSec, endSec });
  rangeRef.current = { startSec, endSec };

  useEffect(() => {
    setClipPlaying(false);
  }, [startSec, endSec, youtubeId]);

  useEffect(() => {
    if (!youtubeId) return;
    let cancelled = false;
    let pollTimer: number | null = null;
    ytReadyRef.current = false;
    setYtReady(false);
    setYtFailed(false);

    void loadYouTubeIframeApi().then((YT) => {
      if (cancelled || !mountRef.current) return;
      if (!YT?.Player) {
        setYtFailed(true);
        return;
      }

      mountRef.current.innerHTML = '';
      const slot = document.createElement('div');
      slot.className = 'w-full h-full';
      mountRef.current.appendChild(slot);

      try {
        const player = new YT.Player(slot, {
          videoId: youtubeId,
          width: '100%',
          height: '100%',
          playerVars: {
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            origin: typeof window !== 'undefined' ? window.location.origin : '',
            start: Math.floor(startSec),
          },
          events: {
            onReady: (ev) => {
              if (cancelled) return;
              ytReadyRef.current = true;
              setYtReady(true);
              try {
                ev.target.setPlaybackRate(playbackRate);
              } catch {
                // Ignore unsupported rate
              }
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              if (ev.data === YT.PlayerState.PLAYING) {
                setClipPlaying(true);
              } else if (
                ev.data === YT.PlayerState.PAUSED ||
                ev.data === YT.PlayerState.ENDED
              ) {
                setClipPlaying(false);
              }
            },
            onError: () => {
              if (!cancelled) {
                ytReadyRef.current = false;
                setYtFailed(true);
              }
            },
          },
        });
        playerRef.current = player;

        pollTimer = window.setInterval(() => {
          if (cancelled || !playerRef.current || !ytReadyRef.current) return;
          try {
            const t = playerRef.current.getCurrentTime();
            const state = playerRef.current.getPlayerState();
            if (state === 1 && typeof t === 'number' && t >= rangeRef.current.endSec) {
              playerRef.current.pauseVideo();
              setClipPlaying(false);
            }
          } catch {
            // Ignore transient poll before ready
          }
        }, 160);
      } catch {
        setYtFailed(true);
      }
    });

    return () => {
      cancelled = true;
      ytReadyRef.current = false;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore destroy error
        }
        playerRef.current = null;
      }
      if (mountRef.current) {
        mountRef.current.innerHTML = '';
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId]);

  useEffect(() => {
    if (ytReady && playerRef.current) {
      try {
        playerRef.current.setPlaybackRate(playbackRate);
      } catch {
        // Ignore rate error
      }
    }
  }, [playbackRate, ytReady]);

  if (!youtubeId) {
    return (
      <button
        type="button"
        onClick={() => speakEnglishWord(englishSentence, playbackRate, { onError: onNoVoice })}
        className="min-h-[46px] w-full px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
      >
        <Volume2 className="w-5 h-5" aria-hidden="true" />
        <span>Nghe câu thoại ({playbackRate}x)</span>
      </button>
    );
  }

  const handleToggleClip = () => {
    stopSpeaking();
    if (!ytReadyRef.current || ytFailed || !playerRef.current) {
      speakEnglishWord(englishSentence, playbackRate, { onError: onNoVoice });
      return;
    }
    try {
      if (clipPlaying) {
        playerRef.current.pauseVideo?.();
        setClipPlaying(false);
      } else {
        playerRef.current.seekTo?.(startSec, true);
        playerRef.current.playVideo?.();
        setClipPlaying(true);
      }
    } catch {
      speakEnglishWord(englishSentence, playbackRate, { onError: onNoVoice });
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[#090D16] overflow-hidden">
      {!ytFailed && (
        <div className="w-full aspect-video max-h-[210px] bg-black">
          <div ref={mountRef} className="w-full h-full" />
        </div>
      )}
      <div className="p-2.5 bg-[#111827] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleToggleClip}
          className="min-h-[42px] sm:flex-1 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] sm:text-[15px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
        >
          {clipPlaying ? (
            <>
              <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tạm dừng video</span>
            </>
          ) : (
            <>
              {ytReady && !ytFailed ? (
                <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
              ) : (
                <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                Nghe YouTube ({formatPlaybackTime(startSec)}–{formatPlaybackTime(endSec)})
              </span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => speakEnglishWord(englishSentence, playbackRate, { onError: onNoVoice })}
          aria-label="Nghe giọng đọc chuẩn chậm"
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#232F43] text-[#F1F5F9] text-[14px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Giọng mẫu</span>
        </button>
      </div>
    </div>
  );
}
