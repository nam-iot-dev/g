import {
  ArrowLeft,
  BookMarked,
  Check,
  CheckCircle2,
  Languages,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { IdentifiedCandidate, SpeechSpeed, VocabCard } from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { getWordIpa } from '../utils/ipaLookup';
import { playCorrectSfx, playTapSfx } from '../utils/sfx';
import { speakEnglishWord, stopSpeaking } from '../utils/speech';

export interface CaptureChatContext {
  mode: 'object' | 'scene' | 'ocr';
  imageUrl?: string | null;
  objectWord: string;
  meaningVi?: string;
  exampleEn?: string;
  sceneStoryEn?: string;
  sceneObjects?: string[];
  ocrText?: string;
  wordbookId?: string;
}

interface CaptureChatUsefulPhrase {
  phrase: string;
  ipa: string;
  meaningVi: string;
}

interface CaptureChatTurn {
  id: string;
  sender: 'ai' | 'user';
  textEn: string;
  textVi?: string;
  correctionVi?: string;
  naturalAlternative?: string;
  usefulPhrase?: CaptureChatUsefulPhrase | null;
}

export interface InitialGreetingSeed {
  textEn: string;
  textVi?: string;
  suggestedReplies?: string[];
}

interface CaptureConversationPanelProps {
  context: CaptureChatContext;
  cards: VocabCard[];
  defaultSpeechSpeed: SpeechSpeed;
  embedded?: boolean;
  closeLabel?: string;
  hideCloseButton?: boolean;
  initialGreeting?: InitialGreetingSeed;
  autoSpeakTrigger?: 'mount' | 'scroll';
  onSavePhraseToDeck: (candidate: IdentifiedCandidate) => void;
  onRecordSpeakingPractice: () => void;
  onNoVoice: () => void;
  onClose: () => void;
}

const LUMI_LIGHT_ART = '/src/assets/images/lumi_companion_light_1797778666238.jpg';
const LUMI_DARK_ART = '/src/assets/images/lumi_companion_dark_1797778664709.jpg';

export function CaptureConversationPanel({
  context,
  cards,
  defaultSpeechSpeed,
  embedded = false,
  closeLabel = 'Xem kết quả',
  hideCloseButton = false,
  initialGreeting,
  autoSpeakTrigger = 'mount',
  onSavePhraseToDeck,
  onRecordSpeakingPractice,
  onNoVoice,
  onClose,
}: CaptureConversationPanelProps) {
  const [turns, setTurns] = useState<CaptureChatTurn[]>([]);
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>([]);
  const [inputText, setInputText] = useState('');
  const [starting, setStarting] = useState(!initialGreeting?.textEn);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showViMap, setShowViMap] = useState<Record<string, boolean>>({});
  const [isListening, setIsListening] = useState(false);
  const [mascotImgFailed, setMascotImgFailed] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [hasSpokenGreeting, setHasSpokenGreeting] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recRef = useRef<any>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const autoSpeakRef = useRef(autoSpeak);
  autoSpeakRef.current = autoSpeak;
  const speechRate = defaultSpeechSpeed === 'slow' ? 0.72 : 0.95;
  const speechRateRef = useRef(speechRate);
  speechRateRef.current = speechRate;
  const contextRef = useRef(context);
  contextRef.current = context;
  const initialGreetingRef = useRef(initialGreeting);
  initialGreetingRef.current = initialGreeting;
  const spokenGreetingKeyRef = useRef<string | null>(null);

  const contextKey = JSON.stringify([
    context.mode,
    context.objectWord,
    context.meaningVi || '',
    context.exampleEn || '',
    context.sceneStoryEn || '',
    (context.sceneObjects || []).join('|'),
    context.ocrText || '',
  ]);

  const startConversation = useCallback(
    async (signal?: AbortSignal) => {
      const ctx = contextRef.current;
      setStarting(true);
      setErrorMsg(null);
      setTurns([]);
      setSuggestedReplies([]);

      try {
        const res = await fetch('/api/object-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            mode: ctx.mode,
            action: 'start',
            objectWord: ctx.objectWord,
            meaningVi: ctx.meaningVi || '',
            exampleEn: ctx.exampleEn || '',
            sceneStoryEn: ctx.sceneStoryEn || '',
            sceneObjects: ctx.sceneObjects || [],
            ocrText: ctx.ocrText || '',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (signal?.aborted) return;

        if (!res.ok || !data?.replyEn) {
          setErrorMsg(
            typeof data?.message === 'string' && data.message
              ? data.message
              : 'Lumi chưa khởi tạo được hội thoại lúc này. Bạn hãy thử lại nhé.',
          );
          setStarting(false);
          return;
        }

        const firstTurn: CaptureChatTurn = {
          id: `lumi-start-${Date.now()}`,
          sender: 'ai',
          textEn: String(data.replyEn).trim(),
          textVi: String(data.replyVi || '').trim(),
          usefulPhrase:
            data.usefulPhrase && data.usefulPhrase.phrase
              ? {
                  phrase: String(data.usefulPhrase.phrase).trim(),
                  ipa: String(data.usefulPhrase.ipa || '').trim(),
                  meaningVi: String(data.usefulPhrase.meaningVi || '').trim(),
                }
              : null,
        };
        setTurns([firstTurn]);
        setSuggestedReplies(
          Array.isArray(data.suggestedReplies)
            ? data.suggestedReplies.filter((s: unknown): s is string => typeof s === 'string')
            : [],
        );
        if (autoSpeakRef.current && autoSpeakTrigger === 'mount') {
          speakEnglishWord(firstTurn.textEn, speechRateRef.current, { onError: () => undefined });
          setHasSpokenGreeting(true);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMsg('Mất kết nối mạng khi gọi Lumi. Vui lòng thử lại.');
      } finally {
        if (!signal?.aborted) {
          setStarting(false);
        }
      }
    },
    [autoSpeakTrigger],
  );

  useEffect(() => {
    const seed = initialGreetingRef.current;
    spokenGreetingKeyRef.current = null;
    setHasSpokenGreeting(false);

    if (seed && seed.textEn.trim()) {
      const firstId = `lumi-seed-${contextKey.length}-${Date.now()}`;
      const firstTurn: CaptureChatTurn = {
        id: firstId,
        sender: 'ai',
        textEn: seed.textEn.trim(),
        textVi: seed.textVi?.trim() || '',
        usefulPhrase: null,
      };
      setTurns([firstTurn]);
      setSuggestedReplies(
        Array.isArray(seed.suggestedReplies)
          ? seed.suggestedReplies.filter((s) => typeof s === 'string' && s.trim())
          : [],
      );
      setShowViMap({ [firstId]: true });
      setErrorMsg(null);
      setStarting(false);
      if (autoSpeakRef.current && autoSpeakTrigger === 'mount') {
        spokenGreetingKeyRef.current = contextKey;
        setHasSpokenGreeting(true);
        speakEnglishWord(firstTurn.textEn, speechRateRef.current, { onError: () => undefined });
      }
      return () => {
        stopSpeaking();
        try {
          recRef.current?.stop();
        } catch {
          // Ignore stop cleanup error
        }
      };
    }

    const controller = new AbortController();
    void startConversation(controller.signal);
    return () => {
      controller.abort();
      stopSpeaking();
      try {
        recRef.current?.stop();
      } catch {
        // Ignore stop cleanup error
      }
    };
  }, [autoSpeakTrigger, contextKey, startConversation]);

  // Auto-read opening question when user scrolls down into view
  useEffect(() => {
    if (autoSpeakTrigger !== 'scroll' || !autoSpeak) return;
    if (turns.length === 0 || turns[0].sender !== 'ai') return;
    if (spokenGreetingKeyRef.current === contextKey) return;
    const node = panelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const firstText = turns[0].textEn;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          if (spokenGreetingKeyRef.current !== contextKey) {
            spokenGreetingKeyRef.current = contextKey;
            setHasSpokenGreeting(true);
            speakEnglishWord(firstText, speechRateRef.current, { onError: () => undefined });
          }
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(node);

    return () => observer.disconnect();
  }, [autoSpeak, autoSpeakTrigger, contextKey, turns]);

  useEffect(() => {
    if (turns.length > 1 || sending) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [turns.length, sending]);

  const handleSavePhrase = (phrase: string, meaningVi: string, ipa?: string) => {
    const cleanPhrase = phrase.trim();
    if (!cleanPhrase) return;
    playCorrectSfx();
    onSavePhraseToDeck({
      lang: 'en',
      word: cleanPhrase.slice(0, 100),
      phonetic: ipa?.trim() || getWordIpa(cleanPhrase.split(' ')[0] || ''),
      partOfSpeech: 'giao tiếp từ ảnh',
      meaningVi: meaningVi.trim() || `Cụm từ liên quan đến ${context.objectWord}`,
      exampleEn: cleanPhrase,
      exampleVi: meaningVi.trim(),
      imageUrl: context.imageUrl || '',
      confidence: 1,
      originalWord: cleanPhrase,
      originalMeaningVi: meaningVi.trim(),
      wordbookId: context.wordbookId || 'wb-camera',
      sourceType: 'camera',
      sourceTitle: `Trò chuyện với Lumi: ${context.objectWord}`,
    });
  };

  const handleSend = async (rawOverride?: string) => {
    const clean = (rawOverride ?? inputText).trim();
    if (!clean || sending || starting) return;

    playTapSfx();
    setInputText('');
    setErrorMsg(null);

    const userTurnId = `user-${Date.now()}`;
    const userTurn: CaptureChatTurn = {
      id: userTurnId,
      sender: 'user',
      textEn: clean,
    };

    const historyPayload = turns.map((t) => ({ sender: t.sender, textEn: t.textEn }));
    setTurns((prev) => [...prev, userTurn]);
    setSending(true);

    try {
      const res = await fetch('/api/object-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: context.mode,
          action: 'reply',
          objectWord: context.objectWord,
          meaningVi: context.meaningVi || '',
          exampleEn: context.exampleEn || '',
          sceneStoryEn: context.sceneStoryEn || '',
          sceneObjects: context.sceneObjects || [],
          ocrText: context.ocrText || '',
          history: historyPayload,
          learnerMessage: clean,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.replyEn) {
        setErrorMsg(
          typeof data?.message === 'string' && data.message
            ? data.message
            : 'Lumi đang bận xử lý. Bạn hãy gửi lại câu vừa rồi nhé.',
        );
        setSending(false);
        return;
      }

      const aiTurn: CaptureChatTurn = {
        id: `lumi-${Date.now()}`,
        sender: 'ai',
        textEn: String(data.replyEn).trim(),
        textVi: String(data.replyVi || '').trim(),
        usefulPhrase:
          data.usefulPhrase && data.usefulPhrase.phrase
            ? {
                phrase: String(data.usefulPhrase.phrase).trim(),
                ipa: String(data.usefulPhrase.ipa || '').trim(),
                meaningVi: String(data.usefulPhrase.meaningVi || '').trim(),
              }
            : null,
      };

      setTurns((prev) =>
        prev
          .map((t) =>
            t.id === userTurnId
              ? {
                  ...t,
                  correctionVi: String(data.correctionVi || '').trim(),
                  naturalAlternative: String(data.naturalAlternative || '').trim(),
                }
              : t,
          )
          .concat(aiTurn),
      );

      if (Array.isArray(data.suggestedReplies)) {
        setSuggestedReplies(
          data.suggestedReplies.filter((s: unknown): s is string => typeof s === 'string'),
        );
      }

      onRecordSpeakingPractice();
      if (autoSpeakRef.current) {
        speakEnglishWord(aiTurn.textEn, speechRate, { onError: () => undefined });
      }
    } catch {
      setErrorMsg('Mất kết nối mạng khi gửi câu trả lời.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore stop error
      }
      setIsListening(false);
      return;
    }

    const SpeechRecCtor =
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

    if (!SpeechRecCtor) {
      setErrorMsg('Trình duyệt chưa hỗ trợ thu âm trực tiếp. Hãy gõ câu trả lời bên dưới.');
      return;
    }

    setErrorMsg(null);
    stopSpeaking();
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rec = new (SpeechRecCtor as any)();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev: { results: { 0: { 0: { transcript: string } } } }) => {
        const transcript = ev.results?.[0]?.[0]?.transcript ?? '';
        if (transcript) {
          setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => {
        setErrorMsg('Không nhận được giọng nói rõ ràng. Thử nói gần micro hoặc gõ câu trả lời.');
        setIsListening(false);
      };
      rec.onend = () => setIsListening(false);
      recRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  return (
    <div
      ref={panelRef}
      data-testid="live-dialogue-panel"
      className={`${
        embedded ? 'w-full' : 'max-w-2xl w-full mx-auto'
      } studio-card rounded-3xl overflow-hidden flex flex-col shadow-sm`}
    >
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#6366F1] shrink-0"
      />

      {/* Studio Conversation Header with Lumi & Captured Photo Thumbnail */}
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex items-center -space-x-2 shrink-0">
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#F7F7F5] dark:bg-[#0F172A] flex items-center justify-center">
              {!mascotImgFailed ? (
                <>
                  <img
                    src={LUMI_LIGHT_ART}
                    alt="Linh vật Lumi"
                    referrerPolicy="no-referrer"
                    onError={() => setMascotImgFailed(true)}
                    className="w-full h-full object-contain scale-105 dark:hidden"
                  />
                  <img
                    src={LUMI_DARK_ART}
                    alt="Linh vật Lumi"
                    referrerPolicy="no-referrer"
                    onError={() => setMascotImgFailed(true)}
                    className="w-full h-full object-contain scale-105 hidden dark:block"
                  />
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#2563EB] text-white font-display-serif font-bold text-[15px]">
                  L
                </div>
              )}
            </div>
            {context.imageUrl && (
              <div className="w-9 h-9 rounded-xl overflow-hidden ring-2 ring-[#F8FAFC] dark:ring-[#0F172A] bg-[#F1F5F9] dark:bg-[#1E293B]">
                <img
                  src={context.imageUrl}
                  alt={context.objectWord}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 pr-1">
            <h2 className="font-display-serif text-[16.5px] sm:text-[17.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate leading-tight">
              Hội thoại cùng Lumi
            </h2>
            <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8] truncate">
              {autoSpeakTrigger === 'scroll' && hasSpokenGreeting ? (
                <span className="font-semibold text-[#059669] dark:text-[#34D399]">
                  Đã đọc sẵn câu hỏi · Trả lời ngay bên dưới
                </span>
              ) : (
                <>
                  <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">{context.objectWord}</span>
                  {context.meaningVi ? (
                    <span className="hidden sm:inline"> · {context.meaningVi}</span>
                  ) : null}
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) stopSpeaking();
            }}
            aria-pressed={autoSpeak}
            aria-label={autoSpeak ? 'Tắt tự đọc giọng Lumi' : 'Bật tự đọc giọng Lumi'}
            title={autoSpeak ? 'Tắt tự đọc giọng Lumi' : 'Bật tự đọc giọng Lumi'}
            className={`min-h-[36px] min-w-[36px] rounded-xl border text-[13px] font-semibold inline-flex items-center justify-center cursor-pointer transition-colors ${
              autoSpeak
                ? 'border-[#2563EB]/30 bg-[#2563EB]/10 dark:bg-[#60A5FA]/15 text-[#2563EB] dark:text-[#60A5FA]'
                : 'border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            disabled={starting || sending}
            onClick={() => void startConversation()}
            aria-label="Hỏi lại từ đầu"
            title="Bắt đầu lượt hỏi mới"
            className="min-h-[36px] min-w-[36px] px-2 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] text-[#0F172A] dark:text-[#F1F5F9] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span className={embedded ? 'hidden' : 'hidden sm:inline'}>Hỏi lại</span>
          </button>
          {!hideCloseButton && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onClose();
              }}
              aria-label={closeLabel}
              className="min-h-[36px] px-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9] text-[12.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className={embedded ? 'hidden sm:inline' : ''}>{closeLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Dialogue Thread */}
      <div
        className={`p-4 space-y-4 ${
          embedded ? 'max-h-[480px] min-h-[290px]' : 'max-h-[440px] min-h-[260px]'
        } overflow-y-auto bg-[#FFFFFF] dark:bg-[#111827]`}
      >
        {starting && (
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0 bg-[#F7F7F5] dark:bg-[#0F172A] flex items-center justify-center">
              {!mascotImgFailed ? (
                <>
                  <img
                    src={LUMI_LIGHT_ART}
                    alt="Lumi"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain scale-105 dark:hidden"
                  />
                  <img
                    src={LUMI_DARK_ART}
                    alt="Lumi"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain scale-105 hidden dark:block"
                  />
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#2563EB] text-white font-bold text-[14px]">
                  L
                </div>
              )}
            </div>
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#1E293B] px-4 py-3 text-[15px] text-[#64748B] dark:text-[#94A3B8] inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" aria-hidden="true" />
              <span>Lumi đang xem ảnh và chuẩn bị câu mở đầu...</span>
            </div>
          </div>
        )}

        {turns.map((turn) => {
          const isAi = turn.sender === 'ai';
          const showVi = Boolean(showViMap[turn.id]);
          const phraseSaved = turn.usefulPhrase
            ? isCardInDeck(cards, turn.usefulPhrase.phrase, 'en')
            : false;
          const altSaved = turn.naturalAlternative
            ? isCardInDeck(cards, turn.naturalAlternative, 'en')
            : false;

          return (
            <div
              key={turn.id}
              className={`flex flex-col ${isAi ? 'items-start' : 'items-end'} space-y-2`}
            >
              <div className={`flex items-end gap-2.5 max-w-[94%] sm:max-w-[88%] ${isAi ? 'flex-row' : 'flex-row-reverse'}`}>
                {isAi && (
                  <div className="w-8 h-8 rounded-xl overflow-hidden shrink-0 bg-[#F7F7F5] dark:bg-[#0F172A] flex items-center justify-center">
                    {!mascotImgFailed ? (
                      <>
                        <img
                          src={LUMI_LIGHT_ART}
                          alt="Lumi"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain scale-105 dark:hidden"
                        />
                        <img
                          src={LUMI_DARK_ART}
                          alt="Lumi"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain scale-105 hidden dark:block"
                        />
                      </>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#2563EB] text-white font-bold text-[13px]">
                        L
                      </div>
                    )}
                  </div>
                )}

                <div
                  className={`rounded-2xl px-4 py-3 space-y-2 ${
                    isAi
                      ? 'rounded-bl-sm bg-[#F1F5F9]/90 dark:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9]'
                      : 'rounded-br-sm bg-[#2563EB] text-white shadow-sm'
                  }`}
                >
                  <p className="text-[15.5px] leading-relaxed font-medium">{turn.textEn}</p>

                  {isAi && showVi && turn.textVi && (
                    <p className="text-[13.5px] text-[#475569] dark:text-[#CBD5E1] border-t border-[#0F172A]/8 dark:border-white/10 pt-2">
                      {turn.textVi}
                    </p>
                  )}

                  {isAi && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          speakEnglishWord(turn.textEn, speechRate, { onError: onNoVoice })
                        }
                        className="min-h-[36px] px-3 py-1 rounded-xl bg-[#FFFFFF] dark:bg-[#0F172A] hover:text-[#1D4ED8] text-[#2563EB] dark:text-[#60A5FA] text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Nghe</span>
                      </button>

                      {turn.textVi && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowViMap((prev) => ({ ...prev, [turn.id]: !prev[turn.id] }))
                          }
                          className="min-h-[36px] px-3 py-1 rounded-xl bg-[#FFFFFF] dark:bg-[#0F172A] text-[#475569] dark:text-[#CBD5E1] text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                        >
                          <Languages className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{showVi ? 'Ẩn dịch' : 'Dịch Việt'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Useful Collocation / Phrase to Save Directly */}
              {isAi && turn.usefulPhrase && turn.usefulPhrase.phrase && (
                <div className="ml-0 sm:ml-10 max-w-full sm:max-w-[86%] rounded-2xl border border-[#2563EB]/20 bg-[#EFF6FF]/75 dark:bg-[#0F172A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        {turn.usefulPhrase.phrase}
                      </span>
                      {turn.usefulPhrase.ipa && (
                        <span className="font-mono text-[12px] font-normal text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap">
                          {turn.usefulPhrase.ipa}
                        </span>
                      )}
                    </div>
                    {turn.usefulPhrase.meaningVi && (
                      <p className="text-[12.5px] text-[#475569] dark:text-[#94A3B8] mt-0.5">
                        {turn.usefulPhrase.meaningVi}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        speakEnglishWord(turn.usefulPhrase!.phrase, speechRate, {
                          onError: onNoVoice,
                        })
                      }
                      aria-label={`Nghe cụm ${turn.usefulPhrase.phrase}`}
                      className="min-w-[36px] min-h-[36px] rounded-xl bg-[#FFFFFF] dark:bg-[#111827] border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={phraseSaved}
                      onClick={() =>
                        handleSavePhrase(
                          turn.usefulPhrase!.phrase,
                          turn.usefulPhrase!.meaningVi,
                          turn.usefulPhrase!.ipa,
                        )
                      }
                      className={`min-h-[36px] px-3 rounded-xl text-[12.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                        phraseSaved
                          ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                          : 'duo-btn-blue cursor-pointer'
                      }`}
                    >
                      {phraseSaved ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Đã lưu</span>
                        </>
                      ) : (
                        <>
                          <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Lưu cụm</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Inline Coach Feedback for Learner Message */}
              {!isAi && (turn.correctionVi || turn.naturalAlternative) && (
                <div className="max-w-[94%] sm:max-w-[86%] rounded-2xl border border-[#059669]/25 bg-[#ECFDF5]/80 dark:bg-[#059669]/15 p-3 space-y-1.5 text-left">
                  {turn.correctionVi && (
                    <p className="text-[13.5px] text-[#0F172A] dark:text-[#F1F5F9] flex items-start gap-2">
                      <CheckCircle2
                        className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{turn.correctionVi}</span>
                    </p>
                  )}
                  {turn.naturalAlternative && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#059669]/15">
                      <p className="text-[13.5px] text-[#475569] dark:text-[#D1D5DB] flex-1 min-w-[150px]">
                        Tự nhiên hơn:{' '}
                        <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {turn.naturalAlternative}
                        </span>
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            speakEnglishWord(turn.naturalAlternative!, speechRate, {
                              onError: onNoVoice,
                            })
                          }
                          aria-label="Nghe câu tự nhiên hơn"
                          className="min-w-[34px] min-h-[34px] rounded-xl bg-white/80 dark:bg-[#0F172A] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={altSaved}
                          onClick={() =>
                            handleSavePhrase(
                              turn.naturalAlternative!,
                              turn.correctionVi || 'Cách diễn đạt tự nhiên',
                            )
                          }
                          className={`min-h-[34px] px-3 rounded-xl text-[12.5px] font-bold inline-flex items-center gap-1 whitespace-nowrap ${
                            altSaved
                              ? 'bg-[#059669]/15 text-[#059669] dark:text-[#34D399] cursor-default'
                              : 'duo-btn-blue cursor-pointer'
                          }`}
                        >
                          {altSaved ? (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Đã lưu</span>
                            </>
                          ) : (
                            <>
                              <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Lưu câu</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" aria-hidden="true" />
            <span>Lumi đang phản hồi...</span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Quick Suggested Replies */}
      {suggestedReplies.length > 0 && !starting && (
        <div className="px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-1.5">
          <p className="text-[12.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            Gợi ý trả lời nhanh (chạm để gửi ngay)
          </p>
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap">
            {suggestedReplies.map((rep) => (
              <button
                key={rep}
                type="button"
                disabled={sending}
                onClick={() => void handleSend(rep)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] text-left text-[13.5px] font-medium text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap sm:whitespace-normal shrink-0 sm:shrink cursor-pointer disabled:opacity-50 transition-colors"
              >
                {rep}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Voice + Text Composer */}
      <div className="p-3.5 border-t border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] space-y-2">
        {errorMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13.5px] text-[#E11D48] dark:text-[#FB7185]">
            <span>{errorMsg}</span>
            {turns.length === 0 && !starting && (
              <button
                type="button"
                onClick={() => void startConversation()}
                className="font-semibold underline cursor-pointer"
              >
                Thử lại ngay
              </button>
            )}
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMic}
            aria-pressed={isListening}
            aria-label={isListening ? 'Dừng thu âm' : 'Nói tiếng Anh qua micro'}
            className={`min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center shrink-0 cursor-pointer transition-all ${
              isListening
                ? 'bg-[#E11D48] text-white ring-4 ring-[#E11D48]/25'
                : 'duo-btn-surface text-[#0F172A] dark:text-[#F1F5F9]'
            }`}
          >
            {isListening ? (
              <MicOff className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Mic className="w-5 h-5" aria-hidden="true" />
            )}
          </button>

          <label htmlFor="capture-object-chat-input" className="sr-only">
            Nhập câu tiếng Anh trò chuyện với Lumi
          </label>
          <input
            id="capture-object-chat-input"
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder={
              isListening
                ? 'Đang nghe giọng tiếng Anh...'
                : 'Trả lời Lumi hoặc nhấn micro...'
            }
            className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-2xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
          />

          <button
            type="button"
            disabled={!inputText.trim() || sending || starting}
            onClick={() => void handleSend()}
            aria-label="Gửi câu trả lời"
            className={`min-w-[44px] min-h-[44px] px-4 rounded-2xl font-bold inline-flex items-center gap-1.5 shrink-0 transition-all ${
              !inputText.trim() || sending || starting
                ? 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#94A3B8] cursor-not-allowed'
                : 'duo-btn-blue cursor-pointer'
            }`}
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Gửi</span>
          </button>
        </div>
      </div>
    </div>
  );
}
