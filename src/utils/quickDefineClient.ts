import type { DefinedWordResult } from '../types/card';
import { getWordIpa, lookupWordInstant } from './ipaLookup';

const clientDefineCache = new Map<string, DefinedWordResult>();

export interface DefineWordFastOptions {
  word: string;
  contextSentence?: string;
  fallbackMeaningVi?: string;
  fallbackExampleVi?: string;
  onOptimistic?: (entry: DefinedWordResult) => void;
  timeoutMs?: number;
}

export async function defineWordFast({
  word,
  contextSentence = '',
  fallbackMeaningVi = '',
  fallbackExampleVi = '',
  onOptimistic,
  timeoutMs = 2800,
}: DefineWordFastOptions): Promise<DefinedWordResult> {
  const clean = word.replace(/^[^A-Za-z]+|[^A-Za-z'\s-]+$/g, '').trim();
  if (!clean) {
    return {
      word,
      phonetic: '',
      partOfSpeech: 'từ vựng',
      meaningVi: fallbackMeaningVi || 'Từ vựng tiếng Anh',
      exampleEn: contextSentence,
      exampleVi: fallbackExampleVi,
      synonyms: [],
    };
  }

  const instant = lookupWordInstant(clean, contextSentence);
  if (instant) {
    return instant;
  }

  const lower = clean.toLowerCase();
  const ctxKey = `${lower}|${contextSentence.slice(0, 72).trim().toLowerCase()}`;
  const cached = clientDefineCache.get(ctxKey) ?? clientDefineCache.get(`word|${lower}`);
  if (cached) {
    return cached;
  }

  const optimistic: DefinedWordResult = {
    word: clean,
    phonetic: getWordIpa(clean),
    partOfSpeech: clean.includes(' ') ? 'cụm từ' : 'từ vựng',
    meaningVi: fallbackMeaningVi || (contextSentence ? `Trong câu: "${contextSentence}"` : 'Đang tra nghĩa chi tiết...'),
    exampleEn: contextSentence || `Practice "${clean}" in context.`,
    exampleVi: fallbackExampleVi || '',
    synonyms: [],
  };

  onOptimistic?.(optimistic);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('/api/define', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ word: clean, contextSentence: contextSentence || clean }),
      signal: controller.signal,
    });
    if (!res.ok) {
      return optimistic;
    }
    const data = (await res.json()) as DefinedWordResult;
    const resolved: DefinedWordResult = {
      ...data,
      word: data.word || clean,
      phonetic: data.phonetic || getWordIpa(data.word || clean),
      partOfSpeech: data.partOfSpeech || optimistic.partOfSpeech,
      meaningVi: data.meaningVi || optimistic.meaningVi,
      exampleEn: data.exampleEn || optimistic.exampleEn,
      exampleVi: data.exampleVi || optimistic.exampleVi,
      synonyms: Array.isArray(data.synonyms) ? data.synonyms : [],
    };
    if (clientDefineCache.size > 400) {
      const oldestKey = clientDefineCache.keys().next().value;
      if (oldestKey) clientDefineCache.delete(oldestKey);
    }
    clientDefineCache.set(ctxKey, resolved);
    if (!clientDefineCache.has(`word|${lower}`)) {
      clientDefineCache.set(`word|${lower}`, resolved);
    }
    return resolved;
  } catch {
    return {
      ...optimistic,
      meaningVi:
        fallbackMeaningVi ||
        (fallbackExampleVi ? `Theo ngữ cảnh câu: "${fallbackExampleVi}"` : `Từ vựng tiếng Anh (${optimistic.phonetic})`),
    };
  } finally {
    clearTimeout(timer);
  }
}
