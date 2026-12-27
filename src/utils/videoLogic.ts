import type { SubtitleCue } from '../types/card';

/**
 * Extracts a safe 11-character YouTube video ID from an allowlisted YouTube URL or raw ID.
 * Returns null for non-YouTube domains, invalid formats, or unsafe schemes.
 */
export function extractSafeYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const allowedHosts = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'youtu.be',
    'youtube-nocookie.com',
    'www.youtube-nocookie.com',
  ]);
  if (!allowedHosts.has(host)) {
    return null;
  }

  let candidate = '';
  if (host === 'youtu.be') {
    candidate = parsed.pathname.replace(/^\/+/, '').split('/')[0] ?? '';
  } else if (parsed.pathname === '/watch') {
    candidate = parsed.searchParams.get('v') ?? '';
  } else if (
    parsed.pathname.startsWith('/embed/') ||
    parsed.pathname.startsWith('/shorts/') ||
    parsed.pathname.startsWith('/live/')
  ) {
    candidate = parsed.pathname.split('/')[2] ?? '';
  }

  return /^[A-Za-z0-9_-]{11}$/.test(candidate) ? candidate : null;
}

export function findActiveSubtitleIndex(cues: SubtitleCue[], currentTimeSec: number): number {
  if (cues.length === 0) return -1;
  if (currentTimeSec < cues[0].startSec) return 0;
  let activeIdx = 0;
  for (let i = 0; i < cues.length; i += 1) {
    if (currentTimeSec >= cues[i].startSec) {
      activeIdx = i;
    } else {
      break;
    }
  }
  return activeIdx;
}

function parseTimestampToSeconds(ts: string): number {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] ?? 0;
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&amp;/g, '&');
}

/**
 * Strips WebVTT cue formatting tags (e.g. <c>, <00:01.000>, <b>, <i>) and decodes HTML entities.
 */
function cleanSubtitleMarkup(line: string): string {
  return decodeHtmlEntities(line.replace(/<\/?[a-zA-Z0-9.:_-]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses SRT/VTT subtitles, YouTube copy-paste transcripts (0:12 + text), or plain English lines into timed SubtitleCues.
 */
export function parseTranscriptToCues(rawText: string): SubtitleCue[] {
  const normalized = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/^WEBVTT[^\n]*\n?/i, '')
    .trim();
  if (!normalized) return [];

  const timeRangeRegex =
    /(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)/;

  if (timeRangeRegex.test(normalized)) {
    const blocks = normalized.split(/\n{2,}/);
    const cues: SubtitleCue[] = [];
    for (const block of blocks) {
      const lines = block
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0 || lines[0].startsWith('NOTE')) continue;
      const timeLineIdx = lines.findIndex((l) => timeRangeRegex.test(l));
      if (timeLineIdx === -1) continue;
      const match = timeRangeRegex.exec(lines[timeLineIdx]);
      if (!match) continue;
      const startSec = parseTimestampToSeconds(match[1]);
      const endSec = Math.max(startSec + 2, parseTimestampToSeconds(match[2]));
      const textLines = lines
        .slice(timeLineIdx + 1)
        .map(cleanSubtitleMarkup)
        .filter(Boolean);
      if (textLines.length === 0) continue;
      cues.push({
        id: `custom-${cues.length + 1}`,
        startSec,
        endSec,
        en: textLines[0],
        vi: textLines.slice(1).join(' ') || '',
      });
    }
    if (cues.length > 0) return cues;
  }

  // YouTube Copy-Paste Transcript format:
  // Either standalone timestamp lines ("0:12" followed by text) or inline ("[0:12] Text" / "0:12 Text")
  const rawLines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const standaloneTsRegex = /^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?$/;
  const inlineTsRegex = /^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s+(.+)$/;

  const hasYoutubeTimestamps = rawLines.some(
    (l) => standaloneTsRegex.test(l) || inlineTsRegex.test(l),
  );

  if (hasYoutubeTimestamps) {
    const entries: { startSec: number; lines: string[] }[] = [];
    for (const line of rawLines) {
      const soloMatch = standaloneTsRegex.exec(line);
      if (soloMatch) {
        entries.push({ startSec: parseTimestampToSeconds(soloMatch[1]), lines: [] });
        continue;
      }
      const inlineMatch = inlineTsRegex.exec(line);
      if (inlineMatch) {
        entries.push({
          startSec: parseTimestampToSeconds(inlineMatch[1]),
          lines: [cleanSubtitleMarkup(inlineMatch[2])],
        });
        continue;
      }
      if (entries.length > 0) {
        entries[entries.length - 1].lines.push(cleanSubtitleMarkup(line));
      }
    }

    const ytCues: SubtitleCue[] = [];
    const validEntries = entries.filter((e) => e.lines.some(Boolean));
    for (let i = 0; i < validEntries.length; i += 1) {
      const cur = validEntries[i];
      const next = validEntries[i + 1];
      const combined = cur.lines.filter(Boolean).join(' ');
      const [enPart, viPart] = combined.split('|').map((s) => s.trim());
      if (!enPart) continue;
      const endSec = next
        ? Math.max(cur.startSec + 2, next.startSec)
        : cur.startSec + 6;
      ytCues.push({
        id: `custom-${ytCues.length + 1}`,
        startSec: cur.startSec,
        endSec,
        en: enPart,
        vi: viPart || '',
      });
    }
    if (ytCues.length > 0) return ytCues;
  }

  // Plain lines mode: optional "EN | VI" per line or plain English lines
  return rawLines.map((line, idx) => {
    const cleaned = cleanSubtitleMarkup(line);
    const [enPart, viPart] = cleaned.split('|').map((s) => s.trim());
    return {
      id: `custom-${idx + 1}`,
      startSec: idx * 6,
      endSec: (idx + 1) * 6,
      en: enPart || cleaned,
      vi: viPart || '',
    };
  });
}

const STOPWORDS = new Set([
  'that',
  'this',
  'with',
  'from',
  'your',
  'have',
  'will',
  'what',
  'when',
  'there',
  'their',
  'would',
  'could',
  'about',
  'just',
  'around',
  'here',
]);

export interface ListeningClozeItem {
  before: string;
  answer: string;
  after: string;
  options: string[];
}

export function buildListeningCloze(
  sentence: string,
  distractorPool: string[] = ['morning', 'office', 'window', 'coffee', 'travel', 'meeting'],
): ListeningClozeItem | null {
  const words = sentence.match(/[A-Za-z]{4,}/g) ?? [];
  const preferred =
    words.find((w) => !STOPWORDS.has(w.toLowerCase())) ?? words[0] ?? null;
  if (!preferred) return null;

  const idx = sentence.indexOf(preferred);
  if (idx === -1) return null;

  const before = sentence.slice(0, idx);
  const after = sentence.slice(idx + preferred.length);
  const lowerAns = preferred.toLowerCase();

  const distractors = distractorPool
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && w.toLowerCase() !== lowerAns)
    .slice(0, 3);

  const options = Array.from(new Set([preferred, ...distractors])).sort((a, b) =>
    a.toLowerCase().localeCompare(b.toLowerCase()),
  );

  return { before, answer: preferred, after, options };
}

export function formatPlaybackTime(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function filterVideosByCriteria<
  T extends {
    titleVi: string;
    titleEn: string;
    channelVi: string;
    descriptionVi: string;
    level: string;
    isCustom?: boolean;
  },
>(videos: T[], searchQuery: string, channelFilter: string, levelFilter: string): T[] {
  const q = searchQuery.trim().toLowerCase();
  return videos.filter((v) => {
    if (levelFilter !== 'all' && v.level !== levelFilter) return false;
    if (channelFilter === 'custom') {
      if (!v.isCustom) return false;
    } else if (channelFilter !== 'all' && v.channelVi !== channelFilter) {
      return false;
    }
    if (!q) return true;
    return (
      v.titleVi.toLowerCase().includes(q) ||
      v.titleEn.toLowerCase().includes(q) ||
      v.channelVi.toLowerCase().includes(q) ||
      v.descriptionVi.toLowerCase().includes(q)
    );
  });
}

export function getVideoSpeakers(cues: SubtitleCue[]): string[] {
  const speakers: string[] = [];
  for (const cue of cues) {
    const sp = cue.speaker?.trim();
    if (sp && !speakers.includes(sp)) {
      speakers.push(sp);
    }
  }
  return speakers;
}

export interface ExtractedVideoVocab {
  word: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
}

/**
 * Extracts high-value phrases and key words from video subtitle cues for eJOY's Key Vocabulary drawer.
 */
export function extractVideoKeyVocabulary(
  cues: SubtitleCue[],
  lookupFn?: (word: string) => { word: string; meaningVi: string } | null,
  maxItems = 12,
): ExtractedVideoVocab[] {
  const results: ExtractedVideoVocab[] = [];
  const seen = new Set<string>();

  for (const cue of cues) {
    if (cue.highlightNote) {
      const parts = cue.highlightNote.split('=');
      if (parts.length >= 2) {
        const phrase = parts[0].trim();
        const meaningVi = parts.slice(1).join('=').trim();
        const key = phrase.toLowerCase();
        if (phrase && meaningVi && !seen.has(key)) {
          seen.add(key);
          results.push({
            word: phrase,
            meaningVi,
            exampleEn: cue.en,
            exampleVi: cue.vi,
          });
        }
      }
    }
    if (results.length >= maxItems) return results.slice(0, maxItems);
  }

  if (lookupFn) {
    for (const cue of cues) {
      const tokens = cue.en.match(/[A-Za-z][A-Za-z'-]{2,}/g) ?? [];
      for (const tok of tokens) {
        const key = tok.toLowerCase();
        if (seen.has(key) || STOPWORDS.has(key)) continue;
        const hit = lookupFn(tok);
        if (hit) {
          seen.add(key);
          seen.add(hit.word.toLowerCase());
          results.push({
            word: hit.word,
            meaningVi: hit.meaningVi,
            exampleEn: cue.en,
            exampleVi: cue.vi,
          });
          if (results.length >= maxItems) return results.slice(0, maxItems);
        }
      }
    }
  }

  return results.slice(0, maxItems);
}

export function isTimePastAbLoop(
  currentTimeSec: number,
  loopStartSec: number | null,
  loopEndSec: number | null,
): boolean {
  if (loopStartSec === null || loopEndSec === null) return false;
  if (loopEndSec <= loopStartSec + 0.3) return false;
  return currentTimeSec >= loopEndSec || currentTimeSec < loopStartSec - 0.5;
}

export interface ParsedReadParagraph {
  id: string;
  en: string;
  vi: string;
}

export function parsePassageToReadParagraphs(rawText: string): ParsedReadParagraph[] {
  const blocks = rawText
    .replace(/\r/g, '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  return blocks.map((block, idx) => {
    const [enPart, viPart] = block.split('|').map((s) => s.trim());
    return {
      id: `custom-p-${idx + 1}`,
      en: enPart || block,
      vi: viPart || '',
    };
  });
}

function normalizeAsciiSlugPart(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Generates ordered TED.com talk slug candidates from a YouTube oEmbed title like
 * "The Power of Vulnerability | Brené Brown | TED" or "Sir Ken Robinson: Do schools kill creativity?".
 */
export function buildTedSlugCandidates(rawTitle: string, rawAuthor = ''): string[] {
  const candidates: string[] = [];
  const push = (val: string) => {
    const slug = normalizeAsciiSlugPart(val);
    if (slug && !candidates.includes(slug)) {
      candidates.push(slug);
    }
  };

  const title = rawTitle.trim();
  if (!title) return candidates;

  const pipeParts = title
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);
  if (pipeParts.length >= 2) {
    const talkTitle = pipeParts[0];
    const speaker =
      pipeParts[1].toUpperCase() === 'TED' || pipeParts[1].toUpperCase() === 'TEDX'
        ? rawAuthor
        : pipeParts[1];
    if (speaker && speaker.toUpperCase() !== 'TED') {
      push(`${speaker} ${talkTitle}`);
      push(`${speaker} says ${talkTitle}`);
      const strippedSpeaker = speaker.replace(/^(Sir|Dr\.?|Prof\.?)\s+/i, '');
      if (strippedSpeaker !== speaker) {
        push(`${strippedSpeaker} ${talkTitle}`);
      }
      if (/^Sir\s+/i.test(speaker)) {
        push(`sir ${strippedSpeaker} ${talkTitle}`);
      }
    }
    push(talkTitle);
  }

  const colonMatch = /^([^:]{3,45}):\s*(.+)$/.exec(title);
  if (colonMatch) {
    push(`${colonMatch[1]} ${colonMatch[2]}`);
    push(colonMatch[2]);
  }

  if (rawAuthor && rawAuthor.toUpperCase() !== 'TED' && rawAuthor.toUpperCase() !== 'TEDX TALKS') {
    push(`${rawAuthor} ${title}`);
  }
  push(title);

  return candidates;
}

interface TedRawCue {
  time?: number;
  text?: string;
}

interface TedTranscriptJson {
  props?: {
    pageProps?: {
      transcriptData?: {
        translation?: {
          paragraphs?: Array<{ cues?: TedRawCue[] }>;
        };
      };
    };
  };
}

/**
 * Parses TED.com transcript Next.js HTML (`__NEXT_DATA__`) in English + optional Vietnamese,
 * merging short caption fragments into complete spoken sentences paired by timestamp.
 */
export function parseTedTranscriptHtml(
  enHtml: string,
  viHtml = '',
  speaker?: string,
  offsetSec = 0,
): SubtitleCue[] {
  const extractCues = (html: string): { timeMs: number; text: string }[] => {
    if (!html) return [];
    const m = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
    if (!m) return [];
    try {
      const parsed = JSON.parse(m[1]) as TedTranscriptJson;
      const paras = parsed?.props?.pageProps?.transcriptData?.translation?.paragraphs ?? [];
      const out: { timeMs: number; text: string }[] = [];
      for (const para of paras) {
        for (const c of para.cues ?? []) {
          const clean = (c.text || '').replace(/\s+/g, ' ').trim();
          if (!clean || typeof c.time !== 'number') continue;
          out.push({ timeMs: c.time, text: clean });
        }
      }
      return out;
    } catch {
      return [];
    }
  };

  const enRaw = extractCues(enHtml);
  if (enRaw.length === 0) return [];
  const viRaw = extractCues(viHtml);

  const merged: { startMs: number; endMs: number; en: string }[] = [];
  for (let i = 0; i < enRaw.length; i += 1) {
    const cur = enRaw[i];
    const nextTimeMs = enRaw[i + 1]?.timeMs ?? cur.timeMs + 4500;
    const prev = merged[merged.length - 1];
    if (
      prev &&
      cur.timeMs - prev.startMs < 6500 &&
      !/[.?!]["”]?$/.test(prev.en)
    ) {
      prev.en = `${prev.en} ${cur.text}`;
      prev.endMs = Math.max(prev.startMs + 2000, nextTimeMs);
    } else {
      merged.push({
        startMs: cur.timeMs,
        endMs: Math.max(cur.timeMs + 2000, nextTimeMs),
        en: cur.text,
      });
    }
  }

  return merged.map((chunk, idx) => {
    const matchedVi = viRaw
      .filter((v) => v.timeMs >= chunk.startMs - 700 && v.timeMs < chunk.endMs - 350)
      .map((v) => v.text)
      .join(' ')
      .trim();

    const startSec = Math.max(0, Math.round((chunk.startMs / 1000 + offsetSec) * 10) / 10);
    const endSec = Math.max(
      startSec + 1.5,
      Math.round((chunk.endMs / 1000 + offsetSec) * 10) / 10,
    );

    return {
      id: `ted-${idx + 1}`,
      startSec,
      endSec,
      ...(speaker ? { speaker } : {}),
      en: chunk.en,
      vi: matchedVi,
    };
  });
}

export interface YouTubeSearchItem {
  videoId: string;
  title: string;
  author: string;
  durationText: string;
  durationSec: number;
  thumbnailUrl: string;
  viewCountText?: string;
}

function parseDurationTextToSec(text: string): number {
  const parts = text
    .trim()
    .split(':')
    .map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 180;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 180;
}

/**
 * Recursively collects `videoRenderer` items from YouTube Innertube `/youtubei/v1/search` JSON.
 */
export function parseYouTubeSearchResponse(rawJson: unknown, maxItems = 12): YouTubeSearchItem[] {
  const results: YouTubeSearchItem[] = [];
  const seen = new Set<string>();

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object' || results.length >= maxItems) return;
    if (Array.isArray(node)) {
      for (const item of node) {
        if (results.length >= maxItems) break;
        walk(item);
      }
      return;
    }

    const obj = node as Record<string, unknown>;
    if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
      const vr = obj.videoRenderer as Record<string, unknown>;
      const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
      if (/^[A-Za-z0-9_-]{11}$/.test(videoId) && !seen.has(videoId)) {
        const titleRuns = (vr.title as { runs?: Array<{ text?: string }> } | undefined)?.runs;
        const simpleTitle = (vr.title as { simpleText?: string } | undefined)?.simpleText;
        const title =
          (Array.isArray(titleRuns) ? titleRuns.map((r) => r.text || '').join('') : simpleTitle) ||
          '';
        const authorRuns = (
          vr.ownerText as { runs?: Array<{ text?: string }> } | undefined
        )?.runs;
        const author =
          (Array.isArray(authorRuns) ? authorRuns.map((r) => r.text || '').join('') : '') ||
          'YouTube';
        const durationText =
          (vr.lengthText as { simpleText?: string } | undefined)?.simpleText || '';
        const viewCountText =
          (vr.shortViewCountText as { simpleText?: string } | undefined)?.simpleText || '';

        // Skip livestreams with no durationText so learners get replayable videos
        if (title && durationText) {
          seen.add(videoId);
          results.push({
            videoId,
            title: title.trim(),
            author: author.trim(),
            durationText: durationText.trim(),
            durationSec: parseDurationTextToSec(durationText),
            thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            viewCountText: viewCountText.trim() || undefined,
          });
        }
      }
      return;
    }

    if (obj.shortsLockupViewModel && typeof obj.shortsLockupViewModel === 'object') {
      const sl = obj.shortsLockupViewModel as Record<string, unknown>;
      const onTap = sl.onTap as
        | { innertubeCommand?: { reelWatchEndpoint?: { videoId?: string } } }
        | undefined;
      const videoId = onTap?.innertubeCommand?.reelWatchEndpoint?.videoId || '';
      if (/^[A-Za-z0-9_-]{11}$/.test(videoId) && !seen.has(videoId)) {
        const overlayMeta = sl.overlayMetadata as
          | {
              primaryText?: { content?: string };
              secondaryText?: { content?: string };
            }
          | undefined;
        const title = (overlayMeta?.primaryText?.content || '').trim();
        const viewCountText = (overlayMeta?.secondaryText?.content || '').trim();
        if (title) {
          seen.add(videoId);
          results.push({
            videoId,
            title,
            author: 'YouTube Shorts',
            durationText: '0:58',
            durationSec: 58,
            thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            viewCountText: viewCountText || undefined,
          });
        }
      }
      return;
    }

    for (const key of Object.keys(obj)) {
      if (results.length >= maxItems) break;
      walk(obj[key]);
    }
  };

  walk(rawJson);
  return results;
}

export function shiftVideoCuesOffset(cues: SubtitleCue[], deltaSec: number): SubtitleCue[] {
  if (!deltaSec || cues.length === 0) return cues;
  return cues.map((cue) => {
    const startSec = Math.max(0, Math.round((cue.startSec + deltaSec) * 10) / 10);
    const endSec = Math.max(startSec + 1.5, Math.round((cue.endSec + deltaSec) * 10) / 10);
    return { ...cue, startSec, endSec };
  });
}

export function cleanSongSearchQuery(title: string, author = ''): string {
  const cleanedTitle = title
    .replace(/\([^)]*(?:official|video|mv|lyric|audio|live|hd|4k|vietsub|remix|version|visualizer)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*(?:official|video|mv|lyric|audio|live|hd|4k|vietsub|remix|version|visualizer)[^\]]*\]/gi, ' ')
    .replace(/\b(?:official music video|official video|music video|lyric video|lyrics|vietsub|audio)\b/gi, ' ')
    .replace(/\s+[-–|:]\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanAuthor = author
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .replace(/Official$/i, '')
    .trim();
  if (cleanAuthor && !cleanedTitle.toLowerCase().includes(cleanAuthor.toLowerCase())) {
    return `${cleanAuthor} ${cleanedTitle}`.slice(0, 100);
  }
  return cleanedTitle.slice(0, 100);
}

export function parseSyncedLrcToCues(lrcText: string, speaker?: string): SubtitleCue[] {
  if (!lrcText || !lrcText.trim()) return [];
  const rows: { startSec: number; text: string }[] = [];
  const lineRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$/;

  for (const rawLine of lrcText.replace(/\r\n/g, '\n').split('\n')) {
    const m = lineRegex.exec(rawLine.trim());
    if (!m) continue;
    const mins = Number(m[1]);
    const secs = Number(m[2]);
    const fracRaw = m[3] || '0';
    const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
    const text = m[4].replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const startSec = Math.round((mins * 60 + secs + frac) * 10) / 10;
    rows.push({ startSec, text });
  }

  return rows.map((row, idx) => {
    const nextStart = rows[idx + 1]?.startSec;
    const endSec =
      typeof nextStart === 'number' && nextStart > row.startSec + 0.8
        ? Math.round(nextStart * 10) / 10
        : Math.round((row.startSec + 4.5) * 10) / 10;
    return {
      id: `lrc-${idx + 1}`,
      startSec: row.startSec,
      endSec: Math.max(row.startSec + 1.2, endSec),
      en: row.text,
      vi: '',
      ...(speaker ? { speaker } : {}),
    };
  });
}

export interface LrclibTrackCandidate {
  trackName?: string;
  artistName?: string;
  duration?: number;
  syncedLyrics?: string | null;
}

const NON_STUDIO_MUSIC_REGEX =
  /\b(?:live|concert|tour|acoustic|unplugged|cover|remix|mashup|performance|session|interview|reaction|karaoke|sped\s*up|slowed|reverb|8d|instrumental)\b/i;

export function isNonStudioMusicTitle(title: string): boolean {
  return NON_STUDIO_MUSIC_REGEX.test(title || '');
}

const SONG_MATCH_NOISE_WORDS = new Set([
  'official',
  'video',
  'music',
  'lyric',
  'lyrics',
  'audio',
  'live',
  'performance',
  'session',
  'acoustic',
  'feat',
  'ft',
  'hd',
  '4k',
  'mv',
  'vietsub',
  'karaoke',
  'cover',
]);

export function pickBestLrclibMatch(
  candidates: LrclibTrackCandidate[],
  ytTitle: string,
  ytDurationSec?: number,
): { cues: SubtitleCue[]; trackName: string; artistName: string } | null {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  // Never match studio LRCLIB lyrics onto live performances, concerts, covers, remixes, etc.
  if (isNonStudioMusicTitle(ytTitle)) return null;

  const cleanTitleWords = cleanSongSearchQuery(ytTitle, '')
    .toLowerCase()
    .split(/[^a-z0-9\u00C0-\u1EF9]+/)
    .filter((w) => w.length >= 2 && !SONG_MATCH_NOISE_WORDS.has(w));
  if (cleanTitleWords.length === 0) return null;

  let best:
    | {
        score: number;
        cues: SubtitleCue[];
        trackName: string;
        artistName: string;
      }
    | null = null;

  for (const cand of candidates) {
    if (!cand.syncedLyrics || typeof cand.syncedLyrics !== 'string') continue;

    const candHaystack = `${cand.trackName || ''} ${cand.artistName || ''}`.toLowerCase();
    const matchedWords = cleanTitleWords.filter((w) => candHaystack.includes(w));
    const ratio = matchedWords.length / cleanTitleWords.length;
    if (ratio < (typeof ytDurationSec === 'number' && ytDurationSec > 0 ? 0.6 : 0.72)) {
      continue;
    }

    const durationDiff =
      typeof ytDurationSec === 'number' && ytDurationSec > 0 && typeof cand.duration === 'number'
        ? Math.abs(cand.duration - ytDurationSec)
        : null;
    // Strict 12s check: if the MV has a long intro or is a different cut, use Gemini audio transcription instead
    if (durationDiff !== null && durationDiff > 12) {
      continue;
    }

    const cues = parseSyncedLrcToCues(cand.syncedLyrics);
    if (cues.length < 8) continue;

    const durationBonus = durationDiff === null ? 0 : Math.max(0, 1 - durationDiff / 15) * 0.5;
    const cueBonus = Math.min(cues.length, 60) / 150;
    const score = ratio + durationBonus + cueBonus;

    if (!best || score > best.score) {
      best = {
        score,
        cues,
        trackName: (cand.trackName || '').trim(),
        artistName: (cand.artistName || '').trim(),
      };
    }
  }

  return best
    ? {
        cues: best.cues,
        trackName: best.trackName,
        artistName: best.artistName,
      }
    : null;
}

export interface VideoChunkWindow {
  startOffsetSec: number;
  endOffsetSec: number;
  startStr: string;
  endStr: string;
  hasMore: boolean;
}

export function buildVideoChunkWindow(
  startSec: number,
  chunkDurationSec = 210,
  totalDurationSec?: number,
): VideoChunkWindow {
  const safeStart = Math.max(0, Math.floor(startSec));
  const safeSpan = Math.max(30, Math.floor(chunkDurationSec));
  const rawEnd = safeStart + safeSpan;
  const cappedEnd =
    typeof totalDurationSec === 'number' && totalDurationSec > safeStart
      ? Math.min(rawEnd, Math.ceil(totalDurationSec))
      : rawEnd;
  const hasMore =
    typeof totalDurationSec === 'number' && totalDurationSec > 0
      ? cappedEnd < totalDurationSec - 8
      : true;

  return {
    startOffsetSec: safeStart,
    endOffsetSec: cappedEnd,
    startStr: `${safeStart}s`,
    endStr: `${cappedEnd}s`,
    hasMore,
  };
}

export function parseFlexibleTimestampToSec(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Match HH:MM:SS(.ms) or MM:SS(.ms)
  const colonMatch = /^(?:(\d{1,2}):)?(\d{1,3}):(\d{1,2}(?:\.\d+)?)$/.exec(trimmed);
  if (colonMatch) {
    const hrs = colonMatch[1] ? Number(colonMatch[1]) : 0;
    const mins = Number(colonMatch[2]);
    const secs = Number(colonMatch[3]);
    if (Number.isFinite(hrs) && Number.isFinite(mins) && Number.isFinite(secs)) {
      return Math.round((hrs * 3600 + mins * 60 + secs) * 10) / 10;
    }
  }

  const num = Number(trimmed.replace(/s$/i, ''));
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 10) / 10 : null;
}

export interface RawTranscribedCueInput {
  startTime?: unknown;
  endTime?: unknown;
  startSec?: unknown;
  endSec?: unknown;
  en?: unknown;
  vi?: unknown;
  speaker?: unknown;
}

export function normalizeTranscribedCues(
  rawCues: RawTranscribedCueInput[],
  startOffsetSec: number,
  endOffsetSec: number,
  idPrefix = 'ai-yt',
): SubtitleCue[] {
  if (!Array.isArray(rawCues) || rawCues.length === 0) return [];
  const minBound = Math.max(0, startOffsetSec - 2);
  const maxBound = Math.max(minBound + 10, endOffsetSec + 10);

  const normalized: SubtitleCue[] = [];
  for (let i = 0; i < rawCues.length; i++) {
    const item = rawCues[i];
    if (!item || typeof item !== 'object') continue;
    const en = typeof item.en === 'string' ? item.en.replace(/\s+/g, ' ').trim() : '';
    if (!en || en.length < 2) continue;

    // Filter out non-speech placeholder brackets like [Music] or [Applause] only
    if (/^\[(?:music|applause|laughter|silence|inaudible)[^\]]*\]$/i.test(en)) continue;

    let rawStart =
      parseFlexibleTimestampToSec(item.startTime) ??
      parseFlexibleTimestampToSec(item.startSec);
    let rawEnd =
      parseFlexibleTimestampToSec(item.endTime) ??
      parseFlexibleTimestampToSec(item.endSec);
    if (rawStart === null) continue;

    // Gemini sometimes returns timestamps relative to the clip start when videoMetadata.startOffset > 0
    if (startOffsetSec > 0 && rawStart < startOffsetSec - 5) {
      rawStart += startOffsetSec;
      if (rawEnd !== null) {
        rawEnd += startOffsetSec;
      }
    }

    if (rawStart < minBound || rawStart > maxBound) continue;
    const startSec = Math.max(0, Math.round(rawStart * 10) / 10);
    const computedEnd =
      rawEnd !== null && rawEnd > startSec
        ? Math.round(Math.min(maxBound, rawEnd) * 10) / 10
        : Math.round((startSec + 4) * 10) / 10;
    const endSec = Math.max(Math.round((startSec + 1.2) * 10) / 10, computedEnd);

    const prev = normalized[normalized.length - 1];
    if (prev && prev.en.toLowerCase() === en.toLowerCase() && Math.abs(prev.startSec - startSec) < 2) {
      continue;
    }

    const vi = typeof item.vi === 'string' ? item.vi.replace(/\s+/g, ' ').trim() : '';
    const speaker = typeof item.speaker === 'string' ? item.speaker.trim() : '';

    normalized.push({
      id: `${idPrefix}-${startOffsetSec}-${normalized.length + 1}`,
      startSec,
      endSec,
      en,
      vi,
      ...(speaker ? { speaker } : {}),
    });
  }

  const sorted = normalized.sort((a, b) => a.startSec - b.startSec);
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const nextStart = sorted[i + 1].startSec;
    if (nextStart > sorted[i].startSec + 0.35 && sorted[i].endSec > nextStart) {
      sorted[i] = {
        ...sorted[i],
        endSec: Math.round(nextStart * 10) / 10,
      };
    }
  }
  return sorted;
}

export interface RawYouTubeEventCue {
  tStartMs?: number;
  dDurationMs?: number;
  aAppend?: number;
  segs?: Array<{ utf8?: string; tOffsetMs?: number }>;
  startSec?: number;
  durSec?: number;
  text?: string;
}

/**
 * Normalizes raw YouTube json3 / timedtext caption events into crisp, strictly ordered,
 * non-overlapping cues aligned to the first actually spoken word offset.
 */
export function normalizeYouTubeTrackCues(
  events: RawYouTubeEventCue[],
  decodeEntities: (s: string) => string = decodeHtmlEntities,
): { startSec: number; endSec: number; en: string }[] {
  if (!Array.isArray(events) || events.length === 0) return [];
  const rawCues: { startSec: number; endSec: number; en: string }[] = [];

  for (const ev of events) {
    if (!ev || typeof ev !== 'object') continue;
    let effectiveStartSec: number | null = null;
    let effectiveEndSec: number | null = null;
    let rawText = '';

    if (Array.isArray(ev.segs)) {
      const segTexts: string[] = [];
      let firstSpokenOffsetMs: number | null = null;
      let lastSpokenOffsetMs = 0;
      for (const seg of ev.segs) {
        const piece = typeof seg?.utf8 === 'string' ? seg.utf8 : '';
        segTexts.push(piece);
        if (piece.replace(/\s+/g, '').length > 0) {
          const offset = typeof seg.tOffsetMs === 'number' && Number.isFinite(seg.tOffsetMs) ? Math.max(0, seg.tOffsetMs) : 0;
          if (firstSpokenOffsetMs === null) {
            firstSpokenOffsetMs = offset;
          }
          lastSpokenOffsetMs = Math.max(lastSpokenOffsetMs, offset);
        }
      }
      rawText = segTexts.join('');
      if (typeof ev.tStartMs === 'number' && Number.isFinite(ev.tStartMs)) {
        const baseMs = Math.max(0, ev.tStartMs);
        const startMs = baseMs + (firstSpokenOffsetMs ?? 0);
        const rawDurMs =
          typeof ev.dDurationMs === 'number' && Number.isFinite(ev.dDurationMs) && ev.dDurationMs > 0
            ? ev.dDurationMs
            : 4000;
        const endMs = Math.max(startMs + 450, baseMs + Math.max(rawDurMs, lastSpokenOffsetMs + 450));
        effectiveStartSec = Math.round((startMs / 1000) * 100) / 100;
        effectiveEndSec = Math.round((endMs / 1000) * 100) / 100;
      }
    } else if (typeof ev.text === 'string' && typeof ev.startSec === 'number') {
      rawText = ev.text;
      const start = Math.max(0, ev.startSec);
      const dur = typeof ev.durSec === 'number' && ev.durSec > 0 ? ev.durSec : 3.5;
      effectiveStartSec = Math.round(start * 100) / 100;
      effectiveEndSec = Math.round((start + Math.max(0.45, dur)) * 100) / 100;
    }

    if (effectiveStartSec === null || effectiveEndSec === null) continue;

    const clean = decodeEntities(rawText.replace(/<[^>]+>/g, ''))
      .replace(/\[(?:music|applause|laughter|silence|inaudible|cheering|♪)[^\]]*\]/gi, '')
      .replace(/[♪♫]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!clean || clean.length < 2) continue;

    const prev = rawCues[rawCues.length - 1];
    if (prev) {
      const prevNorm = prev.en.toLowerCase();
      const curNorm = clean.toLowerCase();
      // Skip exact rolling ASR duplicates within 2.5s
      if (prevNorm === curNorm && Math.abs(prev.startSec - effectiveStartSec) < 2.5) {
        prev.endSec = Math.max(prev.endSec, effectiveEndSec);
        continue;
      }
      // Trim rolling ASR overlap where current cue repeats previous cue as a prefix
      if (
        curNorm.startsWith(prevNorm + ' ') &&
        effectiveStartSec - prev.startSec < 4 &&
        clean.length > prev.en.length + 2
      ) {
        const stripped = clean.slice(prev.en.length).trim();
        if (stripped.length >= 2) {
          rawCues.push({
            startSec: effectiveStartSec,
            endSec: effectiveEndSec,
            en: stripped,
          });
          continue;
        }
      }
    }

    rawCues.push({
      startSec: effectiveStartSec,
      endSec: effectiveEndSec,
      en: clean,
    });
    if (rawCues.length >= 700) break;
  }

  const sorted = rawCues.sort((a, b) => a.startSec - b.startSec);
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const nextStart = sorted[i + 1].startSec;
    if (nextStart > sorted[i].startSec + 0.35 && sorted[i].endSec > nextStart) {
      sorted[i] = {
        ...sorted[i],
        endSec: Math.round(nextStart * 100) / 100,
      };
    }
  }
  return sorted;
}

export function mergeSubtitleChunks(
  existingCues: SubtitleCue[],
  incomingCues: SubtitleCue[],
): SubtitleCue[] {
  if (incomingCues.length === 0) return existingCues;
  const merged = [...existingCues];
  for (const cue of incomingCues) {
    const isDup = merged.some(
      (m) =>
        Math.abs(m.startSec - cue.startSec) < 1.8 &&
        m.en.toLowerCase() === cue.en.toLowerCase(),
    );
    if (!isDup) {
      merged.push(cue);
    }
  }
  const sorted = merged.sort((a, b) => a.startSec - b.startSec);
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const nextStart = sorted[i + 1].startSec;
    if (nextStart > sorted[i].startSec + 0.35 && sorted[i].endSec > nextStart) {
      sorted[i] = {
        ...sorted[i],
        endSec: Math.round(nextStart * 100) / 100,
      };
    }
  }
  return sorted;
}

export interface ReadingFamiliarityStats {
  totalWords: number;
  uniqueWords: number;
  masteredCount: number;
  savedCount: number;
  unknownCount: number;
}

export function computeReadingFamiliarity(
  paragraphs: { en: string }[],
  savedWords: Set<string>,
  masteredWords: Set<string>,
): ReadingFamiliarityStats {
  let totalWords = 0;
  const uniqueSet = new Set<string>();
  const masteredSet = new Set<string>();
  const savedSet = new Set<string>();

  for (const para of paragraphs) {
    const words = para.en.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) ?? [];
    for (const raw of words) {
      const lower = raw.toLowerCase();
      totalWords += 1;
      uniqueSet.add(lower);
      if (masteredWords.has(lower)) {
        masteredSet.add(lower);
      } else if (savedWords.has(lower)) {
        savedSet.add(lower);
      }
    }
  }

  const uniqueWords = uniqueSet.size;
  const masteredCount = masteredSet.size;
  const savedCount = savedSet.size;
  const unknownCount = Math.max(0, uniqueWords - masteredCount - savedCount);
  return { totalWords, uniqueWords, masteredCount, savedCount, unknownCount };
}

export function shouldAutoFetchNextChunk(params: {
  youtubeId?: string;
  hasMoreChunks?: boolean;
  isLoadingNextChunk: boolean;
  isLiveGuideOnly: boolean;
  autoChunksLoadedCount: number;
  consecutiveFailures: number;
  maxAutoChunks?: number;
}): boolean {
  const cap = params.maxAutoChunks ?? 20;
  if (!params.youtubeId) return false;
  if (!params.hasMoreChunks) return false;
  if (params.isLoadingNextChunk) return false;
  if (params.isLiveGuideOnly) return false;
  if (params.consecutiveFailures >= 2) return false;
  if (params.autoChunksLoadedCount >= cap) return false;
  return true;
}

const VIETNAMESE_SPECIFIC_DIACRITIC_RE =
  /[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/;
const VIETNAMESE_ACCENTED_RE =
  /[àáâãèéêìíòóôõùúýăđĩũơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;

export function isLikelyVietnameseText(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  if (VIETNAMESE_SPECIFIC_DIACRITIC_RE.test(clean)) return true;
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  let accentedWordCount = 0;
  for (const w of words) {
    if (VIETNAMESE_ACCENTED_RE.test(w)) accentedWordCount += 1;
  }
  return accentedWordCount >= 2 && accentedWordCount / words.length >= 0.25;
}

export function detectSubtitleDirection(lines: string[]): 'en-to-vi' | 'vi-to-en' {
  const nonEmpty = lines.map((l) => l.trim()).filter((l) => l.length >= 2);
  if (nonEmpty.length === 0) return 'en-to-vi';
  const sample = nonEmpty.slice(0, 24);
  const viCount = sample.filter((line) => isLikelyVietnameseText(line)).length;
  return viCount >= Math.max(1, Math.ceil(sample.length * 0.4)) ? 'vi-to-en' : 'en-to-vi';
}

export function isLikelyVietnameseCueSet(
  cues: ReadonlyArray<{ en?: string; vi?: string }>,
): boolean {
  const enLines = cues
    .map((c) => (typeof c.en === 'string' ? c.en.trim() : ''))
    .filter((s) => s.length >= 2);
  if (enLines.length === 0) return false;
  return detectSubtitleDirection(enLines) === 'vi-to-en';
}

export function normalizeBilingualCues<T extends { en: string; vi?: string }>(
  cues: T[],
): { cues: T[]; swappedToVi: boolean } {
  if (!Array.isArray(cues) || cues.length === 0) {
    return { cues, swappedToVi: false };
  }
  if (!isLikelyVietnameseCueSet(cues)) {
    return { cues, swappedToVi: false };
  }
  let changed = false;
  const next = cues.map((cue) => {
    const enTrim = (cue.en || '').trim();
    const viTrim = (cue.vi || '').trim();
    if (!enTrim) return cue;
    const enIsVi = isLikelyVietnameseText(enTrim);
    const viIsMissingOrSame = !viTrim || viTrim.toLowerCase() === enTrim.toLowerCase();
    const viIsAlsoVi = Boolean(viTrim) && isLikelyVietnameseText(viTrim);
    if (enIsVi && (viIsMissingOrSame || viIsAlsoVi)) {
      changed = true;
      return {
        ...cue,
        en: '',
        vi: viIsMissingOrSame ? enTrim : viTrim,
      };
    }
    if (enIsVi && viTrim && !viIsAlsoVi) {
      // Previously inverted (English ended up in `vi`, Vietnamese in `en`)
      changed = true;
      return {
        ...cue,
        en: viTrim,
        vi: enTrim,
      };
    }
    return cue;
  });
  return { cues: changed ? next : cues, swappedToVi: changed };
}

