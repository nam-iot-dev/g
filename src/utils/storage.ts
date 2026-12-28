import { buildInitialSampleCards } from '../data/mockCards';
import type {
  AppSettings,
  CefrLevel,
  DailyGoal,
  DailyReviewStats,
  ExamResultRecord,
  MistakeRecord,
  UserProgress,
  VideoLesson,
  VocabCard,
  Wordbook,
} from '../types/card';
import { DEFAULT_MAX_SCENE_OBJECTS, clampMaxSceneObjects } from './sceneConfig';
import { buildDefaultWordbooks } from './wordbookLogic';

const KEYS = {
  initialized: 'lingualens_v1_initialized',
  cards: 'lingualens_v1_cards',
  settings: 'lingualens_v1_settings',
  reviewStats: 'lingualens_v1_review_stats',
  progress: 'lingualens_v1_progress',
  wordbooks: 'lingualens_v1_wordbooks',
  customVideos: 'lingualens_v1_custom_videos',
  examResults: 'lingualens_v1_exam_results',
  mistakes: 'lingualens_v1_mistakes',
};

export const DEFAULT_SETTINGS: AppSettings = {
  newCardsPerDay: 10,
  dailyGoal: 10,
  themeMode: 'system',
  speechSpeed: 'normal',
  reminderEnabled: false,
  reminderTime: '20:00',
  maxSceneObjects: DEFAULT_MAX_SCENE_OBJECTS,
};

export const DEFAULT_PROGRESS: UserProgress = {
  xp: 0,
  currentStreak: 0,
  longestStreak: 0,
  lastActiveDate: null,
  activityByDate: {},
  placementLevel: null,
  completedLessonIds: [],
  completedVideoIds: [],
  gamesPlayedCount: 0,
  dictationCompletedCount: 0,
  readingCompletedCount: 0,
  speakingCompletedCount: 0,
  hearts: 5,
  gems: 50,
  streakFreezes: 0,
};

export function getTodayDateStr(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function loadCardsFromStorage(): { cards: VocabCard[]; error: string | null } {
  try {
    const initialized = window.localStorage.getItem(KEYS.initialized);
    if (!initialized) {
      const starter = buildInitialSampleCards();
      window.localStorage.setItem(KEYS.initialized, '1');
      window.localStorage.setItem(KEYS.cards, JSON.stringify(starter));
      return { cards: starter, error: null };
    }
    const raw = window.localStorage.getItem(KEYS.cards);
    if (!raw) return { cards: [], error: null };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { cards: [], error: 'Không thể đọc dữ liệu bộ thẻ.' };
    }
    return { cards: parsed as VocabCard[], error: null };
  } catch {
    return { cards: [], error: 'Không thể đọc bộ nhớ trình duyệt.' };
  }
}

export function saveCardsToStorage(cards: VocabCard[]): void {
  try {
    window.localStorage.setItem(KEYS.initialized, '1');
    window.localStorage.setItem(KEYS.cards, JSON.stringify(cards));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadWordbooksFromStorage(): Wordbook[] {
  try {
    const raw = window.localStorage.getItem(KEYS.wordbooks);
    if (!raw) {
      const defaults = buildDefaultWordbooks();
      window.localStorage.setItem(KEYS.wordbooks, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return buildDefaultWordbooks();
    }
    return parsed as Wordbook[];
  } catch {
    return buildDefaultWordbooks();
  }
}

export function saveWordbooksToStorage(wordbooks: Wordbook[]): void {
  try {
    window.localStorage.setItem(KEYS.wordbooks, JSON.stringify(wordbooks));
  } catch {
    // Ignore storage errors
  }
}

export function loadCustomVideosFromStorage(): VideoLesson[] {
  try {
    const raw = window.localStorage.getItem(KEYS.customVideos);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as VideoLesson[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomVideosToStorage(videos: VideoLesson[]): void {
  try {
    window.localStorage.setItem(KEYS.customVideos, JSON.stringify(videos));
  } catch {
    // Ignore storage errors
  }
}

function isValidDailyGoal(val: unknown): val is DailyGoal {
  return val === 5 || val === 10 || val === 20 || val === 30;
}

export function loadSettingsFromStorage(): AppSettings {
  try {
    const raw = window.localStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const validTime =
      typeof parsed.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.reminderTime)
        ? parsed.reminderTime
        : '20:00';
    return {
      newCardsPerDay:
        parsed.newCardsPerDay === 5 || parsed.newCardsPerDay === 10 || parsed.newCardsPerDay === 20
          ? parsed.newCardsPerDay
          : 10,
      dailyGoal: isValidDailyGoal(parsed.dailyGoal) ? parsed.dailyGoal : 10,
      themeMode:
        parsed.themeMode === 'system' || parsed.themeMode === 'light' || parsed.themeMode === 'dark'
          ? parsed.themeMode
          : 'system',
      speechSpeed:
        parsed.speechSpeed === 'normal' || parsed.speechSpeed === 'slow'
          ? parsed.speechSpeed
          : 'normal',
      reminderEnabled: Boolean(parsed.reminderEnabled),
      reminderTime: validTime,
      maxSceneObjects: clampMaxSceneObjects(parsed.maxSceneObjects),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettingsToStorage(settings: AppSettings): void {
  try {
    window.localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadDailyReviewStats(): DailyReviewStats {
  const today = getTodayDateStr();
  try {
    const raw = window.localStorage.getItem(KEYS.reviewStats);
    if (!raw) {
      return { date: today, newCardsReviewedToday: 0, reviewedTodayCount: 0 };
    }
    const parsed = JSON.parse(raw) as DailyReviewStats;
    if (parsed.date !== today) {
      return { date: today, newCardsReviewedToday: 0, reviewedTodayCount: 0 };
    }
    return {
      date: today,
      newCardsReviewedToday: Number(parsed.newCardsReviewedToday) || 0,
      reviewedTodayCount: Number(parsed.reviewedTodayCount) || 0,
    };
  } catch {
    return { date: today, newCardsReviewedToday: 0, reviewedTodayCount: 0 };
  }
}

export function saveDailyReviewStats(stats: DailyReviewStats): void {
  try {
    window.localStorage.setItem(KEYS.reviewStats, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}

function isValidLevel(lvl: unknown): lvl is CefrLevel {
  return lvl === 'A1' || lvl === 'A2' || lvl === 'B1' || lvl === 'B2';
}

export function loadProgressFromStorage(): UserProgress {
  try {
    const raw = window.localStorage.getItem(KEYS.progress);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const activityByDate: Record<string, number> = {};
    if (parsed.activityByDate && typeof parsed.activityByDate === 'object') {
      for (const [k, v] of Object.entries(parsed.activityByDate)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && v >= 0) {
          activityByDate[k] = v;
        }
      }
    }
    return {
      xp: Math.max(0, Number(parsed.xp) || 0),
      currentStreak: Math.max(0, Number(parsed.currentStreak) || 0),
      longestStreak: Math.max(0, Number(parsed.longestStreak) || 0),
      lastActiveDate:
        typeof parsed.lastActiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.lastActiveDate)
          ? parsed.lastActiveDate
          : null,
      activityByDate,
      placementLevel: isValidLevel(parsed.placementLevel) ? parsed.placementLevel : null,
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds.filter((id): id is string => typeof id === 'string')
        : [],
      completedVideoIds: Array.isArray(parsed.completedVideoIds)
        ? parsed.completedVideoIds.filter((id): id is string => typeof id === 'string')
        : [],
      gamesPlayedCount: Math.max(0, Number(parsed.gamesPlayedCount) || 0),
      dictationCompletedCount: Math.max(0, Number(parsed.dictationCompletedCount) || 0),
      readingCompletedCount: Math.max(0, Number(parsed.readingCompletedCount) || 0),
      speakingCompletedCount: Math.max(0, Number(parsed.speakingCompletedCount) || 0),
      hearts:
        typeof parsed.hearts === 'number'
          ? Math.max(0, Math.min(5, Math.floor(parsed.hearts)))
          : 5,
      gems:
        typeof parsed.gems === 'number'
          ? Math.max(0, Math.floor(parsed.gems))
          : 50,
      streakFreezes:
        typeof parsed.streakFreezes === 'number'
          ? Math.max(0, Math.floor(parsed.streakFreezes))
          : 0,
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgressToStorage(progress: UserProgress): void {
  try {
    window.localStorage.setItem(KEYS.progress, JSON.stringify(progress));
  } catch {
    // Ignore storage errors
  }
}

export function loadExamResultsFromStorage(): ExamResultRecord[] {
  try {
    const raw = window.localStorage.getItem(KEYS.examResults);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExamResultRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveExamResultsToStorage(results: ExamResultRecord[]): void {
  try {
    window.localStorage.setItem(KEYS.examResults, JSON.stringify(results.slice(0, 50)));
  } catch {
    // Ignore storage errors
  }
}

export function loadMistakesFromStorage(): MistakeRecord[] {
  try {
    const raw = window.localStorage.getItem(KEYS.mistakes);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MistakeRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveMistakesToStorage(mistakes: MistakeRecord[]): void {
  try {
    window.localStorage.setItem(KEYS.mistakes, JSON.stringify(mistakes.slice(0, 150)));
  } catch {
    // Ignore storage errors
  }
}

export function clearAllUserData(): void {
  try {
    window.localStorage.setItem(KEYS.initialized, '1');
    window.localStorage.setItem(KEYS.cards, JSON.stringify([]));
    window.localStorage.setItem(KEYS.wordbooks, JSON.stringify(buildDefaultWordbooks()));
    window.localStorage.setItem(KEYS.customVideos, JSON.stringify([]));
    window.localStorage.setItem(KEYS.examResults, JSON.stringify([]));
    window.localStorage.setItem(KEYS.mistakes, JSON.stringify([]));
    window.localStorage.setItem(
      KEYS.reviewStats,
      JSON.stringify({
        date: getTodayDateStr(),
        newCardsReviewedToday: 0,
        reviewedTodayCount: 0,
      }),
    );
    window.localStorage.setItem(KEYS.settings, JSON.stringify(DEFAULT_SETTINGS));
    window.localStorage.setItem(KEYS.progress, JSON.stringify(DEFAULT_PROGRESS));
  } catch {
    // Ignore storage errors
  }
}
