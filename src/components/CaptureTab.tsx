import {
  AlertCircle,
  BookMarked,
  Camera,
  Check,
  FileText,
  Film,
  ImagePlus,
  Layers,
  MessageCircle,
  RotateCcw,
  Settings,
  Target,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type MouseEvent } from 'react';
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
  captureFullVideoFrame,
  captureVideoViewfinderCrop,
  cropDataUrlByBox,
  cropImageFileSquare,
  resizeImageFileAspect,
} from '../utils/imageCrop';
import { tokenizeReadingPassage } from '../utils/practiceLogic';
import { defineWordFast } from '../utils/quickDefineClient';
import {
  SCENE_FALLBACK_BOXES,
  clampMaxSceneObjects,
  readStoredMaxSceneObjects,
} from '../utils/sceneConfig';
import { speakEnglishWord } from '../utils/speech';
import { CameraLearningStudio } from './CameraLearningStudio';
import { CaptureConversationPanel, type CaptureChatContext } from './CaptureConversationPanel';
import { LumiCameraOverlay, type LumiPoint } from './LumiCameraOverlay';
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
  maxSceneObjects?: number;
  onOpenSettings?: () => void;
  onSaveCard: (card: IdentifiedCandidate) => void;
  onSaveBatchCards: (cards: IdentifiedCandidate[]) => void;
  onRecordSpeakingPractice: () => void;
  onOpenRecentCard: (cardId: string) => void;
  onOpenVideoEjoy?: () => void;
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
  maxSceneObjects,
  onOpenSettings,
  onSaveCard,
  onSaveBatchCards,
  onRecordSpeakingPractice,
  onOpenRecentCard,
  onOpenVideoEjoy,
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
  const maxSceneLabels = useMemo(
    () =>
      clampMaxSceneObjects(
        typeof maxSceneObjects === 'number'
          ? maxSceneObjects
          : readStoredMaxSceneObjects(),
      ),
    [maxSceneObjects],
  );
  const [sceneSlowSpeed] = useState<boolean>(defaultSpeechSpeed === 'slow');
  const [sceneResult, setSceneResult] = useState<SceneIdentifyResult | null>(null);
  const [croppedSceneImages, setCroppedSceneImages] = useState<Record<number, string>>({});
  const [selectedSceneWordIdx, setSelectedSceneWordIdx] = useState<number>(0);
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
  const [lumiTarget, setLumiTarget] = useState<LumiPoint | null>(null);
  const lastHuntKeyRef = useRef<string | null>(null);
  const completedHuntKeyRef = useRef<string | null>(null);

  const handleStageTapToCallLumi = (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, select')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setLumiTarget({ x, y, seq: Date.now() });
  };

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
        const box = obj.box ?? SCENE_FALLBACK_BOXES[idx % SCENE_FALLBACK_BOXES.length];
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
    async (
      imageDataUrl: string,
      modeOverride?: 'scene' | 'single' | 'ocr',
      maxObjectsOverride?: number,
    ) => {
      const effectiveMode = modeOverride ?? scanMode;
      const effectiveMaxObjects = clampMaxSceneObjects(
        maxObjectsOverride ?? maxSceneLabels,
      );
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
          effectiveMode === 'scene'
            ? '/api/identify-scene'
            : effectiveMode === 'ocr'
              ? '/api/identify-text'
              : '/api/identify';
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            effectiveMode === 'scene'
              ? { imageDataUrl, lang: 'en', maxObjects: effectiveMaxObjects }
              : { imageDataUrl, lang: 'en' },
          ),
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

        if (effectiveMode === 'ocr') {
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
          setChatOpen(false);
          setPhase('result');
          return;
        }

        if (effectiveMode === 'scene') {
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
            objects: data.objects.slice(0, effectiveMaxObjects),
            storyEn: data.storyEn || '',
            storyVi: data.storyVi || '',
            openingQuestionEn:
              typeof data.openingQuestionEn === 'string' ? data.openingQuestionEn : '',
            openingQuestionVi:
              typeof data.openingQuestionVi === 'string' ? data.openingQuestionVi : '',
            suggestedReplies: Array.isArray(data.suggestedReplies)
              ? data.suggestedReplies.filter((s: unknown): s is string => typeof s === 'string')
              : [],
          });
          setSelectedSceneWordIdx(0);
          setChatOpen(false);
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
      maxSceneLabels,
      onUsageUpdate,
      scanMode,
      setCapturedImageUrl,
      setErrorMessage,
      setIdentifiedCard,
      setPhase,
      stopCamera,
    ],
  );

  const SAMPLE_REAL_PHOTOS: Array<{
    label: string;
    subtitle: string;
    url: string;
    mode: 'scene' | 'single';
  }> = [
    {
      label: 'Bàn làm việc gỗ sồi',
      subtitle: `Tối đa ${maxSceneLabels} từ · Khoanh cảnh`,
      url: '/src/assets/images/dex_desk_scanner_scene_1797778666868.jpg',
      mode: 'scene',
    },
    {
      label: 'Tách cà phê sáng',
      subtitle: '1 vật thể · Đồ uống',
      url: '/src/assets/images/card_cup_1795845200011.jpg',
      mode: 'single',
    },
    {
      label: 'Quầy gọi món',
      subtitle: 'Khung cảnh · Hội thoại',
      url: '/src/assets/images/video_cafe_ordering_1795857727223.jpg',
      mode: 'scene',
    },
  ];

  const handleTrySamplePhoto = async (
    assetUrl: string,
    modeOverride: 'scene' | 'single' = scanMode === 'ocr' ? 'scene' : scanMode,
  ) => {
    try {
      setScanMode(modeOverride);
      const resp = await fetch(assetUrl);
      if (!resp.ok) throw new Error('FETCH_FAILED');
      const blob = await resp.blob();
      const file = new File([blob], 'sample.jpg', { type: blob.type || 'image/jpeg' });
      const processedUrl =
        modeOverride === 'scene'
          ? await resizeImageFileAspect(file, 960, 0.88)
          : await cropImageFileSquare(file, 720);
      void identifyImage(processedUrl, modeOverride);
    } catch {
      setErrorMessage('Không tải được ảnh mẫu để nhận diện.');
      setPhase('recognition-error');
    }
  };

  const handleShutterClick = () => {
    if (!videoRef.current || phase !== 'camera-ready') return;

    try {
      const capturedUrl =
        scanMode === 'scene' || scanMode === 'ocr'
          ? captureFullVideoFrame(videoRef.current, 960, 0.88)
          : captureVideoViewfinderCrop(videoRef.current, 320, 768);
      setIsFlashing(true);
      void identifyImage(capturedUrl);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setIsFlashing(false);
      }, 140);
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
      const processedUrl =
        scanMode === 'scene' || scanMode === 'ocr'
          ? await resizeImageFileAspect(file, 960, 0.88)
          : await cropImageFileSquare(file, 720);
      void identifyImage(processedUrl);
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

  const sceneObjectsKey = sceneResult
    ? sceneResult.objects.map((o) => o.word).join('|')
    : '';
  const ocrFocusWord = ocrResult
    ? ocrResult.keyVocabulary[0]?.word ||
      ocrResult.extractedTextEn.split(/\s+/).slice(0, 4).join(' ')
    : '';
  const ocrMeaningVi = ocrResult
    ? ocrResult.keyVocabulary[0]?.meaningVi || ocrResult.translationVi
    : '';
  const ocrTextEn = ocrResult?.extractedTextEn || '';
  const sceneFirstMeaningVi = sceneResult?.objects[0]?.meaningVi || '';
  const sceneStoryEn = sceneResult?.storyEn || '';
  const sceneSummaryWords = sceneResult
    ? sceneResult.objects.map((o) => o.word).slice(0, 3).join(', ')
    : '';
  const identifiedWord = identifiedCard?.word || '';
  const identifiedMeaningVi = identifiedCard?.meaningVi || '';
  const identifiedExampleEn = identifiedCard?.exampleEn || '';
  const identifiedImageUrl = identifiedCard?.imageUrl || '';
  const identifiedWordbookId = identifiedCard?.wordbookId || 'wb-camera';

  const activeChatContext = useMemo<CaptureChatContext | null>(() => {
    if (phase !== 'result') return null;
    if (ocrTextEn) {
      return {
        mode: 'ocr',
        imageUrl: capturedImageUrl,
        objectWord: ocrFocusWord,
        meaningVi: ocrMeaningVi,
        ocrText: ocrTextEn,
        wordbookId: sceneWordbookId,
      };
    }
    if (sceneObjectsKey) {
      return {
        mode: 'scene',
        imageUrl: capturedImageUrl,
        objectWord: sceneSummaryWords,
        meaningVi: sceneFirstMeaningVi,
        sceneStoryEn,
        sceneObjects: sceneObjectsKey.split('|').filter(Boolean),
        wordbookId: sceneWordbookId,
      };
    }
    if (identifiedWord) {
      return {
        mode: 'object',
        imageUrl: capturedImageUrl || identifiedImageUrl,
        objectWord: identifiedWord,
        meaningVi: identifiedMeaningVi,
        exampleEn: identifiedExampleEn,
        wordbookId: identifiedWordbookId,
      };
    }
    return null;
  }, [
    capturedImageUrl,
    identifiedExampleEn,
    identifiedImageUrl,
    identifiedMeaningVi,
    identifiedWord,
    identifiedWordbookId,
    ocrFocusWord,
    ocrMeaningVi,
    ocrTextEn,
    phase,
    sceneFirstMeaningVi,
    sceneObjectsKey,
    sceneStoryEn,
    sceneSummaryWords,
    sceneWordbookId,
  ]);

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
      className={`min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-3rem)] flex flex-col w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 md:py-5 space-y-6 ${
        phase === 'result' && chatOpen ? 'max-w-[1260px]' : 'max-w-[1160px]'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleGalleryFileChange}
        aria-label="Chọn ảnh từ thư viện"
        className="sr-only"
      />

      {/* Minimal Page Heading (screen-reader + clean spacing) */}
      <h1 id="capture-heading" className="sr-only">
        Camera học từ vựng cùng linh vật Lumi
      </h1>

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
          className={`w-full mx-auto py-1 max-w-[1220px] ${
            chatOpen && activeChatContext
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
              : ''
          }`}
        >
          <div className={chatOpen && activeChatContext ? 'lg:col-span-6 space-y-4' : 'space-y-4'}>
            {ocrResult ? (
              <div className="studio-card rounded-3xl p-4 sm:p-5 space-y-4 shadow-sm">
                {capturedImageUrl && (
                  <div
                    className={`w-full ${
                      chatOpen ? 'max-h-44' : 'max-h-60'
                    } rounded-2xl overflow-hidden bg-[#0F172A] border border-[var(--border-hairline)]`}
                  >
                <img
                  src={capturedImageUrl}
                  alt="Ảnh văn bản vừa quét"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  Văn bản đọc được · Chạm từng từ để tra IPA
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
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#FFFFFF] dark:bg-[#111827] border border-[var(--border-hairline)] hover:border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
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
                      className="inline px-0.5 rounded-md hover:bg-[#2563EB]/12 hover:text-[#2563EB] dark:hover:text-[#60A5FA] underline decoration-[#CBD5E1] dark:decoration-[#475569] underline-offset-4 cursor-pointer transition-colors"
                    >
                      {tok.text}
                    </button>
                  ) : (
                    <span key={`ocr-sep-${i}`}>{tok.text}</span>
                  ),
                )}
              </div>

              {ocrResult.translationVi && (
                <p className="text-[15px] text-[#475569] dark:text-[#CBD5E1] border-t border-[var(--border-hairline)] pt-2.5">
                  {ocrResult.translationVi}
                </p>
              )}
              {ocrResult.contextNoteVi && (
                <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  Ghi chú: {ocrResult.contextNoteVi}
                </p>
              )}
            </div>

            {(ocrWordLoading || ocrTappedWord) && (
              <div className="rounded-2xl border border-[#2563EB]/25 bg-[#EFF6FF]/75 dark:bg-[#0F172A] p-3.5">
                {ocrWordLoading ? (
                  <p className="text-[14.5px] text-[#475569] dark:text-[#94A3B8]">Đang tra nhanh...</p>
                ) : ocrTappedWord ? (
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {ocrTappedWord.word}{' '}
                        <span className="text-[13.5px] font-mono font-normal text-[#2563EB] dark:text-[#60A5FA]">
                          {ocrTappedWord.phonetic}
                        </span>
                      </p>
                      <p className="text-[14.5px] text-[#475569] dark:text-[#D1D5DB]">
                        {ocrTappedWord.meaningVi}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Nghe từ ${ocrTappedWord.word}`}
                        onClick={() =>
                          speakEnglishWord(
                            ocrTappedWord.word,
                            defaultSpeechSpeed === 'slow' ? 0.65 : 0.95,
                            { onError: onNoVoice },
                          )
                        }
                        className="min-w-[38px] min-h-[38px] rounded-xl bg-[#FFFFFF] dark:bg-[#111827] border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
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
                        className={`min-h-[38px] px-3.5 rounded-xl text-[13.5px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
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
                        className="min-w-[38px] min-h-[38px] rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#64748B] dark:text-[#94A3B8] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {ocrResult.keyVocabulary.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display-serif text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Từ vựng nổi bật ({ocrResult.keyVocabulary.length})
                  </h2>
                  <select
                    aria-label="Chọn sổ lưu"
                    value={sceneWordbookId}
                    onChange={(e) => setSceneWordbookId(e.target.value)}
                    className="min-h-[40px] px-3 py-1 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[13.5px] [color-scheme:light] dark:[color-scheme:dark]"
                  >
                    {wordbooks.map((wb) => (
                      <option key={wb.id} value={wb.id}>
                        Sổ: {wb.nameVi}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#0F172A] divide-y divide-[var(--border-hairline)]">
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
              const matchedHuntInScene = huntTarget
                ? sceneResult.objects
                    .slice(0, maxSceneLabels)
                    .some(
                      (o) =>
                        o.word.trim().toLowerCase() === huntTarget.word.trim().toLowerCase(),
                    )
                : false;
              return (
                <CameraLearningStudio
                  sceneResult={sceneResult}
                  capturedImageUrl={capturedImageUrl}
                  croppedSceneImages={croppedSceneImages}
                  maxSceneLabels={maxSceneLabels}
                  selectedIdx={selectedSceneWordIdx}
                  onSelectIdx={setSelectedSceneWordIdx}
                  sceneSlowSpeed={sceneSlowSpeed}
                  defaultSpeechSpeed={defaultSpeechSpeed}
                  cards={cards}
                  sceneWordbookId={sceneWordbookId}
                  chatContext={
                    activeChatContext ?? {
                      mode: 'scene',
                      imageUrl: capturedImageUrl,
                      objectWord: sceneSummaryWords,
                      meaningVi: sceneFirstMeaningVi,
                      sceneStoryEn,
                      sceneObjects: sceneObjectsKey.split('|').filter(Boolean),
                      wordbookId: sceneWordbookId,
                    }
                  }
                  onSaveCard={onSaveCard}
                  onSaveBatchCards={onSaveBatchCards}
                  onRetryCamera={handleRetryCamera}
                  onRecordSpeakingPractice={onRecordSpeakingPractice}
                  onNoVoice={onNoVoice}
                  huntMatchedWord={matchedHuntInScene ? huntTarget?.word : null}
                  huntDexCode={matchedHuntInScene ? huntTarget?.dexCode : null}
                />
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
                  compactLayout={chatOpen}
                />
              );
            })() : null}
          </div>

          {chatOpen && activeChatContext && !sceneResult && (
            <div className="lg:col-span-6 lg:sticky lg:top-20">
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
        <div className="flex-1 flex flex-col items-center justify-center py-4 sm:py-6">
          <div className="relative w-full max-w-[680px] aspect-[4/3] sm:aspect-[16/11] rounded-[28px] overflow-hidden bg-[#060911] shadow-[0_24px_56px_-22px_rgba(15,23,42,0.45)] ring-1 ring-[#38BDF8]/40">
            <img
              src={capturedImageUrl}
              alt="Ảnh đã chụp đang nhận diện"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#060911]/25 via-transparent to-[#060911]/70 pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute top-4 left-4 w-7 h-7 border-t-[3px] border-l-[3px] border-[#38BDF8] rounded-tl-xl pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute top-4 right-4 w-7 h-7 border-t-[3px] border-r-[3px] border-[#38BDF8] rounded-tr-xl pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-4 left-4 w-7 h-7 border-b-[3px] border-l-[3px] border-[#38BDF8] rounded-bl-xl pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-4 right-4 w-7 h-7 border-b-[3px] border-r-[3px] border-[#38BDF8] rounded-br-xl pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="animate-scan-sweep absolute inset-x-6 top-1/2 -translate-y-1/2 h-1 rounded-full bg-gradient-to-r from-transparent via-[#38BDF8] to-transparent shadow-[0_0_18px_#38BDF8] pointer-events-none"
            />

            {/* Lumi actively scanning right inside the photo frame */}
            <div className="absolute inset-x-4 bottom-4 z-20 flex items-end justify-end">
              <LumiCameraOverlay
                state="scanning"
                scanMode={scanMode}
              />
            </div>
          </div>
        </div>
      ) : phase === 'recognition-error' ? (
        <div
          key="recognition-error-view"
          className="flex-1 flex flex-col items-center justify-center text-center px-2 py-6 space-y-5"
        >
          {capturedImageUrl && canRetrySameImage ? (
            <div className="relative w-full max-w-[440px] aspect-[4/3] rounded-[28px] overflow-hidden border border-[var(--border-hairline)] shadow-lg bg-[#060911]">
              <img
                src={capturedImageUrl}
                alt="Ảnh đã giữ lại chờ thử lại"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-80"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent"
              />
              <div className="absolute inset-x-3 bottom-3 z-10 flex items-end justify-end">
                <LumiCameraOverlay compact state="error" scanMode={scanMode} />
              </div>
            </div>
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FB7185] flex items-center justify-center">
              <AlertCircle className="w-8 h-8" aria-hidden="true" />
            </div>
          )}

          <p className="text-[18px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] max-w-md text-balance">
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
        <div className="space-y-6">
          {/* Unified Full-Frame Hero Live Camera Viewfinder with Living Roaming Lumi */}
          <div
            onClick={handleStageTapToCallLumi}
            className="relative w-full min-h-[540px] sm:min-h-[620px] lg:min-h-[680px] rounded-[28px] overflow-hidden bg-[#070A12] ring-1 ring-black/10 dark:ring-white/10 shadow-[0_24px_56px_-22px_rgba(15,23,42,0.34)] flex flex-col justify-between cursor-pointer"
          >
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
                className="absolute inset-0 z-40 bg-white transition-opacity duration-150"
              />
            )}

            {/* Top Overlay: Compact 3-Mode Scanner Switcher */}
            <div className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 px-7 sm:px-9 lg:px-10 pt-6 sm:pt-8 pb-6 bg-gradient-to-b from-black/65 via-black/25 to-transparent">
              <div
                role="group"
                aria-label="Chế độ quét ảnh"
                className="inline-flex items-center p-1 rounded-2xl bg-black/45 backdrop-blur-md border border-white/15"
              >
                <button
                  type="button"
                  onClick={() => setScanMode('scene')}
                  aria-pressed={scanMode === 'scene'}
                  className={`min-h-[34px] px-3 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    scanMode === 'scene'
                      ? 'bg-white text-[#0B1220] shadow-xs'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cảnh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScanMode('single')}
                  aria-pressed={scanMode === 'single'}
                  className={`min-h-[34px] px-3 rounded-xl text-[12.5px] font-semibold cursor-pointer transition-all whitespace-nowrap ${
                    scanMode === 'single'
                      ? 'bg-white text-[#0B1220] shadow-xs'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  1 vật
                </button>
                <button
                  type="button"
                  onClick={() => setScanMode('ocr')}
                  aria-pressed={scanMode === 'ocr'}
                  className={`min-h-[34px] px-3 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    scanMode === 'ocr'
                      ? 'bg-white text-[#0B1220] shadow-xs'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>OCR</span>
                </button>
              </div>

              {scanMode === 'scene' ? (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  data-testid="live-max-objects-link"
                  title="Đổi số từ tối đa mỗi lần chụp trong Cài đặt"
                  className="min-h-[34px] px-3 rounded-2xl bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-[12.5px] font-medium text-white/95 inline-flex items-center gap-1.5 tabular-nums cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
                  <span>Tối đa {maxSceneLabels} từ</span>
                </button>
              ) : (
                <span className="text-[12.5px] font-medium text-white/90 tabular-nums">
                  {scanMode === 'ocr' ? 'Đọc chữ & tra IPA' : 'Quét 1 vật thể'}
                </span>
              )}
            </div>

            {/* Enlarged Center Optical Reticle */}
            <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-3">
              {phase === 'camera-loading' && (
                <div className="w-[240px] h-[240px] sm:w-[320px] sm:h-[320px] lg:w-[370px] lg:h-[370px] rounded-3xl bg-white/[0.06] backdrop-blur-md border border-white/15 flex flex-col items-center justify-center gap-3 text-white text-center">
                  <span
                    aria-hidden="true"
                    className="w-8 h-8 rounded-full border-2 border-white/80 border-t-transparent animate-spin"
                  />
                  <span className="text-[14.5px] font-medium text-white/90">Đang mở ống kính...</span>
                </div>
              )}

              {phase === 'camera-ready' && (
                <div
                  data-testid="viewfinder-box"
                  aria-label="Khung ngắm nhận diện đồ vật toàn khung"
                  className="absolute inset-3 sm:inset-5 lg:inset-6 rounded-[28px] border border-white/25 pointer-events-none"
                >
                  <span className="absolute -top-px -left-px w-12 h-12 sm:w-14 sm:h-14 border-t-[3.5px] border-l-[3.5px] border-white rounded-tl-[28px]" />
                  <span className="absolute -top-px -right-px w-12 h-12 sm:w-14 sm:h-14 border-t-[3.5px] border-r-[3.5px] border-white rounded-tr-[28px]" />
                  <span className="absolute -bottom-px -left-px w-12 h-12 sm:w-14 sm:h-14 border-b-[3.5px] border-l-[3.5px] border-white rounded-bl-[28px]" />
                  <span className="absolute -bottom-px -right-px w-12 h-12 sm:w-14 sm:h-14 border-b-[3.5px] border-r-[3.5px] border-white rounded-br-[28px]" />
                  <div className="animate-scan-sweep absolute inset-x-6 top-1/2 -translate-y-1/2 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#38BDF8]/75 to-transparent" />
                </div>
              )}
            </div>

            {/* Interactive Living Lumi Mascot roaming freely inside the FULL camera frame */}
            <LumiCameraOverlay
              state={phase === 'camera-loading' ? 'loading' : 'ready'}
              scanMode={scanMode}
              huntMeaningVi={huntTarget?.meaningVi}
              deckCount={cards.length}
              maxSceneObjects={maxSceneLabels}
              compact
              roam="wide"
              moveTarget={lumiTarget}
            />

            {/* Bottom Tactile Camera Controls */}
            <div className="relative z-20 px-7 sm:px-9 lg:px-10 pt-3 pb-7 sm:pb-8 bg-gradient-to-t from-black/82 via-black/38 to-transparent flex items-center justify-between gap-2">
              <div className="flex-1 flex justify-start">
                <button
                  type="button"
                  onClick={handleOpenGallery}
                  className="min-h-[44px] px-4 rounded-full bg-white/16 hover:bg-white/25 border border-white/20 text-white text-[13.5px] font-semibold inline-flex items-center gap-2 backdrop-blur-md cursor-pointer transition-colors whitespace-nowrap"
                >
                  <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Thư viện</span>
                </button>
              </div>

              {phase === 'camera-ready' && (
                <button
                  type="button"
                  onClick={handleShutterClick}
                  aria-label="Chụp ảnh"
                  className="w-[70px] h-[70px] rounded-full bg-white ring-4 ring-white/30 shadow-2xl flex items-center justify-center active:scale-90 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white shrink-0"
                >
                  <span className="w-[54px] h-[54px] rounded-full border-2 border-[#0284C7]/35 bg-white block" />
                </button>
              )}

              <div className="flex-1 flex justify-end">
                <span className="text-[12px] font-semibold text-white/80 tabular-nums hidden sm:inline">
                  {cards.length} từ đã lưu
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Unified Full-Frame Hero Optical Photo Stage (Desktop / Camera Off) with Living Roaming Lumi */}
          <div
            onClick={handleStageTapToCallLumi}
            className="relative w-full min-h-[520px] sm:min-h-[600px] lg:min-h-[650px] rounded-[28px] overflow-hidden bg-[#0B1220] shadow-[0_24px_56px_-22px_rgba(15,23,42,0.34)] flex flex-col justify-between cursor-pointer"
          >
            <img
              src="/src/assets/images/dex_desk_scanner_scene_1797778666868.jpg"
              alt="Khung ngắm bàn học với sổ tay, cốc cà phê và bút máy"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-92"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#050810]/88 via-[#050810]/36 to-[#050810]/30"
            />
            <div
              aria-hidden="true"
              className="hidden sm:block absolute inset-0 bg-gradient-to-r from-[#050810]/60 via-[#050810]/14 to-transparent"
            />

            {/* Top Overlay: Clean 3-Mode Scanner Switcher */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 px-7 sm:px-9 lg:px-10 pt-6 sm:pt-8">
              <div
                role="group"
                aria-label="Chế độ quét ảnh"
                className="inline-flex items-center p-1 rounded-2xl bg-black/45 backdrop-blur-md border border-white/15"
              >
                <button
                  type="button"
                  onClick={() => setScanMode('scene')}
                  aria-pressed={scanMode === 'scene'}
                  className={`min-h-[34px] px-3 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    scanMode === 'scene'
                      ? 'bg-white text-[#0B1220] shadow-xs'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cảnh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setScanMode('single')}
                  aria-pressed={scanMode === 'single'}
                  className={`min-h-[34px] px-3 rounded-xl text-[12.5px] font-semibold cursor-pointer transition-all whitespace-nowrap ${
                    scanMode === 'single'
                      ? 'bg-white text-[#0B1220] shadow-xs'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  1 vật
                </button>
                <button
                  type="button"
                  onClick={() => setScanMode('ocr')}
                  aria-pressed={scanMode === 'ocr'}
                  className={`min-h-[34px] px-3 rounded-xl text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                    scanMode === 'ocr'
                      ? 'bg-white text-[#0B1220] shadow-xs'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>OCR</span>
                </button>
              </div>

              {scanMode === 'scene' ? (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  data-testid="offline-max-objects-link"
                  title="Đổi số từ tối đa mỗi lần chụp trong Cài đặt"
                  className="min-h-[34px] px-3 rounded-2xl bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-[12.5px] font-medium text-white/95 inline-flex items-center gap-1.5 tabular-nums cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
                  <span>Tối đa {maxSceneLabels} từ</span>
                </button>
              ) : (
                <span className="text-[12.5px] font-medium text-white/90">
                  {scanMode === 'ocr' ? 'Quét chữ & tra IPA' : 'Nhận diện 1 vật'}
                </span>
              )}
            </div>

            {/* Full-Bleed Optical Capture Frame filling the entire camera screen */}
            <div
              aria-hidden="true"
              className="absolute inset-3 sm:inset-5 lg:inset-6 rounded-[26px] border border-white/25 pointer-events-none z-10"
            >
              <span className="absolute -top-px -left-px w-11 h-11 sm:w-14 sm:h-14 border-t-[3.5px] border-l-[3.5px] border-white/95 rounded-tl-[26px]" />
              <span className="absolute -top-px -right-px w-11 h-11 sm:w-14 sm:h-14 border-t-[3.5px] border-r-[3.5px] border-white/95 rounded-tr-[26px]" />
              <span className="absolute -bottom-px -left-px w-11 h-11 sm:w-14 sm:h-14 border-b-[3.5px] border-l-[3.5px] border-white/95 rounded-bl-[26px]" />
              <span className="absolute -bottom-px -right-px w-11 h-11 sm:w-14 sm:h-14 border-b-[3.5px] border-r-[3.5px] border-white/95 rounded-br-[26px]" />
              <div className="animate-scan-sweep absolute inset-x-8 top-1/2 -translate-y-1/2 h-0.5 rounded-full bg-gradient-to-r from-transparent via-[#38BDF8]/80 to-transparent" />
            </div>

            {/* Living Articulated Lumi wandering freely across the whole frame — tap anywhere to call! */}
            <LumiCameraOverlay
              state="offline"
              scanMode={scanMode}
              huntMeaningVi={huntTarget?.meaningVi}
              deckCount={cards.length}
              maxSceneObjects={maxSceneLabels}
              roam="wide"
              moveTarget={lumiTarget}
            />

            {/* Bottom Controls Seated Cleanly Inside the Frame */}
            <div className="relative z-10 px-7 sm:px-9 lg:px-10 pb-7 sm:pb-8 pt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1 max-w-lg">
                <h2 className="font-[family-name:var(--font-display)] text-[22px] sm:text-[28px] font-bold leading-[1.12] tracking-[-0.03em] text-white [text-wrap:balance]">
                  Chụp đồ vật, tương tác ngay cùng Lumi.
                </h2>
                <p className="text-[13.5px] sm:text-[14.5px] text-white/85">
                  Chụp xong giữ nguyên ảnh gốc để kiểm tra — vào Bộ sưu tập &amp; Ôn lại sẽ hiện hình hoạt họa cực vui giúp nhớ lâu.
                </p>
                {showPermissionHelp && (
                  <p className="text-[13px] text-white/92 bg-black/60 backdrop-blur-md border border-white/15 p-3 rounded-2xl max-w-md mt-2">
                    Vào Cài đặt trình duyệt → Quyền riêng tư → Camera để cấp quyền, sau đó bấm Mở camera.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleOpenGallery}
                  className="min-h-[46px] px-5 sm:px-6 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-2 shadow-lg shadow-[#2563EB]/30 cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap"
                >
                  <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Chọn ảnh để quét</span>
                </button>

                <button
                  type="button"
                  onClick={handleRetryCamera}
                  className="min-h-[46px] px-4 sm:px-5 rounded-full bg-white/18 hover:bg-white/28 backdrop-blur-md border border-white/25 text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Mở camera</span>
                </button>

                {phase === 'camera-denied' && (
                  <button
                    type="button"
                    onClick={() => setShowPermissionHelp((prev) => !prev)}
                    className="min-h-[46px] px-3.5 rounded-full bg-black/40 hover:bg-black/55 backdrop-blur-md border border-white/15 text-white/90 text-[13.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Hướng dẫn</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STANDARDIZED BELOW-FRAME WORKSPACE — Clean, Consistent Card System */}
      {(phase === 'camera-loading' ||
        phase === 'camera-ready' ||
        phase === 'camera-denied' ||
        phase === 'camera-unavailable') && (
        <div className="space-y-4">
          {/* Quick Status Header Bar */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
            <div className="flex items-center gap-2 text-[14px] text-[#475569] dark:text-[#94A3B8] tabular-nums min-w-0">
              <span className="font-bold text-[#0B1220] dark:text-[#F4F7FB] whitespace-nowrap">
                Quét thử nhanh
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline truncate">{cards.length} từ đã lưu</span>
            </div>

            {onOpenVideoEjoy && (
              <button
                type="button"
                onClick={onOpenVideoEjoy}
                className="text-[13.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Xem Hualo Video</span>
              </button>
            )}
          </div>

          {/* Section 1: Standardized 3-Column Sample Cards (matches Recent Cards anatomy) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {SAMPLE_REAL_PHOTOS.map((sample) => (
              <button
                key={sample.url}
                type="button"
                onClick={() => void handleTrySamplePhoto(sample.url, sample.mode)}
                className="group studio-card rounded-2xl overflow-hidden text-left hover:border-[#2563EB]/60 dark:hover:border-[#60A5FA]/60 cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col"
              >
                <div className="w-full aspect-[16/9] bg-[#E2E8F0] dark:bg-[#0F172A] overflow-hidden">
                  <img
                    src={sample.url}
                    alt={sample.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
                  />
                </div>
                <div className="p-3 space-y-0.5">
                  <p className="font-[family-name:var(--font-display)] text-[15px] font-bold text-[#0B1220] dark:text-[#F4F7FB] truncate">
                    {sample.label}
                  </p>
                  <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8] truncate">
                    {sample.subtitle}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Section 2: Balanced 3-Column Horizontal Recent Captures with Instant Audio */}
      {recentCameraCards.length > 0 && (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
            <h2 className="font-[family-name:var(--font-display)] text-[16px] font-bold text-[#0B1220] dark:text-[#F4F7FB]">
              Từ bạn vừa chụp
            </h2>
            <span className="text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {recentCameraCards.length} từ
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentCameraCards.slice(0, 6).map((card) => (
              <div
                key={card.id}
                className="studio-card rounded-2xl p-2.5 flex items-center gap-3 hover:border-[#2563EB]/60 dark:hover:border-[#60A5FA]/60 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenRecentCard(card.id)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="w-16 h-16 rounded-xl bg-[#F1F5F9] dark:bg-[#0F172A] overflow-hidden shrink-0">
                    {card.imageUrl ? (
                      <img
                        src={card.imageUrl}
                        alt={card.word}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-[family-name:var(--font-display)] text-[16px] font-bold text-[#2563EB] dark:text-[#60A5FA] uppercase">
                        {card.word.slice(0, 2)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-[family-name:var(--font-display)] text-[16px] font-bold text-[#0B1220] dark:text-[#F4F7FB] truncate">
                        {card.word}
                      </span>
                      <span className="font-mono text-[12px] text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap">
                        {card.phonetic || getWordIpa(card.word)}
                      </span>
                    </div>
                    <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate">
                      {card.meaningVi}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglishWord(
                      card.word,
                      defaultSpeechSpeed === 'slow' ? 0.72 : 0.96,
                      { onError: onNoVoice },
                    )
                  }
                  aria-label={`Nghe phát âm từ ${card.word}`}
                  className="w-9 h-9 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
