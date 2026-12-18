import {
  AlertCircle,
  BookMarked,
  BookOpenText,
  Check,
  Languages,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useState } from 'react';
import type {
  ContextAnalysisResult,
  DefinedWordResult,
  IdentifiedCandidate,
  SpeechSpeed,
  VocabCard,
  Wordbook,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { getWordIpa } from '../utils/ipaLookup';
import { tokenizeReadingPassage } from '../utils/practiceLogic';
import { defineWordFast } from '../utils/quickDefineClient';
import { speakEnglishWord } from '../utils/speech';

const SAMPLE_SNIPPETS = [
  'Let us circle back after lunch and wrap up the final slides.',
  'Could I get an iced latte with oat milk for here, please?',
  'I usually write down three priorities so I never lose track of time.',
];

interface LookupAssistantPanelProps {
  cards: VocabCard[];
  wordbooks: Wordbook[];
  defaultSpeechSpeed: SpeechSpeed;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onNoVoice: () => void;
}

export function LookupAssistantPanel({
  cards,
  wordbooks,
  defaultSpeechSpeed,
  onSaveVocabToDeck,
  onNoVoice,
}: LookupAssistantPanelProps) {
  const [inputText, setInputText] = useState(SAMPLE_SNIPPETS[0]);
  const [analysis, setAnalysis] = useState<ContextAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [definedWord, setDefinedWord] = useState<DefinedWordResult | null>(null);
  const [defineLoading, setDefineLoading] = useState(false);
  const [selectedWordbookId, setSelectedWordbookId] = useState<string>(
    wordbooks.find((w) => w.id === 'wb-video')?.id ?? wordbooks[0]?.id ?? 'wb-video',
  );

  const rate = defaultSpeechSpeed === 'slow' ? 0.75 : 1;

  const handleAnalyze = async (textToAnalyze = inputText) => {
    const clean = textToAnalyze.trim();
    if (clean.length < 3) {
      setError('Vui lòng nhập ít nhất một câu hoặc cụm từ tiếng Anh.');
      return;
    }
    setLoading(true);
    setError(null);
    setDefinedWord(null);
    try {
      const res = await fetch('/api/explain-context', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.message || 'Không phân tích được câu này.');
        setLoading(false);
        return;
      }
      setAnalysis(data as ContextAnalysisResult);
      setLoading(false);
    } catch {
      setError('Lỗi kết nối mạng khi phân tích ngữ cảnh.');
      setLoading(false);
    }
  };

  const handleTapWord = async (word: string) => {
    setDefineLoading(true);
    const resolved = await defineWordFast({
      word,
      contextSentence: inputText.slice(0, 220),
      onOptimistic: (opt) => setDefinedWord(opt),
    });
    setDefinedWord({
      ...resolved,
      phonetic: resolved.phonetic || getWordIpa(resolved.word || word),
    });
    setDefineLoading(false);
  };

  const tokens = tokenizeReadingPassage(inputText);

  return (
    <div className="max-w-3xl space-y-5">
      <div className="studio-card p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="font-display-serif text-[21px] font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-2">
            <Languages className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
            <span>Tra cứu ngữ cảnh &amp; Ngữ pháp AI</span>
          </h2>
          <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">
            Dán một câu hoặc đoạn tiếng Anh bất kỳ để dịch nghĩa tự nhiên, tách cụm thành ngữ, ngữ pháp và lưu từ mới vào Sổ từ.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SAMPLE_SNIPPETS.map((sample, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setInputText(sample);
                void handleAnalyze(sample);
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] text-[14px] font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] cursor-pointer text-left transition-colors"
            >
              Mẫu {idx + 1}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="context-lookup-textarea" className="sr-only">
            Nhập câu tiếng Anh cần phân tích
          </label>
          <textarea
            id="context-lookup-textarea"
            rows={3}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Nhập câu hoặc đoạn tiếng Anh..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[16px] focus:outline-none focus:border-[#2563EB]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="lookup-wordbook-select" className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
              Lưu vào:
            </label>
            <select
              id="lookup-wordbook-select"
              value={selectedWordbookId}
              onChange={(e) => setSelectedWordbookId(e.target.value)}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[#F8FAFC] dark:bg-[#090D16] text-[#0F172A] dark:text-[#F1F5F9] text-[14px] [color-scheme:light] dark:[color-scheme:dark]"
            >
              {wordbooks.map((wb) => (
                <option key={wb.id} value={wb.id}>
                  {wb.nameVi}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => speakEnglishWord(inputText, rate, { onError: onNoVoice })}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>Nghe câu</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleAnalyze()}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <BookOpenText className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Đang phân tích...' : 'Phân tích câu'}</span>
            </button>
          </div>
        </div>

        {/* Interactive tappable tokens */}
        {inputText.trim() && (
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5">
            <p className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              Hoặc chạm từng từ để tra nhanh:
            </p>
            <div className="text-[17px] leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
              {tokens.map((tok, i) =>
                tok.isWord ? (
                  <button
                    key={`${tok.text}-${i}`}
                    type="button"
                    onClick={() => void handleTapWord(tok.text)}
                    className="inline px-0.5 rounded hover:bg-[#1D4ED8]/12 hover:text-[#2563EB] dark:hover:text-[#60A5FA] underline decoration-[#D6D1C7] dark:decoration-[#334155] underline-offset-4 cursor-pointer transition-colors"
                  >
                    {tok.text}
                  </button>
                ) : (
                  <span key={`sep-${i}`}>{tok.text}</span>
                ),
              )}
            </div>
          </div>
        )}
      </div>

      {/* Single word quick result */}
      {(defineLoading || definedWord) && (
        <div className="studio-card border-[#2563EB]/40 p-4 space-y-2.5">
          {defineLoading ? (
            <p className="text-[15px] text-[#64748B] dark:text-[#94A3B8]">Đang tra từ...</p>
          ) : definedWord ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-display-serif text-[22px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {definedWord.word}
                  </span>{' '}
                  <span className="text-[15px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                    {definedWord.phonetic}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isCardInDeck(cards, definedWord.word, 'en')}
                  onClick={() =>
                    onSaveVocabToDeck({
                      lang: 'en',
                      word: definedWord.word,
                      phonetic: definedWord.phonetic,
                      partOfSpeech: definedWord.partOfSpeech,
                      meaningVi: definedWord.meaningVi,
                      exampleEn: definedWord.exampleEn,
                      exampleVi: definedWord.exampleVi,
                      imageUrl: '',
                      confidence: 1,
                      originalWord: definedWord.word,
                      originalMeaningVi: definedWord.meaningVi,
                      wordbookId: selectedWordbookId,
                      sourceType: 'lookup',
                      sourceTitle: 'Tra cứu ngữ cảnh',
                    })
                  }
                  className={`min-h-[40px] px-4 py-1.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                    isCardInDeck(cards, definedWord.word, 'en')
                      ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                      : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                  }`}
                >
                  {isCardInDeck(cards, definedWord.word, 'en') ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Đã có trong sổ</span>
                    </>
                  ) : (
                    <>
                      <BookMarked className="w-4 h-4" aria-hidden="true" />
                      <span>Lưu từ</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[17px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                {definedWord.meaningVi}
              </p>
            </>
          ) : null}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[#E11D48]/35 bg-[#E11D48]/6 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#E11D48] dark:text-[#FB7185] text-[15px] font-semibold">
            <AlertCircle className="w-5 h-5" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleAnalyze()}
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[14px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {analysis && (
        <div className="space-y-4">
          <div className="studio-card p-4 sm:p-5 space-y-1.5">
            <h3 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
              Bản dịch ngữ cảnh
            </h3>
            <p className="text-[18px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
              {analysis.translationVi}
            </p>
          </div>

          {analysis.grammarNotes.length > 0 && (
            <div className="studio-card p-4 sm:p-5 space-y-2">
              <h3 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
                Điểm ngữ pháp
              </h3>
              <ul className="list-disc pl-5 space-y-1.5 text-[15px] text-[#0F172A] dark:text-[#F1F5F9]">
                {analysis.grammarNotes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          )}

          {analysis.idiomsOrPhrasalVerbs.length > 0 && (
            <div className="studio-card overflow-hidden">
              <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-hairline)]">
                <h3 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
                  Cụm từ &amp; Thành ngữ nổi bật
                </h3>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {analysis.idiomsOrPhrasalVerbs.map((item) => (
                  <div key={item.phrase} className="px-4 sm:px-5 py-3 space-y-0.5">
                    <p className="text-[16px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
                      {item.phrase}
                    </p>
                    <p className="text-[15px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                      {item.meaningVi}
                    </p>
                    <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">{item.note}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {analysis.keyVocabulary.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
                Từ vựng quan trọng trong câu
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {analysis.keyVocabulary.map((vocab) => {
                  const saved = isCardInDeck(cards, vocab.word, 'en');
                  return (
                    <div key={vocab.word} className="studio-card p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                            {vocab.word}
                          </p>
                          <p className="text-[14px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                            {vocab.phonetic} {vocab.partOfSpeech ? `· ${vocab.partOfSpeech}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={saved}
                          onClick={() =>
                            onSaveVocabToDeck({
                              lang: 'en',
                              word: vocab.word,
                              phonetic: vocab.phonetic,
                              partOfSpeech: vocab.partOfSpeech,
                              meaningVi: vocab.meaningVi,
                              exampleEn: vocab.exampleEn,
                              exampleVi: vocab.exampleVi,
                              imageUrl: '',
                              confidence: 1,
                              originalWord: vocab.word,
                              originalMeaningVi: vocab.meaningVi,
                              wordbookId: selectedWordbookId,
                              sourceType: 'lookup',
                              sourceTitle: 'Tra cứu ngữ cảnh',
                            })
                          }
                          className={`min-h-[38px] px-3 py-1.5 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                            saved
                              ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                              : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white cursor-pointer'
                          }`}
                        >
                          {saved ? (
                            <>
                              <Check className="w-4 h-4" aria-hidden="true" />
                              <span>Đã lưu</span>
                            </>
                          ) : (
                            <>
                              <BookMarked className="w-4 h-4" aria-hidden="true" />
                              <span>Lưu</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-[15px] font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                        {vocab.meaningVi}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
