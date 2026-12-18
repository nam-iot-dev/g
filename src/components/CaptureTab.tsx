import {
  AlertCircle,
  BookMarked,
  Camera,
  Check,
  FileText,
  ImagePlus,
  Layers,
  MessageCircle,
  RotateCcw,
  Settings,
  Target,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import type {
  CapturePhase,
  DefinedWordResult,
  DexHuntTarget,
  IdentifiedCandidate,
  OcrTextIdentifyResult,
  SceneIdentifyResult,
  SpeechSpeed,
  VocabCard,
  Wordbook,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { assignDexIndices, formatDexNumber } from '../utils/dexLogic';
import { getWordIpa } from '../utils/ipaLookup';
import {
  captureVideoViewfinderCrop,
  cropDataUrlByBox,
  cropImageFileSquare,
} from '../utils/imageCrop';
import { tokenizeReadingPassage } from '../utils/practiceLogic';
import { defineWordFast } from '../utils/quickDefineClient';
import { speakEnglishWord, speakWithSyncedSubtitles } from '../utils/speech';
import { CaptureConversationPanel, type CaptureChatContext } from './CaptureConversationPanel';
import { ResultCard } from './ResultCard';

interface CaptureTabProps {
  phase: CapturePhase;
  setPhase: (phase: CapturePhase) => void;
  capturedImageUrl: string | null;
  setCapturedImageUrl: (url: string | null) => void;
  identifiedCard: IdentifiedCandidate | null;
  setIdentifiedCard: (card: IdentifiedCandidate | null) => void;
  errorMessage: string;
  setErrorMessage: (msg: string) => void;
  cards: VocabCard[];
  isCardSaved: boolean;
  wordbooks: Wordbook[];
  recentCameraCards: VocabCard[];
  defaultSpeechSpeed: SpeechSpeed;
  onSaveCard: (card: IdentifiedCandidate) => void;
  onSaveBatchCards: (cards: IdentifiedCandidate[]) => void;
  onRecordSpeakingPractice: () => void;
  onOpenRecentCard: (cardId: string) => void;
  onUsageUpdate: (usageToday: number, dailyLimit: number) => void;
  onNoVoice: () => void;
  onNotifyInfo: (text: string) => void;
  huntTarget?: DexHuntTarget | null;
  onClearHuntTarget?: () => void;
  onCompleteHuntTarget?: (target: DexHuntTarget) => void;
}

export function CaptureTab({
  phase,
  setPhase,
  capturedImageUrl,
  setCapturedImageUrl,
  identifiedCard,
  setIdentifiedCard,
  errorMessage,
  setErrorMessage,
  cards,
  isCardSaved,
  wordbooks,
  recentCameraCards,
  defaultSpeechSpeed,
  onSaveCard,
  onSaveBatchCards,
  onRecordSpeakingPractice,
  onOpenRecentCard,
  onUsageUpdate,
  onNoVoice,
  onNotifyInfo,
  huntTarget,
  onClearHuntTarget,
  onCompleteHuntTarget,
}: CaptureTabProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [scanMode, setScanMode] = useState<'scene' | 'single' | 'ocr'>('scene');
  const [maxSceneLabels, setMaxSceneLabels] = useState<2 | 3 | 4>(4);
  const [sceneSlowSpeed, setSceneSlowSpeed] = useState<boolean>(
    defaultSpeechSpeed === 'slow',
  );
  const [sceneResult, setSceneResult] = useState<SceneIdentifyResult | null>(null);
  const [croppedSceneImages, setCroppedSceneImages] = useState<Record<number, string>>({});
  const [selectedSceneWordIdx, setSelectedSceneWordIdx] = useState<number>(0);
  const [activeSubtitleTarget, setActiveSubtitleTarget] = useState<'story' | 'spotlight' | null>(null);
  const [activeSubtitleWordIdx, setActiveSubtitleWordIdx] = useState<number>(-1);
  const stopSubtitleRef = useRef<(() => void) | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrTextIdentifyResult | null>(null);
  const [ocrTappedWord, setOcrTappedWord] = useState<DefinedWordResult | null>(null);
  const [ocrWordLoading, setOcrWordLoading] = useState(false);
  const [sceneWordbookId, setSceneWordbookId] = useState<string>(
    wordbooks[0]?.id ?? 'wb-camera',
  );
  const [chatOpen, setChatOpen] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const [showPermissionHelp, setShowPermissionHelp] = useState(false);
  const [canRetrySameImage, setCanRetrySameImage] = useState(false);
  const lastHuntKeyRef = useRef<string | null>(null);
  const completedHuntKeyRef = useRef<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setPhase('camera-loading');

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setPhase('camera-unavailable');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 1280 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setPhase('camera-ready');
    } catch (err) {
      const errorName = err instanceof DOMException ? err.name : '';
      if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
        setPhase('camera-denied');
      } else {
        setPhase('camera-unavailable');
      }
    }
  }, [setPhase, stopCamera]);

  useEffect(() => {
    if (
      phase === 'camera-loading' ||
      phase === 'camera-ready' ||
      phase === 'camera-denied' ||
      phase === 'camera-unavailable'
    ) {
      void startCamera();
    }
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'camera-ready' && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
        void videoRef.current.play().catch(() => undefined);
      }
    }
  }, [phase]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      abortControllerRef.current?.abort();
      stopSubtitleRef.current?.();
    };
  }, []);

  useEffect(() => {
    const key = huntTarget ? `${huntTarget.dexCode}::${huntTarget.word}` : null;
    if (!key) {
      lastHuntKeyRef.current = null;
      return;
    }
    if (lastHuntKeyRef.current !== key) {
      lastHuntKeyRef.current = key;
      completedHuntKeyRef.current = null;
      if (phase === 'result' || phase === 'recognition-error') {
        setCapturedImageUrl(null);
        setIdentifiedCard(null);
        setSceneResult(null);
        setCroppedSceneImages({});
        setOcrResult(null);
        setOcrTappedWord(null);
        setChatOpen(false);
        setErrorMessage('');
        setCanRetrySameImage(false);
        void startCamera();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [huntTarget]);

  useEffect(() => {
    if (!huntTarget) return;
    const key = `${huntTarget.dexCode}::${huntTarget.word}`;
    if (completedHuntKeyRef.current === key) return;
    const targetLower = huntTarget.word.trim().toLowerCase();
    const unlocked = cards.some((c) => c.word.trim().toLowerCase() === targetLower);
    if (unlocked) {
      completedHuntKeyRef.current = key;
      if (onCompleteHuntTarget) {
        onCompleteHuntTarget(huntTarget);
      } else {
        onClearHuntTarget?.();
      }
    }
  }, [cards, huntTarget, onClearHuntTarget, onCompleteHuntTarget]);

  useEffect(() => {
    if (!sceneResult || !capturedImageUrl) {
      setCroppedSceneImages({});
      return;
    }
    let cancelled = false;
    void Promise.all(
      sceneResult.objects.map(async (obj, idx) => {
        const fallbackBoxes: [number, number, number, number][] = [
          [14, 8, 56, 44],
          [48, 28, 86, 66],
          [16, 56, 60, 90],
          [58, 66, 90, 94],
        ];
        const box = obj.box ?? fallbackBoxes[idx % fallbackBoxes.length];
        const cropped = await cropDataUrlByBox(capturedImageUrl, box, 420);
        return [idx, cropped] as const;
      }),
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<number, string> = {};
      for (const [idx, url] of entries) {
        next[idx] = url;
      }
      setCroppedSceneImages(next);
    });

    return () => {
      cancelled = true;
    };
  }, [sceneResult, capturedImageUrl]);

  const identifyImage = useCallback(
    async (imageDataUrl: string) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      stopCamera();
      setCapturedImageUrl(imageDataUrl);
      setIdentifiedCard(null);
      setSceneResult(null);
      setCroppedSceneImages({});
      setOcrResult(null);
      setOcrTappedWord(null);
      setChatOpen(false);
      setCanRetrySameImage(false);
      setErrorMessage('');
      setPhase('recognizing');

      try {
        const endpoint =
          scanMode === 'scene'
            ? '/api/identify-scene'
            : scanMode === 'ocr'
              ? '/api/identify-text'
              : '/api/identify';
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageDataUrl, lang: 'en' }),
          signal: controller.signal,
        });

        const data = await response.json().catch(() => ({}));

        if (typeof data.usageToday === 'number' && typeof data.dailyLimit === 'number') {
          onUsageUpdate(data.usageToday, data.dailyLimit);
        }

        if (!response.ok) {
          setErrorMessage(
            typeof data.message === 'string' && data.message
              ? data.message
              : 'Dịch vụ đang bận. Thử lại sau ít phút.',
          );
          setCanRetrySameImage(response.status >= 500);
          setPhase('recognition-error');
          return;
        }

        if (scanMode === 'ocr') {
          if (!data.recognized || !data.extractedTextEn) {
            setErrorMessage(
              typeof data.message === 'string' && data.message
                ? data.message
                : 'Không thấy chữ tiếng Anh rõ ràng trong ảnh. Thử chụp gần bảng hiệu hoặc trang sách hơn.',
            );
            setCanRetrySameImage(false);
            setPhase('recognition-error');
            return;
          }
          setOcrResult({
            extractedTextEn: data.extractedTextEn,
            translationVi: data.translationVi || '',
            contextNoteVi: data.contextNoteVi || '',
            keyVocabulary: Array.isArray(data.keyVocabulary) ? data.keyVocabulary : [],
          });
          setChatOpen(true);
          setPhase('result');
          return;
        }

        if (scanMode === 'scene') {
          if (!data.recognized || !Array.isArray(data.objects) || data.objects.length === 0) {
            setErrorMessage(
              typeof data.message === 'string' && data.message
                ? data.message
                : 'Chưa nhận diện rõ đồ vật trong ảnh. Thử chụp gần và đủ sáng hơn.',
            );
            setCanRetrySameImage(false);
            setPhase('recognition-error');
            return;
          }
          setSceneResult({
            objects: data.objects.slice(0, 4),
            storyEn: data.storyEn || '',
            storyVi: data.storyVi || '',
          });
          setSelectedSceneWordIdx(0);
          setActiveSubtitleTarget(null);
          setActiveSubtitleWordIdx(-1);
          setChatOpen(true);
          setPhase('result');
          return;
        }

        if (!data.recognized || !data.card) {
          setErrorMessage(
            typeof data.message === 'string' && data.message
              ? data.message
              : 'Chưa nhận ra vật này. Thử đặt vật gần hơn, sáng hơn.',
          );
          setCanRetrySameImage(false);
          setPhase('recognition-error');
          return;
        }

        const candidate: IdentifiedCandidate = {
          lang: 'en',
          word: data.card.word,
          phonetic: data.card.phonetic || '',
          meaningVi: data.card.meaningVi || '',
          exampleEn: data.card.exampleEn || '',
          exampleVi: data.card.exampleVi || '',
          imageUrl: imageDataUrl,
          confidence: Number(data.confidence) || 0.85,
          originalWord: data.card.word,
          originalMeaningVi: data.card.meaningVi || '',
          wordbookId: 'wb-camera',
          sourceType: 'camera',
          sourceTitle: 'Chụp thực tế',
        };

        setIdentifiedCard(candidate);
        setChatOpen(true);
        setPhase('result');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMessage('Không có mạng. Ảnh vẫn được giữ lại, bấm Thử lại khi có mạng.');
        setCanRetrySameImage(true);
        setPhase('recognition-error');
      }
    },
    [
      onUsageUpdate,
      scanMode,
      setCapturedImageUrl,
      setErrorMessage,
      setIdentifiedCard,
      setPhase,
      stopCamera,
    ],
  );

  const SAMPLE_REAL_PHOTOS = [
    {
      label: 'Bàn học LinguaLens',
      subtitle: '4 đồ vật · Khoanh cảnh',
      url: '/src/assets/images/hualo_desk_scene_1796658024771.jpg',
    },
    {
      label: 'Tách cà phê sáng',
      subtitle: '1 vật thể · Đồ uống',
      url: '/src/assets/images/card_cup_1795845200011.jpg',
    },
    {
      label: 'Quầy gọi món',
      subtitle: 'Khung cảnh · Hội thoại',
      url: '/src/assets/images/video_cafe_ordering_1795857727223.jpg',
    },
  ];

  const handleTrySamplePhoto = async (assetUrl: string) => {
    try {
      const resp = await fetch(assetUrl);
      if (!resp.ok) throw new Error('FETCH_FAILED');
      const blob = await resp.blob();
      const file = new File([blob], 'sample.jpg', { type: blob.type || 'image/jpeg' });
      const croppedUrl = await cropImageFileSquare(file, 640);
      void identifyImage(croppedUrl);
    } catch {
      setErrorMessage('Không tải được ảnh mẫu để nhận diện.');
      setPhase('recognition-error');
    }
  };

  const handleShutterClick = () => {
    if (!videoRef.current || phase !== 'camera-ready') return;

    try {
      const croppedUrl = captureVideoViewfinderCrop(videoRef.current, 280, 640);
      setIsFlashing(true);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setIsFlashing(false);
        void identifyImage(croppedUrl);
      }, 150);
    } catch {
      setErrorMessage('Ảnh không đọc được. Chụp lại nhé.');
      setCanRetrySameImage(false);
      setPhase('recognition-error');
    }
  };

  const handleGalleryFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const croppedUrl = await cropImageFileSquare(file, 640);
      void identifyImage(croppedUrl);
    } catch {
      stopCamera();
      setErrorMessage('Ảnh không đọc được. Chụp lại nhé.');
      setCanRetrySameImage(false);
      setPhase('recognition-error');
    }
  };

  const handleOpenGallery = () => {
    fileInputRef.current?.click();
  };

  const handleRetryCamera = () => {
    setCapturedImageUrl(null);
    setIdentifiedCard(null);
    setSceneResult(null);
    setCroppedSceneImages({});
    setOcrResult(null);
    setOcrTappedWord(null);
    setChatOpen(false);
    setErrorMessage('');
    setCanRetrySameImage(false);
    setShowPermissionHelp(false);
    void startCamera();
  };

  const activeChatContext: CaptureChatContext | null =
    phase !== 'result'
      ? null
      : ocrResult
        ? {
            mode: 'ocr',
            imageUrl: capturedImageUrl,
            objectWord:
              ocrResult.keyVocabulary[0]?.word ||
              ocrResult.extractedTextEn.split(/\s+/).slice(0, 4).join(' '),
            meaningVi: ocrResult.keyVocabulary[0]?.meaningVi || ocrResult.translationVi,
            ocrText: ocrResult.extractedTextEn,
            wordbookId: sceneWordbookId,
          }
        : sceneResult
          ? {
              mode: 'scene',
              imageUrl: capturedImageUrl,
              objectWord: sceneResult.objects.map((o) => o.word).slice(0, 3).join(', '),
              meaningVi: sceneResult.objects[0]?.meaningVi || '',
              sceneStoryEn: sceneResult.storyEn,
              sceneObjects: sceneResult.objects.map((o) => o.word),
              wordbookId: sceneWordbookId,
            }
          : identifiedCard
            ? {
                mode: 'object',
                imageUrl: capturedImageUrl || identifiedCard.imageUrl,
                objectWord: identifiedCard.word,
                meaningVi: identifiedCard.meaningVi,
                exampleEn: identifiedCard.exampleEn,
                wordbookId: identifiedCard.wordbookId || 'wb-camera',
              }
            : null;

  const handleTapOcrWord = async (word: string, contextText: string) => {
    setOcrWordLoading(true);
    const res = await defineWordFast({
      word,
      contextSentence: contextText.slice(0, 220),
      onOptimistic: (opt) => setOcrTappedWord(opt),
    });
    setOcrTappedWord({
      ...res,
      phonetic: res.phonetic || getWordIpa(res.word || word),
    });
    setOcrWordLoading(false);
    speakEnglishWord(res.word || word, defaultSpeechSpeed === 'slow' ? 0.65 : 0.95, {
      onError: () => undefined,
    });
  };

  const handleRetrySameImage = () => {
    if (capturedImageUrl) {
      void identifyImage(capturedImageUrl);
    } else {
      handleRetryCamera();
    }
  };

  return (
    <section
      aria-labelledby="capture-heading"
      className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-3rem)] flex flex-col px-3 py-2.5 md:px-8 md:py-6 space-y-2.5 md:space-y-3"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleGalleryFileChange}
        aria-label="Chọn ảnh từ thư viện"
        className="sr-only"
      />

      {/* Top Optical Header: Pokédex Lens + Title + Mode Switcher */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-full ring-2 ring-[#DC2626]/25 bg-gradient-to-br from-[#60A5FA] via-[#2563EB] to-[#1E3A8A] shadow-sm flex items-center justify-center shrink-0"
            >
              <span className="w-3 h-3 rounded-full bg-white/60 -translate-x-1 -translate-y-1 block" />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <h1
                  id="capture-heading"
                  className="font-display-serif text-[20px] sm:text-[24px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate"
                >
                  Camera LinguaDex
                </h1>
                <span className="text-[12.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums shrink-0">
                  {cards.length} mẫu
                </span>
              </div>
              <p className="hidden sm:block text-[12.5px] text-[#64748B] dark:text-[#94A3B8] truncate">
                {huntTarget
                  ? `Đang săn mẫu "${huntTarget.meaningVi}" cùng Lumi`
                  : scanMode === 'scene'
                    ? 'Khoanh tối đa 4 đồ vật trong một khung hình'
                    : scanMode === 'ocr'
                      ? 'Quét thực đơn, biển hiệu hoặc trang sách tiếng Anh'
                      : 'Nhận diện 1 đồ vật để mở thẻ LinguaDex mới'}
              </p>
            </div>
          </div>
        </div>

        <div
          role="group"
          aria-label="Chế độ quét ảnh"
          className="grid grid-cols-3 sm:inline-flex items-center p-1 rounded-2xl bg-[#E2E8F0]/75 dark:bg-[#111827] border border-[var(--border-hairline)]"
        >
          <button
            type="button"
            onClick={() => setScanMode('scene')}
            aria-pressed={scanMode === 'scene'}
            className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[12.5px] sm:text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
              scanMode === 'scene'
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Khoanh cảnh</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode('single')}
            aria-pressed={scanMode === 'single'}
            className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[12.5px] sm:text-[13.5px] font-bold inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-all ${
              scanMode === 'single'
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            1 vật thể
          </button>
          <button
            type="button"
            onClick={() => setScanMode('ocr')}
            aria-pressed={scanMode === 'ocr'}
            className={`min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-[12.5px] sm:text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
              scanMode === 'ocr'
                ? 'bg-[#FFFFFF] dark:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Đọc chữ OCR</span>
          </button>
        </div>
      </header>

      {(phase === 'camera-loading' ||
        phase === 'camera-ready' ||
        phase === 'camera-denied' ||
        phase === 'camera-unavailable') &&
        huntTarget && (
          <div className="rounded-2xl border border-[#2563EB]/30 bg-[#EFF6FF]/90 dark:bg-[#0F172A] px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <Target className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                  Đang tìm mẫu: {huntTarget.word} ({huntTarget.meaningVi})
                </p>
                <p className="text-[12px] text-[#475569] dark:text-[#94A3B8] line-clamp-1">
                  {huntTarget.clueVi}
                </p>
              </div>
            </div>
            {onClearHuntTarget && (
              <button
                type="button"
                onClick={onClearHuntTarget}
                aria-label="Hủy gợi ý chụp"
                className="min-h-[36px] min-w-[36px] rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

      {phase === 'result' && (ocrResult || sceneResult || identifiedCard) ? (
        <div
          className={`w-full mx-auto py-1 ${
            chatOpen && activeChatContext
              ? 'max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
              : 'max-w-3xl'
          }`}
        >
          <div className={chatOpen && activeChatContext ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
            {ocrResult ? (
              <div className="studio-card p-5 space-y-4">
                {capturedImageUrl && (
                  <div
                    className={`w-full ${
                      chatOpen ? 'max-h-44' : 'max-h-56'
                    } rounded-xl overflow-hidden bg-[#F1F5F9] dark:bg-[#0F172A]`}
                  >
                <img
                  src={capturedImageUrl}
                  alt="Ảnh văn bản vừa quét"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  Văn bản đọc được (chạm từng từ để tra IPA)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglishWord(
                      ocrResult.extractedTextEn,
                      defaultSpeechSpeed === 'slow' ? 0.65 : 0.95,
                      { onError: onNoVoice },
                    )
                  }
                  aria-label="Nghe toàn bộ đoạn chữ tiếng Anh"
                  className="min-h-[38px] px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#111827] border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Nghe đọc</span>
                </button>
              </div>

              <div className="text-[18px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                {tokenizeReadingPassage(ocrResult.extractedTextEn).map((tok, i) =>
                  tok.isWord ? (
                    <button
                      key={`${tok.text}-${i}`}
                      type="button"
                      onClick={() => void handleTapOcrWord(tok.text, ocrResult.extractedTextEn)}
                      className="inline px-0.5 rounded hover:bg-[#1D4ED8]/12 hover:text-[#2563EB] dark:hover:text-[#60A5FA] underline decoration-[#D6D1C7] dark:decoration-[#334155] underline-offset-4 cursor-pointer transition-colors"
                    >
                      {tok.text}
                    </button>
                  ) : (
                    <span key={`ocr-sep-${i}`}>{tok.text}</span>
                  ),
                )}
              </div>

              {ocrResult.translationVi && (
                <p className="text-[15px] text-[#64748B] dark:text-[#D1D5DB] border-t border-[var(--border-hairline)] pt-2">
                  {ocrResult.translationVi}
                </p>
              )}
              {ocrResult.contextNoteVi && (
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                  Ghi chú: {ocrResult.contextNoteVi}
                </p>
              )}
            </div>

            {(ocrWordLoading || ocrTappedWord) && (
              <div className="rounded-xl border border-[#2563EB]/35 bg-[#F8FAFC] dark:bg-[#0F172A] p-3.5 space-y-2">
                {ocrWordLoading ? (
                  <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">Đang tra nhanh...</p>
                ) : ocrTappedWord ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {ocrTappedWord.word}{' '}
                        <span className="text-[14px] font-mono font-normal text-[#2563EB] dark:text-[#60A5FA]">
                          {ocrTappedWord.phonetic}
                        </span>
                      </p>
                      <p className="text-[15px] text-[#64748B] dark:text-[#D1D5DB]">
                        {ocrTappedWord.meaningVi}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isCardInDeck(cards, ocrTappedWord.word, 'en')}
                        onClick={() =>
                          onSaveCard({
                            lang: 'en',
                            word: ocrTappedWord.word,
                            phonetic: ocrTappedWord.phonetic,
                            partOfSpeech: ocrTappedWord.partOfSpeech,
                            meaningVi: ocrTappedWord.meaningVi,
                            exampleEn: ocrTappedWord.exampleEn || ocrResult.extractedTextEn,
                            exampleVi: ocrTappedWord.exampleVi || ocrResult.translationVi,
                            imageUrl: capturedImageUrl || '',
                            confidence: 0.95,
                            originalWord: ocrTappedWord.word,
                            originalMeaningVi: ocrTappedWord.meaningVi,
                            wordbookId: sceneWordbookId,
                            sourceType: 'camera',
                            sourceTitle: 'Quét chữ OCR',
                          })
                        }
                        className={`min-h-[38px] px-3 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                          isCardInDeck(cards, ocrTappedWord.word, 'en')
                            ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                            : 'duo-btn-blue cursor-pointer'
                        }`}
                      >
                        {isCardInDeck(cards, ocrTappedWord.word, 'en') ? 'Đã lưu' : 'Lưu thẻ'}
                      </button>
                      <button
                        type="button"
                        aria-label="Đóng tra từ OCR"
                        onClick={() => setOcrTappedWord(null)}
                        className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {ocrResult.keyVocabulary.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Từ vựng nổi bật ({ocrResult.keyVocabulary.length})
                  </h2>
                  <select
                    aria-label="Chọn sổ lưu"
                    value={sceneWordbookId}
                    onChange={(e) => setSceneWordbookId(e.target.value)}
                    className="min-h-[40px] px-3 py-1 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] [color-scheme:light] dark:[color-scheme:dark]"
                  >
                    {wordbooks.map((wb) => (
                      <option key={wb.id} value={wb.id}>
                        Sổ: {wb.nameVi}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] divide-y divide-[var(--border-hairline)]">
                  {ocrResult.keyVocabulary.map((vocab) => {
                    const alreadySaved = isCardInDeck(cards, vocab.word, 'en');
                    return (
                      <div
                        key={vocab.word}
                        className="p-3.5 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-display-serif text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {vocab.word}{' '}
                            <span className="text-[14px] font-mono font-normal text-[#2563EB] dark:text-[#60A5FA]">
                              {vocab.phonetic}
                            </span>
                          </p>
                          <p className="text-[15px] font-medium text-[#0F172A] dark:text-[#E5E7EB]">
                            {vocab.meaningVi}
                          </p>
                          {vocab.exampleEn && (
                            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                              {vocab.exampleEn}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={alreadySaved}
                          onClick={() =>
                            onSaveCard({
                              lang: 'en',
                              word: vocab.word,
                              phonetic: vocab.phonetic,
                              partOfSpeech: vocab.partOfSpeech,
                              meaningVi: vocab.meaningVi,
                              exampleEn: vocab.exampleEn,
                              exampleVi: vocab.exampleVi,
                              imageUrl: capturedImageUrl || '',
                              confidence: 0.92,
                              originalWord: vocab.word,
                              originalMeaningVi: vocab.meaningVi,
                              wordbookId: sceneWordbookId,
                              sourceType: 'camera',
                              sourceTitle: 'Quét chữ OCR',
                            })
                          }
                          className={`min-h-[40px] px-3.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap ${
                            alreadySaved
                              ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                              : 'duo-btn-blue cursor-pointer'
                          }`}
                        >
                          {alreadySaved ? 'Đã có' : 'Lưu'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              {ocrResult.keyVocabulary.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const missing = ocrResult.keyVocabulary
                      .filter((vocab) => !isCardInDeck(cards, vocab.word, 'en'))
                      .map((vocab) => ({
                        lang: 'en' as const,
                        word: vocab.word,
                        phonetic: vocab.phonetic,
                        partOfSpeech: vocab.partOfSpeech,
                        meaningVi: vocab.meaningVi,
                        exampleEn: vocab.exampleEn,
                        exampleVi: vocab.exampleVi,
                        imageUrl: capturedImageUrl || '',
                        confidence: 0.92,
                        originalWord: vocab.word,
                        originalMeaningVi: vocab.meaningVi,
                        wordbookId: sceneWordbookId,
                        sourceType: 'camera' as const,
                        sourceTitle: 'Quét chữ OCR',
                      }));
                    onSaveBatchCards(missing);
                  }}
                  className="duo-btn-blue min-h-[48px] flex-1 px-5 py-2.5 rounded-2xl text-[15px] font-bold cursor-pointer"
                >
                  Lưu tất cả từ mới
                </button>
              )}
              {!chatOpen && (
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="duo-btn-surface min-h-[48px] px-4 py-2.5 rounded-2xl text-[#2563EB] dark:text-[#60A5FA] text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Trò chuyện với Lumi</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRetryCamera}
                className="duo-btn-surface min-h-[48px] px-5 py-2.5 rounded-2xl text-[15px] font-semibold cursor-pointer"
              >
                Quét ảnh khác
              </button>
            </div>
          </div>
            ) : sceneResult ? (() => {
              const visibleObjects = sceneResult.objects.slice(0, maxSceneLabels);
              const clampedIdx =
                selectedSceneWordIdx >= visibleObjects.length ? 0 : selectedSceneWordIdx;
              const activeObj = visibleObjects[clampedIdx] ?? visibleObjects[0] ?? null;
              const speechRate = sceneSlowSpeed ? 0.68 : 0.95;
              const playWithParallelSubtitle = (target: 'story' | 'spotlight', textEn: string) => {
                stopSubtitleRef.current?.();
                setActiveSubtitleTarget(target);
                setActiveSubtitleWordIdx(0);
                stopSubtitleRef.current = speakWithSyncedSubtitles(
                  textEn,
                  speechRate,
                  (wordIdx) => setActiveSubtitleWordIdx(wordIdx),
                  {
                    onEnd: () => {
                      setActiveSubtitleTarget(null);
                      setActiveSubtitleWordIdx(-1);
                    },
                    onError: () => {
                      setActiveSubtitleTarget(null);
                      setActiveSubtitleWordIdx(-1);
                      onNoVoice();
                    },
                  },
                );
              };

              const buildSceneCandidate = (
                obj: SceneIdentifyResult['objects'][number],
                objIdx: number,
              ): IdentifiedCandidate => ({
                lang: 'en',
                word: obj.word,
                phonetic: obj.phonetic,
                partOfSpeech: obj.partOfSpeech,
                meaningVi: obj.meaningVi,
                exampleEn: obj.exampleEn,
                exampleVi: obj.exampleVi,
                collocations: obj.collocations,
                imageUrl: croppedSceneImages[objIdx] || capturedImageUrl || '',
                confidence: 0.92,
                originalWord: obj.word,
                originalMeaningVi: obj.meaningVi,
                wordbookId: sceneWordbookId,
                sourceType: 'camera',
                sourceTitle: 'Chụp khung cảnh',
              });

              const missingObjects = visibleObjects
                .map((obj, idx) => ({ obj, idx }))
                .filter(({ obj }) => !isCardInDeck(cards, obj.word, 'en'));
              const activeSaved = activeObj ? isCardInDeck(cards, activeObj.word, 'en') : false;
              const matchedHuntInScene = huntTarget
                ? visibleObjects.some(
                    (o) => o.word.trim().toLowerCase() === huntTarget.word.trim().toLowerCase(),
                  )
                : false;

              return (
          <div className="studio-card p-4 sm:p-5 space-y-4">
            {huntTarget && matchedHuntInScene && (
              <div className="rounded-xl border border-[#059669]/35 bg-[#ECFDF5] dark:bg-[#059669]/15 px-3.5 py-2.5 flex items-center gap-2.5 text-[14px] font-semibold text-[#047857] dark:text-[#34D399]">
                <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Đã phát hiện mục tiêu săn {huntTarget.dexCode} ({huntTarget.word})! Bấm Lưu để mở khóa +25 XP &amp; +10 Đá quý.
                </span>
              </div>
            )}
            {capturedImageUrl && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                    Chạm vào đồ vật trên ảnh để xem lớn
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                      Giới hạn nhãn:
                    </span>
                    <div
                      role="group"
                      aria-label="Giới hạn số nhãn trên ảnh"
                      className="inline-flex items-center p-0.5 rounded-lg bg-[#F1F5F9] dark:bg-[#0F172A] border border-[var(--border-hairline)]"
                    >
                      {([2, 3, 4] as const).map((cap) => {
                        const active = maxSceneLabels === cap;
                        return (
                          <button
                            key={cap}
                            type="button"
                            onClick={() => {
                              setMaxSceneLabels(cap);
                              if (selectedSceneWordIdx >= cap) {
                                setSelectedSceneWordIdx(0);
                              }
                            }}
                            aria-pressed={active}
                            className={`min-w-[28px] min-h-[26px] px-2 rounded-md text-[12px] font-bold tabular-nums cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#2563EB] text-white'
                                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                            }`}
                          >
                            {cap}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#0F172A] border border-[var(--border-hairline)]">
                  <img
                    src={capturedImageUrl}
                    alt="Ảnh khung cảnh vừa chụp"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {visibleObjects.map((obj, idx) => {
                    const fallbackBoxes: [number, number, number, number][] = [
                      [14, 8, 56, 44],
                      [48, 28, 86, 66],
                      [16, 56, 60, 90],
                      [58, 66, 90, 94],
                    ];
                    const [yMin, xMin, yMax, xMax] = obj.box ?? fallbackBoxes[idx % fallbackBoxes.length];
                    const isSelected = idx === clampedIdx;
                    const labelTopClass = yMin < 12 ? 'top-1.5' : '-top-3';
                    const labelSideClass = xMin > 68 ? 'right-1' : 'left-1';
                    return (
                      <button
                        key={`${obj.word}-${idx}`}
                        type="button"
                        onClick={() => {
                          setSelectedSceneWordIdx(idx);
                          speakEnglishWord(obj.word, speechRate, {
                            onError: onNoVoice,
                          });
                        }}
                        style={{
                          top: `${yMin}%`,
                          left: `${xMin}%`,
                          width: `${Math.max(14, xMax - xMin)}%`,
                          height: `${Math.max(14, yMax - yMin)}%`,
                        }}
                        aria-label={`Chọn từ ${obj.word} (${obj.meaningVi})`}
                        aria-pressed={isSelected}
                        className={`absolute rounded-lg transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white ${
                          isSelected
                            ? 'border-2 border-[#60A5FA] bg-[#2563EB]/20 shadow-[0_0_0_2px_rgba(37,99,235,0.45)] z-20'
                            : 'border border-white/85 bg-black/15 hover:bg-[#2563EB]/18 z-10'
                        }`}
                      >
                        <span
                          className={`absolute ${labelTopClass} ${labelSideClass} px-2 py-0.5 rounded-md text-[12px] font-bold tracking-tight whitespace-nowrap shadow-md transition-colors ${
                            isSelected
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-[#0F172A]/88 text-white hover:bg-[#2563EB]'
                          }`}
                        >
                          {idx + 1}. {obj.word}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Quick selector chips synced with scene bounding boxes */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {visibleObjects.map((obj, idx) => {
                    const isSelected = idx === clampedIdx;
                    return (
                      <button
                        key={`chip-${obj.word}-${idx}`}
                        type="button"
                        onClick={() => {
                          setSelectedSceneWordIdx(idx);
                          speakEnglishWord(obj.word, speechRate, {
                            onError: onNoVoice,
                          });
                        }}
                        aria-pressed={isSelected}
                        className={`min-h-[34px] px-3 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#2563EB] text-white'
                            : 'bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]'
                        }`}
                      >
                        <span className="tabular-nums opacity-75">{idx + 1}.</span>
                        <span>{obj.word}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeObj && (
              <div className="p-4 sm:p-5 rounded-2xl bg-[#EFF6FF]/70 dark:bg-[#0F172A] border border-[#2563EB]/30 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#2563EB] dark:text-[#60A5FA]">
                        Từ đang chọn ({clampedIdx + 1}/{visibleObjects.length})
                      </span>
                      {activeObj.partOfSpeech && (
                        <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">
                          · {activeObj.partOfSpeech}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="font-display-serif text-[32px] sm:text-[36px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                        {activeObj.word}
                      </span>
                      {activeObj.phonetic && (
                        <span className="text-[16px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                          {activeObj.phonetic}
                        </span>
                      )}
                    </div>
                    <p className="text-[18px] font-semibold text-[#0F172A] dark:text-[#E5E7EB]">
                      {activeObj.meaningVi}
                    </p>
                    {activeObj.collocations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {activeObj.collocations.slice(0, 2).map((col) => (
                          <span
                            key={col}
                            className="px-2.5 py-0.5 rounded-lg bg-white dark:bg-[#111827] border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] text-[13px] font-medium"
                          >
                            {col}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSceneSlowSpeed((v) => !v)}
                      aria-pressed={sceneSlowSpeed}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-[12px] font-semibold tabular-nums cursor-pointer transition-colors ${
                        sceneSlowSpeed
                          ? 'border-[#2563EB] bg-[#2563EB]/12 text-[#2563EB] dark:text-[#60A5FA]'
                          : 'border-[var(--border-hairline)] bg-white dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {sceneSlowSpeed ? '0.7x Chậm' : '1.0x Chuẩn'}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          speakEnglishWord(activeObj.word, speechRate, {
                            onError: onNoVoice,
                          })
                        }
                        aria-label={`Đọc to từ ${activeObj.word}`}
                        className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-white dark:bg-[#111827] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Volume2 className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                        <span>Đọc từ</span>
                      </button>

                      <button
                        type="button"
                        disabled={activeSaved}
                        onClick={() => onSaveCard(buildSceneCandidate(activeObj, clampedIdx))}
                        className={`min-h-[40px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                          activeSaved
                            ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                            : 'duo-btn-blue cursor-pointer'
                        }`}
                      >
                        {activeSaved ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Đã lưu</span>
                          </>
                        ) : (
                          <>
                            <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Lưu từ này</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                      Câu mô tả theo khung cảnh · Phụ đề song song
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        playWithParallelSubtitle(
                          'spotlight',
                          activeObj.exampleEn || activeObj.word,
                        )
                      }
                      className="duo-btn-blue min-h-[38px] px-3.5 rounded-xl text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Đọc câu &amp; phụ đề</span>
                    </button>
                  </div>
                  <p className="text-[17px] font-semibold leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                    {activeObj.exampleEn.split(/\s+/).filter(Boolean).map((w, wIdx) => {
                      const highlighted =
                        activeSubtitleTarget === 'spotlight' && activeSubtitleWordIdx === wIdx;
                      return (
                        <span
                          key={`${w}-${wIdx}`}
                          className={`inline-block mr-1 px-1 rounded transition-colors ${
                            highlighted ? 'bg-[#2563EB] text-white' : ''
                          }`}
                        >
                          {w}
                        </span>
                      );
                    })}
                  </p>
                  <p className="text-[14px] text-[#475569] dark:text-[#94A3B8]">
                    {activeObj.exampleVi}
                  </p>
                </div>
              </div>
            )}

            {sceneResult.storyEn && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                    Mô tả toàn khung cảnh · Phụ đề chạy song song
                  </span>
                  <button
                    type="button"
                    onClick={() => playWithParallelSubtitle('story', sceneResult.storyEn)}
                    aria-label="Nghe đoạn mô tả khung cảnh tiếng Anh với phụ đề chạy song song"
                    className="min-h-[36px] px-3 rounded-xl bg-[#FFFFFF] dark:bg-[#111827] border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] hover:border-[#2563EB] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>Đọc to</span>
                  </button>
                </div>
                <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                  {sceneResult.storyEn.split(/\s+/).filter(Boolean).map((w, wIdx) => {
                    const highlighted =
                      activeSubtitleTarget === 'story' && activeSubtitleWordIdx === wIdx;
                    return (
                      <span
                        key={`story-${w}-${wIdx}`}
                        className={`inline-block mr-1 px-1 rounded transition-colors ${
                          highlighted ? 'bg-[#2563EB] text-white' : ''
                        }`}
                      >
                        {w}
                      </span>
                    );
                  })}
                </p>
                {sceneResult.storyVi && (
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    {sceneResult.storyVi}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                disabled={missingObjects.length === 0}
                onClick={() => {
                  onSaveBatchCards(
                    missingObjects.map(({ obj, idx }) => buildSceneCandidate(obj, idx)),
                  );
                }}
                className={`min-h-[48px] flex-1 px-5 py-2.5 rounded-2xl text-[15px] font-bold inline-flex items-center justify-center gap-2 ${
                  missingObjects.length === 0
                    ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                    : 'duo-btn-blue cursor-pointer'
                }`}
              >
                {missingObjects.length === 0 ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Đã lưu cả {visibleObjects.length} từ</span>
                  </>
                ) : (
                  <>
                    <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Lưu tất cả ({missingObjects.length} từ mới)</span>
                  </>
                )}
              </button>
              {!chatOpen && (
                <button
                  type="button"
                  onClick={() => setChatOpen(true)}
                  className="duo-btn-surface min-h-[48px] px-4 py-2.5 rounded-2xl text-[#2563EB] dark:text-[#60A5FA] text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Nói với Lumi</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRetryCamera}
                className="duo-btn-surface min-h-[48px] px-5 py-2.5 rounded-2xl text-[15px] font-semibold cursor-pointer"
              >
                Chụp khung cảnh khác
              </button>
            </div>
          </div>
              );
            })() : identifiedCard ? (() => {
              const matchedCard = cards.find(
                (c) =>
                  c.lang === identifiedCard.lang &&
                  c.word.trim().toLowerCase() === identifiedCard.word.trim().toLowerCase(),
              );
              const dexMap = assignDexIndices(cards);
              const matchedDexCode = matchedCard
                ? formatDexNumber(dexMap.get(matchedCard.id) ?? 1)
                : null;
              return (
                <ResultCard
                  card={identifiedCard}
                  wordbooks={wordbooks}
                  alreadyInDeck={isCardSaved}
                  defaultSpeechSpeed={defaultSpeechSpeed}
                  matchedDexCode={matchedDexCode}
                  onOpenInDex={
                    matchedCard ? () => onOpenRecentCard(matchedCard.id) : undefined
                  }
                  onUpdateCandidate={setIdentifiedCard}
                  onSave={(wordbookId) =>
                    onSaveCard({
                      ...identifiedCard,
                      wordbookId,
                      sourceType: 'camera',
                      sourceTitle: 'Chụp thực tế',
                    })
                  }
                  onStartAiConversation={chatOpen ? undefined : () => setChatOpen(true)}
                  onDismiss={handleRetryCamera}
                  onNoVoice={onNoVoice}
                />
              );
            })() : null}
          </div>

          {chatOpen && activeChatContext && (
            <div className="lg:col-span-5">
              <CaptureConversationPanel
                embedded
                closeLabel="Thu gọn"
                context={activeChatContext}
                cards={cards}
                defaultSpeechSpeed={defaultSpeechSpeed}
                onSavePhraseToDeck={onSaveCard}
                onRecordSpeakingPractice={onRecordSpeakingPractice}
                onNoVoice={onNoVoice}
                onClose={() => setChatOpen(false)}
              />
            </div>
          )}
        </div>
      ) : phase === 'recognizing' && capturedImageUrl ? (
        <div className="flex-1 flex flex-col items-center justify-center py-8 space-y-5">
          <div className="relative w-[228px] h-[228px] sm:w-[260px] sm:h-[260px] rounded-3xl overflow-hidden bg-[#060911] shadow-xl ring-1 ring-[#2563EB]/30">
            <img
              src={capturedImageUrl}
              alt="Ảnh đã chụp đang nhận diện"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#060911]/20 via-transparent to-[#060911]/45 pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute top-3 left-3 w-6 h-6 border-t-4 border-l-4 border-[#60A5FA] rounded-tl-xl pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute top-3 right-3 w-6 h-6 border-t-4 border-r-4 border-[#60A5FA] rounded-tr-xl pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-3 left-3 w-6 h-6 border-b-4 border-l-4 border-[#60A5FA] rounded-bl-xl pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-3 right-3 w-6 h-6 border-b-4 border-r-4 border-[#60A5FA] rounded-br-xl pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="animate-scan-sweep absolute inset-x-4 top-1/2 -translate-y-1/2 h-1 rounded-full bg-gradient-to-r from-transparent via-[#60A5FA] to-transparent shadow-[0_0_16px_#60A5FA] pointer-events-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <img
              src="/assets/mascot/lumi_avatar.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border-2 border-[#2563EB]/30 animate-gentle-bounce"
            />
            <div className="text-left">
              <p className="font-display-serif text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Lumi đang đọc khung hình...
              </p>
              <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                {scanMode === 'scene'
                  ? 'Đang khoanh đồ vật & tạo câu ví dụ'
                  : scanMode === 'ocr'
                    ? 'Đang tách chữ tiếng Anh & tra IPA'
                    : 'Đang nhận diện vật thể & chuẩn bị thẻ'}
              </p>
            </div>
          </div>
        </div>
      ) : phase === 'recognition-error' ? (
        <div
          key="recognition-error-view"
          className="flex-1 flex flex-col items-center justify-center text-center px-4 py-8 space-y-5"
        >
          {capturedImageUrl && canRetrySameImage ? (
            <div className="w-[188px] h-[188px] rounded-3xl overflow-hidden border border-[var(--border-hairline)] shadow-md">
              <img
                src={capturedImageUrl}
                alt="Ảnh đã giữ lại chờ thử lại"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FB7185] flex items-center justify-center">
              <AlertCircle className="w-8 h-8" aria-hidden="true" />
            </div>
          )}

          <p className="text-[18px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] max-w-sm text-balance">
            {errorMessage || 'Chưa nhận ra vật này. Thử đặt vật gần hơn, sáng hơn.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {canRetrySameImage && (
              <button
                key="retry-same-image-btn"
                type="button"
                onClick={handleRetrySameImage}
                className="duo-btn-blue min-h-[48px] px-6 py-2.5 rounded-2xl text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-5 h-5" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            )}
            <button
              key="retry-capture-btn"
              type="button"
              onClick={handleRetryCamera}
              className={`min-h-[48px] px-6 py-2.5 rounded-2xl text-[15px] font-bold inline-flex items-center gap-2 cursor-pointer ${
                canRetrySameImage ? 'duo-btn-surface' : 'duo-btn-blue'
              }`}
            >
              <Camera className="w-5 h-5" aria-hidden="true" />
              <span>Chụp lại</span>
            </button>
            <button
              type="button"
              onClick={handleOpenGallery}
              className="duo-btn-surface min-h-[48px] px-5 py-2.5 rounded-2xl text-[15px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <ImagePlus className="w-5 h-5" aria-hidden="true" />
              <span>Chọn ảnh từ thư viện</span>
            </button>
          </div>
        </div>
      ) : phase === 'camera-loading' || phase === 'camera-ready' ? (
        <div className="space-y-4">
          <div className="relative flex-1 min-h-[340px] sm:min-h-[440px] rounded-[28px] overflow-hidden bg-[#060911] border border-[#1E293B] shadow-xl flex flex-col justify-between">
            <div
              aria-hidden="true"
              className="h-1 w-full bg-gradient-to-r from-[#DC2626] via-[#EF4444] to-[#2563EB] relative z-20 shrink-0"
            />

            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-cover ${
                phase === 'camera-ready' ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />

            {isFlashing && (
              <div
                aria-hidden="true"
                className="absolute inset-0 z-30 bg-white transition-opacity duration-150"
              />
            )}

            <div className="relative z-10 flex items-center justify-between gap-3 px-4 pt-3 pb-5 bg-gradient-to-b from-[#060911]/85 via-[#060911]/45 to-transparent text-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/mascot/lumi_avatar.jpg"
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-white/30 shrink-0"
                />
                <span className="text-[12.5px] sm:text-[13.5px] font-medium text-[#E2E8F0] truncate">
                  {huntTarget
                    ? `Đưa "${huntTarget.meaningVi}" vào giữa khung`
                    : scanMode === 'scene'
                      ? 'Hướng vào bàn học hoặc quầy hàng'
                      : scanMode === 'ocr'
                        ? 'Căn thẳng chữ tiếng Anh để quét'
                        : 'Đặt 1 đồ vật vào giữa khung'}
                </span>
              </div>
              <span className="text-[12px] font-bold text-[#93C5FD] shrink-0">
                {scanMode === 'scene'
                  ? 'Khoanh 4 vật'
                  : scanMode === 'ocr'
                    ? 'Đọc OCR'
                    : '1 vật thể'}
              </span>
            </div>

            <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-3">
              {phase === 'camera-loading' && (
                <div className="w-[220px] h-[220px] sm:w-[288px] sm:h-[288px] rounded-2xl bg-[#111827]/90 border border-[#60A5FA]/35 flex flex-col items-center justify-center gap-3 text-[#F1F5F9] p-4 text-center">
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 rounded-full border-2 border-[#60A5FA] border-t-transparent animate-spin"
                  />
                  <span className="text-[15px] font-medium">Đang mở ống kính...</span>
                </div>
              )}

              {phase === 'camera-ready' && (
                <div
                  data-testid="viewfinder-box"
                  aria-label="Khung ngắm nhận diện đồ vật"
                  className="w-[220px] h-[220px] sm:w-[288px] sm:h-[288px] rounded-2xl border border-white/40 shadow-[0_0_0_9999px_rgba(6,9,17,0.52)] pointer-events-none relative flex items-center justify-center"
                >
                  <span className="absolute -top-0.5 -left-0.5 w-7 h-7 border-t-4 border-l-4 border-[#60A5FA] rounded-tl-2xl" />
                  <span className="absolute -top-0.5 -right-0.5 w-7 h-7 border-t-4 border-r-4 border-[#60A5FA] rounded-tr-2xl" />
                  <span className="absolute -bottom-0.5 -left-0.5 w-7 h-7 border-b-4 border-l-4 border-[#60A5FA] rounded-bl-2xl" />
                  <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 border-b-4 border-r-4 border-[#60A5FA] rounded-br-2xl" />
                  <span className="w-2 h-2 rounded-full bg-[#60A5FA]/90 shadow-[0_0_10px_#60A5FA]" />
                </div>
              )}
            </div>

            <div className="relative z-20 px-4 pt-6 pb-4 sm:pb-5 bg-gradient-to-t from-[#060911]/90 via-[#060911]/55 to-transparent flex items-center justify-between gap-2">
              <div className="flex-1 flex justify-start">
                <button
                  type="button"
                  onClick={handleOpenGallery}
                  className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-white/14 hover:bg-white/24 border border-white/20 text-white text-[13.5px] font-semibold inline-flex items-center gap-2 backdrop-blur-md cursor-pointer transition-colors"
                >
                  <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">Thư viện</span>
                </button>
              </div>

              {phase === 'camera-ready' && (
                <button
                  type="button"
                  onClick={handleShutterClick}
                  aria-label="Chụp ảnh"
                  className="w-[68px] h-[68px] sm:w-[74px] sm:h-[74px] rounded-full bg-white ring-4 ring-[#60A5FA]/50 shadow-2xl flex items-center justify-center active:scale-90 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
                >
                  <span className="w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] rounded-full border-2 border-[#0F172A]/15 bg-white block" />
                </button>
              )}

              <div className="flex-1" />
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-[13.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Chạm ảnh thật để quét thử
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SAMPLE_REAL_PHOTOS.map((sample) => (
                <button
                  key={sample.url}
                  type="button"
                  onClick={() => void handleTrySamplePhoto(sample.url)}
                  className="group relative h-[84px] sm:h-[108px] rounded-2xl overflow-hidden bg-[#0F172A] text-left border border-[var(--border-hairline)] hover:border-[#2563EB] shadow-sm cursor-pointer transition-all"
                >
                  <img
                    src={sample.url}
                    alt={sample.label}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-[#060911]/92 via-[#060911]/68 to-[#060911]/20"
                  />
                  <div className="relative z-10 h-full px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="font-display-serif text-[14.5px] sm:text-[15.5px] font-bold text-white truncate">
                        {sample.label}
                      </p>
                      <p className="text-[12px] text-[#93C5FD] truncate mt-0.5">
                        {sample.subtitle}
                      </p>
                    </div>
                    <span className="w-9 h-9 rounded-full bg-white/15 group-hover:bg-[#2563EB] text-white border border-white/25 flex items-center justify-center shrink-0 transition-colors">
                      <Camera className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          {/* Left Visual Hero Studio */}
          <div className="lg:col-span-7 relative min-h-[295px] sm:min-h-[348px] rounded-[28px] overflow-hidden bg-[#060911] text-white shadow-xl flex flex-col justify-between">
            <div
              aria-hidden="true"
              className="h-1 w-full bg-gradient-to-r from-[#DC2626] via-[#EF4444] to-[#2563EB] relative z-20 shrink-0"
            />
            <img
              src="/src/assets/images/hualo_desk_scene_1796658024771.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55 scale-[1.02]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-tr from-[#060911]/95 via-[#060911]/75 to-[#060911]/35"
            />

            <div className="relative z-10 px-5 pt-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/assets/mascot/lumi_chat.jpg"
                  alt="Linh vật Lumi"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.src = '/assets/mascot/lumi_avatar.jpg';
                  }}
                  className="w-9 h-9 rounded-full object-cover border-2 border-white/30 shrink-0"
                />
                <span className="text-[13px] font-semibold text-[#93C5FD] truncate">
                  {scanMode === 'scene'
                    ? 'Lumi · Khoanh tối đa 4 đồ vật'
                    : scanMode === 'ocr'
                      ? 'Lumi · Quét chữ & tra IPA tức thì'
                      : 'Lumi · Nhận diện 1 vật thể'}
                </span>
              </div>
            </div>

            <div className="relative z-10 p-5 sm:p-7 space-y-4">
              <div className="space-y-1.5">
                <h2 className="font-display-serif text-[22px] sm:text-[28px] font-bold leading-tight text-white [text-wrap:balance]">
                  {phase === 'camera-denied'
                    ? 'Bật quyền camera hoặc chọn ảnh sẵn có'
                    : 'Tải ảnh thật để Lumi quét từ vựng'}
                </h2>
                <p className="text-[14px] sm:text-[15px] text-[#CBD5E1] max-w-lg">
                  {phase === 'camera-denied'
                    ? 'Cấp quyền camera cho trình duyệt, hoặc chọn ảnh từ máy để nhận diện đồ vật và luyện nói ngay.'
                    : 'Chưa phát hiện webcam — hãy chọn ảnh từ thiết bị hoặc chạm ảnh mẫu bên cạnh để quét thử.'}
                </p>
              </div>

              {showPermissionHelp && (
                <p className="text-[13px] text-[#E2E8F0] bg-white/10 backdrop-blur-md border border-white/15 p-3.5 rounded-2xl">
                  Hãy vào Cài đặt trình duyệt &gt; Quyền riêng tư &gt; Camera để cho phép trang web sử dụng camera, sau đó bấm Thử lại camera.
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleOpenGallery}
                  className="duo-btn-blue min-h-[48px] px-5 py-2.5 rounded-2xl text-[15px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ImagePlus className="w-5 h-5" aria-hidden="true" />
                  <span>Chọn ảnh từ máy</span>
                </button>

                <button
                  type="button"
                  onClick={handleRetryCamera}
                  className="min-h-[46px] px-4 py-2 rounded-2xl bg-white/14 hover:bg-white/24 backdrop-blur-md border border-white/20 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Thử lại camera</span>
                </button>

                {phase === 'camera-denied' && (
                  <button
                    type="button"
                    onClick={() => setShowPermissionHelp((prev) => !prev)}
                    className="min-h-[46px] px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-[#E2E8F0] text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Settings className="w-4 h-4" aria-hidden="true" />
                    <span>Hướng dẫn cấp quyền</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Instant Sample Photo Cards */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-3">
            <div className="space-y-0.5 px-0.5">
              <h2 className="font-display-serif text-[18px] sm:text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Quét thử bằng ảnh thật
              </h2>
              <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                Chạm ảnh để phân tích từ vựng, IPA và trò chuyện cùng Lumi.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3 flex-1">
              {SAMPLE_REAL_PHOTOS.map((sample) => (
                <button
                  key={sample.url}
                  type="button"
                  onClick={() => void handleTrySamplePhoto(sample.url)}
                  className="group relative min-h-[86px] sm:min-h-[96px] rounded-2xl overflow-hidden bg-[#0F172A] text-left border border-[var(--border-hairline)] hover:border-[#2563EB] shadow-sm cursor-pointer transition-all"
                >
                  <img
                    src={sample.url}
                    alt={sample.label}
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-[#060911]/92 via-[#060911]/72 to-[#060911]/20"
                  />
                  <div className="relative z-10 h-full px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display-serif text-[15.5px] sm:text-[16.5px] font-bold text-white truncate">
                        {sample.label}
                      </p>
                      <p className="text-[12.5px] text-[#93C5FD] truncate mt-0.5">
                        {sample.subtitle}
                      </p>
                    </div>
                    <span className="w-10 h-10 rounded-full bg-white/15 group-hover:bg-[#2563EB] text-white backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0 transition-colors">
                      <Camera className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Vật bạn vừa chụp thumbnail strip */}
      {recentCameraCards.length > 0 && (
        <div className="pt-2 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display-serif text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Từ bạn vừa chụp
            </h2>
            <span className="text-[13.5px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {recentCameraCards.length} từ
            </span>
          </div>
          <div className="flex items-stretch gap-3 overflow-x-auto pb-1.5">
            {recentCameraCards.slice(0, 6).map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onOpenRecentCard(card.id)}
                className="w-[138px] sm:w-[154px] shrink-0 studio-card rounded-2xl overflow-hidden text-left hover:border-[#2563EB]/60 transition-colors cursor-pointer flex flex-col"
              >
                <div className="w-full aspect-[4/3] bg-[#F1F5F9] dark:bg-[#0F172A] overflow-hidden">
                  {card.imageUrl ? (
                    <img
                      src={card.imageUrl}
                      alt={card.word}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-display-serif text-[18px] font-bold text-[#2563EB] dark:text-[#60A5FA] uppercase">
                      {card.word.slice(0, 2)}
                    </div>
                  )}
                </div>
                <div className="p-2.5 min-w-0">
                  <p className="font-display-serif text-[15.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    {card.word}
                  </p>
                  <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate">
                    {card.meaningVi}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
