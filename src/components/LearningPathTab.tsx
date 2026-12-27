import {
  ArrowRight,
  BookMarked,
  BookOpen,
  BookOpenText,
  BookmarkCheck,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Film,
  Flame,
  Gem,
  GraduationCap,
  Heart,
  Layers,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { LEARNING_PATH_UNITS } from '../data/learningPathData';
import type {
  DailyGoal,
  IdentifiedCandidate,
  KnowledgeMode,
  LearningPathLesson,
  LessonExercise,
  SpeechSpeed,
  UserProgress,
  VocabCard,
} from '../types/card';
import { isCardInDeck } from '../utils/deckLogic';
import { computeLevelFromXp } from '../utils/gamification';
import { playCorrectSfx, playGemSfx, playTapSfx } from '../utils/sfx';
import { speakEnglishWord, type EnglishAccent } from '../utils/speech';
import { getCardMasteryTier } from '../utils/wordbookLogic';
import { InteractiveLessonModal } from './InteractiveLessonModal';

interface LearningPathTabProps {
  cards: VocabCard[];
  progress: UserProgress;
  todayCount: number;
  dailyGoal: DailyGoal;
  dueCount: number;
  defaultSpeechSpeed: SpeechSpeed;
  activeDates?: string[];
  onLoseHeart: () => void;
  onRestoreHeartWithReview: () => void;
  onBuyHeartWithGems: () => void;
  onBuyStreakFreezeWithGems: () => void;
  onCompletePathLesson: (lesson: LearningPathLesson, accuracyPct: number) => void;
  onSaveVocabToDeck: (candidate: IdentifiedCandidate) => void;
  onOpenVideoLesson: (videoId: string) => void;
  onGoToCapture: () => void;
  onGoToRoleplay: () => void;
  onGoToPlacement: () => void;
  onOpenKnowledge?: (mode?: KnowledgeMode) => void;
  onNoVoice: () => void;
}

const UNIT_ARTWORK: Record<string, { src: string; alt: string }> = {
  'unit-1': {
    src: '/src/assets/images/unit_cafe_scene_1796003442686.jpg',
    alt: 'Minh họa bàn cà phê và đồ vật hằng ngày',
  },
  'unit-2': {
    src: '/src/assets/images/unit_morning_scene_1796003443692.jpg',
    alt: 'Minh họa buổi sáng tại nhà và nối âm',
  },
  'unit-3': {
    src: '/src/assets/images/unit_office_scene_1796003443789.jpg',
    alt: 'Minh họa họp nhóm công sở và thuyết trình',
  },
  'unit-4': {
    src: '/src/assets/images/unit_travel_scene_1796003444699.jpg',
    alt: 'Minh họa du lịch quốc tế và sân bay',
  },
};

const LUMI_LIGHT_ART = '/src/assets/images/lumi_companion_light_1797778666238.jpg';
const LUMI_DARK_ART = '/src/assets/images/lumi_companion_dark_1797778664709.jpg';

const DAILY_IDIOMS = [
  {
    phrase: 'break the ice',
    ipa: '/breɪk ði aɪs/',
    meaningVi: 'Phá tan bầu không khí ngượng ngùng ban đầu',
    exampleEn: 'A quick joke helped break the ice at the start of the meeting.',
    exampleVi: 'Một câu đùa ngắn đã giúp phá tan sự ngại ngùng đầu buổi họp.',
  },
  {
    phrase: 'hit the nail on the head',
    ipa: '/hɪt ðə neɪl ɒn ðə hed/',
    meaningVi: 'Nói trúng phóc trọng tâm, chính xác hoàn toàn',
    exampleEn: 'You hit the nail on the head with that marketing idea.',
    exampleVi: 'Bạn đã nói trúng phóc trọng tâm với ý tưởng tiếp thị đó.',
  },
  {
    phrase: 'a piece of cake',
    ipa: '/ə piːs əv keɪk/',
    meaningVi: 'Dễ như ăn bánh, chuyện nhỏ',
    exampleEn: 'After practicing all week, the English quiz felt like a piece of cake.',
    exampleVi: 'Sau cả tuần luyện tập, bài kiểm tra tiếng Anh trở nên dễ như ăn bánh.',
  },
  {
    phrase: 'think outside the box',
    ipa: '/θɪŋk ˌaʊtˈsaɪd ðə bɒks/',
    meaningVi: 'Tư duy đột phá, sáng tạo vượt khuôn khổ',
    exampleEn: 'To solve this design challenge, we need to think outside the box.',
    exampleVi: 'Để giải bài toán thiết kế này, chúng ta cần tư duy vượt khuôn khổ.',
  },
  {
    phrase: 'call it a day',
    ipa: '/kɔːl ɪt ə deɪ/',
    meaningVi: 'Tạm nghỉ, kết thúc công việc trong ngày',
    exampleEn: 'We finished three chapters already, so let us call it a day.',
    exampleVi: 'Mình đã học xong ba chương rồi, nay tạm nghỉ tại đây nhé.',
  },
];

export function LearningPathTab({
  cards,
  progress,
  todayCount,
  dailyGoal,
  dueCount,
  defaultSpeechSpeed,
  activeDates = [],
  onLoseHeart,
  onRestoreHeartWithReview,
  onBuyHeartWithGems,
  onBuyStreakFreezeWithGems,
  onCompletePathLesson,
  onSaveVocabToDeck,
  onOpenVideoLesson,
  onGoToCapture,
  onGoToRoleplay,
  onGoToPlacement,
  onOpenKnowledge,
  onNoVoice,
}: LearningPathTabProps) {
  const [activeLesson, setActiveLesson] = useState<LearningPathLesson | null>(null);
  const [openGuidebookUnitId, setOpenGuidebookUnitId] = useState<string | null>(null);
  const [expandedListUnitIds, setExpandedListUnitIds] = useState<Record<string, boolean>>({});
  const [idiomIdx, setIdiomIdx] = useState(0);
  const [idiomAccent, setIdiomAccent] = useState<EnglishAccent>('US');
  const [ytThumbFailed, setYtThumbFailed] = useState(false);

  const hearts = progress.hearts ?? 5;
  const gems = progress.gems ?? 50;
  const streakFreezes = progress.streakFreezes ?? 0;
  const goalPct = Math.min(100, Math.round((todayCount / Math.max(1, dailyGoal)) * 100));
  const levelInfo = computeLevelFromXp(progress.xp);
  const lumiMoodMessage =
    todayCount >= dailyGoal
      ? 'Đạt mục tiêu hôm nay rồi! Luyện nói cùng Lumi nhé!'
      : hearts <= 2
        ? 'Sắp hết Tim! Ôn Sổ từ FSRS để hồi +1 Tim ngay'
        : progress.currentStreak >= 3
          ? `Tuyệt vời, chuỗi ${progress.currentStreak} ngày! Giữ lửa nào!`
          : 'Chạm nút tròn bên dưới để học từng chặng cùng Lumi!';
  const speechRate = defaultSpeechSpeed === 'slow' ? 0.75 : 1;

  const masteredCardsCount = useMemo(
    () => cards.filter((c) => getCardMasteryTier(c) === 'mastered').length,
    [cards],
  );

  const weekStrip = useMemo(() => {
    const labels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const activeSet = new Set(activeDates);
    const days: { date: string; label: string; active: boolean; isToday: boolean }[] = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const iso = d.toISOString().slice(0, 10);
      const isToday = offset === 0;
      days.push({
        date: iso,
        label: labels[d.getDay()],
        active: activeSet.has(iso) || (isToday && todayCount > 0),
        isToday,
      });
    }
    return days;
  }, [activeDates, todayCount]);

  const activeIdiom = DAILY_IDIOMS[idiomIdx % DAILY_IDIOMS.length];
  const isIdiomSaved = isCardInDeck(cards, activeIdiom.phrase, 'en');

  const allLessons = useMemo(
    () => LEARNING_PATH_UNITS.flatMap((u) => u.lessons),
    [],
  );

  const nextLesson = useMemo(() => {
    return (
      allLessons.find(
        (l) => l.kind !== 'camera-mission' && !progress.completedLessonIds.includes(l.id),
      ) ?? allLessons[0]
    );
  }, [allLessons, progress.completedLessonIds]);

  const completedTotal = useMemo(
    () => allLessons.filter((l) => progress.completedLessonIds.includes(l.id)).length,
    [allLessons, progress.completedLessonIds],
  );

  const dailyQuests = useMemo(
    () => [
      {
        id: 'quest-goal',
        titleVi: `Mục tiêu ${dailyGoal} lượt ôn hôm nay`,
        current: Math.min(todayCount, dailyGoal),
        target: dailyGoal,
      },
      {
        id: 'quest-video',
        titleVi: 'Hoàn thành 1 video song ngữ',
        current: Math.min(progress.completedVideoIds.length, 1),
        target: 1,
      },
      {
        id: 'quest-deck',
        titleVi: 'Lưu 5 thẻ vào Sổ từ vựng',
        current: Math.min(cards.length, 5),
        target: 5,
      },
    ],
    [cards.length, dailyGoal, progress.completedVideoIds.length, todayCount],
  );

  const handleLaunchLesson = (lesson: LearningPathLesson) => {
    playTapSfx();
    if (lesson.kind === 'camera-mission') {
      onGoToCapture();
      return;
    }
    setActiveLesson(lesson);
  };

  const unitThemes = [
    {
      bannerBg: 'bg-[#2563EB] border-[#1D4ED8]',
      nodeBg: 'bg-[#2563EB] border-[#1D4ED8]',
      ring: 'ring-[#2563EB]/20',
      labelText: 'text-[#DBEAFE]',
    },
    {
      bannerBg: 'bg-[#16A34A] border-[#15803D]',
      nodeBg: 'bg-[#16A34A] border-[#15803D]',
      ring: 'ring-[#16A34A]/20',
      labelText: 'text-[#DCFCE7]',
    },
    {
      bannerBg: 'bg-[#4F46E5] border-[#4338CA]',
      nodeBg: 'bg-[#4F46E5] border-[#4338CA]',
      ring: 'ring-[#4F46E5]/20',
      labelText: 'text-[#E0E7FF]',
    },
    {
      bannerBg: 'bg-[#D97706] border-[#B45309]',
      nodeBg: 'bg-[#D97706] border-[#B45309]',
      ring: 'ring-[#D97706]/20',
      labelText: 'text-[#FEF3C7]',
    },
  ];

  const zigzagOffsets = [
    'translate-x-0',
    '-translate-x-10 sm:-translate-x-14',
    '-translate-x-6 sm:-translate-x-9',
    'translate-x-10 sm:translate-x-14',
    'translate-x-0',
  ];

  return (
    <section
      aria-labelledby="learn-path-heading"
      className="min-h-[calc(100dvh-5rem)] md:min-h-[calc(100dvh-4rem)] px-3 py-3 md:px-8 md:py-6"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-start">
        {/* LEFT COLUMN: Live Stats Strip + Lumi Hero + Duolingo Sinuous Path */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-5">
          {/* Live Stats Strip */}
          <div className="studio-card rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-[13.5px] font-semibold">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#D97706]/10 text-[#B45309] dark:text-[#FBBF24] tabular-nums">
                <Flame className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                <span>{progress.currentStreak}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#2563EB]/10 text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                <Zap className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                <span>
                  {progress.xp} XP · Cấp {levelInfo.level}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#E11D48]/10 text-[#E11D48] dark:text-[#FB7185] tabular-nums">
                <Heart className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                <span>{hearts}/5</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0284C7]/10 text-[#0284C7] dark:text-[#38BDF8] tabular-nums">
                <Gem className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{gems}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#059669]/10 text-[#059669] dark:text-[#34D399] tabular-nums">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{streakFreezes}</span>
              </span>
            </div>
            <span className="text-[12.5px] font-medium text-[#5B667A] dark:text-[#93A1B8] tabular-nums">
              Hôm nay {todayCount}/{dailyGoal} ({goalPct}%)
            </span>
          </div>

          {/* Cheerful Lumi Hero Card */}
          <div className="studio-card rounded-3xl overflow-hidden">
            <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
              <div className="space-y-2.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA]">
                    <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {progress.placementLevel
                        ? `Trình độ ${progress.placementLevel}`
                        : 'Lộ trình Duolingo × Hualolend'}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{completedTotal}/{allLessons.length} bài hoàn thành</span>
                </div>

                <h1
                  id="learn-path-heading"
                  className="font-display-serif text-[22px] sm:text-[28px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-[1.18] [text-wrap:balance]"
                >
                  {nextLesson ? nextLesson.titleVi : 'Lộ trình Hualolend'}
                </h1>

                <p className="text-[14px] sm:text-[15px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed max-w-xl">
                  {nextLesson?.subtitleVi}
                </p>

                {nextLesson && (
                  <div className="pt-1 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleLaunchLesson(nextLesson)}
                      className="min-h-[46px] px-5 py-2 rounded-2xl duo-btn-green text-[15px] font-bold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>Học bài tiếp theo</span>
                    </button>

                    <button
                      type="button"
                      onClick={onGoToPlacement}
                      className="min-h-[46px] px-4 py-2 rounded-2xl duo-btn-surface text-[14px] font-bold cursor-pointer"
                    >
                      {progress.placementLevel ? 'Đo lại trình độ' : 'Kiểm tra trình độ'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        playTapSfx();
                        onOpenVideoLesson('__reels__');
                      }}
                      className="min-h-[42px] px-3 py-1.5 rounded-xl text-[13.5px] font-bold text-[#D97706] dark:text-[#FBBF24] hover:bg-[#FEF3C7]/60 dark:hover:bg-[#1E293B] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Zap className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                      <span>Shorts 15s</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Expressive Lumi Speech Bubble + 7-Day Activity Strip */}
              <div className="flex flex-col items-stretch sm:items-end justify-start gap-3 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playTapSfx();
                    onGoToRoleplay();
                  }}
                  title="Trò chuyện tiếng Anh cùng linh vật Lumi"
                  className="group flex items-center gap-3 text-left cursor-pointer bg-[#EFF6FF] dark:bg-[#1E293B] border border-[#BFDBFE] dark:border-[#334155] rounded-2xl p-2.5 hover:border-[#2563EB] transition-colors w-full sm:max-w-[260px]"
                >
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden bg-[#F7F7F5] dark:bg-[#0F172A] shrink-0 animate-soft-float">
                    <img
                      src={LUMI_LIGHT_ART}
                      alt="Linh vật Lumi đồng hành học tiếng Anh"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain scale-105 dark:hidden"
                    />
                    <img
                      src={LUMI_DARK_ART}
                      alt="Linh vật Lumi đồng hành học tiếng Anh"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain scale-105 hidden dark:block"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-[12.5px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
                      Lumi nhắc bạn
                    </p>
                    <p className="text-[12px] font-medium text-[#0F172A] dark:text-[#F1F5F9] line-clamp-2 leading-snug">
                      {lumiMoodMessage}
                    </p>
                  </div>
                </button>

                <div className="flex items-center justify-between sm:justify-end gap-1.5" aria-label="Hoạt động 7 ngày qua">
                  {weekStrip.map((day) => (
                    <span
                      key={day.date}
                      title={day.date}
                      className={`w-8 h-8 sm:w-7 sm:h-7 rounded-lg text-[11px] font-bold flex items-center justify-center transition-colors ${
                        day.active
                          ? 'bg-[#16A34A] text-white shadow-xs'
                          : day.isToday
                            ? 'border-2 border-[#2563EB] bg-[#EFF6FF] dark:bg-[#1E293B] text-[#2563EB] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                            : 'bg-[#F1F5F9] dark:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {day.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Clean 3-Column Quick Action Strip */}
            <div className="border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => {
                  playTapSfx();
                  onOpenVideoLesson('vid-yt-amy-cuddy');
                }}
                className="p-3.5 text-left flex items-center gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 cursor-pointer transition-colors group"
              >
                <div className="w-11 h-11 rounded-xl overflow-hidden bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] shrink-0 relative">
                  {!ytThumbFailed && (
                    <img
                      src="https://i.ytimg.com/vi/Ks-_Mh1QhMc/hqdefault.jpg"
                      alt="Video TED song ngữ"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={() => setYtThumbFailed(true)}
                    />
                  )}
                  <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <Play className="w-3.5 h-3.5 text-white fill-current" aria-hidden="true" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors">
                    YouTube song ngữ
                  </p>
                  <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                    Tra IPA &amp; 5 bước luyện video
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#2563EB] shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSfx();
                  onGoToCapture();
                }}
                className="p-3.5 text-left flex items-center gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 cursor-pointer transition-colors group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#2563EB]/10 dark:bg-[#60A5FA]/15 text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                  <Camera className="w-[18px] h-[18px]" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate group-hover:text-[#2563EB] dark:group-hover:text-[#60A5FA] transition-colors">
                    Chụp đồ vật AI
                  </p>
                  <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                    Quét quanh bạn tạo thẻ
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#2563EB] shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onRestoreHeartWithReview}
                className="p-3.5 text-left flex items-center gap-3 hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/60 cursor-pointer transition-colors group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#059669]/10 dark:bg-[#34D399]/15 text-[#059669] dark:text-[#34D399] flex items-center justify-center shrink-0">
                  <BookOpen className="w-[18px] h-[18px]" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate tabular-nums group-hover:text-[#059669] dark:group-hover:text-[#34D399] transition-colors">
                    Ôn tập FSRS ({dueCount})
                  </p>
                  <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                    Lặp lại ngắt quãng
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#059669] shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Duolingo Sinuous Winding Stage Units */}
          <div className="space-y-5">
            {LEARNING_PATH_UNITS.map((unit, uIdx) => {
              const unitDone = unit.lessons.filter((l) =>
                progress.completedLessonIds.includes(l.id),
              ).length;
              const unitPct = Math.round((unitDone / Math.max(1, unit.lessons.length)) * 100);
              const isGuideOpen = openGuidebookUnitId === unit.id;
              const isListExpanded = Boolean(expandedListUnitIds[unit.id]);
              const introCards = unit.lessons
                .flatMap((l) => l.exercises)
                .filter((ex): ex is Extract<LessonExercise, { type: 'intro' }> => ex.type === 'intro');
              const art = UNIT_ARTWORK[unit.id];
              const theme = unitThemes[uIdx % unitThemes.length];

              return (
                <div key={unit.id} className="studio-card rounded-3xl overflow-hidden">
                  {/* Duolingo Vibrant Unit Banner */}
                  <div className={`px-4 py-4 sm:px-6 border-b-4 text-white ${theme.bannerBg}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        {art && (
                          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-white/15 shrink-0 border-2 border-white/35 shadow-sm">
                            <img
                              src={art.src}
                              alt={art.alt}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <p className={`text-[12.5px] font-semibold tabular-nums ${theme.labelText}`}>
                            Chặng {unit.number} · {unit.level} · {unitDone}/{unit.lessons.length} bài
                          </p>
                          <h2 className="font-display-serif text-[20px] sm:text-[23px] font-bold text-white leading-snug">
                            {unit.titleVi}
                          </h2>
                          <p className="text-[13px] text-white/85 line-clamp-1">
                            {unit.subtitleVi}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center shrink-0">
                        {onOpenKnowledge && (
                          <button
                            type="button"
                            onClick={() => {
                              playTapSfx();
                              onOpenKnowledge('grammar');
                            }}
                            className="min-h-[34px] px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                          >
                            <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Ngữ pháp</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setOpenGuidebookUnitId((cur) => (cur === unit.id ? null : unit.id))
                          }
                          aria-expanded={isGuideOpen}
                          className="min-h-[34px] px-3 py-1 rounded-xl bg-white text-[#0F172A] hover:bg-white/90 text-[12.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
                        >
                          <BookOpenText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Sổ tay</span>
                          {isGuideOpen ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 h-2 rounded-full bg-black/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-white transition-all duration-300"
                        style={{ width: `${Math.max(5, unitPct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Collapsible Unit Guidebook Drawer */}
                  {isGuideOpen && (
                    <div className="p-4 sm:px-6 bg-[#F8FAFC] dark:bg-[#090D16]/70 border-b border-[var(--border-hairline)] space-y-3">
                      <h3 className="text-[14px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                        Từ vựng &amp; Mẫu câu trọng tâm
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                        {introCards.map((item) => (
                          <div
                            key={item.id}
                            className="pb-2.5 border-b border-[var(--border-hairline)] space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="font-display-serif text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                  {item.word}
                                </span>{' '}
                                <span className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8] font-mono">
                                  {item.phonetic}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  speakEnglishWord(item.word, speechRate, { onError: onNoVoice })
                                }
                                aria-label={`Nghe phát âm ${item.word}`}
                                className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-[#E2E8F0]/60 dark:hover:bg-[#1E293B] flex items-center justify-center text-[#2563EB] dark:text-[#60A5FA] cursor-pointer"
                              >
                                <Volume2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                            <p className="text-[13.5px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
                              {item.meaningVi}
                            </p>
                            <p className="text-[13.5px] text-[#0F172A] dark:text-[#F1F5F9]">
                              {item.exampleEn}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Winding Duolingo Sinuous Round-Node Path */}
                  <div className="relative px-4 py-6 sm:px-8 sm:py-8 bg-gradient-to-b from-[#FFFFFF] to-[#F8FAFC] dark:from-[#111827] dark:to-[#0B1120]">
                    <div className="relative flex flex-col items-center">
                      {unit.lessons.map((lesson, idx) => {
                        const isDone = progress.completedLessonIds.includes(lesson.id);
                        const isNext = nextLesson?.id === lesson.id;
                        const offsetClass = zigzagOffsets[idx % zigzagOffsets.length];
                        const isCamera = lesson.kind === 'camera-mission';
                        const isCheckpoint = lesson.kind === 'checkpoint';
                        const isLastNode = idx === unit.lessons.length - 1;
                        const prevDone =
                          idx > 0 && progress.completedLessonIds.includes(unit.lessons[idx - 1].id);

                        return (
                          <div key={`path-node-${lesson.id}`} className="flex flex-col items-center w-full">
                            {idx > 0 && (
                              <div
                                aria-hidden="true"
                                className="flex flex-col items-center gap-1.5 py-2.5"
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    prevDone
                                      ? 'bg-[#16A34A]/70 dark:bg-[#34D399]/70'
                                      : 'bg-[#CBD5E1] dark:bg-[#334155]'
                                  }`}
                                />
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    prevDone
                                      ? 'bg-[#16A34A]/85 dark:bg-[#34D399]/85'
                                      : 'bg-[#CBD5E1] dark:bg-[#334155]'
                                  }`}
                                />
                              </div>
                            )}

                            <div
                              className={`relative flex flex-col items-center text-center transition-transform ${offsetClass}`}
                            >
                              {isNext && (
                                <div className="mb-2.5 px-3.5 py-1 rounded-xl bg-white dark:bg-[#1E293B] border-2 border-[#2563EB] dark:border-[#60A5FA] text-[#2563EB] dark:text-[#60A5FA] text-[12.5px] font-bold shadow-md animate-gentle-bounce">
                                  Bắt đầu
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => handleLaunchLesson(lesson)}
                                aria-label={`Chặng ${idx + 1}: ${lesson.titleVi}`}
                                className={`duo-node w-[68px] h-[68px] sm:w-[76px] sm:h-[76px] rounded-full flex items-center justify-center cursor-pointer transition-all ${
                                  isDone
                                    ? 'bg-[#16A34A] border-[#15803D] text-white shadow-md'
                                    : isNext
                                      ? `${theme.nodeBg} text-white ring-8 ${theme.ring} shadow-lg`
                                      : isCheckpoint
                                        ? 'bg-[#F59E0B] border-[#B45309] text-[#0F172A] shadow-md'
                                        : 'bg-[#E2E8F0] dark:bg-[#1E293B] border-[#CBD5E1] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1] hover:brightness-95'
                                }`}
                              >
                                {isDone ? (
                                  <Check className="w-7 h-7 stroke-[2.8]" aria-hidden="true" />
                                ) : isCamera ? (
                                  <Camera className="w-6 h-6" aria-hidden="true" />
                                ) : isCheckpoint ? (
                                  <Trophy className="w-6 h-6" aria-hidden="true" />
                                ) : isNext ? (
                                  <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                                ) : (
                                  <span className="text-[18px] font-extrabold tabular-nums">
                                    {idx + 1}
                                  </span>
                                )}
                              </button>

                              <div className="mt-2.5 max-w-[176px] space-y-1">
                                <p className="text-[13.5px] sm:text-[14.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-snug">
                                  {lesson.titleVi}
                                </p>
                                <div className="flex items-center justify-center gap-2 text-[12px] font-semibold">
                                  <span className="text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                                    +{lesson.xpReward} XP
                                  </span>
                                  {lesson.linkedVideoId && (
                                    <>
                                      <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                                      <button
                                        type="button"
                                        onClick={() => onOpenVideoLesson(lesson.linkedVideoId!)}
                                        className="text-[#2563EB] dark:text-[#60A5FA] hover:underline inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Film className="w-3 h-3" aria-hidden="true" />
                                        <span>Video</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            {isLastNode && <div className="h-1" aria-hidden="true" />}
                          </div>
                        );
                      })}

                      {/* Cute Floating Lumi Cheerleader beside the path */}
                      {uIdx === 0 && (
                        <div className="hidden md:flex flex-col items-center gap-1.5 absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none select-none">
                          <div className="w-24 h-24 rounded-3xl overflow-hidden bg-[#F7F7F5] dark:bg-[#0F172A] animate-soft-float">
                            <img
                              src={LUMI_LIGHT_ART}
                              alt=""
                              aria-hidden="true"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain dark:hidden"
                            />
                            <img
                              src={LUMI_DARK_ART}
                              alt=""
                              aria-hidden="true"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain hidden dark:block"
                            />
                          </div>
                          <span className="text-[11.5px] font-bold text-[#2563EB] dark:text-[#60A5FA]">
                            Cố lên nào!
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Toggleable Detailed Lesson List */}
                    <div className="mt-6 pt-3 border-t border-[var(--border-hairline)] flex justify-center">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedListUnitIds((prev) => ({
                            ...prev,
                            [unit.id]: !prev[unit.id],
                          }))
                        }
                        className="min-h-[34px] px-3 py-1 rounded-xl text-[12.5px] font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#2563EB] dark:hover:text-[#60A5FA] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <span>
                          {isListExpanded
                            ? 'Thu gọn danh sách bài'
                            : `Xem chi tiết ${unit.lessons.length} bài & Video`}
                        </span>
                        {isListExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  {isListExpanded && (
                    <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                      {unit.lessons.map((lesson, idx) => {
                        const isDone = progress.completedLessonIds.includes(lesson.id);
                        const isNext = nextLesson?.id === lesson.id;

                        return (
                          <div
                            key={lesson.id}
                            className={`px-4 py-3.5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                              isNext
                                ? 'bg-[#2563EB]/[0.04] dark:bg-[#3B82F6]/[0.08]'
                                : 'hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/40'
                            }`}
                          >
                            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                              <span className="text-[12px] font-mono text-[#94A3B8] tabular-nums pt-0.5 sm:pt-0">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <div className="min-w-0 space-y-0.5">
                                <h3 className="text-[14.5px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                                  {lesson.titleVi}
                                </h3>
                                <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
                                  {lesson.subtitleVi}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {lesson.linkedVideoId && (
                                <button
                                  type="button"
                                  onClick={() => onOpenVideoLesson(lesson.linkedVideoId!)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#2563EB] dark:text-[#60A5FA] text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Film className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Video</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleLaunchLesson(lesson)}
                                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-[13px] font-bold cursor-pointer ${
                                  isNext
                                    ? 'duo-btn-blue'
                                    : 'duo-btn-surface'
                                }`}
                              >
                                {isDone ? 'Luyện lại' : lesson.kind === 'camera-mission' ? 'Mở Camera' : 'Bắt đầu'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Daily Idiom Card */}
          <div className="studio-card rounded-3xl p-5 sm:px-6 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px]">
                <span className="font-bold text-[#D97706] dark:text-[#FBBF24]">
                  Thành ngữ mỗi ngày
                </span>
                <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                <span className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {(idiomIdx % DAILY_IDIOMS.length) + 1}/{DAILY_IDIOMS.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Thành ngữ trước"
                  onClick={() => {
                    playTapSfx();
                    setIdiomIdx((i) => (i - 1 + DAILY_IDIOMS.length) % DAILY_IDIOMS.length);
                  }}
                  className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Thành ngữ tiếp theo"
                  onClick={() => {
                    playTapSfx();
                    setIdiomIdx((i) => (i + 1) % DAILY_IDIOMS.length);
                  }}
                  className="w-8 h-8 rounded-lg hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] text-[#64748B] dark:text-[#94A3B8] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="font-display-serif text-[20px] font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {activeIdiom.phrase}
                  </span>
                  <span className="text-[13px] font-mono text-[#2563EB] dark:text-[#60A5FA]">
                    {activeIdiom.ipa}
                  </span>
                </div>
                <p className="text-[14.5px] font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {activeIdiom.meaningVi}
                </p>
                <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                  &ldquo;{activeIdiom.exampleEn}&rdquo; — {activeIdiom.exampleVi}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(['US', 'UK'] as const).map((acc) => (
                  <button
                    key={acc}
                    type="button"
                    onClick={() => {
                      setIdiomAccent(acc);
                      speakEnglishWord(activeIdiom.phrase, speechRate, { onError: onNoVoice }, acc);
                    }}
                    className={`min-h-[40px] px-3 rounded-xl border text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      idiomAccent === acc
                        ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#2563EB] dark:border-[#60A5FA] dark:text-[#60A5FA]'
                        : 'border-[var(--border-hairline)] text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{acc}</span>
                  </button>
                ))}
                <button
                  type="button"
                  disabled={isIdiomSaved}
                  onClick={() => {
                    playCorrectSfx();
                    onSaveVocabToDeck({
                      lang: 'en',
                      word: activeIdiom.phrase,
                      phonetic: activeIdiom.ipa,
                      partOfSpeech: 'thành ngữ',
                      meaningVi: activeIdiom.meaningVi,
                      exampleEn: activeIdiom.exampleEn,
                      exampleVi: activeIdiom.exampleVi,
                      imageUrl: '',
                      confidence: 1,
                      originalWord: activeIdiom.phrase,
                      originalMeaningVi: activeIdiom.meaningVi,
                      wordbookId: 'wb-video',
                      sourceType: 'lesson',
                      sourceTitle: 'Thành ngữ mỗi ngày',
                    });
                  }}
                  className={`min-h-[40px] px-3.5 rounded-xl text-[13px] font-bold inline-flex items-center gap-1.5 ${
                    isIdiomSaved
                      ? 'bg-[#059669]/12 text-[#059669] dark:text-[#34D399] cursor-default'
                      : 'duo-btn-blue cursor-pointer'
                  }`}
                >
                  {isIdiomSaved ? (
                    <>
                      <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Đã lưu</span>
                    </>
                  ) : (
                    <>
                      <BookMarked className="w-4 h-4" aria-hidden="true" />
                      <span>Lưu thẻ</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT STICKY RAIL: Real Learner Metrics + Daily Targets */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-5">
          {/* Real Learner Progress Overview */}
          <div className="studio-card rounded-3xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
              <h2 className="font-display-serif text-[17px] font-bold text-[#0F172A] dark:text-[#F1F5F9] inline-flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                <span>Tiến độ thực tế</span>
              </h2>
              <span className="inline-flex items-center gap-1 text-[13px] font-bold text-[#D97706] dark:text-[#FBBF24] tabular-nums">
                <Flame className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>{progress.currentStreak} ngày</span>
              </span>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B]/60 p-3 border border-[var(--border-hairline)]">
                  <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">Từ đã lưu</div>
                  <div className="text-[20px] font-bold tabular-nums text-[#0F172A] dark:text-[#F1F5F9] mt-0.5 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span>{cards.length}</span>
                  </div>
                </div>
                <div className="rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B]/60 p-3 border border-[var(--border-hairline)]">
                  <div className="text-[12px] text-[#64748B] dark:text-[#94A3B8]">Đã thành thạo</div>
                  <div className="text-[20px] font-bold tabular-nums text-[#059669] dark:text-[#34D399] mt-0.5">
                    {masteredCardsCount}
                  </div>
                </div>
              </div>

              {dueCount > 0 && (
                <button
                  type="button"
                  onClick={onRestoreHeartWithReview}
                  className="w-full min-h-[44px] px-4 rounded-2xl duo-btn-green text-[14px] font-bold flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span>Ôn {dueCount} thẻ FSRS đến hạn</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              )}

              {/* Daily Quests */}
              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-3">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Nhiệm vụ hôm nay
                  </span>
                  <span className="font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
                    {goalPct}%
                  </span>
                </div>

                {dailyQuests.map((q) => {
                  const pct = Math.min(100, Math.round((q.current / q.target) * 100));
                  const done = q.current >= q.target;
                  return (
                    <div key={q.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                          {q.titleVi}
                        </span>
                        <span
                          className={`tabular-nums font-bold shrink-0 ${
                            done
                              ? 'text-[#059669] dark:text-[#34D399]'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {q.current}/{q.target}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F1F5F9] dark:bg-[#1E293B] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            done ? 'bg-[#16A34A] dark:bg-[#34D399]' : 'bg-[#2563EB] dark:bg-[#60A5FA]'
                          }`}
                          style={{ width: `${Math.max(6, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Compact Study Protection Row */}
              <div className="pt-3 border-t border-[var(--border-hairline)] divide-y divide-[var(--border-hairline)]">
                <div className="pb-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Heart className="w-4 h-4 text-[#E11D48] dark:text-[#FB7185] fill-current shrink-0" aria-hidden="true" />
                    <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                      Lượt luyện bài ({hearts}/5)
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={hearts >= 5 || gems < 30}
                    onClick={() => {
                      playGemSfx();
                      onBuyHeartWithGems();
                    }}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl duo-btn-blue disabled:opacity-40 text-[12.5px] font-bold tabular-nums shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    +1 Tim · 30 💎
                  </button>
                </div>

                <div className="pt-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" aria-hidden="true" />
                    <span className="text-[13px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                      Bảo vệ chuỗi ({streakFreezes})
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={gems < 50}
                    onClick={() => {
                      playGemSfx();
                      onBuyStreakFreezeWithGems();
                    }}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl duo-btn-surface disabled:opacity-40 text-[12.5px] font-bold tabular-nums shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    50 💎
                  </button>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Interactive Lesson Modal */}
      {activeLesson && (
        <InteractiveLessonModal
          lesson={activeLesson}
          hearts={hearts}
          cards={cards}
          defaultSpeechSpeed={defaultSpeechSpeed}
          onLoseHeart={onLoseHeart}
          onSaveVocabToDeck={onSaveVocabToDeck}
          onCompleteLesson={onCompletePathLesson}
          onClose={() => setActiveLesson(null)}
          onGoToReviewForHearts={() => {
            setActiveLesson(null);
            onRestoreHeartWithReview();
          }}
          onNoVoice={onNoVoice}
        />
      )}
    </section>
  );
}
