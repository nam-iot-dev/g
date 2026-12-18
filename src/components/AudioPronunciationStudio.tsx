import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mic,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { AudioPronunciationResult, SpeechSpeed, VocabCard } from '../types/card';
import { playCorrectSfx, playTapSfx, playWrongSfx } from '../utils/sfx';
import { speakEnglishWord, type EnglishAccent } from '../utils/speech';

interface AudioPronunciationStudioProps {
  cards: VocabCard[];
  accent: EnglishAccent;
  onChangeAccent: (accent: EnglishAccent) => void;
  defaultSpeechSpeed: SpeechSpeed;
  onRecordSpeakingPractice: () => void;
  onNoVoice: () => void;
  onNotifyInfo: (msg: string) => void;
}

interface PracticePreset {
  id: string;
  trackLabel: string;
  focusSound: string;
  sentence: string;
  meaningVi: string;
}

const PRONUNCIATION_PRESETS: PracticePreset[] = [
  {
    id: 'elsa-1',
    trackLabel: 'Công sở · Âm cuối -ed/-s',
    focusSound: '/t/, /d/, /z/',
    sentence: 'She finalized the budget sheets and sent the updated slides.',
    meaningVi: 'Cô ấy đã chốt bảng ngân sách và gửi các trang trình bày cập nhật.',
  },
  {
    id: 'elsa-2',
    trackLabel: 'Công sở · Cụm /θ/ & /ð/',
    focusSound: '/θ/, /ð/',
    sentence: 'Thanks for gathering those thoughtful proposals this Thursday.',
    meaningVi: 'Cảm ơn vì đã tổng hợp các đề xuất chu đáo đó vào thứ Năm này.',
  },
  {
    id: 'elsa-3',
    trackLabel: 'IELTS Speaking · Cặp /iː/ vs /ɪ/',
    focusSound: '/iː/, /ɪ/',
    sentence: 'People living in big cities still seek peaceful green spaces.',
    meaningVi: 'Người sống ở thành phố lớn vẫn tìm kiếm những không gian xanh yên bình.',
  },
  {
    id: 'elsa-4',
    trackLabel: 'IELTS Speaking · Trọng âm & Ngữ điệu',
    focusSound: 'Word stress',
    sentence: 'Sustainable infrastructure significantly improves urban productivity.',
    meaningVi: 'Hạ tầng bền vững cải thiện đáng kể năng suất đô thị.',
  },
  {
    id: 'elsa-5',
    trackLabel: 'Phỏng vấn · Âm /ʃ/ & /tʃ/',
    focusSound: '/ʃ/, /tʃ/',
    sentence: 'I efficiently manage challenging schedules and cross-functional projects.',
    meaningVi: 'Tôi quản lý hiệu quả các lịch trình thách thức và dự án liên phòng ban.',
  },
];

const MAX_RECORD_SECONDS = 15;

function pickSupportedRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c)) || '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Invalid audio reader output'));
        return;
      }
      const commaIdx = reader.result.indexOf(',');
      resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio'));
    reader.readAsDataURL(blob);
  });
}

export function AudioPronunciationStudio({
  cards,
  accent,
  onChangeAccent,
  defaultSpeechSpeed,
  onRecordSpeakingPractice,
  onNoVoice,
  onNotifyInfo,
}: AudioPronunciationStudioProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PRONUNCIATION_PRESETS[0].id);
  const [targetText, setTargetText] = useState<string>(PRONUNCIATION_PRESETS[0].sentence);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AudioPronunciationResult | null>(null);
  const [selectedWordIdx, setSelectedWordIdx] = useState<number | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const unmountedRef = useRef(false);

  const stopTracksImmediately = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
  };

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore stop errors on unmount
        }
      }
      stopTracksImmediately();
      chunksRef.current = [];
    };
  }, []);

  const handlePlaySample = (text: string, slow = false) => {
    const rate = slow ? 0.68 : defaultSpeechSpeed === 'slow' ? 0.78 : 0.96;
    speakEnglishWord(text, rate, { onError: onNoVoice }, accent);
  };

  const analyzeRecordedBlob = async (blob: Blob, mimeType: string, sentenceSnapshot: string) => {
    if (unmountedRef.current) return;
    setAnalyzing(true);
    setErrorMsg(null);
    setSelectedWordIdx(null);

    try {
      const audioBase64 = await blobToBase64(blob);
      const res = await fetch('/api/analyze-pronunciation-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeType || 'audio/webm',
          targetText: sentenceSnapshot,
          accent,
        }),
      });
      const data = await res.json();
      if (unmountedRef.current) return;

      if (!res.ok) {
        playWrongSfx();
        setErrorMsg(data?.message || 'Chưa chấm được đoạn ghi âm lúc này.');
        return;
      }

      const graded = data as AudioPronunciationResult;
      setResult(graded);
      if (graded.overallScore >= 65) {
        playCorrectSfx();
      } else {
        playTapSfx();
      }
      onRecordSpeakingPractice();
      onNotifyInfo(`Đã chấm phát âm: ${graded.overallScore}/100 (+10 XP)`);
    } catch {
      if (!unmountedRef.current) {
        setErrorMsg('Không kết nối được tới AI chấm phát âm. Bạn kiểm tra mạng rồi thử lại nhé.');
      }
    } finally {
      chunksRef.current = [];
      if (!unmountedRef.current) {
        setAnalyzing(false);
      }
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      try {
        recorderRef.current.stop();
      } catch {
        stopTracksImmediately();
        setIsRecording(false);
      }
    } else {
      stopTracksImmediately();
      setIsRecording(false);
    }
  };

  const handleStartRecording = async () => {
    const cleanTarget = targetText.trim();
    if (cleanTarget.length < 2) {
      setErrorMsg('Hãy nhập hoặc chọn câu tiếng Anh cần luyện đọc trước nhé.');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg(
        'Trình duyệt hiện tại chưa hỗ trợ thu âm trực tiếp (MediaRecorder). Hãy thử dùng Chrome hoặc Edge bản mới.',
      );
      return;
    }

    setErrorMsg(null);
    setResult(null);
    setSelectedWordIdx(null);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (unmountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const preferredMime = pickSupportedRecorderMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorderRef.current = recorder;
      const sentenceSnapshot = cleanTarget;
      const resolvedMime = recorder.mimeType || preferredMime || 'audio/webm';

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stopTracksImmediately();
        const recordedChunks = chunksRef.current;
        chunksRef.current = [];
        if (unmountedRef.current) return;
        setIsRecording(false);
        const blob = new Blob(recordedChunks, { type: resolvedMime });
        if (blob.size < 300) {
          setErrorMsg('Không nghe thấy giọng nói rõ. Bạn hãy giữ mic lâu hơn một chút nhé.');
          return;
        }
        void analyzeRecordedBlob(blob, resolvedMime, sentenceSnapshot);
      };

      recorder.onerror = () => {
        stopTracksImmediately();
        chunksRef.current = [];
        if (!unmountedRef.current) {
          setIsRecording(false);
          setErrorMsg('Lỗi micro trong quá trình ghi âm. Bạn thử bấm thu lại nhé.');
        }
      };

      playTapSfx();
      setIsRecording(true);
      setElapsedSec(0);
      recorder.start(250);

      let ticks = 0;
      timerRef.current = window.setInterval(() => {
        ticks += 1;
        setElapsedSec(ticks);
        if (ticks >= MAX_RECORD_SECONDS) {
          handleStopRecording();
        }
      }, 1000);
    } catch (err) {
      stopTracksImmediately();
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorMsg(
          'Trình duyệt đang chặn quyền Micro. Hãy cấp quyền Micro cho trang này rồi bấm Thu âm lại nhé.',
        );
      } else {
        setErrorMsg('Không tìm thấy thiết bị Micro khả dụng trên máy của bạn.');
      }
    }
  };

  const activePreset = PRONUNCIATION_PRESETS.find((p) => p.id === selectedPresetId) || null;
  const activeWordDetail =
    result && selectedWordIdx !== null ? result.words[selectedWordIdx] ?? null : null;

  const scoreTier = !result
    ? null
    : result.overallScore >= 85
      ? { label: 'Phát âm rất chuẩn', color: 'text-[#059669] dark:text-[#34D399]' }
      : result.overallScore >= 65
        ? { label: 'Khá rõ ràng', color: 'text-[#2563EB] dark:text-[#60A5FA]' }
        : { label: 'Cần sửa thêm âm', color: 'text-[#D97706] dark:text-[#FBBF24]' };

  return (
    <section className="studio-card rounded-2xl overflow-hidden">
      {/* Studio Header */}
      <div className="p-6 border-b border-[var(--border-hairline)] flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Phòng thu chấm phát âm AI · Âm thanh thật</span>
          </div>
          <h2 className="font-display-serif text-[23px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            Thu âm &amp; Soi từng âm vị IPA
          </h2>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            Đọc to câu tiếng Anh vào micro để AI phân tích độ rõ từng từ, ngữ điệu và lỗi nuốt âm cuối (-s, -ed).
          </p>
        </div>

        <div
          role="group"
          aria-label="Chọn chuẩn giọng chấm phát âm"
          className="inline-flex gap-1 p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] shrink-0"
        >
          {(['US', 'UK'] as const).map((acc) => (
            <button
              key={acc}
              type="button"
              aria-pressed={accent === acc}
              onClick={() => onChangeAccent(acc)}
              className={`min-h-[34px] px-3 rounded-md text-[13px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                accent === acc
                  ? 'bg-white dark:bg-[#111827] text-[#0F172A] dark:text-white shadow-xs'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
              }`}
            >
              {acc === 'US' ? 'Giọng Mỹ (US)' : 'Giọng Anh (UK)'}
            </button>
          ))}
        </div>
      </div>

      {/* Unified Two-Column Workspace separated by clean divider */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-hairline)]">
        {/* Left Zone: Preset Picker + Sentence + Recorder */}
        <div className="lg:col-span-6 p-6 space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                Mẫu câu luyện Công sở &amp; IELTS
              </span>
              {cards.length > 0 && (
                <select
                  aria-label="Hoặc chọn nhanh câu ví dụ từ Sổ từ"
                  value=""
                  onChange={(e) => {
                    const chosen = e.target.value;
                    if (!chosen) return;
                    setSelectedPresetId('custom-card');
                    setTargetText(chosen);
                    setResult(null);
                  }}
                  className="min-h-[34px] max-w-[190px] px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[13px] text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  <option value="">Lấy từ Sổ từ...</option>
                  {cards.slice(0, 15).map((c) => (
                    <option key={c.id} value={c.exampleEn || c.word}>
                      {c.word}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {PRONUNCIATION_PRESETS.map((preset) => {
                const active = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      playTapSfx();
                      setSelectedPresetId(preset.id);
                      setTargetText(preset.sentence);
                      setResult(null);
                      setErrorMsg(null);
                    }}
                    className={`min-w-[180px] shrink-0 p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-[#2563EB] dark:border-[#60A5FA] bg-[#2563EB]/6 dark:bg-[#3B82F6]/12'
                        : 'border-[var(--border-hairline)] bg-[#F8FAFC]/60 dark:bg-[#1E293B]/60 hover:border-[#2563EB]/50'
                    }`}
                  >
                    <p className="text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA] truncate">
                      {preset.trackLabel}
                    </p>
                    <p className="text-[13px] font-medium text-[#0F172A] dark:text-[#F1F5F9] line-clamp-1 mt-0.5">
                      {preset.sentence}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="elsa-target-sentence"
              className="block text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]"
            >
              Câu tiếng Anh bạn muốn luyện đọc
            </label>
            <textarea
              id="elsa-target-sentence"
              rows={3}
              maxLength={320}
              disabled={isRecording || analyzing}
              value={targetText}
              onChange={(e) => {
                setSelectedPresetId('custom');
                setTargetText(e.target.value);
              }}
              placeholder="Nhập hoặc dán câu tiếng Anh bất kỳ..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[16px] font-medium text-[#0F172A] dark:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-[#2563EB]"
            />
            {activePreset && targetText === activePreset.sentence && (
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                Nghĩa: {activePreset.meaningVi} · Trọng tâm: {activePreset.focusSound}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!targetText.trim()}
              onClick={() => handlePlaySample(targetText.trim(), false)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Volume2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
              <span>Nghe mẫu ({accent})</span>
            </button>

            <button
              type="button"
              disabled={!targetText.trim()}
              onClick={() => handlePlaySample(targetText.trim(), true)}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#64748B] dark:text-[#94A3B8] text-[14px] font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Đọc chậm
            </button>

            {!isRecording ? (
              <button
                type="button"
                disabled={analyzing || targetText.trim().length < 2}
                onClick={() => void handleStartRecording()}
                className="min-h-[46px] flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                {analyzing ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{analyzing ? 'Đang phân tích...' : 'Thu âm chấm điểm'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopRecording}
                className="min-h-[46px] flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer animate-pulse"
              >
                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                <span className="tabular-nums">
                  Dừng &amp; Chấm ngay ({elapsedSec}s/{MAX_RECORD_SECONDS}s)
                </span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
            <ShieldCheck className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
            <span>
              Riêng tư tuyệt đối: âm thanh chỉ phân tích tức thì trong RAM và tự hủy ngay sau khi trả điểm.
            </span>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border-l-2 border-[#E11D48] bg-[#E11D48]/8 px-4 py-2.5 text-[14px] text-[#E11D48] dark:text-[#FB7185]"
            >
              {errorMsg}
            </div>
          )}
        </div>

        {/* Right Zone: Instant Acoustic & Word-Level IPA Breakdown (Unboxed) */}
        <div className="lg:col-span-6 p-6 bg-[#F8FAFC]/55 dark:bg-[#090D16]/40 min-h-[280px]">
          {analyzing ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center space-y-3">
              <Loader2 className="w-7 h-7 text-[#2563EB] dark:text-[#60A5FA] animate-spin" aria-hidden="true" />
              <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                AI đang lắng nghe khẩu hình và âm cuối của bạn...
              </p>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                Đo độ rõ nguyên âm, trọng âm và âm bật hơi (-s / -ed).
              </p>
            </div>
          ) : !result ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center space-y-2.5 px-3">
              <div className="w-11 h-11 rounded-xl studio-inset text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center">
                <Mic className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="font-display-serif text-[18px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Sẵn sàng chấm điểm phát âm thật
              </p>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] max-w-sm">
                Bấm <strong>Thu âm chấm điểm</strong> và đọc rõ câu bên trái. Kết quả từng từ với ký hiệu IPA sẽ hiện ngay tại đây.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Score Header + Clean 3-Metric Hairline Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--border-hairline)]">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className={`font-display-serif text-[36px] font-semibold leading-none tabular-nums ${scoreTier?.color || ''}`}>
                      {result.overallScore}
                    </span>
                    <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">/100</span>
                  </div>
                  <p className={`text-[13px] font-semibold mt-1 ${scoreTier?.color || ''}`}>
                    {scoreTier?.label} · Chuẩn {accent}
                  </p>
                </div>

                <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] text-center flex-1 min-w-[200px]">
                  <div className="px-2">
                    <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                      {result.clarityScore}%
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Độ rõ âm</p>
                  </div>
                  <div className="px-2">
                    <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                      {result.intonationScore}%
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Ngữ điệu</p>
                  </div>
                  <div className="px-2">
                    <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                      {result.endingSoundsScore}%
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Âm cuối</p>
                  </div>
                </div>
              </div>

              {result.heardTranscript && (
                <p className="text-[14px] text-[#0F172A] dark:text-[#F1F5F9]">
                  <span className="font-semibold text-[#64748B] dark:text-[#94A3B8]">AI nghe thấy: </span>
                  &ldquo;{result.heardTranscript}&rdquo;
                </p>
              )}

              {/* Interactive Word-by-Word IPA Chips */}
              {result.words.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    Chạm từng từ để nghe lại &amp; xem lỗi IPA
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.words.map((w, idx) => {
                      const isSelected = selectedWordIdx === idx;
                      const chipStyle =
                        w.status === 'good'
                          ? 'border-[#059669]/35 bg-[#059669]/8 text-[#059669] dark:text-[#34D399]'
                          : w.status === 'missing'
                            ? 'border-[#E11D48]/35 bg-[#E11D48]/8 text-[#E11D48] dark:text-[#FB7185]'
                            : 'border-[#D97706]/35 bg-[#D97706]/8 text-[#D97706] dark:text-[#FBBF24]';
                      const StatusIcon =
                        w.status === 'good'
                          ? CheckCircle2
                          : w.status === 'missing'
                            ? XCircle
                            : AlertTriangle;

                      return (
                        <button
                          key={`${w.word}-${idx}`}
                          type="button"
                          onClick={() => {
                            setSelectedWordIdx(idx);
                            handlePlaySample(w.word, true);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-left cursor-pointer transition-all inline-flex items-center gap-1.5 ${chipStyle} ${
                            isSelected ? 'ring-2 ring-[#2563EB] dark:ring-[#60A5FA]' : ''
                          }`}
                        >
                          <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span className="text-[14px] font-semibold">{w.word}</span>
                          {w.ipa && (
                            <span className="text-[12px] font-mono opacity-80">{w.ipa}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {activeWordDetail && (
                    <div className="rounded-xl bg-white dark:bg-[#111827] border border-[var(--border-hairline)] px-3.5 py-2.5 text-[13px] flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {activeWordDetail.word} {activeWordDetail.ipa}:{' '}
                        </span>
                        <span className="text-[#64748B] dark:text-[#94A3B8]">
                          {activeWordDetail.tipVi}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePlaySample(activeWordDetail.word, true)}
                        aria-label={`Nghe chậm từ ${activeWordDetail.word}`}
                        className="w-8 h-8 rounded-lg text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Summary & Top Articulatory Tip */}
              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5 text-[14px]">
                <p className="text-[#0F172A] dark:text-[#F1F5F9]">{result.summaryVi}</p>
                <p className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  Mẹo chỉnh khẩu hình: {result.focusTipVi}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
