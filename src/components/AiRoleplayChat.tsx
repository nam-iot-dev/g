import {
  Award,
  BookMarked,
  Check,
  CheckCircle2,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { ROLEPLAY_SCENARIOS } from '../data/learningPathData';
import type {
  CefrLevel,
  IdentifiedCandidate,
  RoleplayScenario,
  RoleplaySummaryResult,
  RoleplayTurn,
  SpeechSpeed,
  VocabCard,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { getWordIpa } from '../utils/ipaLookup';
import { playCelebrateSfx, playCorrectSfx, playTapSfx } from '../utils/sfx';
import { speakEnglishWord, stopSpeaking } from '../utils/speech';

interface AiRoleplayChatProps {
  cards: VocabCard[];
  defaultSpeechSpeed: SpeechSpeed;
  onSaveVocabToDeck?: (candidate: IdentifiedCandidate) => void;
  onRecordSpeakingPractice: () => void;
  onNoVoice: () => void;
}

const CUSTOM_SCENARIO_PRESETS = [
  'Phỏng vấn xin việc tiếng Anh',
  'Trả hàng / Đổi size tại cửa hàng',
  'Trao đổi tiến độ dự án với sếp',
  'Khám bệnh tại phòng khám quốc tế',
];

export function AiRoleplayChat({
  cards,
  defaultSpeechSpeed,
  onSaveVocabToDeck,
  onRecordSpeakingPractice,
  onNoVoice,
}: AiRoleplayChatProps) {
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(ROLEPLAY_SCENARIOS[0].id);
  const [customScenario, setCustomScenario] = useState<RoleplayScenario | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTopicInput, setCustomTopicInput] = useState('');
  const [customLevel, setCustomLevel] = useState<CefrLevel>('B1');

  const [turns, setTurns] = useState<RoleplayTurn[]>(() => [
    {
      id: 'init-0',
      sender: 'ai',
      textEn: ROLEPLAY_SCENARIOS[0].openingEn,
      textVi: ROLEPLAY_SCENARIOS[0].openingVi,
    },
  ]);
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>(
    ROLEPLAY_SCENARIOS[0].suggestedReplies,
  );
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showViMap, setShowViMap] = useState<Record<string, boolean>>({});
  const [isListening, setIsListening] = useState(false);

  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryResult, setSummaryResult] = useState<RoleplaySummaryResult | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recRef = useRef<any>(null);
  const speechRate = defaultSpeechSpeed === 'slow' ? 0.75 : 0.95;

  const scenario: RoleplayScenario = useMemo(() => {
    if (selectedScenarioId === 'rp-custom' && customScenario) {
      return customScenario;
    }
    const found =
      ROLEPLAY_SCENARIOS.find((s) => s.id === selectedScenarioId) ?? ROLEPLAY_SCENARIOS[0];
    if (found.id === 'rp-objects' && cards.length > 0) {
      const userWords = cards
        .slice(0, 6)
        .map((c) => c.word)
        .filter(Boolean);
      return {
        ...found,
        targetVocab: Array.from(new Set([...userWords, ...found.targetVocab])).slice(0, 8),
      };
    }
    return found;
  }, [selectedScenarioId, customScenario, cards]);

  const handleSelectScenario = (nextId: string) => {
    stopSpeaking();
    const sc = ROLEPLAY_SCENARIOS.find((s) => s.id === nextId) ?? ROLEPLAY_SCENARIOS[0];
    setSelectedScenarioId(sc.id);
    setTurns([
      {
        id: `init-${Date.now()}`,
        sender: 'ai',
        textEn: sc.openingEn,
        textVi: sc.openingVi,
      },
    ]);
    setSuggestedReplies(sc.suggestedReplies);
    setInputText('');
    setErrorMsg(null);
    setShowViMap({});
    setSummaryResult(null);
  };

  const handleStartCustomScenario = (topicOverride?: string) => {
    const clean = (topicOverride ?? customTopicInput).trim();
    if (clean.length < 3) return;
    stopSpeaking();
    playTapSfx();

    const userWords = cards.slice(0, 4).map((c) => c.word);
    const created: RoleplayScenario = {
      id: 'rp-custom',
      titleVi: clean,
      subtitleVi: `Tình huống tự tạo · Trình độ ${customLevel}`,
      level: customLevel,
      aiRoleName: 'Jordan',
      openingEn: `Hi there! Let's practice "${clean}". How would you like to start?`,
      openingVi: `Xin chào! Hãy cùng thực hành tình huống "${clean}". Bạn muốn mở đầu thế nào?`,
      suggestedReplies: [
        'Hi Jordan, I am ready to start now.',
        'Could you walk me through the details first?',
      ],
      targetVocab: userWords.length > 0 ? userWords : ['definitely', 'appreciate', 'clarify'],
    };

    setCustomScenario(created);
    setSelectedScenarioId('rp-custom');
    setTurns([
      {
        id: `init-custom-${Date.now()}`,
        sender: 'ai',
        textEn: created.openingEn,
        textVi: created.openingVi,
      },
    ]);
    setSuggestedReplies(created.suggestedReplies);
    setShowCustomForm(false);
    setSummaryResult(null);
    setErrorMsg(null);
  };

  const handleSavePhrase = (phrase: string, meaningVi: string) => {
    if (!onSaveVocabToDeck || !phrase.trim()) return;
    playCorrectSfx();
    onSaveVocabToDeck({
      lang: 'en',
      word: phrase.trim().slice(0, 100),
      phonetic: getWordIpa(phrase.trim().split(' ')[0] || ''),
      partOfSpeech: 'mẫu câu giao tiếp',
      meaningVi: meaningVi.trim() || 'Mẫu câu tự nhiên từ hội thoại AI',
      exampleEn: phrase.trim(),
      exampleVi: meaningVi.trim(),
      imageUrl: '',
      confidence: 1,
      originalWord: phrase.trim(),
      originalMeaningVi: meaningVi.trim(),
      wordbookId: 'wb-office',
      sourceType: 'lesson',
      sourceTitle: `Hội thoại: ${scenario.titleVi}`,
    });
  };

  const handleSendMessage = async (rawText?: string) => {
    const clean = (rawText ?? inputText).trim();
    if (!clean || loading) return;

    setInputText('');
    setErrorMsg(null);

    const userTurnId = `user-${Date.now()}`;
    const nextUserTurn: RoleplayTurn = {
      id: userTurnId,
      sender: 'user',
      textEn: clean,
    };

    const updatedHistory = [...turns, nextUserTurn];
    setTurns(updatedHistory);
    setLoading(true);

    try {
      const res = await fetch('/api/roleplay-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: `${scenario.titleVi} (${scenario.subtitleVi})`,
          aiRoleName: scenario.aiRoleName,
          targetVocab: scenario.targetVocab,
          history: turns.map((t) => ({ sender: t.sender, textEn: t.textEn })),
          learnerMessage: clean,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.message || 'Gia sư AI tạm bận. Hãy thử gửi lại câu của bạn.');
        setLoading(false);
        return;
      }

      const aiTurn: RoleplayTurn = {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        textEn: data.replyEn || 'Great! Could you tell me more?',
        textVi: data.replyVi || '',
      };

      setTurns((prev) =>
        prev
          .map((t) =>
            t.id === userTurnId
              ? {
                  ...t,
                  correctionVi: data.correctionVi || '',
                  naturalAlternative: data.naturalAlternative || '',
                }
              : t,
          )
          .concat(aiTurn),
      );

      if (Array.isArray(data.suggestedReplies) && data.suggestedReplies.length > 0) {
        setSuggestedReplies(data.suggestedReplies);
      }

      onRecordSpeakingPractice();
      speakEnglishWord(aiTurn.textEn, speechRate, { onError: () => undefined });
    } catch {
      setErrorMsg('Mất kết nối mạng khi gửi hội thoại.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestSummary = async () => {
    if (summaryLoading) return;
    setSummaryLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/roleplay-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenarioTitle: scenario.titleVi,
          history: turns.map((t) => ({ sender: t.sender, textEn: t.textEn })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.message || 'Chưa tổng kết được hội thoại lúc này.');
      } else {
        setSummaryResult(data as RoleplaySummaryResult);
        playCelebrateSfx();
      }
    } catch {
      setErrorMsg('Mất kết nối mạng khi tổng kết hội thoại.');
    } finally {
      setSummaryLoading(false);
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
      setErrorMsg('Trình duyệt chưa hỗ trợ thu âm trực tiếp. Bạn có thể gõ câu trả lời bên dưới.');
      return;
    }

    setErrorMsg(null);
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
        setErrorMsg('Không nhận được giọng nói rõ ràng. Hãy thử lại hoặc gõ trực tiếp.');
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

  const userTurnsCount = turns.filter((t) => t.sender === 'user').length;

  return (
    <div className="space-y-4">
      {/* Scenario Selector + Custom Builder */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ROLEPLAY_SCENARIOS.map((sc) => {
            const active = sc.id === scenario.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleSelectScenario(sc.id)}
                className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#2563EB] bg-[#2563EB]/8 dark:bg-[#2563EB]/15'
                    : 'border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[16px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {sc.titleVi}
                  </p>
                  <span className="text-[13px] font-mono font-semibold text-[#2563EB] dark:text-[#60A5FA] shrink-0">
                    {sc.level}
                  </span>
                </div>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  {sc.subtitleVi}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowCustomForm((v) => !v)}
            aria-expanded={showCustomForm}
            className={`min-h-[42px] px-4 py-2 rounded-xl border text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              selectedScenarioId === 'rp-custom' || showCustomForm
                ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA]'
                : 'border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#2563EB]'
            }`}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tạo tình huống tùy ý của riêng bạn</span>
          </button>

          {selectedScenarioId === 'rp-custom' && customScenario && (
            <span className="text-[14px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              Đang dùng: {customScenario.titleVi} ({customScenario.level})
            </span>
          )}
        </div>

        {showCustomForm && (
          <div className="studio-card border-[#2563EB]/35 p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {CUSTOM_SCENARIO_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setCustomTopicInput(preset);
                    handleStartCustomScenario(preset);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] hover:border-[#2563EB] text-[13px] font-medium text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="custom-roleplay-topic" className="sr-only">
                Nhập chủ đề hội thoại tự do
              </label>
              <input
                id="custom-roleplay-topic"
                type="text"
                value={customTopicInput}
                onChange={(e) => setCustomTopicInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleStartCustomScenario();
                  }
                }}
                placeholder="Ví dụ: Thương lượng mức lương, Phỏng vấn Visa Mỹ, Check-in khách sạn..."
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[15px] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#2563EB]"
              />
              <select
                aria-label="Chọn trình độ hội thoại"
                value={customLevel}
                onChange={(e) => setCustomLevel(e.target.value as CefrLevel)}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[15px] text-[#0F172A] dark:text-[#F1F5F9] [color-scheme:light] dark:[color-scheme:dark]"
              >
                <option value="A2">Mức A2</option>
                <option value="B1">Mức B1</option>
                <option value="B2">Mức B2</option>
              </select>
              <button
                type="button"
                disabled={customTopicInput.trim().length < 3}
                onClick={() => handleStartCustomScenario()}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-45 text-white text-[15px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                Bắt đầu ngay
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Chat Stage */}
      <div className="studio-card overflow-hidden flex flex-col">
        <div className="px-4 py-3 border-b border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl overflow-hidden bg-[#F7F7F5] dark:bg-[#0F172A] flex items-center justify-center shrink-0">
              <img
                src="/src/assets/images/lumi_companion_light_1797778666238.jpg"
                alt="Linh vật Lumi"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain scale-105 dark:hidden"
              />
              <img
                src="/src/assets/images/lumi_companion_dark_1797778664709.jpg"
                alt="Linh vật Lumi"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain scale-105 hidden dark:block"
              />
            </span>
            <span className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Lumi · Vai {scenario.aiRoleName}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {userTurnsCount >= 1 && (
              <button
                type="button"
                disabled={summaryLoading}
                onClick={() => void handleRequestSummary()}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-[14px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                {summaryLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Award className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Kết thúc &amp; Chấm điểm</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                selectedScenarioId === 'rp-custom' && customScenario
                  ? handleStartCustomScenario(customScenario.titleVi)
                  : handleSelectScenario(scenario.id)
              }
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] text-[14px] font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Bắt đầu lại</span>
            </button>
          </div>
        </div>

        {/* Target Vocab Prompt */}
        <div className="px-4 py-2.5 border-b border-[var(--border-hairline)] flex flex-wrap items-center gap-2">
          <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
            Từ gợi ý dùng thử:
          </span>
          {scenario.targetVocab.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => speakEnglishWord(v, speechRate, { onError: () => undefined })}
              className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] hover:border-[#2563EB] text-[14px] font-semibold cursor-pointer transition-colors"
            >
              {v}
            </button>
          ))}
        </div>

        {/* Conversation Thread */}
        <div className="p-4 space-y-4 max-h-[420px] overflow-y-auto">
          {turns.map((turn) => {
            const isAi = turn.sender === 'ai';
            const showVi = Boolean(showViMap[turn.id]);
            const altSaved = turn.naturalAlternative
              ? isCardInDeck(cards, turn.naturalAlternative, 'en')
              : false;

            return (
              <div
                key={turn.id}
                className={`flex flex-col ${isAi ? 'items-start' : 'items-end'} space-y-1.5`}
              >
                <div className={`flex items-end gap-2 max-w-[92%] sm:max-w-[82%] ${isAi ? 'flex-row' : 'flex-row-reverse'}`}>
                  {isAi && (
                    <span className="w-8 h-8 rounded-xl overflow-hidden bg-[#F7F7F5] dark:bg-[#0F172A] flex items-center justify-center shrink-0">
                      <img
                        src="/src/assets/images/lumi_companion_light_1797778666238.jpg"
                        alt="Lumi"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain scale-105 dark:hidden"
                      />
                      <img
                        src="/src/assets/images/lumi_companion_dark_1797778664709.jpg"
                        alt="Lumi"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain scale-105 hidden dark:block"
                      />
                    </span>
                  )}
                  <div
                    className={`rounded-2xl p-3.5 space-y-2 ${
                      isAi
                        ? 'bg-[#F8FAFC] dark:bg-[#1E293B] border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9]'
                        : 'bg-[#2563EB] text-white'
                    }`}
                  >
                    <p className="text-[16px] leading-relaxed font-medium">{turn.textEn}</p>

                  {isAi && showVi && turn.textVi && (
                    <p className="text-[14px] text-[#64748B] dark:text-[#D1D5DB] border-t border-[var(--border-hairline)] pt-1.5">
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
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#111827] border border-[var(--border-hairline)] text-[#2563EB] dark:text-[#60A5FA] text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                        <span>Nghe</span>
                      </button>

                      {turn.textVi && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowViMap((prev) => ({ ...prev, [turn.id]: !prev[turn.id] }))
                          }
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#FFFFFF] dark:bg-[#111827] border border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8] text-[14px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Languages className="w-4 h-4" aria-hidden="true" />
                          <span>{showVi ? 'Ẩn dịch' : 'Dịch Việt'}</span>
                        </button>
                      )}
                    </div>
                  )}
                  </div>
                </div>

                {/* Inline AI Tutor Feedback on Learner Message */}
                {!isAi && (turn.correctionVi || turn.naturalAlternative) && (
                  <div className="max-w-[90%] sm:max-w-[80%] rounded-xl border border-[#059669]/30 bg-[#059669]/6 dark:bg-[#059669]/15 p-3 space-y-1.5 text-left">
                    {turn.correctionVi && (
                      <p className="text-[14px] text-[#0F172A] dark:text-[#F1F5F9] flex items-start gap-1.5">
                        <CheckCircle2
                          className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{turn.correctionVi}</span>
                      </p>
                    )}
                    {turn.naturalAlternative && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <p className="text-[14px] text-[#64748B] dark:text-[#D1D5DB] flex-1 min-w-[160px]">
                          Tự nhiên hơn:{' '}
                          <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {turn.naturalAlternative}
                          </span>
                        </p>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              speakEnglishWord(turn.naturalAlternative!, speechRate, {
                                onError: onNoVoice,
                              })
                            }
                            aria-label="Nghe câu gợi ý tự nhiên"
                            className="min-w-[36px] min-h-[36px] px-2 rounded-lg text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#1D4ED8]/10 cursor-pointer inline-flex items-center justify-center"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          {onSaveVocabToDeck && (
                            <button
                              type="button"
                              disabled={altSaved}
                              onClick={() =>
                                handleSavePhrase(
                                  turn.naturalAlternative!,
                                  turn.correctionVi || 'Cách diễn đạt tự nhiên',
                                )
                              }
                              className={`min-h-[34px] px-2.5 rounded-lg text-[13px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                                altSaved
                                  ? 'bg-[#059669]/15 text-[#059669] dark:text-[#34D399] cursor-default'
                                  : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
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
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              {scenario.aiRoleName} đang phản hồi...
            </p>
          )}
        </div>

        {/* End-of-Session AI Scorecard */}
        {summaryResult && (
          <div className="mx-4 mb-4 studio-card border-[#059669]/35 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#059669] dark:text-[#34D399]" aria-hidden="true" />
                <h3 className="font-display-serif text-[18px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Bảng điểm giao tiếp · Ước lượng {summaryResult.cefrEstimate}
                </h3>
              </div>
              <span className="font-display-serif text-[22px] font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                {summaryResult.overallScore}/100
              </span>
            </div>

            <div className="grid grid-cols-3 divide-x divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] text-center">
              <div className="p-2.5">
                <p className="font-display-serif text-[20px] font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                  {summaryResult.fluencyScore}
                </p>
                <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">Trôi chảy</p>
              </div>
              <div className="p-2.5">
                <p className="font-display-serif text-[20px] font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                  {summaryResult.grammarScore}
                </p>
                <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">Ngữ pháp</p>
              </div>
              <div className="p-2.5">
                <p className="font-display-serif text-[20px] font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                  {summaryResult.vocabScore}
                </p>
                <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">Từ vựng</p>
              </div>
            </div>

            {summaryResult.strengthsVi.length > 0 && (
              <div className="space-y-1 text-[14px] text-[#0F172A] dark:text-[#E5E7EB]">
                <p className="font-semibold text-[#059669] dark:text-[#34D399]">Điểm mạnh:</p>
                <ul className="list-disc pl-5 space-y-0.5">
                  {summaryResult.strengthsVi.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {summaryResult.nextStepsVi.length > 0 && (
              <div className="space-y-1 text-[14px] text-[#0F172A] dark:text-[#E5E7EB]">
                <p className="font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                  Gợi ý nâng cấp tiếp theo:
                </p>
                <ul className="list-disc pl-5 space-y-0.5">
                  {summaryResult.nextStepsVi.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {summaryResult.keyTakeaways.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Cụm từ đắt giá nên lưu vào Sổ từ:
                </p>
                <div className="rounded-xl border border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A]">
                  {summaryResult.keyTakeaways.map((kt) => {
                    const saved = isCardInDeck(cards, kt.phrase, 'en');
                    return (
                      <div
                        key={kt.phrase}
                        className="px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                            {kt.phrase}
                          </p>
                          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {kt.meaningVi}
                          </p>
                        </div>
                        {onSaveVocabToDeck && (
                          <button
                            type="button"
                            disabled={saved}
                            onClick={() => handleSavePhrase(kt.phrase, kt.meaningVi)}
                            className={`min-h-[34px] px-3 rounded-lg text-[13px] font-semibold shrink-0 whitespace-nowrap ${
                              saved
                                ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                            }`}
                          >
                            {saved ? 'Đã lưu' : 'Lưu'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Suggested Quick Replies */}
        {suggestedReplies.length > 0 && (
          <div className="px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#0F172A] space-y-1.5">
            <p className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              Gợi ý trả lời nhanh (chạm để dùng):
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestedReplies.map((rep) => (
                <button
                  key={rep}
                  type="button"
                  disabled={loading}
                  onClick={() => void handleSendMessage(rep)}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#FFFFFF] dark:bg-[#111827] hover:border-[#2563EB] text-left text-[14px] text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer transition-colors"
                >
                  {rep}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input Composer */}
        <div className="p-3.5 border-t border-[var(--border-hairline)] space-y-2">
          {errorMsg && <p className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">{errorMsg}</p>}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleMic}
              aria-label={isListening ? 'Dừng thu âm' : 'Nói bằng micro'}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                isListening
                  ? 'bg-[#E11D48] text-white'
                  : 'border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]'
              }`}
            >
              {isListening ? (
                <MicOff className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Mic className="w-5 h-5" aria-hidden="true" />
              )}
            </button>

            <label htmlFor="roleplay-chat-input" className="sr-only">
              Nhập câu tiếng Anh để trò chuyện với AI
            </label>
            <input
              id="roleplay-chat-input"
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSendMessage();
                }
              }}
              placeholder="Nhập hoặc nhấn micro nói câu tiếng Anh của bạn..."
              className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[15px] focus:outline-none focus:border-[#2563EB]"
            />

            <button
              type="button"
              disabled={!inputText.trim() || loading}
              onClick={() => void handleSendMessage()}
              aria-label="Gửi câu trả lời"
              className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#F1F5F9] dark:disabled:bg-[#1E293B] disabled:text-[#94A3B8] text-white font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Gửi</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
