import type { DailyQuest, DailyReviewStats, UserProgress } from '../types/card';

export interface HeatmapDay {
  dateStr: string;
  count: number;
  level: 0 | 1 | 2 | 3;
}

export function computeDailyQuests(
  progress: UserProgress,
  reviewStats: DailyReviewStats,
  todayActivityCount: number,
): DailyQuest[] {
  const reviewedToday = Math.max(0, reviewStats.reviewedTodayCount);
  const speakingCount = Math.max(0, progress.speakingCompletedCount);
  const gamesCount = Math.max(0, progress.gamesPlayedCount);

  return [
    {
      id: 'q-review',
      titleVi: 'Ôn tập ít nhất 5 thẻ FSRS hôm nay',
      current: Math.min(5, reviewedToday),
      target: 5,
      xpReward: 30,
      completed: reviewedToday >= 5,
    },
    {
      id: 'q-active',
      titleVi: 'Tích lũy 3 hoạt động học tập trong ngày',
      current: Math.min(3, todayActivityCount),
      target: 3,
      xpReward: 20,
      completed: todayActivityCount >= 3,
    },
    {
      id: 'q-speaking',
      titleVi: 'Thực hành Nhại giọng hoặc Đóng vai 1 lần',
      current: Math.min(1, speakingCount),
      target: 1,
      xpReward: 25,
      completed: speakingCount >= 1,
    },
    {
      id: 'q-game',
      titleVi: 'Hoàn thành 1 lượt Trò chơi ôn từ',
      current: Math.min(1, gamesCount),
      target: 1,
      xpReward: 20,
      completed: gamesCount >= 1,
    },
  ];
}

export function buildActivityHeatmap(
  activityByDate: Record<string, number>,
  days: number = 28,
  now: Date = new Date(),
): HeatmapDay[] {
  const result: HeatmapDay[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    const count = Math.max(0, activityByDate[dateStr] ?? 0);
    const level: HeatmapDay['level'] =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : 3;
    result.push({ dateStr, count, level });
  }
  return result;
}
