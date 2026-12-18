import { CheckCircle2, Headphones, Loader2, PenTool, RotateCw, Volume2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { IPA_CHART_DATA } from '../data/ipaChartData';
import type { IpaPhoneme, SpeechSpeed, VocabCard, WritingFeedbackResult } from '../types/card';
import { playCorrectSfx, playWrongSfx } from '../utils/sfx';
import { speakEnglishWord, type EnglishAccent } from '../utils/speech';
import { AudioPronunciationStudio } from './AudioPronunciationStudio';

interface IpaLabPanelProps {
  cards: VocabCard[];
  defaultSpeechSpeed: SpeechSpeed;
  onRecordWritingPractice: () => void;
  onRecordSpeakingPractice?: () => void;
  onNoVoice: () => void;
  onNotifyInfo: (msg: string) => void;
}

interface MinimalPairItem {
  id: string;
  pairLabel: string;
  left: { word: string; ipa: string; meaningVi: string };
  right: { word: string; ipa: string; meaningVi: string };
  tipVi: string;
}

const MINIMAL_PAIRS: MinimalPairItem[] = [
  {
    id: 'mp-1',
    pairLabel: '/iː/ vs /ɪ/',
    left: { word: 'sheep', ipa: '/ʃiːp/', meaningVi: 'con cừu' },
    right: { word: 'ship', ipa: '/ʃɪp/', meaningVi: 'con tàu' },
    tipVi: '/iː/ kéo dài khóe miệng cười nhẹ; /ɪ/ ngắn, thả lỏng nhanh.',
  },
  {
    id: 'mp-2',
    pairLabel: '/æ/ vs /e/',
    left: { word: 'bad', ipa: '/bæd/', meaningVi: 'tệ, xấu' },
    right: { word: 'bed', ipa: '/bed/', meaningVi: 'cái giường' },
    tipVi: '/æ/ mở rộng hàm xuống dưới rõ rệt; /e/ mở miệng vừa như chữ "e".',
  },
  {
    id: 'mp-3',
    pairLabel: '/θ/ vs /t/',
    left: { word: 'think', ipa: '/θɪŋk/', meaningVi: 'suy nghĩ' },
    right: { word: 'tink', ipa: '/tɪŋk/', meaningVi: 'tiếng leng keng' },
    tipVi: 'Đặt nhẹ đầu lưỡi giữa hai hàm răng và thổi hơi ra cho âm /θ/.',
  },
  {
    id: 'mp-4',
    pairLabel: '/ʃ/ vs /s/',
    left: { word: 'she', ipa: '/ʃiː/', meaningVi: 'cô ấy' },
    right: { word: 'see', ipa: '/siː/', meaningVi: 'nhìn thấy' },
    tipVi: '/ʃ/ hơi chu môi và đẩy luồng hơi rộng giống âm "s" nặng.',
  },
  {
    id: 'mp-5',
    pairLabel: '/uː/ vs /ʊ/',
    left: { word: 'pool', ipa: '/puːl/', meaningVi: 'hồ bơi' },
    right: { word: 'pull', ipa: '/pʊl/', meaningVi: 'kéo lại' },
    tipVi: '/uː/ tròn môi ngân dài; /ʊ/ phát âm ngắn gọn pha giữa "u" và "ơ".',
  },
];

export function IpaLabPanel({
  cards,
  defaultSpeechSpeed,
  onRecordWritingPractice,
  onRecordSpeakingPractice,
  onNoVoice,
  onNotifyInfo,
}: IpaLabPanelProps) {
  const [ipaFilter, setIpaFilter] = useState<'all' | IpaPhoneme['category']>('all');
  const [selectedPhoneme, setSelectedPhoneme] = useState<IpaPhoneme>(IPA_CHART_DATA[0]);
  const [accent, setAccent] = useState<EnglishAccent>('US');

  // Minimal Pairs Listening Drill state
  const [pairIdx, setPairIdx] = useState(0);
  const [targetSide, setTargetSide] = useState<'left' | 'right'>('left');
  const [pickedSide, setPickedSide] = useState<'left' | 'right' | null>(null);

  const [targetWord, setTargetWord] = useState<string>(cards[0]?.word || 'consistent');
  const [sentence, setSentence] = useState<string>('');
  const [checking, setChecking] = useState(false);
  const [writingError, setWritingError] = useState<string | null>(null);
  const [writingResult, setWritingResult] = useState<WritingFeedbackResult | null>(null);

  const filteredPhonemes = useMemo(
    () =>
      ipaFilter === 'all'
        ? IPA_CHART_DATA
        : IPA_CHART_DATA.filter((p) => p.category === ipaFilter),
    [ipaFilter],
  );

  const activePair = MINIMAL_PAIRS[pairIdx % MINIMAL_PAIRS.length];
  const mysteryWord = targetSide === 'left' ? activePair.left.word : activePair.right.word;

  const handlePlayWord = (word: string, rateOverride?: number, accentOverride?: EnglishAccent) => {
    speakEnglishWord(
      word,
      rateOverride ?? (defaultSpeechSpeed === 'slow' ? 0.72 : 1),
      { onError: onNoVoice },
      accentOverride ?? accent,
    );
  };

  const handleNextMinimalPair = () => {
    const nextIdx = (pairIdx + 1) % MINIMAL_PAIRS.length;
    const nextSide: 'left' | 'right' = Math.random() > 0.5 ? 'left' : 'right';
    setPairIdx(nextIdx);
    setTargetSide(nextSide);
    setPickedSide(null);
    const nextItem = MINIMAL_PAIRS[nextIdx];
    handlePlayWord(nextSide === 'left' ? nextItem.left.word : nextItem.right.word, 0.9);
  };

  const handlePickPairSide = (side: 'left' | 'right') => {
    setPickedSide(side);
    if (side === targetSide) {
      playCorrectSfx();
      onRecordWritingPractice();
    } else {
      playWrongSfx();
    }
  };

  const handleCheckWriting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sentence.trim().length < 4) {
      setWritingError('Vui lòng viết ít nhất một câu tiếng Anh hoàn chỉnh.');
      return;
    }
    setChecking(true);
    setWritingError(null);
    setWritingResult(null);

    try {
      const res = await fetch('/api/check-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sentence: sentence.trim(),
          targetWord: targetWord.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWritingError(data?.message || 'Không kiểm tra được câu lúc này.');
      } else {
        setWritingResult(data as WritingFeedbackResult);
        onRecordWritingPractice();
        onNotifyInfo('Đã chấm bài viết (+10 XP)');
      }
    } catch {
      setWritingError('Không kết nối được tới máy chủ chấm bài.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Section 0: ELSA-style Real-Audio Pronunciation Studio */}
      <AudioPronunciationStudio
        cards={cards}
        accent={accent}
        onChangeAccent={setAccent}
        defaultSpeechSpeed={defaultSpeechSpeed}
        onRecordSpeakingPractice={onRecordSpeakingPractice ?? onRecordWritingPractice}
        onNoVoice={onNoVoice}
        onNotifyInfo={onNotifyInfo}
      />

      {/* Section 1: Interactive 44-Sound IPA Pronunciation Chart */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display-serif text-[23px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Bảng phiên âm IPA 44 âm chuẩn quốc tế
            </h2>
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
              Chạm từng ký hiệu âm để nghe giọng Anh–Mỹ / Anh–Anh và xem hướng dẫn đặt khẩu hình.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Chọn giọng đọc IPA"
              className="inline-flex gap-1 p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B]"
            >
              {(['US', 'UK'] as const).map((acc) => (
                <button
                  key={acc}
                  type="button"
                  onClick={() => {
                    setAccent(acc);
                    handlePlayWord(selectedPhoneme.exampleWord, 1, acc);
                  }}
                  aria-pressed={accent === acc}
                  className={`min-h-[34px] px-3 rounded-md text-[13px] font-semibold cursor-pointer transition-colors ${
                    accent === acc
                      ? 'bg-white dark:bg-[#111827] text-[#0F172A] dark:text-white shadow-xs'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {acc}
                </button>
              ))}
            </div>

            <div className="inline-flex flex-wrap gap-1 p-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B]">
              {(
                [
                  { id: 'all', label: 'Tất cả (44)' },
                  { id: 'vowel', label: 'Nguyên âm đơn (12)' },
                  { id: 'diphthong', label: 'Nguyên âm đôi (8)' },
                  { id: 'consonant', label: 'Phụ âm (24)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIpaFilter(opt.id)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-md text-[13px] font-medium cursor-pointer transition-colors ${
                    ipaFilter === opt.id
                      ? 'bg-white dark:bg-[#111827] text-[#0F172A] dark:text-white shadow-xs font-semibold'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Phoneme Inspector + 44-Sound Matrix in a single clean studio card */}
        <div className="studio-card rounded-2xl overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="text-[36px] font-semibold text-[#2563EB] dark:text-[#60A5FA] font-mono leading-none">
                  {selectedPhoneme.symbol}
                </span>
                <span className="font-display-serif text-[22px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {selectedPhoneme.exampleWord}
                </span>
                <span className="text-[15px] text-[#64748B] dark:text-[#94A3B8] font-mono">
                  {selectedPhoneme.phonetic}
                </span>
                <span className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
                  · {selectedPhoneme.meaningVi}
                </span>
              </div>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                Khẩu hình chuẩn: {selectedPhoneme.tipVi}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handlePlayWord(selectedPhoneme.exampleWord, 1)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Nghe {accent}</span>
              </button>
              <button
                type="button"
                onClick={() => handlePlayWord(selectedPhoneme.exampleWord, 0.6)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] font-medium cursor-pointer hover:border-[#2563EB] transition-colors whitespace-nowrap"
              >
                Đọc chậm
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-px bg-[var(--border-hairline)]">
            {filteredPhonemes.map((item) => {
              const active = selectedPhoneme.symbol === item.symbol;
              return (
                <button
                  key={item.symbol}
                  type="button"
                  onClick={() => {
                    setSelectedPhoneme(item);
                    handlePlayWord(item.exampleWord);
                  }}
                  className={`min-h-[70px] p-2 text-center flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2563EB]/8 dark:bg-[#3B82F6]/16 text-[#2563EB] dark:text-[#60A5FA]'
                      : 'bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[#0F172A] dark:text-[#F1F5F9]'
                  }`}
                >
                  <span className="text-[19px] font-semibold font-mono">{item.symbol}</span>
                  <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate max-w-full">
                    {item.exampleWord}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Minimal Pairs Listening Discrimination Drill */}
      <section className="studio-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl studio-inset text-[#059669] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display-serif text-[20px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Luyện phân biệt cặp âm hay nhầm ({activePair.pairLabel})
              </h2>
              <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                {activePair.tipVi}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handlePlayWord(mysteryWord, 0.88)}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            <span>Nghe từ bí mật</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(['left', 'right'] as const).map((side) => {
            const option = activePair[side];
            const isPicked = pickedSide === side;
            const isRightAnswer = side === targetSide;
            const revealed = pickedSide !== null;

            return (
              <button
                key={side}
                type="button"
                onClick={() => handlePickPairSide(side)}
                className={`min-h-[72px] p-4 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  revealed && isRightAnswer
                    ? 'border-[#059669] bg-[#059669]/8'
                    : revealed && isPicked && !isRightAnswer
                      ? 'border-[#E11D48] bg-[#E11D48]/8'
                      : 'border-[var(--border-hairline)] hover:border-[#2563EB]'
                }`}
              >
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display-serif text-[20px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {option.word}
                    </span>
                    <span className="text-[14px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                      {option.ipa}
                    </span>
                  </div>
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                    {option.meaningVi}
                  </p>
                </div>

                {revealed && isRightAnswer && (
                  <span className="text-[13px] font-semibold text-[#059669] dark:text-[#34D399]">
                    Đáp án đúng
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {pickedSide !== null && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p
              className={`text-[14px] font-semibold ${
                pickedSide === targetSide
                  ? 'text-[#059669] dark:text-[#34D399]'
                  : 'text-[#E11D48] dark:text-[#FB7185]'
              }`}
            >
              {pickedSide === targetSide
                ? `Chính xác! Từ vừa đọc là "${mysteryWord}" (${activePair[targetSide].ipa}).`
                : `Chưa đúng — từ vừa đọc là "${mysteryWord}" (${activePair[targetSide].ipa}). Nghe lại rồi chuyển cặp tiếp theo nhé!`}
            </p>
            <button
              type="button"
              onClick={handleNextMinimalPair}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] hover:border-[#2563EB] text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCw className="w-4 h-4" aria-hidden="true" />
              <span>Cặp âm tiếp theo</span>
            </button>
          </div>
        )}
      </section>

      {/* Section 3: AI Sentence Writing & Grammar Lab */}
      <section className="studio-card rounded-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl studio-inset text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <PenTool className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display-serif text-[20px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Phòng luyện viết câu &amp; Sửa ngữ pháp AI
            </h2>
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              Chọn một từ trong Sổ từ và tự đặt câu tiếng Anh để AI chấm điểm và nâng cấp lên văn phong bản xứ.
            </p>
          </div>
        </div>

        <form onSubmit={handleCheckWriting} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="writing-target-word"
                className="block text-[14px] font-medium text-[#0F172A] dark:text-[#F1F5F9]"
              >
                Từ mục tiêu
              </label>
              <input
                id="writing-target-word"
                type="text"
                value={targetWord}
                onChange={(e) => setTargetWord(e.target.value)}
                placeholder="Ví dụ: cup, milestone..."
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[15px] text-[#0F172A] dark:text-[#F1F5F9]"
              />
            </div>

            {cards.length > 0 && (
              <div className="sm:col-span-2 space-y-1">
                <label
                  htmlFor="writing-pick-card"
                  className="block text-[14px] font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  Hoặc chọn nhanh từ Sổ từ
                </label>
                <select
                  id="writing-pick-card"
                  value={cards.some((c) => c.word === targetWord) ? targetWord : ''}
                  onChange={(e) => {
                    if (e.target.value) setTargetWord(e.target.value);
                  }}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[15px] text-[#0F172A] dark:text-[#F1F5F9]"
                >
                  <option value="">-- Chọn từ trong sổ --</option>
                  {cards.slice(0, 20).map((c) => (
                    <option key={c.id} value={c.word}>
                      {c.word} — {c.meaningVi}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="writing-sentence-input"
              className="block text-[14px] font-medium text-[#0F172A] dark:text-[#F1F5F9]"
            >
              Câu tiếng Anh của bạn
            </label>
            <textarea
              id="writing-sentence-input"
              rows={2}
              value={sentence}
              onChange={(e) => setSentence(e.target.value)}
              placeholder={`Viết 1 câu sử dụng từ "${targetWord || 'cup'}"...`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[15px] text-[#0F172A] dark:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-[#2563EB]"
            />
          </div>

          {writingError && (
            <p className="text-[14px] text-[#E11D48] dark:text-[#FB7185]">{writingError}</p>
          )}

          <button
            type="submit"
            disabled={checking}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            {checking ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <PenTool className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{checking ? 'Đang phân tích câu...' : 'Chấm & nâng cấp câu với AI'}</span>
          </button>
        </form>

        {writingResult && (
          <div className="p-4 rounded-xl studio-inset space-y-2.5">
            <div className="inline-flex items-center gap-2 text-[16px] font-semibold text-[#059669] dark:text-[#34D399]">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              <span>Điểm tự nhiên: {writingResult.score}/10</span>
            </div>

            <div className="space-y-1">
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">Câu đã chuẩn hóa:</p>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {writingResult.correctedEn}
                </p>
                <button
                  type="button"
                  onClick={() => handlePlayWord(writingResult.correctedEn)}
                  aria-label="Nghe câu đã sửa"
                  className="min-w-[38px] min-h-[38px] rounded-lg text-[#2563EB] dark:text-[#60A5FA] hover:bg-white/60 dark:hover:bg-white/5 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-1 pt-2 border-t border-[var(--border-hairline)]">
              <p className="text-[13px] text-[#2563EB] dark:text-[#60A5FA] font-semibold">
                Gợi ý diễn đạt hay như người bản xứ:
              </p>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[16px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {writingResult.nativeUpgradeEn}
                </p>
                <button
                  type="button"
                  onClick={() => handlePlayWord(writingResult.nativeUpgradeEn)}
                  aria-label="Nghe câu nâng cấp"
                  className="min-w-[38px] min-h-[38px] rounded-lg text-[#2563EB] dark:text-[#60A5FA] hover:bg-white/60 dark:hover:bg-white/5 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {writingResult.grammarIssues.length > 0 && (
              <div className="space-y-1 pt-1">
                <p className="text-[14px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Điểm cần lưu ý:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                  {writingResult.grammarIssues.map((issue, i) => (
                    <li key={i}>{issue}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-[14px] text-[#0F172A] dark:text-[#F1F5F9]">
              {writingResult.explanationVi}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
