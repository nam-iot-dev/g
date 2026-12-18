import type { VocabCard } from '../types/card';
import { createInitialFsrsState } from './fsrsLogic';

const CSV_HEADERS = [
  'word',
  'phonetic',
  'meaningVi',
  'exampleEn',
  'exampleVi',
  'addedAt',
] as const;

function escapeCsvCell(value: string): string {
  const clean = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/[",\n]/.test(clean)) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

export function exportCardsToCsv(cards: VocabCard[]): string {
  const headerLine = CSV_HEADERS.join(',');
  const rows = cards.map((card) =>
    [
      escapeCsvCell(card.word),
      escapeCsvCell(card.phonetic),
      escapeCsvCell(card.meaningVi),
      escapeCsvCell(card.exampleEn),
      escapeCsvCell(card.exampleVi),
      escapeCsvCell(card.addedAt),
    ].join(','),
  );
  // UTF-8 BOM ensures Excel opens Vietnamese characters properly
  return `\uFEFF${[headerLine, ...rows].join('\r\n')}`;
}

function escapeTsvCell(value: string): string {
  return value.replace(/[\t\r\n]+/g, ' ').trim();
}

export function exportCardsToAnkiTsv(cards: VocabCard[]): string {
  const headerLines = ['#separator:tab', '#html:false', '#columns:Word\tIPA\tMeaning\tExampleEn\tExampleVi'];
  const rows = cards.map((card) =>
    [
      escapeTsvCell(card.word),
      escapeTsvCell(card.phonetic || ''),
      escapeTsvCell(card.meaningVi),
      escapeTsvCell(card.exampleEn || ''),
      escapeTsvCell(card.exampleVi || ''),
    ].join('\t'),
  );
  return `${[...headerLines, ...rows].join('\n')}\n`;
}

export function parseCsvRows(text: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i += 1) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentCell);
      currentCell = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = '';
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  return rows;
}

export interface CsvImportResult {
  importedCards: VocabCard[];
  skippedDuplicates: number;
  invalidRows: number;
}

export function parseCsvToCards(
  csvText: string,
  existingCards: VocabCard[],
  now: Date = new Date(),
): CsvImportResult {
  const rows = parseCsvRows(csvText).filter((row) =>
    row.some((cell) => cell.trim().length > 0),
  );
  if (rows.length === 0) {
    return { importedCards: [], skippedDuplicates: 0, invalidRows: 0 };
  }

  const seenWords = new Set(
    existingCards.map((c) => c.word.trim().toLocaleLowerCase('en')),
  );

  const firstRowNormalized = rows[0].map((cell) => cell.trim().toLowerCase());
  const hasHeader =
    firstRowNormalized.includes('word') || firstRowNormalized.includes('từ');
  const startIndex = hasHeader ? 1 : 0;

  let colWord = 0;
  let colPhonetic = 1;
  let colMeaning = 2;
  let colExampleEn = 3;
  let colExampleVi = 4;
  let colAddedAt = 5;

  if (hasHeader) {
    const findIdx = (names: string[], fallback: number) => {
      const idx = firstRowNormalized.findIndex((h) => names.includes(h));
      return idx !== -1 ? idx : fallback;
    };
    colWord = findIdx(['word', 'từ', 'tu'], 0);
    colPhonetic = findIdx(['phonetic', 'ipa', 'phiên âm'], 1);
    colMeaning = findIdx(['meaningvi', 'meaning', 'nghĩa', 'nghia'], 2);
    colExampleEn = findIdx(['exampleen', 'example', 'ví dụ'], 3);
    colExampleVi = findIdx(['examplevi', 'translation', 'dịch'], 4);
    colAddedAt = findIdx(['addedat', 'date', 'ngày'], 5);
  }

  const importedCards: VocabCard[] = [];
  let skippedDuplicates = 0;
  let invalidRows = 0;

  for (let i = startIndex; i < rows.length; i += 1) {
    const row = rows[i];
    const word = (row[colWord] ?? '').trim();
    const meaningVi = (row[colMeaning] ?? '').trim();
    if (!word || !meaningVi) {
      invalidRows += 1;
      continue;
    }

    const normalizedWord = word.toLocaleLowerCase('en');
    if (seenWords.has(normalizedWord)) {
      skippedDuplicates += 1;
      continue;
    }
    seenWords.add(normalizedWord);

    const addedAtRaw = (row[colAddedAt] ?? '').trim();
    const validAddedAt =
      addedAtRaw && !Number.isNaN(new Date(addedAtRaw).getTime())
        ? new Date(addedAtRaw).toISOString()
        : now.toISOString();

    importedCards.push({
      id: `csv-${now.getTime()}-${i}`,
      lang: 'en',
      word,
      phonetic: (row[colPhonetic] ?? '').trim(),
      meaningVi,
      exampleEn: (row[colExampleEn] ?? '').trim() || `This is a ${word}.`,
      exampleVi: (row[colExampleVi] ?? '').trim() || `Đây là ${meaningVi}.`,
      imageUrl: '',
      addedAt: validAddedAt,
      fsrs: createInitialFsrsState(now),
    });
  }

  return { importedCards, skippedDuplicates, invalidRows };
}
