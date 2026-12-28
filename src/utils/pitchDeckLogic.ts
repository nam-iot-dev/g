export interface PitchQaItem {
  id: string;
  question: string;
  shortAnswer: string;
  detail: string;
  keywords: string[];
}

export type PitchMode = 'fast7' | 'full';

export type SpeakerRole = 'A' | 'B' | 'AB';

export interface PitchCustomFields {
  brandName: 'Hualolend' | 'Hualo';
  legacyName: string;
  teamName: string;
  speakerAName: string;
  speakerBName: string;
  membersLine: string;
  surveyNote: string;
  targetCustomer: string;
  pricingNote: string;
}

export const DEFAULT_PITCH_CUSTOM_FIELDS: PitchCustomFields = {
  brandName: 'Hualolend',
  legacyName: 'LinguoLend',
  teamName: 'Đội phát triển Hualolend',
  speakerAName: 'Bạn cùng đội',
  speakerBName: 'Tôi',
  membersLine: 'Cập nhật tên & vai trò 2 thành viên tại mục Tùy chỉnh trước khi lên sân khấu',
  surveyNote: 'Chưa khảo sát người dùng ngoài đời — sẽ thử với 10–20 học sinh/giáo viên',
  targetCustomer: 'Giai đoạn đầu: trung tâm Anh ngữ mua cho học viên. Giai đoạn sau: phụ huynh & người học cá nhân.',
  pricingNote: 'Chưa chốt giá — cho dùng thử miễn phí giới hạn lượt quét, chốt gói trả phí sau khi đo chi phí AI & hỏi khách hàng thật.',
};

export const PITCH_CUSTOM_STORAGE_KEY = 'hualolend_pitch_custom_v2';

export function getTimerBudgetForMode(mode: PitchMode): number {
  return mode === 'fast7' ? 300 : 600;
}

export function resolveSpeakerLabel(
  role: SpeakerRole,
  speakerAName: string,
  speakerBName: string,
): string {
  const a = speakerAName.trim() || 'Bạn cùng đội';
  const b = speakerBName.trim() || 'Tôi';
  if (role === 'A') return a;
  if (role === 'B') return b;
  return `${a} & ${b}`;
}

export function filterSlidesForMode<T extends { includeInMain: boolean }>(
  slides: T[],
  mode: PitchMode,
): T[] {
  if (mode === 'full') return slides;
  return slides.filter((s) => s.includeInMain);
}

export function clampSlideIndex(index: number, totalSlides: number): number {
  if (totalSlides <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.max(0, Math.min(totalSlides - 1, Math.trunc(index)));
}

export function formatDeckTimer(seconds: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getTotalDurationSec(durations: number[]): number {
  return durations.reduce((sum, val) => sum + (Number.isFinite(val) && val > 0 ? val : 0), 0);
}

export function calculateCumulativeTimeSec(durations: number[], slideIndex: number): number {
  if (durations.length === 0) return 0;
  const clamped = clampSlideIndex(slideIndex, durations.length);
  let total = 0;
  for (let i = 0; i <= clamped; i += 1) {
    const val = durations[i];
    if (Number.isFinite(val) && val > 0) total += val;
  }
  return total;
}

export function getSlideProgressPercent(slideIndex: number, totalSlides: number): number {
  if (totalSlides <= 1) return 100;
  const clamped = clampSlideIndex(slideIndex, totalSlides);
  return Math.round(((clamped + 1) / totalSlides) * 100);
}

export function resolvePitchText(
  text: string,
  brandName: string,
  legacyName: string,
  speakerAName = 'Bạn cùng đội',
  speakerBName = 'Tôi',
): string {
  return text
    .replaceAll('{{BRAND}}', brandName.trim() || 'Hualolend')
    .replaceAll('{{LEGACY}}', legacyName.trim() || 'LinguoLend')
    .replaceAll('{{SPEAKER_A}}', speakerAName.trim() || 'Bạn cùng đội')
    .replaceAll('{{SPEAKER_B}}', speakerBName.trim() || 'Tôi');
}

export function filterQaByKeyword(items: PitchQaItem[], query: string): PitchQaItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  return items.filter(
    (item) =>
      item.question.toLowerCase().includes(needle) ||
      item.shortAnswer.toLowerCase().includes(needle) ||
      item.detail.toLowerCase().includes(needle) ||
      item.keywords.some((kw) => kw.toLowerCase().includes(needle)),
  );
}

export function sanitizePitchCustomFields(raw: unknown): PitchCustomFields {
  if (!raw || typeof raw !== 'object') return DEFAULT_PITCH_CUSTOM_FIELDS;
  const src = raw as Partial<Record<keyof PitchCustomFields, unknown>>;
  const brand: 'Hualolend' | 'Hualo' = src.brandName === 'Hualo' ? 'Hualo' : 'Hualolend';
  const pickStr = (value: unknown, fallback: string, maxLen: number): string => {
    if (typeof value !== 'string') return fallback;
    const trimmed = value.trim().slice(0, maxLen);
    return trimmed.length > 0 ? trimmed : fallback;
  };
  return {
    brandName: brand,
    legacyName: pickStr(src.legacyName, DEFAULT_PITCH_CUSTOM_FIELDS.legacyName, 40),
    teamName: pickStr(src.teamName, DEFAULT_PITCH_CUSTOM_FIELDS.teamName, 80),
    speakerAName: pickStr(src.speakerAName, DEFAULT_PITCH_CUSTOM_FIELDS.speakerAName, 40),
    speakerBName: pickStr(src.speakerBName, DEFAULT_PITCH_CUSTOM_FIELDS.speakerBName, 40),
    membersLine: pickStr(src.membersLine, DEFAULT_PITCH_CUSTOM_FIELDS.membersLine, 220),
    surveyNote: pickStr(src.surveyNote, DEFAULT_PITCH_CUSTOM_FIELDS.surveyNote, 200),
    targetCustomer: pickStr(src.targetCustomer, DEFAULT_PITCH_CUSTOM_FIELDS.targetCustomer, 180),
    pricingNote: pickStr(src.pricingNote, DEFAULT_PITCH_CUSTOM_FIELDS.pricingNote, 200),
  };
}
