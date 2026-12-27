import assert from 'node:assert/strict';
import test from 'node:test';
import { CURATED_VIDEOS } from '../data/videosData.ts';
import { READING_ARTICLES } from '../data/readingArticlesData.ts';
import { WORD_STORE_PACKS } from '../data/wordStoreData.ts';
import { PLACEMENT_QUESTIONS, TOPIC_LESSONS } from '../data/lessonsData.ts';
import { ROLEPLAY_SCENARIOS } from '../data/learningPathData.ts';
import {
  buildListeningCloze,
  buildTedSlugCandidates,
  buildVideoChunkWindow,
  cleanSongSearchQuery,
  computeReadingFamiliarity,
  detectSubtitleDirection,
  extractSafeYouTubeId,
  filterVideosByCriteria,
  findActiveSubtitleIndex,
  formatPlaybackTime,
  getVideoSpeakers,
  isLikelyVietnameseCueSet,
  isLikelyVietnameseText,
  isNonStudioMusicTitle,
  mergeSubtitleChunks,
  normalizeBilingualCues,
  normalizeTranscribedCues,
  normalizeYouTubeTrackCues,
  parseSyncedLrcToCues,
  parseTedTranscriptHtml,
  parseTranscriptToCues,
  parseYouTubeSearchResponse,
  pickBestLrclibMatch,
  shiftVideoCuesOffset,
  shouldAutoFetchNextChunk,
} from './videoLogic.ts';

test('extractSafeYouTubeId accepts valid YouTube URLs and raw 11-char IDs', () => {
  assert.equal(extractSafeYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractSafeYouTubeId('https://youtu.be/dQw4w9WgXcQ?t=12'), 'dQw4w9WgXcQ');
  assert.equal(extractSafeYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractSafeYouTubeId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
});

test('extractSafeYouTubeId rejects unsafe schemes and non-YouTube domains', () => {
  assert.equal(extractSafeYouTubeId('javascript:alert(1)'), null);
  assert.equal(extractSafeYouTubeId('https://evil.example.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractSafeYouTubeId('not-a-valid-id'), null);
});

test('CURATED_VIDEOS leads with 10 real YouTube videos first', () => {
  for (let i = 0; i < 10; i++) {
    assert.ok(Boolean(CURATED_VIDEOS[i]?.youtubeId), `Video at index ${i} should have a youtubeId`);
  }
});

test('findActiveSubtitleIndex matches the current playback timestamp', () => {
  const cafe = CURATED_VIDEOS.find((v) => v.id === 'vid-cafe-order')!;
  const cues = cafe.cues;
  assert.equal(findActiveSubtitleIndex(cues, 0), 0);
  assert.equal(findActiveSubtitleIndex(cues, 8.5), 1);
  assert.equal(findActiveSubtitleIndex(cues, 31), 5);
  assert.equal(findActiveSubtitleIndex([], 2), -1);

  const gappedCues = [
    { id: 'c1', startSec: 2, endSec: 4, en: 'Line one', vi: 'Dòng 1' },
    { id: 'c2', startSec: 6, endSec: 8, en: 'Line two', vi: 'Dòng 2' },
    { id: 'c3', startSec: 10, endSec: 12, en: 'Line three', vi: 'Dòng 3' },
  ];
  assert.equal(findActiveSubtitleIndex(gappedCues, 0.5), 0);
  assert.equal(findActiveSubtitleIndex(gappedCues, 5.0), 0);
  assert.equal(findActiveSubtitleIndex(gappedCues, 9.0), 1);
  assert.equal(findActiveSubtitleIndex(gappedCues, 15.0), 2);
});

test('parseTranscriptToCues parses both SRT timestamps and plain lines with translations', () => {
  const srt = `1
00:00:01,000 --> 00:00:04,500
Good morning!
Chào buổi sáng!

2
00:00:05,000 --> 00:00:09,000
Could I get a coffee?`;

  const srtCues = parseTranscriptToCues(srt);
  assert.equal(srtCues.length, 2);
  assert.equal(srtCues[0].startSec, 1);
  assert.equal(srtCues[0].en, 'Good morning!');
  assert.equal(srtCues[0].vi, 'Chào buổi sáng!');

  const plainCues = parseTranscriptToCues('Hello world | Xin chào thế giới\nSee you soon');
  assert.equal(plainCues.length, 2);
  assert.equal(plainCues[0].en, 'Hello world');
  assert.equal(plainCues[0].vi, 'Xin chào thế giới');
  assert.equal(plainCues[1].startSec, 6);
});

test('buildListeningCloze blanks out a content word and returns options including answer', () => {
  const cloze = buildListeningCloze('I brought my favorite ceramic cup.');
  assert.ok(cloze);
  assert.ok(cloze.options.includes(cloze.answer));
  assert.equal(`${cloze.before}${cloze.answer}${cloze.after}`, 'I brought my favorite ceramic cup.');
});

test('formatPlaybackTime formats mm:ss cleanly', () => {
  assert.equal(formatPlaybackTime(0), '0:00');
  assert.equal(formatPlaybackTime(65), '1:05');
});

test('filterVideosByCriteria filters by search query, channel, and CEFR level', () => {
  const onlyB1Office = filterVideosByCriteria(CURATED_VIDEOS, 'phỏng vấn', 'Công sở', 'B1');
  assert.equal(onlyB1Office.length, 1);
  assert.equal(onlyB1Office[0].id, 'vid-job-interview');
  assert.equal(filterVideosByCriteria(CURATED_VIDEOS, '', 'all', 'all').length, 22);
});

test('getVideoSpeakers returns distinct dialogue speakers in order', () => {
  const cafe = CURATED_VIDEOS.find((v) => v.id === 'vid-cafe-order')!;
  const speakers = getVideoSpeakers(cafe.cues);
  assert.deepEqual(speakers, ['Barista', 'Customer']);
});

test('parseTranscriptToCues handles WEBVTT headers and inline cue tags', async () => {
  const { parseTranscriptToCues: parse } = await import('./videoLogic.ts');
  const vtt = `WEBVTT

NOTE intro block

00:01.000 --> 00:04.500
<c>Welcome</c> back!
Chào mừng trở lại!`;
  const cues = parse(vtt);
  assert.equal(cues.length, 1);
  assert.equal(cues[0].startSec, 1);
  assert.equal(cues[0].en, 'Welcome back!');
  assert.equal(cues[0].vi, 'Chào mừng trở lại!');
});

test('extractVideoKeyVocabulary extracts highlighted phrases and glossary matches cleanly', async () => {
  const { extractVideoKeyVocabulary } = await import('./videoLogic.ts');
  const cafe = CURATED_VIDEOS.find((v) => v.id === 'vid-cafe-order')!;
  const items = extractVideoKeyVocabulary(cafe.cues);
  assert.ok(items.length >= 3);
  assert.ok(items.some((item) => item.word === 'for here or to go'));
});

test('isTimePastAbLoop detects loop boundary accurately', async () => {
  const { isTimePastAbLoop } = await import('./videoLogic.ts');
  assert.equal(isTimePastAbLoop(10, 8, 15), false);
  assert.equal(isTimePastAbLoop(15.2, 8, 15), true);
  assert.equal(isTimePastAbLoop(5, 8, 15), true);
  assert.equal(isTimePastAbLoop(10, null, 15), false);
});

test('extractSafeYouTubeId supports /live/ and /shorts/ URLs cleanly', () => {
  assert.equal(extractSafeYouTubeId('https://www.youtube.com/live/Ks-_Mh1QhMc'), 'Ks-_Mh1QhMc');
  assert.equal(extractSafeYouTubeId('https://youtube.com/shorts/eIho2S0ZahI?feature=share'), 'eIho2S0ZahI');
});

test('parseTranscriptToCues parses YouTube copy-paste transcripts and decodes HTML entities', () => {
  const ytCopyPaste = `0:12
So I want to start by offering you a free no-tech life hack.
0:19
All it requires is that you change your posture for two minutes.
0:27
It&#39;s really fascinating &amp; inspiring.`;

  const cues = parseTranscriptToCues(ytCopyPaste);
  assert.equal(cues.length, 3);
  assert.equal(cues[0].startSec, 12);
  assert.equal(cues[0].endSec, 19);
  assert.equal(cues[1].startSec, 19);
  assert.equal(cues[1].endSec, 27);
  assert.equal(cues[2].en, "It's really fascinating & inspiring.");
  assert.equal(cues[2].endSec, 33);

  const inlineYt = `[0:05] Good morning | Chào buổi sáng\n[0:11] Let's begin!`;
  const inlineCues = parseTranscriptToCues(inlineYt);
  assert.equal(inlineCues.length, 2);
  assert.equal(inlineCues[0].startSec, 5);
  assert.equal(inlineCues[0].endSec, 11);
  assert.equal(inlineCues[0].en, 'Good morning');
  assert.equal(inlineCues[0].vi, 'Chào buổi sáng');
});

test('parsePassageToReadParagraphs splits paragraphs and optional Vietnamese translations', async () => {
  const { parsePassageToReadParagraphs } = await import('./videoLogic.ts');
  const paras = parsePassageToReadParagraphs(
    'Focus matters more than speed. | Sự tập trung quan trọng hơn tốc độ.\nPractice ten minutes every day.',
  );
  assert.equal(paras.length, 2);
  assert.equal(paras[0].en, 'Focus matters more than speed.');
  assert.equal(paras[0].vi, 'Sự tập trung quan trọng hơn tốc độ.');
  assert.equal(paras[1].en, 'Practice ten minutes every day.');
  assert.equal(paras[1].vi, '');
});

test('expanded learning datasets contain rich curated content', () => {
  assert.equal(READING_ARTICLES.length, 10);
  assert.ok(READING_ARTICLES.every((a) => a.paragraphs.length >= 5));
  assert.equal(WORD_STORE_PACKS.length, 8);
  const totalWords = WORD_STORE_PACKS.reduce((sum, pack) => sum + pack.items.length, 0);
  assert.ok(totalWords >= 70);
  assert.equal(PLACEMENT_QUESTIONS.length, 12);
  assert.equal(TOPIC_LESSONS.length, 6);
  assert.equal(ROLEPLAY_SCENARIOS.length, 6);
});

test('buildTedSlugCandidates handles accented speaker names, Sir prefix, and colon titles', () => {
  const brene = buildTedSlugCandidates('The Power of Vulnerability | Brené Brown | TED', 'TED');
  assert.ok(brene.includes('brene_brown_the_power_of_vulnerability'));

  const ken = buildTedSlugCandidates('Do schools kill creativity? | Sir Ken Robinson | TED', 'TED');
  assert.ok(ken.includes('sir_ken_robinson_do_schools_kill_creativity'));

  const colon = buildTedSlugCandidates('Simon Sinek: How great leaders inspire action', 'TED');
  assert.ok(colon.includes('simon_sinek_how_great_leaders_inspire_action'));
});

test('parseTedTranscriptHtml extracts, merges sentences, pairs Vietnamese, and applies offset', () => {
  const makeHtml = (paragraphs: Array<{ cues: Array<{ time: number; text: string }> }>) =>
    `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
      props: { pageProps: { transcriptData: { translation: { paragraphs } } } },
    })}</script></html>`;

  const enHtml = makeHtml([
    {
      cues: [
        { time: 1000, text: 'How do you explain' },
        { time: 3000, text: 'when things do not go as we assume?' },
        { time: 8000, text: 'People do not buy what you do.' },
      ],
    },
  ]);
  const viHtml = makeHtml([
    {
      cues: [
        { time: 1000, text: 'Bạn giải thích thế nào' },
        { time: 3000, text: 'khi mọi việc không như ta mặc định?' },
        { time: 8000, text: 'Mọi người không mua thứ bạn làm.' },
      ],
    },
  ]);

  const cues = parseTedTranscriptHtml(enHtml, viHtml, 'Simon Sinek', 11);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].en, 'How do you explain when things do not go as we assume?');
  assert.equal(cues[0].vi, 'Bạn giải thích thế nào khi mọi việc không như ta mặc định?');
  assert.equal(cues[0].startSec, 12);
  assert.equal(cues[0].speaker, 'Simon Sinek');
  assert.equal(cues[1].startSec, 19);
});

test('parseYouTubeSearchResponse collects valid videoRenderer entries cleanly', () => {
  const sampleJson = {
    contents: {
      twoColumnSearchResultsRenderer: {
        primaryContents: {
          sectionListRenderer: {
            contents: [
              {
                itemSectionRenderer: {
                  contents: [
                    {
                      videoRenderer: {
                        videoId: 'qp0HIF3SfI4',
                        title: { runs: [{ text: 'How great leaders inspire action | Simon Sinek' }] },
                        ownerText: { runs: [{ text: 'TED' }] },
                        lengthText: { simpleText: '18:05' },
                        shortViewCountText: { simpleText: '65M views' },
                      },
                    },
                    {
                      videoRenderer: {
                        videoId: 'badid',
                        title: { simpleText: 'Invalid' },
                        lengthText: { simpleText: '1:00' },
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    },
  };

  const items = parseYouTubeSearchResponse(sampleJson, 10);
  assert.equal(items.length, 1);
  assert.equal(items[0].videoId, 'qp0HIF3SfI4');
  assert.equal(items[0].author, 'TED');
  assert.equal(items[0].durationSec, 1085);
  assert.equal(items[0].viewCountText, '65M views');
});

test('shiftVideoCuesOffset shifts timestamps cleanly without going below zero', () => {
  const shiftedDown = shiftVideoCuesOffset(
    [{ id: '1', startSec: 0.2, endSec: 3.0, en: 'Hello.', vi: 'Xin chào.' }],
    -0.5,
  );
  assert.equal(shiftedDown[0].startSec, 0);
  assert.equal(shiftedDown[0].endSec, 2.5);

  const shiftedUp = shiftVideoCuesOffset(shiftedDown, 1.5);
  assert.equal(shiftedUp[0].startSec, 1.5);
  assert.equal(shiftedUp[0].endSec, 4.0);
});

test('cleanSongSearchQuery strips YouTube music suffix noise and extracts clean track title', () => {
  const cleaned = cleanSongSearchQuery('Rick Astley - Never Gonna Give You Up (Official Video) [4K Remaster]');
  assert.equal(cleaned, 'Rick Astley Never Gonna Give You Up');
});

test('parseSyncedLrcToCues parses synced LRC timestamps into non-overlapping VideoTab cues', () => {
  const lrc = `[00:18.50] We're no strangers to love\n[00:22.20] You know the rules and so do I`;
  const cues = parseSyncedLrcToCues(lrc, 'Rick Astley');
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 18.5);
  assert.equal(cues[0].endSec, 22.2);
  assert.equal(cues[0].speaker, 'Rick Astley');
  assert.equal(cues[1].en, 'You know the rules and so do I');
});

test('pickBestLrclibMatch accepts matching duration/title and rejects mismatched songs', () => {
  const eightLines = [
    '[00:18.50] We are no strangers to love',
    '[00:22.20] You know the rules and so do I',
    '[00:26.80] A full commitment is what I am thinking of',
    '[00:31.00] You would not get this from any other guy',
    '[00:35.20] I just wanna tell you how I am feeling',
    '[00:39.40] Gotta make you understand',
    '[00:43.10] Never gonna give you up',
    '[00:45.40] Never gonna let you down',
  ].join('\n');

  const valid = {
    trackName: 'Never Gonna Give You Up',
    artistName: 'Rick Astley',
    duration: 213,
    syncedLyrics: eightLines,
  };
  const wrongDuration = {
    trackName: 'Never Gonna Give You Up',
    artistName: 'Rick Astley',
    duration: 420,
    syncedLyrics: eightLines,
  };
  const unrelatedTitle = {
    trackName: 'Random Talk About Productivity',
    artistName: 'Speaker',
    duration: 213,
    syncedLyrics: eightLines,
  };

  const picked = pickBestLrclibMatch(
    [wrongDuration, unrelatedTitle, valid],
    'Rick Astley Never Gonna Give You Up (Official Video)',
    214,
  );
  assert.ok(picked);
  assert.equal(picked.trackName, 'Never Gonna Give You Up');
  assert.equal(picked.artistName, 'Rick Astley');
  assert.equal(picked.cues.length, 8);
  assert.equal(
    pickBestLrclibMatch([unrelatedTitle], 'How Great Leaders Inspire Action | Simon Sinek | TED', 1085),
    null,
  );
});

test('buildVideoChunkWindow calculates bounded offsets and hasMore flag', () => {
  const first = buildVideoChunkWindow(0, 210, 600);
  assert.equal(first.startOffsetSec, 0);
  assert.equal(first.endOffsetSec, 210);
  assert.equal(first.startStr, '0s');
  assert.equal(first.endStr, '210s');
  assert.equal(first.hasMore, true);

  const last = buildVideoChunkWindow(420, 210, 600);
  assert.equal(last.startOffsetSec, 420);
  assert.equal(last.endOffsetSec, 600);
  assert.equal(last.hasMore, false);
});

test('normalizeTranscribedCues parses MM:SS timestamps, skips music tags, and merges cleanly', () => {
  const cues = normalizeTranscribedCues(
    [
      { startTime: '03:32.1', endTime: '03:35.5', en: 'Welcome back everyone.', vi: 'Chào mừng mọi người quay lại.' },
      { startTime: '03:36.0', endTime: '03:38.0', en: '[Music]', vi: '' },
      { startTime: '03:40.2', endTime: '03:40.5', en: 'Today we focus on clarity.', vi: 'Hôm nay ta tập trung vào sự rõ ràng.' },
    ],
    210,
    420,
    'yt-demo',
  );
  assert.equal(cues.length, 2);
  assert.equal(cues[0].startSec, 212.1);
  assert.equal(cues[0].endSec, 215.5);
  assert.equal(cues[1].startSec, 220.2);
  assert.equal(cues[1].endSec, 221.4);

  const merged = mergeSubtitleChunks(
    [{ id: 'c1', startSec: 10, endSec: 14, en: 'Intro line', vi: 'Mở đầu' }],
    [
      { id: 'dup', startSec: 10.5, endSec: 14, en: 'intro line', vi: 'Mở đầu' },
      ...cues,
    ],
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[0].id, 'c1');
  assert.equal(merged[2].startSec, 220.2);
});

test('computeReadingFamiliarity counts unique unknown, saved, and mastered words', () => {
  const stats = computeReadingFamiliarity(
    [{ en: 'Practice English daily. English fluency grows with daily practice!' }],
    new Set(['daily']),
    new Set(['english']),
  );
  assert.equal(stats.totalWords, 9);
  assert.equal(stats.uniqueWords, 6);
  assert.equal(stats.masteredCount, 1);
  assert.equal(stats.savedCount, 1);
  assert.equal(stats.unknownCount, 4);
});

test('shouldAutoFetchNextChunk allows valid background chunking and stops on cap or failures', () => {
  assert.equal(
    shouldAutoFetchNextChunk({
      youtubeId: 'UF8uR6Z6KLc',
      hasMoreChunks: true,
      isLoadingNextChunk: false,
      isLiveGuideOnly: false,
      autoChunksLoadedCount: 0,
      consecutiveFailures: 0,
    }),
    true,
  );
  assert.equal(
    shouldAutoFetchNextChunk({
      youtubeId: 'UF8uR6Z6KLc',
      hasMoreChunks: false,
      isLoadingNextChunk: false,
      isLiveGuideOnly: false,
      autoChunksLoadedCount: 0,
      consecutiveFailures: 0,
    }),
    false,
  );
  assert.equal(
    shouldAutoFetchNextChunk({
      youtubeId: 'UF8uR6Z6KLc',
      hasMoreChunks: true,
      isLoadingNextChunk: false,
      isLiveGuideOnly: false,
      autoChunksLoadedCount: 20,
      consecutiveFailures: 0,
    }),
    false,
  );
  assert.equal(
    shouldAutoFetchNextChunk({
      youtubeId: 'UF8uR6Z6KLc',
      hasMoreChunks: true,
      isLoadingNextChunk: false,
      isLiveGuideOnly: false,
      autoChunksLoadedCount: 1,
      consecutiveFailures: 2,
    }),
    false,
  );
});

test('normalizeYouTubeTrackCues uses word-level tOffsetMs, strips rolling ASR overlap/noise, and clamps non-overlapping cues', () => {
  const cues = normalizeYouTubeTrackCues([
    {
      tStartMs: 1000,
      dDurationMs: 5000,
      segs: [{ utf8: '[Music]' }],
    },
    {
      tStartMs: 4000,
      dDurationMs: 6000,
      segs: [
        { utf8: '\n', tOffsetMs: 0 },
        { utf8: 'Hello ', tOffsetMs: 800 },
        { utf8: 'world', tOffsetMs: 1200 },
      ],
    },
    {
      // Exact rolling duplicate within 2.5s should be skipped
      tStartMs: 5200,
      dDurationMs: 4000,
      segs: [{ utf8: 'Hello world', tOffsetMs: 0 }],
    },
    {
      // Rolling ASR prefix overlap should trim the repeated prefix
      tStartMs: 6500,
      dDurationMs: 5000,
      segs: [{ utf8: 'Hello world welcome back!', tOffsetMs: 0 }],
    },
    {
      // Next cue overlaps earlier cue's long duration -> previous endSec clamps to 9.2
      tStartMs: 9200,
      dDurationMs: 3000,
      segs: [{ utf8: 'Let us begin today.', tOffsetMs: 0 }],
    },
  ]);

  assert.equal(cues.length, 3);
  assert.equal(cues[0].startSec, 4.8);
  assert.equal(cues[0].endSec, 6.5);
  assert.equal(cues[0].en, 'Hello world');
  assert.equal(cues[1].startSec, 6.5);
  assert.equal(cues[1].endSec, 9.2);
  assert.equal(cues[1].en, 'welcome back!');
  assert.equal(cues[2].startSec, 9.2);
  assert.equal(cues[2].en, 'Let us begin today.');
});

test('isNonStudioMusicTitle detects live/cover/concert performances cleanly', () => {
  assert.equal(isNonStudioMusicTitle('Charlie Puth - We Don\'t Talk Anymore (Live Performance)'), true);
  assert.equal(isNonStudioMusicTitle('Adele - Easy On Me (Acoustic Cover)'), true);
  assert.equal(isNonStudioMusicTitle('Ed Sheeran - Shape of You (Official Music Video)'), false);
});

test('isLikelyVietnameseText and detectSubtitleDirection distinguish Vietnamese vs English accurately', () => {
  assert.equal(isLikelyVietnameseText('Em là ai từ đâu bước đến nơi đây'), true);
  assert.equal(isLikelyVietnameseText('Hôm nay trời rất đẹp và dễ chịu'), true);
  assert.equal(isLikelyVietnameseText('So I want to start by offering you a life hack.'), false);
  assert.equal(isLikelyVietnameseText('Building daily habits takes patience.'), false);
  assert.equal(
    detectSubtitleDirection(['Em là ai từ đâu bước đến', 'Ánh nắng ban mai ngọt ngào']),
    'vi-to-en',
  );
  assert.equal(
    detectSubtitleDirection(['Hello everyone', 'Welcome back to our channel']),
    'en-to-vi',
  );
});

test('normalizeBilingualCues moves Vietnamese lines out of en into vi so English can be translated', () => {
  const vnOnly = [
    { id: '1', startSec: 1, endSec: 4, en: 'Em là ai từ đâu bước đến nơi đây', vi: '' },
    { id: '2', startSec: 4, endSec: 7, en: 'Ngắm em thật lâu con tim anh yếu mềm', vi: 'Ngắm em thật lâu con tim anh yếu mềm' },
  ];
  assert.equal(isLikelyVietnameseCueSet(vnOnly), true);
  const res = normalizeBilingualCues(vnOnly);
  assert.equal(res.swappedToVi, true);
  assert.equal(res.cues[0].en, '');
  assert.equal(res.cues[0].vi, 'Em là ai từ đâu bước đến nơi đây');
  assert.equal(res.cues[1].en, '');
  assert.equal(res.cues[1].vi, 'Ngắm em thật lâu con tim anh yếu mềm');

  const alreadyBilingual = [
    { id: '1', startSec: 1, endSec: 4, en: 'Who are you walking here', vi: 'Em là ai bước đến nơi đây' },
  ];
  const resEn = normalizeBilingualCues(alreadyBilingual);
  assert.equal(resEn.swappedToVi, false);
  assert.equal(resEn.cues[0].en, 'Who are you walking here');
});


