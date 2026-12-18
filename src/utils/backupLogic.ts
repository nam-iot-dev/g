import type { VocabCard, Wordbook } from '../types/card';
import { createInitialFsrsState } from './fsrsLogic';

export interface LinguaLensBackupPayload {
  version: 1;
  exportedAt: string;
  cards: VocabCard[];
  wordbooks: Wordbook[];
}

export function serializeDeckBackupJson(
  cards: VocabCard[],
  wordbooks: Wordbook[],
  now: Date = new Date(),
): string {
  const payload: LinguaLensBackupPayload = {
    version: 1,
    exportedAt: now.toISOString(),
    cards,
    wordbooks,
  };
  return JSON.stringify(payload, null, 2);
}

export interface ParsedBackupImport {
  cardsToAdd: VocabCard[];
  wordbooksToAdd: Wordbook[];
  skippedDuplicates: number;
  invalidCount: number;
}

export function parseDeckBackupJson(
  rawText: string,
  existingCards: VocabCard[],
  existingWordbooks: Wordbook[],
  now: Date = new Date(),
): ParsedBackupImport {
  const parsed = JSON.parse(rawText) as unknown;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('INVALID_BACKUP_OBJECT');
  }

  const record = parsed as Record<string, unknown>;
  const rawCards = Array.isArray(record.cards) ? record.cards : [];
  const rawBooks = Array.isArray(record.wordbooks) ? record.wordbooks : [];

  const existingWordSet = new Set(
    existingCards.map((c) => `${c.lang}:${c.word.trim().toLowerCase()}`),
  );
  const existingBookIds = new Set(existingWordbooks.map((b) => b.id));

  const wordbooksToAdd: Wordbook[] = [];
  for (const item of rawBooks) {
    if (!item || typeof item !== 'object') continue;
    const wb = item as Record<string, unknown>;
    const id = typeof wb.id === 'string' ? wb.id.trim() : '';
    const nameVi = typeof wb.nameVi === 'string' ? wb.nameVi.trim() : '';
    if (!id || !nameVi || existingBookIds.has(id)) continue;
    existingBookIds.add(id);
    wordbooksToAdd.push({
      id,
      nameVi: nameVi.slice(0, 80),
      descriptionVi:
        typeof wb.descriptionVi === 'string' ? wb.descriptionVi.slice(0, 160) : 'Sổ từ khôi phục',
      createdAt:
        typeof wb.createdAt === 'string' ? wb.createdAt : now.toISOString(),
      isDefault: Boolean(wb.isDefault),
    });
  }

  const cardsToAdd: VocabCard[] = [];
  let skippedDuplicates = 0;
  let invalidCount = 0;

  rawCards.forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      invalidCount += 1;
      return;
    }
    const c = item as Record<string, unknown>;
    const word = typeof c.word === 'string' ? c.word.trim() : '';
    const meaningVi = typeof c.meaningVi === 'string' ? c.meaningVi.trim() : '';
    if (!word || !meaningVi) {
      invalidCount += 1;
      return;
    }
    const lang = c.lang === 'zh' ? 'zh' : 'en';
    const key = `${lang}:${word.toLowerCase()}`;
    if (existingWordSet.has(key)) {
      skippedDuplicates += 1;
      return;
    }
    existingWordSet.add(key);

    const fsrsRaw = c.fsrs && typeof c.fsrs === 'object' ? (c.fsrs as VocabCard['fsrs']) : undefined;

    cardsToAdd.push({
      id:
        typeof c.id === 'string' && c.id.trim()
          ? c.id.trim()
          : `card-backup-${now.getTime()}-${idx}`,
      lang,
      word: word.slice(0, 120),
      phonetic: typeof c.phonetic === 'string' ? c.phonetic.trim().slice(0, 120) : '',
      partOfSpeech:
        typeof c.partOfSpeech === 'string' ? c.partOfSpeech.trim().slice(0, 40) : undefined,
      meaningVi: meaningVi.slice(0, 240),
      exampleEn: typeof c.exampleEn === 'string' ? c.exampleEn.trim().slice(0, 320) : '',
      exampleVi: typeof c.exampleVi === 'string' ? c.exampleVi.trim().slice(0, 320) : '',
      synonyms: Array.isArray(c.synonyms)
        ? c.synonyms.filter((s): s is string => typeof s === 'string').slice(0, 6)
        : undefined,
      collocations: Array.isArray(c.collocations)
        ? c.collocations.filter((s): s is string => typeof s === 'string').slice(0, 6)
        : undefined,
      notes: typeof c.notes === 'string' ? c.notes.slice(0, 400) : undefined,
      imageUrl: typeof c.imageUrl === 'string' ? c.imageUrl : '',
      addedAt: typeof c.addedAt === 'string' ? c.addedAt : now.toISOString(),
      confidence: typeof c.confidence === 'number' ? c.confidence : 1,
      wordbookId:
        typeof c.wordbookId === 'string' && existingBookIds.has(c.wordbookId)
          ? c.wordbookId
          : 'wb-video',
      sourceType:
        c.sourceType === 'camera' ||
        c.sourceType === 'video' ||
        c.sourceType === 'reading' ||
        c.sourceType === 'lesson' ||
        c.sourceType === 'lookup' ||
        c.sourceType === 'wordstore'
          ? c.sourceType
          : 'csv',
      sourceTitle:
        typeof c.sourceTitle === 'string' ? c.sourceTitle.slice(0, 80) : 'Khôi phục JSON',
      fsrs: fsrsRaw && typeof fsrsRaw.due === 'string' ? fsrsRaw : createInitialFsrsState(now),
    });
  });

  return {
    cardsToAdd,
    wordbooksToAdd,
    skippedDuplicates,
    invalidCount,
  };
}
