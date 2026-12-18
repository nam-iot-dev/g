import { Award, CheckCircle2, Flame, Lock, Target, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { DailyGoal, DailyReviewStats, UserProgress, VocabCard } from '../types/card';
import {
  computeLevelFromXp,
  getBadgesStatus,
  getLastNDaysActivity,
  getMasteredWordCount,
  getTodayActivityCount,
} from '../utils/gamification';
import { computeDailyQuests } from '../utils/questsLogic';

interface StatsPanelProps {
  cards: VocabCard[];
  progress: UserProgress;
  reviewStats: DailyReviewStats;
  dailyGoal: DailyGoal;
}

export function StatsPanel({ cards, progress, reviewStats, dailyGoal }: StatsPanelProps) {
  const [chartDays, setChartDays] = useState<7 | 30>(7);

  const levelInfo = useMemo(() => computeLevelFromXp(progress.xp), [progress.xp]);
  const masteredCount = useMemo(() => getMasteredWordCount(cards), [cards]);
  const todayCount = useMemo(() => getTodayActivityCount(progress), [progress]);
  const badges = useMemo(() => getBadgesStatus(progress, cards), [progress, cards]);
  const dailyQuests = useMemo(
    () => computeDailyQuests(progress, reviewStats, todayCount),
    [progress, reviewStats, todayCount],
  );

  const skillLevels = useMemo(
    () => [
      {
        label: 'Từ vựng Sổ từ',
        value: cards.length,
        target: 40,
        unit: 'từ',
        color: 'bg-[#2563EB] dark:bg-[#60A5FA]',
      },
      {
        label: 'Nghe & Chép chính tả',
        value: progress.dictationCompletedCount + progress.completedVideoIds.length * 2,
        target: 15,
        unit: 'lượt',
        color: 'bg-[#2563EB] dark:bg-[#3B82F6]',
      },
      {
        label: 'Phát âm & Nói',
        value: progress.speakingCompletedCount,
        target: 15,
        unit: 'lượt',
        color: 'bg-[#059669] dark:bg-[#34D399]',
      },
      {
        label: 'Đọc hiểu & Ngữ pháp',
        value: progress.readingCompletedCount + progress.completedLessonIds.length * 2,
        target: 15,
        unit: 'bài',
        color: 'bg-[#D97706] dark:bg-[#FBBF24]',
      },
      {
        label: 'Trò chơi phản xạ',
        value: progress.gamesPlayedCount,
        target: 12,
        unit: 'ván',
        color: 'bg-[#4338CA] dark:bg-[#818CF8]',
      },
    ],
    [cards.length, progress],
  );

  const series7 = useMemo(() => getLastNDaysActivity(progress, 7), [progress]);
  const series30 = useMemo(() => getLastNDaysActivity(progress, 30), [progress]);
  const activeSeries = chartDays === 7 ? series7 : series30;
  const maxBar = Math.max(dailyGoal, ...activeSeries.map((d) => d.count), 1);

  const goalPercent = Math.min(100, Math.round((todayCount / dailyGoal) * 100));

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Unified 4-Column Telemetry Strip */}
      <div className="studio-card rounded-2xl overflow-hidden grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--border-hairline)]">
        <div className="p-5 space-y-1">
          <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
            <Flame className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
            <span>Chuỗi ngày</span>
          </div>
          <p className="font-display-serif text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums leading-tight">
            {progress.currentStreak} ngày
          </p>
          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Kỷ lục: {progress.longestStreak} ngày
          </p>
        </div>

        <div className="p-5 space-y-1">
          <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
            <Target className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
            <span>Hôm nay</span>
          </div>
          <p className="font-display-serif text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums leading-tight">
            {todayCount}/{dailyGoal}
          </p>
          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Đạt {goalPercent}% mục tiêu
          </p>
        </div>

        <div className="p-5 space-y-1">
          <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
            <Trophy className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
            <span>Cấp {levelInfo.level}</span>
          </div>
          <p className="font-display-serif text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums leading-tight">
            {progress.xp} XP
          </p>
          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] truncate">
            {levelInfo.titleVi}
          </p>
        </div>

        <div className="p-5 space-y-1">
          <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
            <Award className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
            <span>Đã thuộc</span>
          </div>
          <p className="font-display-serif text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums leading-tight">
            {masteredCount}/{cards.length}
          </p>
          <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            Chu kỳ từ 21 ngày
          </p>
        </div>
      </div>

      {/* Daily Goal & Level Progress Bars */}
      <div className="studio-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 text-[15px]">
            <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Mục tiêu hôm nay
            </span>
            <span className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {todayCount} / {dailyGoal} hoạt động
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#059669] dark:bg-[#34D399] transition-all duration-300"
              style={{ width: `${goalPercent}%` }}
            />
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between gap-3 text-[15px]">
            <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Tiến độ cấp {levelInfo.level} · {levelInfo.titleVi}
            </span>
            <span className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {levelInfo.currentLevelXp}/{levelInfo.xpForNextLevel} XP
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2563EB] dark:bg-[#60A5FA] transition-all duration-300"
              style={{ width: `${levelInfo.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Daily Quests */}
      <div className="studio-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <h2 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Nhiệm vụ hằng ngày
          </h2>
          <span className="text-[14px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            {dailyQuests.filter((q) => q.completed).length}/{dailyQuests.length} hoàn thành
          </span>
        </div>

        <div className="divide-y divide-[var(--border-hairline)]">
          {dailyQuests.map((quest) => {
            const pct = Math.min(100, Math.round((quest.current / Math.max(1, quest.target)) * 100));
            return (
              <div key={quest.id} className="px-5 py-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2
                      className={`w-5 h-5 shrink-0 ${
                        quest.completed
                          ? 'text-[#059669] dark:text-[#34D399]'
                          : 'text-[#64748B]/40 dark:text-[#94A3B8]/40'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {quest.titleVi}
                    </span>
                  </div>
                  <span className="text-[13px] font-semibold text-[#D97706] dark:text-[#FBBF24] tabular-nums shrink-0">
                    +{quest.xpReward} XP
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-1.5 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        quest.completed
                          ? 'bg-[#059669] dark:bg-[#34D399]'
                          : 'bg-[#2563EB] dark:bg-[#60A5FA]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[13px] text-[#64748B] dark:text-[#94A3B8] tabular-nums shrink-0">
                    {quest.current}/{quest.target}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5-Skill Proficiency Matrix */}
      <div className="studio-card rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          Cân bằng 5 kỹ năng tiếng Anh
        </h2>
        <div className="space-y-3.5">
          {skillLevels.map((skill) => {
            const pct = Math.min(100, Math.round((skill.value / skill.target) * 100));
            return (
              <div key={skill.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-[14px]">
                  <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                    {skill.label}
                  </span>
                  <span className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {skill.value} {skill.unit} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${skill.color} transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 7-day / 30-day bar chart */}
      <div className="studio-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Hoạt động học tập
          </h2>
          <div className="inline-flex border-b border-[var(--border-hairline)] gap-1">
            <button
              type="button"
              onClick={() => setChartDays(7)}
              aria-pressed={chartDays === 7}
              className={`min-h-[38px] px-3 text-[14px] font-semibold cursor-pointer border-b-2 transition-colors ${
                chartDays === 7
                  ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-transparent text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              7 ngày
            </button>
            <button
              type="button"
              onClick={() => setChartDays(30)}
              aria-pressed={chartDays === 30}
              className={`min-h-[38px] px-3 text-[14px] font-semibold cursor-pointer border-b-2 transition-colors ${
                chartDays === 30
                  ? 'border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-transparent text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              30 ngày
            </button>
          </div>
        </div>

        <div className="w-full">
          <svg
            viewBox={`0 0 ${activeSeries.length * 24} 110`}
            role="img"
            aria-label={`Biểu đồ số lượt học trong ${chartDays} ngày qua`}
            className="w-full h-36 overflow-visible"
          >
            {activeSeries.map((pt, idx) => {
              const barH = Math.max(4, Math.round((pt.count / maxBar) * 90));
              const x = idx * 24 + 4;
              const y = 100 - barH;
              return (
                <g key={pt.date}>
                  <title>{`${pt.label}: ${pt.count} lượt`}</title>
                  <rect
                    x={x}
                    y={y}
                    width={16}
                    height={barH}
                    rx={4}
                    fill={pt.count > 0 ? '#2563EB' : '#D6D1C7'}
                  />
                </g>
              );
            })}
          </svg>
          <div className="flex items-center justify-between text-[13px] text-[#64748B] dark:text-[#94A3B8] pt-1">
            <span>{activeSeries[0]?.label}</span>
            <span>{activeSeries[activeSeries.length - 1]?.label}</span>
          </div>
        </div>
      </div>

      {/* 30-day calendar streak grid */}
      <div className="studio-card rounded-2xl p-5 sm:p-6 space-y-3">
        <h2 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          Lịch học 30 ngày gần đây
        </h2>
        <div className="grid grid-cols-10 gap-2">
          {series30.map((day) => {
            const active = day.count > 0;
            const strong = day.count >= dailyGoal;
            return (
              <div
                key={day.date}
                title={`${day.label}: ${day.count} lượt`}
                aria-label={`${day.label}: ${day.count} lượt`}
                className={`aspect-square rounded-lg border ${
                  strong
                    ? 'bg-[#059669] border-[#059669]'
                    : active
                      ? 'bg-[#2563EB]/75 border-[#2563EB]'
                      : 'bg-[#F1F5F9] dark:bg-[#1E293B] border-[var(--border-hairline)]'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Achievement badges */}
      <div className="space-y-3">
        <h2 className="font-display-serif text-[19px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          Huy hiệu thành tích
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`studio-card rounded-2xl p-4 flex items-start gap-3 ${
                badge.unlocked
                  ? 'border-[#059669]/35 bg-[#059669]/[0.03] dark:bg-[#34D399]/[0.05]'
                  : 'opacity-75'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  badge.unlocked
                    ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399]'
                    : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {badge.unlocked ? (
                  <Award className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Lock className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-0.5">
                <div className="text-[15px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {badge.titleVi}
                </div>
                <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                  {badge.descriptionVi}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
