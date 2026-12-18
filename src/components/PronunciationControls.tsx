import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SpeechSpeed } from '../types/card';
import { speakEnglishWord, stopSpeaking, type EnglishAccent } from '../utils/speech';

interface PronunciationControlsProps {
  word: string;
  defaultSpeed: SpeechSpeed;
  onNoVoice?: () => void;
}

export function PronunciationControls({
  word,
  defaultSpeed,
  onNoVoice,
}: PronunciationControlsProps) {
  const [speakingMode, setSpeakingMode] = useState<'normal' | 'slow' | null>(null);
  const [accent, setAccent] = useState<EnglishAccent>('US');
  const [noVoiceAvailable, setNoVoiceAvailable] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, [word]);

  const handleSpeak = (mode: 'normal' | 'slow', accentOverride?: EnglishAccent) => {
    const activeAccent = accentOverride ?? accent;
    if (speakingMode === mode && !accentOverride) {
      stopSpeaking();
      setSpeakingMode(null);
      return;
    }

    const rate = mode === 'slow' ? 0.6 : defaultSpeed === 'slow' ? 0.65 : 0.95;
    const started = speakEnglishWord(
      word,
      rate,
      {
        onStart: () => setSpeakingMode(mode),
        onEnd: () => setSpeakingMode(null),
        onError: () => {
          setSpeakingMode(null);
          setNoVoiceAvailable(true);
          onNoVoice?.();
        },
      },
      activeAccent,
    );

    if (started) {
      setSpeakingMode(mode);
    }
  };

  if (noVoiceAvailable) {
    return (
      <div className="inline-flex items-center gap-2 text-[14px] text-[#E11D48] dark:text-[#FB7185]">
        <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Máy này chưa có giọng đọc tiếng Anh.</span>
      </div>
    );
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => handleSpeak('normal')}
        aria-label={speakingMode === 'normal' ? `Dừng đọc từ ${word}` : `Nghe phát âm từ ${word}`}
        aria-pressed={speakingMode === 'normal'}
        className={`min-w-[40px] min-h-[40px] px-3 rounded-xl border flex items-center justify-center gap-1.5 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
          speakingMode === 'normal'
            ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA]'
            : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]'
        }`}
      >
        <Volume2
          className={`w-4 h-4 ${speakingMode === 'normal' ? 'animate-pulse' : ''}`}
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        onClick={() => handleSpeak('slow')}
        aria-label={speakingMode === 'slow' ? `Dừng đọc chậm từ ${word}` : `Nghe đọc chậm từ ${word}`}
        aria-pressed={speakingMode === 'slow'}
        className={`min-h-[40px] px-3 rounded-xl border text-[14px] font-medium flex items-center justify-center cursor-pointer transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
          speakingMode === 'slow'
            ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA]'
            : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
        }`}
      >
        Chậm
      </button>

      <button
        type="button"
        onClick={() => {
          const next: EnglishAccent = accent === 'US' ? 'UK' : 'US';
          setAccent(next);
          handleSpeak('normal', next);
        }}
        aria-label={`Đổi giọng đọc Anh Mỹ hoặc Anh Anh (hiện tại ${accent})`}
        className="min-h-[40px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[13px] font-bold text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] cursor-pointer tabular-nums transition-colors"
      >
        {accent}
      </button>
    </div>
  );
}
