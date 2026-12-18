import type { UserProgress, VocabCard } from '../types/card';

export interface LevelInfo {
  level: number;
  titleVi: string;
  currentLevelXp: number;
  xpForNextLevel: number;
  progressPercent: number;
}

export interface BadgeInfo {
  id: string;
  titleVi: string;
  descriptionVi: string;
  unlocked: boolean;
}

export interface DayActivityPoint {
  date: string;
  label: string;
  count: number;
}

const LEVEL_THRESHOLDS = [0, 50, 150, 300, 500, 800, 1200, 1700, 2300, 3000];
const LEVEL_TITLES = [
  'Người mới bắt đầu',
  'Khám phá quanh nhà',
  'Tích lũy vững vàng',
  'Người học chăm chỉ',
  'Thông thạo đồ vật',
  'Phản xạ nhanh nhạy',
  'Chuyên gia từ vựng',
  'Bậc thầy ghi nhớ',
  'Học giả ngôn ngữ',
  'Huyền thoại LinguaLens',
];

export function computeLevelFromXp(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let levelIdx = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i += 1) {
    if (safeXp >= LEVEL_THRESHOLDS[i]) {
      levelIdx = i;
    } else {
      break;
    }
  }
  const currentFloor = LEVEL_THRESHOLDS[levelIdx];
  const nextCeiling =
    levelIdx + 1 < LEVEL_THRESHOLDS.length
      ? LEVEL_THRESHOLDS[levelIdx + 1]
      : currentFloor + 1000;
  const span = Math.max(1, nextCeiling - currentFloor);
  const currentLevelXp = safeXp - currentFloor;
  const progressPercent = Math.min(100, Math.round((currentLevelXp / span) * 100));

  return {
    level: levelIdx + 1,
    titleVi: LEVEL_TITLES[levelIdx] ?? 'Người học chăm chỉ',
    currentLevelXp,
    xpForNextLevel: span,
    progressPercent,
  };
}

function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function formatLocalDateStr(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function recordActivityProgress(
  progress: UserProgress,
  xpEarned: number,
  unitsCompleted: number,
  todayStr: string = formatLocalDateStr(new Date()),
): UserProgress {
  const nextActivity = {
    ...progress.activityByDate,
    [todayStr]: (progress.activityByDate[todayStr] ?? 0) + Math.max(0, unitsCompleted),
  };

  let nextStreak = progress.currentStreak;
  if (progress.lastActiveDate === todayStr) {
    nextStreak = Math.max(1, progress.currentStreak);
  } else if (
    progress.lastActiveDate &&
    addDaysToDateStr(progress.lastActiveDate, 1) === todayStr
  ) {
    nextStreak = progress.currentStreak + 1;
  } else {
    nextStreak = 1;
  }

  return {
    ...progress,
    xp: progress.xp + Math.max(0, xpEarned),
    currentStreak: nextStreak,
    longestStreak: Math.max(progress.longestStreak, nextStreak),
    lastActiveDate: todayStr,
    activityByDate: nextActivity,
  };
}

export function getMasteredWordCount(cards: VocabCard[]): number {
  return cards.filter((card) => (card.fsrs?.scheduled_days ?? 0) >= 21).length;
}

export function getTodayActivityCount(
  progress: UserProgress,
  todayStr: string = formatLocalDateStr(new Date()),
): number {
  return progress.activityByDate[todayStr] ?? 0;
}

export function getLastNDaysActivity(
  progress: UserProgress,
  days: number,
  now: Date = new Date(),
): DayActivityPoint[] {
  const todayStr = formatLocalDateStr(now);
  const result: DayActivityPoint[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const date = addDaysToDateStr(todayStr, -offset);
    const [, month, day] = date.split('-');
    result.push({
      date,
      label: `${day}/${month}`,
      count: progress.activityByDate[date] ?? 0,
    });
  }
  return result;
}

export function getBadgesStatus(progress: UserProgress, cards: VocabCard[]): BadgeInfo[] {
  const mastered = getMasteredWordCount(cards);
  return [
    {
      id: 'first-card',
      titleVi: 'Khởi đầu nhanh',
      descriptionVi: 'Lưu từ vựng đầu tiên vào bộ thẻ',
      unlocked: cards.length >= 1,
    },
    {
      id: 'collector-10',
      titleVi: 'Bộ sưu tập 10 từ',
      descriptionVi: 'Sở hữu từ 10 thẻ từ vựng trở lên',
      unlocked: cards.length >= 10,
    },
    {
      id: 'streak-3',
      titleVi: 'Chuỗi 3 ngày',
      descriptionVi: 'Duy trì học 3 ngày liên tiếp',
      unlocked: progress.longestStreak >= 3,
    },
    {
      id: 'streak-7',
      titleVi: 'Bền bỉ 7 ngày',
      descriptionVi: 'Duy trì học 7 ngày liên tiếp',
      unlocked: progress.longestStreak >= 7,
    },
    {
      id: 'game-starter',
      titleVi: 'Chăm chơi ôn từ',
      descriptionVi: 'Hoàn thành ít nhất 1 vòng trò chơi',
      unlocked: progress.gamesPlayedCount >= 1,
    },
    {
      id: 'mastered-5',
      titleVi: 'Nhớ sâu dài lâu',
      descriptionVi: 'Có 5 từ đạt lịch ôn từ 21 ngày trở lên',
      unlocked: mastered >= 5,
    },
  ];
}
