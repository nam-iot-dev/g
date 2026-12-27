import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCumulativeTimeSec,
  clampSlideIndex,
  DEFAULT_PITCH_CUSTOM_FIELDS,
  filterQaByKeyword,
  filterSlidesForMode,
  formatDeckTimer,
  getSlideProgressPercent,
  getTimerBudgetForMode,
  getTotalDurationSec,
  resolvePitchText,
  resolveSpeakerLabel,
  sanitizePitchCustomFields,
  type PitchQaItem,
} from './pitchDeckLogic';

test('clampSlideIndex keeps index within valid bounds', () => {
  assert.equal(clampSlideIndex(-3, 9), 0);
  assert.equal(clampSlideIndex(4, 9), 4);
  assert.equal(clampSlideIndex(99, 9), 8);
  assert.equal(clampSlideIndex(2, 0), 0);
  assert.equal(clampSlideIndex(Number.NaN, 5), 0);
});

test('formatDeckTimer pads minutes and seconds cleanly', () => {
  assert.equal(formatDeckTimer(0), '00:00');
  assert.equal(formatDeckTimer(65), '01:05');
  assert.equal(formatDeckTimer(270), '04:30');
  assert.equal(formatDeckTimer(-12), '00:00');
});

test('mode helpers return 5-minute budget and filter 7 main slides', () => {
  assert.equal(getTimerBudgetForMode('fast7'), 300);
  assert.equal(getTimerBudgetForMode('full'), 600);
  const sample = [
    { id: 's1', includeInMain: true },
    { id: 's2', includeInMain: false },
    { id: 's3', includeInMain: true },
  ];
  assert.deepEqual(
    filterSlidesForMode(sample, 'fast7').map((s) => s.id),
    ['s1', 's3'],
  );
  assert.equal(filterSlidesForMode(sample, 'full').length, 3);
});

test('resolveSpeakerLabel handles single and joint speakers with safe defaults', () => {
  assert.equal(resolveSpeakerLabel('A', 'Minh', 'Hùng'), 'Minh');
  assert.equal(resolveSpeakerLabel('B', 'Minh', 'Hùng'), 'Hùng');
  assert.equal(resolveSpeakerLabel('AB', 'Minh', 'Hùng'), 'Minh & Hùng');
  assert.equal(resolveSpeakerLabel('A', '   ', ''), 'Bạn cùng đội');
  assert.equal(resolveSpeakerLabel('B', 'Minh', '   '), 'Tôi');
});

test('duration helpers sum and accumulate slide pacing accurately', () => {
  const durations = [20, 30, 35, 60, 35, 55, 35];
  assert.equal(getTotalDurationSec(durations), 270);
  assert.equal(calculateCumulativeTimeSec(durations, 0), 20);
  assert.equal(calculateCumulativeTimeSec(durations, 3), 145);
  assert.equal(calculateCumulativeTimeSec(durations, 99), 270);
  assert.equal(getSlideProgressPercent(0, 7), 14);
  assert.equal(getSlideProgressPercent(6, 7), 100);
});

test('resolvePitchText replaces brand, legacy, and speaker placeholders', () => {
  assert.equal(
    resolvePitchText('{{BRAND}} (tên cũ: {{LEGACY}})', 'Hualo', 'LinguoLend'),
    'Hualo (tên cũ: LinguoLend)',
  );
  assert.equal(
    resolvePitchText('Mời {{SPEAKER_B}} tiếp nối', 'Hualolend', 'LinguoLend', 'Minh', 'Hùng'),
    'Mời Hùng tiếp nối',
  );
  assert.equal(resolvePitchText('{{BRAND}}', '   ', 'LinguoLend'), 'Hualolend');
});

test('filterQaByKeyword matches questions, answers, and keywords', () => {
  const items: PitchQaItem[] = [
    {
      id: 'q1',
      question: 'Khác gì Google Lens?',
      shortAnswer: 'Không chỉ dịch mà còn tạo bài học.',
      detail: 'Tích hợp quiz và luyện phát âm.',
      keywords: ['google lens', 'đối thủ'],
    },
    {
      id: 'q2',
      question: 'Chi phí API AI có lỗ không?',
      shortAnswer: 'Giới hạn lượt miễn phí mỗi ngày.',
      detail: 'Gói thuê bao bù chi phí.',
      keywords: ['api', 'chi phí', 'saas'],
    },
  ];
  assert.equal(filterQaByKeyword(items, '').length, 2);
  assert.equal(filterQaByKeyword(items, 'đối thủ')[0]?.id, 'q1');
  assert.equal(filterQaByKeyword(items, 'SaaS')[0]?.id, 'q2');
  assert.equal(filterQaByKeyword(items, 'không-tồn-tại').length, 0);
});

test('sanitizePitchCustomFields validates and falls back safely', () => {
  assert.deepEqual(sanitizePitchCustomFields(null), DEFAULT_PITCH_CUSTOM_FIELDS);
  const cleaned = sanitizePitchCustomFields({
    brandName: 'Hualo',
    teamName: '  Nhóm Bức Phá  ',
    speakerAName: 'Minh Anh',
    pricingNote: '',
  });
  assert.equal(cleaned.brandName, 'Hualo');
  assert.equal(cleaned.teamName, 'Nhóm Bức Phá');
  assert.equal(cleaned.speakerAName, 'Minh Anh');
  assert.equal(cleaned.speakerBName, DEFAULT_PITCH_CUSTOM_FIELDS.speakerBName);
  assert.equal(cleaned.pricingNote, DEFAULT_PITCH_CUSTOM_FIELDS.pricingNote);
});
