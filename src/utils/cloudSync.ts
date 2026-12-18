import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  type FieldValue,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AppSettings,
  DailyReviewStats,
  ExamResultRecord,
  ExtensionInboxItem,
  MistakeRecord,
  MockExamSkill,
  MockExamTrack,
  UserProgress,
  VocabCard,
  Wordbook,
} from '../types/card';

export function sanitizeFirestoreId(rawId: string, fallbackPrefix = 'item'): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function clampStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function clampList(val: unknown, maxItems: number, maxItemLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxItemLen));
}

function sanitizeCardImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.length > 2048) {
    return '';
  }
  return trimmed;
}

const VALID_SOURCE_TYPES = new Set([
  'camera',
  'video',
  'reading',
  'lesson',
  'lookup',
  'csv',
  'wordstore',
  'extension',
]);

export function sanitizeWordbookPayload(
  wb: Wordbook,
  uid: string,
  existingCreatedAt?: Timestamp | FieldValue | null,
) {
  const id = sanitizeFirestoreId(wb.id, 'wb');
  const nowTs = serverTimestamp();
  return {
    id,
    ownerId: uid,
    nameVi: clampStr(wb.nameVi, 80) || 'Sổ từ vựng',
    descriptionVi: clampStr(wb.descriptionVi, 200),
    isDefault: Boolean(wb.isDefault),
    createdAt: existingCreatedAt || nowTs,
    updatedAt: nowTs,
  };
}

export function sanitizeCardPayload(
  card: VocabCard,
  uid: string,
  existingCreatedAt?: Timestamp | FieldValue | null,
) {
  const id = sanitizeFirestoreId(card.id, 'card');
  const nowTs = serverTimestamp();
  const payload: Record<string, unknown> = {
    id,
    ownerId: uid,
    lang: card.lang === 'zh' ? 'zh' : 'en',
    word: clampStr(card.word, 120) || 'vocabulary',
    phonetic: clampStr(card.phonetic, 120),
    partOfSpeech: clampStr(card.partOfSpeech, 40),
    meaningVi: clampStr(card.meaningVi, 240) || 'Từ vựng mới',
    exampleEn: clampStr(card.exampleEn, 320),
    exampleVi: clampStr(card.exampleVi, 320),
    synonyms: clampList(card.synonyms, 6, 80),
    collocations: clampList(card.collocations, 6, 100),
    notes: clampStr(card.notes, 500),
    imageUrl: sanitizeCardImageUrl(card.imageUrl),
    wordbookId: sanitizeFirestoreId(card.wordbookId || 'wb-camera', 'wb'),
    sourceType: VALID_SOURCE_TYPES.has(card.sourceType || '') ? card.sourceType : 'lookup',
    sourceTitle: clampStr(card.sourceTitle, 120),
    addedAt: clampStr(card.addedAt || new Date().toISOString(), 40),
    createdAt: existingCreatedAt || nowTs,
    updatedAt: nowTs,
  };
  if (card.fsrs && typeof card.fsrs === 'object') {
    payload.fsrs = card.fsrs;
  }
  return payload;
}

export function sanitizeUserProfilePayload(
  user: Pick<User, 'uid' | 'email' | 'displayName' | 'photoURL'>,
  settings: AppSettings,
  progress: UserProgress,
  reviewStats: DailyReviewStats,
  existingCreatedAt?: Timestamp | FieldValue | null,
) {
  const nowTs = serverTimestamp();
  return {
    uid: user.uid,
    email: clampStr(user.email, 200),
    displayName: clampStr(user.displayName, 120),
    photoURL: clampStr(user.photoURL, 500),
    settings,
    progress,
    reviewStats,
    createdAt: existingCreatedAt || nowTs,
    updatedAt: nowTs,
  };
}

export function sanitizeExtensionCaptureForFirestore(
  item: ExtensionInboxItem,
  uid: string,
  savedToDeck: boolean,
  existingCreatedAt?: Timestamp | FieldValue | null,
) {
  const id = sanitizeFirestoreId(item.id, 'ext');
  const nowTs = serverTimestamp();
  return {
    id,
    ownerId: uid,
    word: clampStr(item.word, 120) || 'word',
    phonetic: clampStr(item.phonetic, 120),
    partOfSpeech: clampStr(item.partOfSpeech, 40),
    meaningVi: clampStr(item.meaningVi, 240) || 'Từ vựng mới',
    exampleEn: clampStr(item.exampleEn, 320),
    exampleVi: clampStr(item.exampleVi, 320),
    sourceUrl: clampStr(item.sourceUrl, 500),
    sourceTitle: clampStr(item.sourceTitle, 140),
    savedToDeck,
    createdAt: existingCreatedAt || nowTs,
    updatedAt: nowTs,
  };
}

const VALID_EXAM_TRACKS = new Set<MockExamTrack>([
  'office-toeic',
  'ielts-academic',
  'mixed-cefr',
]);

const VALID_EXAM_SKILLS = new Set<MockExamSkill>(['listening', 'grammar', 'reading']);

export function sanitizeExamResultPayload(
  record: ExamResultRecord,
  uid: string,
  existingCreatedAt?: Timestamp | FieldValue | null,
) {
  const id = sanitizeFirestoreId(record.id, 'exam');
  const nowTs = serverTimestamp();
  const totalQuestions = Math.max(1, Math.min(100, Math.round(Number(record.totalQuestions) || 1)));
  const correctCount = Math.max(0, Math.min(totalQuestions, Math.round(Number(record.correctCount) || 0)));
  const scorePercent = Math.max(0, Math.min(100, Math.round(Number(record.scorePercent) || 0)));
  const durationSec = Math.max(0, Math.min(7200, Math.round(Number(record.durationSec) || 0)));
  const track: MockExamTrack = VALID_EXAM_TRACKS.has(record.track) ? record.track : 'mixed-cefr';
  return {
    id,
    ownerId: uid,
    track,
    trackTitleVi: clampStr(record.trackTitleVi, 120) || 'Bài thi thử',
    correctCount,
    totalQuestions,
    scorePercent,
    estimatedBandOrLevel: clampStr(record.estimatedBandOrLevel, 40) || 'B1',
    durationSec,
    completedAt: clampStr(record.completedAt || new Date().toISOString(), 40),
    createdAt: existingCreatedAt || nowTs,
    updatedAt: nowTs,
  };
}

export function sanitizeMistakePayload(
  record: MistakeRecord,
  uid: string,
  existingCreatedAt?: Timestamp | FieldValue | null,
) {
  const id = sanitizeFirestoreId(record.id, 'mistake');
  const nowTs = serverTimestamp();
  const safeOptions = clampList(record.options, 4, 180);
  while (safeOptions.length < 2) {
    safeOptions.push(`Option ${safeOptions.length + 1}`);
  }
  const maxIdx = safeOptions.length - 1;
  const correctIndex = Math.max(0, Math.min(maxIdx, Math.round(Number(record.correctIndex) || 0)));
  const lastWrongIndex = Math.max(
    0,
    Math.min(maxIdx, Math.round(Number(record.lastWrongIndex) || 0)),
  );
  const wrongCount = Math.max(1, Math.min(999, Math.round(Number(record.wrongCount) || 1)));
  const track: MockExamTrack = VALID_EXAM_TRACKS.has(record.track) ? record.track : 'mixed-cefr';
  const skill: MockExamSkill = VALID_EXAM_SKILLS.has(record.skill) ? record.skill : 'grammar';
  return {
    id,
    ownerId: uid,
    track,
    skill,
    promptVi: clampStr(record.promptVi, 180) || 'Chọn đáp án đúng nhất:',
    passageOrScriptEn: clampStr(record.passageOrScriptEn, 900),
    questionEn: clampStr(record.questionEn, 360) || 'Question',
    options: safeOptions,
    correctIndex,
    lastWrongIndex,
    explanationVi: clampStr(record.explanationVi, 500),
    wrongCount,
    resolved: Boolean(record.resolved),
    createdAt: existingCreatedAt || nowTs,
    updatedAt: nowTs,
  };
}

const createdAtRegistry = new Map<string, Timestamp>();

export function clearCreatedAtRegistry() {
  createdAtRegistry.clear();
}

export async function upsertUserProfileToCloud(
  user: User,
  settings: AppSettings,
  progress: UserProgress,
  reviewStats: DailyReviewStats,
): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    let existingCreatedAt = createdAtRegistry.get(path) || null;
    if (!existingCreatedAt) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const ts = snap.data()?.createdAt;
        if (ts instanceof Timestamp) {
          existingCreatedAt = ts;
          createdAtRegistry.set(path, ts);
        }
      }
    }
    const payload = sanitizeUserProfilePayload(
      user,
      settings,
      progress,
      reviewStats,
      existingCreatedAt,
    );
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertWordbookToCloud(uid: string, wb: Wordbook): Promise<void> {
  const safeId = sanitizeFirestoreId(wb.id, 'wb');
  const path = `users/${uid}/wordbooks/${safeId}`;
  try {
    const existingCreatedAt = createdAtRegistry.get(path) || null;
    const payload = sanitizeWordbookPayload({ ...wb, id: safeId }, uid, existingCreatedAt);
    await setDoc(doc(db, 'users', uid, 'wordbooks', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCardToCloud(uid: string, card: VocabCard): Promise<void> {
  const safeId = sanitizeFirestoreId(card.id, 'card');
  const path = `users/${uid}/cards/${safeId}`;
  try {
    const existingCreatedAt = createdAtRegistry.get(path) || null;
    const payload = sanitizeCardPayload({ ...card, id: safeId }, uid, existingCreatedAt);
    await setDoc(doc(db, 'users', uid, 'cards', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCardFromCloud(uid: string, cardId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(cardId, 'card');
  const path = `users/${uid}/cards/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cards', safeId));
    createdAtRegistry.delete(path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertExtensionCaptureToCloud(
  uid: string,
  item: ExtensionInboxItem,
  savedToDeck: boolean,
): Promise<void> {
  const safeId = sanitizeFirestoreId(item.id, 'ext');
  const path = `users/${uid}/extensionCaptures/${safeId}`;
  try {
    const existingCreatedAt = createdAtRegistry.get(path) || null;
    const payload = sanitizeExtensionCaptureForFirestore(
      { ...item, id: safeId },
      uid,
      savedToDeck,
      existingCreatedAt,
    );
    await setDoc(doc(db, 'users', uid, 'extensionCaptures', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertExamResultToCloud(uid: string, record: ExamResultRecord): Promise<void> {
  const safeId = sanitizeFirestoreId(record.id, 'exam');
  const path = `users/${uid}/examResults/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'examResults', safeId);
    // ExamResult is immutable once created on Firestore; skip overwrite if already synced
    if (createdAtRegistry.has(path)) return;
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const ts = snap.data()?.createdAt;
      if (ts instanceof Timestamp) {
        createdAtRegistry.set(path, ts);
      }
      return;
    }
    const payload = sanitizeExamResultPayload({ ...record, id: safeId }, uid, null);
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertMistakeToCloud(uid: string, record: MistakeRecord): Promise<void> {
  const safeId = sanitizeFirestoreId(record.id, 'mistake');
  const path = `users/${uid}/mistakes/${safeId}`;
  try {
    const ref = doc(db, 'users', uid, 'mistakes', safeId);
    let existingCreatedAt = createdAtRegistry.get(path) || null;
    if (!existingCreatedAt) {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const ts = snap.data()?.createdAt;
        if (ts instanceof Timestamp) {
          existingCreatedAt = ts;
          createdAtRegistry.set(path, ts);
        }
      }
    }
    const payload = sanitizeMistakePayload({ ...record, id: safeId }, uid, existingCreatedAt);
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMistakeFromCloud(uid: string, mistakeId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(mistakeId, 'mistake');
  const path = `users/${uid}/mistakes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'mistakes', safeId));
    createdAtRegistry.delete(path);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserCloudCollections(
  uid: string,
  handlers: {
    onProfile?: (data: {
      settings?: AppSettings;
      progress?: UserProgress;
      reviewStats?: DailyReviewStats;
    }) => void;
    onWordbooks: (wordbooks: Wordbook[]) => void;
    onCards: (cards: VocabCard[]) => void;
    onExtensionCaptures?: (items: ExtensionInboxItem[]) => void;
    onExamResults?: (items: ExamResultRecord[]) => void;
    onMistakes?: (items: MistakeRecord[]) => void;
  },
): () => void {
  const profilePath = `users/${uid}`;
  const unsubProfile = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (snap.exists()) {
        const raw = snap.data();
        if (raw.createdAt instanceof Timestamp) {
          createdAtRegistry.set(profilePath, raw.createdAt);
        }
        handlers.onProfile?.({
          settings: raw.settings as AppSettings | undefined,
          progress: raw.progress as UserProgress | undefined,
          reviewStats: raw.reviewStats as DailyReviewStats | undefined,
        });
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, profilePath);
    },
  );

  const wordbooksPath = `users/${uid}/wordbooks`;
  const unsubWordbooks = onSnapshot(
    collection(db, 'users', uid, 'wordbooks'),
    (snap) => {
      const list: Wordbook[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.createdAt instanceof Timestamp) {
          createdAtRegistry.set(`${wordbooksPath}/${docSnap.id}`, d.createdAt);
        }
        list.push({
          id: String(d.id || docSnap.id),
          nameVi: String(d.nameVi || 'Sổ từ'),
          descriptionVi: String(d.descriptionVi || ''),
          isDefault: Boolean(d.isDefault),
          createdAt:
            d.createdAt instanceof Timestamp
              ? d.createdAt.toDate().toISOString()
              : new Date().toISOString(),
        });
      });
      handlers.onWordbooks(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, wordbooksPath);
    },
  );

  const cardsPath = `users/${uid}/cards`;
  const unsubCards = onSnapshot(
    collection(db, 'users', uid, 'cards'),
    (snap) => {
      const list: VocabCard[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.createdAt instanceof Timestamp) {
          createdAtRegistry.set(`${cardsPath}/${docSnap.id}`, d.createdAt);
        }
        list.push({
          id: String(d.id || docSnap.id),
          lang: d.lang === 'zh' ? 'zh' : 'en',
          word: String(d.word || ''),
          phonetic: String(d.phonetic || ''),
          partOfSpeech: typeof d.partOfSpeech === 'string' ? d.partOfSpeech : undefined,
          meaningVi: String(d.meaningVi || ''),
          exampleEn: String(d.exampleEn || ''),
          exampleVi: String(d.exampleVi || ''),
          synonyms: Array.isArray(d.synonyms) ? (d.synonyms as string[]) : undefined,
          collocations: Array.isArray(d.collocations) ? (d.collocations as string[]) : undefined,
          notes: typeof d.notes === 'string' ? d.notes : undefined,
          imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : '',
          wordbookId: typeof d.wordbookId === 'string' ? d.wordbookId : 'wb-camera',
          sourceType: VALID_SOURCE_TYPES.has(d.sourceType) ? d.sourceType : 'lookup',
          sourceTitle: typeof d.sourceTitle === 'string' ? d.sourceTitle : undefined,
          addedAt: String(d.addedAt || new Date().toISOString()),
          fsrs: d.fsrs,
        });
      });
      handlers.onCards(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, cardsPath);
    },
  );

  const capturesPath = `users/${uid}/extensionCaptures`;
  const unsubCaptures = onSnapshot(
    collection(db, 'users', uid, 'extensionCaptures'),
    (snap) => {
      if (!handlers.onExtensionCaptures) return;
      const list: ExtensionInboxItem[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.createdAt instanceof Timestamp) {
          createdAtRegistry.set(`${capturesPath}/${docSnap.id}`, d.createdAt);
        }
        list.push({
          id: String(d.id || docSnap.id),
          word: String(d.word || ''),
          phonetic: String(d.phonetic || ''),
          partOfSpeech: String(d.partOfSpeech || ''),
          meaningVi: String(d.meaningVi || ''),
          exampleEn: String(d.exampleEn || ''),
          exampleVi: String(d.exampleVi || ''),
          sourceUrl: String(d.sourceUrl || ''),
          sourceTitle: String(d.sourceTitle || ''),
          savedToDeck: Boolean(d.savedToDeck),
          capturedAt:
            d.createdAt instanceof Timestamp
              ? d.createdAt.toDate().toISOString()
              : new Date().toISOString(),
        });
      });
      handlers.onExtensionCaptures(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, capturesPath);
    },
  );

  const examResultsPath = `users/${uid}/examResults`;
  const unsubExamResults = onSnapshot(
    collection(db, 'users', uid, 'examResults'),
    (snap) => {
      if (!handlers.onExamResults) return;
      const list: ExamResultRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.createdAt instanceof Timestamp) {
          createdAtRegistry.set(`${examResultsPath}/${docSnap.id}`, d.createdAt);
        }
        const track: MockExamTrack = VALID_EXAM_TRACKS.has(d.track) ? d.track : 'mixed-cefr';
        list.push({
          id: String(d.id || docSnap.id),
          track,
          trackTitleVi: String(d.trackTitleVi || 'Bài thi thử'),
          correctCount: Number(d.correctCount) || 0,
          totalQuestions: Math.max(1, Number(d.totalQuestions) || 1),
          scorePercent: Number(d.scorePercent) || 0,
          estimatedBandOrLevel: String(d.estimatedBandOrLevel || 'B1'),
          durationSec: Number(d.durationSec) || 0,
          completedAt: String(
            d.completedAt ||
              (d.createdAt instanceof Timestamp
                ? d.createdAt.toDate().toISOString()
                : new Date().toISOString()),
          ),
        });
      });
      handlers.onExamResults(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, examResultsPath);
    },
  );

  const mistakesPath = `users/${uid}/mistakes`;
  const unsubMistakes = onSnapshot(
    collection(db, 'users', uid, 'mistakes'),
    (snap) => {
      if (!handlers.onMistakes) return;
      const list: MistakeRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (d.createdAt instanceof Timestamp) {
          createdAtRegistry.set(`${mistakesPath}/${docSnap.id}`, d.createdAt);
        }
        const track: MockExamTrack = VALID_EXAM_TRACKS.has(d.track) ? d.track : 'mixed-cefr';
        const skill: MockExamSkill = VALID_EXAM_SKILLS.has(d.skill) ? d.skill : 'grammar';
        list.push({
          id: String(d.id || docSnap.id),
          track,
          skill,
          promptVi: String(d.promptVi || ''),
          passageOrScriptEn: String(d.passageOrScriptEn || ''),
          questionEn: String(d.questionEn || ''),
          options: Array.isArray(d.options) ? (d.options as string[]) : [],
          correctIndex: Number(d.correctIndex) || 0,
          lastWrongIndex: Number(d.lastWrongIndex) || 0,
          explanationVi: String(d.explanationVi || ''),
          wrongCount: Math.max(1, Number(d.wrongCount) || 1),
          resolved: Boolean(d.resolved),
          updatedAt:
            d.updatedAt instanceof Timestamp
              ? d.updatedAt.toDate().toISOString()
              : new Date().toISOString(),
        });
      });
      handlers.onMistakes(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, mistakesPath);
    },
  );

  return () => {
    unsubProfile();
    unsubWordbooks();
    unsubCards();
    unsubCaptures();
    unsubExamResults();
    unsubMistakes();
  };
}
