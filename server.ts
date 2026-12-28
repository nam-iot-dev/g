import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { CURATED_VIDEOS } from './src/data/videosData.ts';
import type { SubtitleCue } from './src/types/card.ts';
import {
  extractReadableArticleFromHtml,
  isBlockedIpAddress,
  validatePublicArticleUrl,
} from './src/utils/articleExtractor.ts';
import {
  createExtensionSyncToken,
  isValidExtensionUid,
  sanitizeExtensionCapturePayload,
  verifyExtensionSyncToken,
  type SanitizedExtensionCaptureInput,
} from './src/utils/extensionSync.ts';
import {
  buildTedSlugCandidates,
  buildVideoChunkWindow,
  cleanSongSearchQuery,
  detectSubtitleDirection,
  isLikelyVietnameseCueSet,
  isNonStudioMusicTitle,
  type LrclibTrackCandidate,
  mergeSubtitleChunks,
  normalizeBilingualCues,
  normalizeTranscribedCues,
  normalizeYouTubeTrackCues,
  parseTedTranscriptHtml,
  parseYouTubeSearchResponse,
  pickBestLrclibMatch,
  type RawYouTubeEventCue,
  shiftVideoCuesOffset,
} from './src/utils/videoLogic.ts';
import {
  normalizeCartoonCacheKey,
  sanitizeCartoonSvg,
} from './src/utils/cartoonSvg.ts';

function parseJsonClean<T>(rawText: string | undefined): T {
  const cleaned = (rawText || '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  return JSON.parse(cleaned) as T;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DAILY_IDENTIFY_LIMIT = 20;
const MAX_IMAGE_BYTES = 1_000_000;

interface UsageRecord {
  date: string;
  count: number;
}

const dailyUsageMap = new Map<string, UsageRecord>();

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getClientKey(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'local';
}

function getUsage(clientKey: string): UsageRecord {
  const today = getTodayKey();
  const existing = dailyUsageMap.get(clientKey);
  if (!existing || existing.date !== today) {
    const fresh = { date: today, count: 0 };
    dailyUsageMap.set(clientKey, fresh);
    return fresh;
  }
  return existing;
}

function parseDataUrl(imageDataUrl: unknown): { mimeType: string; base64: string } | null {
  if (typeof imageDataUrl !== 'string') return null;
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(
    imageDataUrl.trim(),
  );
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64 = match[2];
  const estimatedBytes = Math.floor((base64.length * 3) / 4);
  if (estimatedBytes <= 0 || estimatedBytes > MAX_IMAGE_BYTES) {
    return null;
  }
  return { mimeType, base64 };
}

interface GeminiIdentifyResult {
  recognized: boolean;
  confidence: number;
  word: string;
  phonetic: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
}

interface DefinedWordResult {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  synonyms: string[];
}

interface ContextAnalysisResult {
  translationVi: string;
  grammarNotes: string[];
  idiomsOrPhrasalVerbs: {
    phrase: string;
    meaningVi: string;
    note: string;
  }[];
  keyVocabulary: {
    word: string;
    phonetic: string;
    partOfSpeech: string;
    meaningVi: string;
    exampleEn: string;
    exampleVi: string;
  }[];
}

const defineWordCache = new Map<string, DefinedWordResult>();
const explainContextCache = new Map<string, ContextAnalysisResult>();
const ttsCache = new Map<string, string>();
const youtubeSearchCache = new Map<
  string,
  { ts: number; data: { curatedMatches: unknown[]; youtubeResults: unknown[] } }
>();
const youtubeImportCache = new Map<
  string,
  { ts: number; payload: Record<string, unknown> }
>();
const inFlightYoutubeImports = new Map<string, Promise<Record<string, unknown>>>();
const subtitleLineTranslationCache = new Map<string, string>();
const YT_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const YT_IMPORT_CACHE_TTL_MS = 60 * 60 * 1000;
let youtubeBotBlockedUntilMs = 0;

function setBoundedYoutubeImportCache(youtubeId: string, payload: Record<string, unknown>) {
  if (youtubeImportCache.size >= 200 && !youtubeImportCache.has(youtubeId)) {
    const oldestKey = youtubeImportCache.keys().next().value;
    if (oldestKey) youtubeImportCache.delete(oldestKey);
  }
  youtubeImportCache.set(youtubeId, { ts: Date.now(), payload });
}

function setBoundedSubtitleTranslation(enLine: string, viLine: string) {
  const key = enLine.trim().toLowerCase();
  if (!key || !viLine.trim()) return;
  if (subtitleLineTranslationCache.size >= 2500 && !subtitleLineTranslationCache.has(key)) {
    const oldest = subtitleLineTranslationCache.keys().next().value;
    if (oldest) subtitleLineTranslationCache.delete(oldest);
  }
  subtitleLineTranslationCache.set(key, viLine.trim());
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// speechMetadata and speechConfig require v1beta (@google/genai >= 3.0.0 defaults to v1).
let cachedTtsClient: { apiKey: string; client: GoogleGenAI } | null = null;

function getGeminiTtsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (cachedTtsClient && cachedTtsClient.apiKey === apiKey) {
    return cachedTtsClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedTtsClient = { apiKey, client };
  return client;
}

function isRetryableGeminiError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  const statusHint =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : undefined;
  return (
    statusHint === 429 ||
    statusHint === 503 ||
    statusHint === 500 ||
    raw.includes('429') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.includes('UNAVAILABLE')
  );
}

async function generateWithResilience(
  ai: GoogleGenAI,
  models: string[],
  buildRequest: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0],
) {
  let lastError: unknown;
  for (let i = 0; i < models.length; i += 1) {
    const model = models[i];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await ai.models.generateContent(buildRequest(model));
      } catch (err) {
        lastError = err;
        if (!isRetryableGeminiError(err)) {
          throw err;
        }
        const msg = err instanceof Error ? err.message : String(err ?? '');
        // Fail over immediately on 503/high-demand spikes instead of stalling twice on the overloaded model
        if (i < models.length - 1 && /503|UNAVAILABLE|high demand|overloaded/i.test(msg)) {
          break;
        }
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 300));
        }
      }
    }
  }
  throw lastError;
}

function extractYouTubeIdServer(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    if (
      !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(
        host,
      )
    ) {
      return null;
    }
    let id = '';
    if (host === 'youtu.be') id = u.pathname.replace(/^\/+/, '').split('/')[0] ?? '';
    else if (u.pathname === '/watch') id = u.searchParams.get('v') ?? '';
    else if (
      u.pathname.startsWith('/embed/') ||
      u.pathname.startsWith('/shorts/') ||
      u.pathname.startsWith('/live/')
    ) {
      id = u.pathname.split('/')[2] ?? '';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

function decodeHtmlEntitiesServer(text: string): string {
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

function extractJsonArrayAfterMarker(source: string, marker: string): string | null {
  const markerIdx = source.indexOf(marker);
  if (markerIdx === -1) return null;
  const startBracket = source.indexOf('[', markerIdx + marker.length);
  if (startBracket === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = startBracket; i < source.length; i += 1) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '[') {
      depth += 1;
    } else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(startBracket, i + 1);
      }
    }
  }
  return null;
}

interface CaptionTrackCandidate {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
}

function pickBestEnglishTrack(tracks: CaptionTrackCandidate[]): CaptionTrackCandidate | null {
  if (!Array.isArray(tracks) || tracks.length === 0) return null;
  return (
    tracks.find((t) => t.languageCode === 'en' && t.kind !== 'asr') ||
    tracks.find((t) => t.languageCode?.startsWith('en') && t.kind !== 'asr') ||
    tracks.find((t) => t.languageCode === 'en') ||
    tracks.find((t) => t.languageCode?.startsWith('en')) ||
    null
  );
}

function pickBestVietnameseTrack(tracks: CaptionTrackCandidate[]): CaptionTrackCandidate | null {
  if (!Array.isArray(tracks) || tracks.length === 0) return null;
  return (
    tracks.find((t) => t.languageCode === 'vi' && t.kind !== 'asr') ||
    tracks.find((t) => t.languageCode?.startsWith('vi')) ||
    null
  );
}

async function fetchTrackCues(
  baseUrl: string,
): Promise<{ startSec: number; endSec: number; en: string }[]> {
  const normalizedUrl = baseUrl.replace(/\\u0026/g, '&');
  const fetchHeaders = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept-Language': 'en-US,en;q=0.9',
  };

  try {
    const jsonUrl = normalizedUrl.includes('fmt=')
      ? normalizedUrl.replace(/fmt=[^&]+/, 'fmt=json3')
      : `${normalizedUrl}&fmt=json3`;
    const capRes = await fetch(jsonUrl, {
      signal: AbortSignal.timeout(2400),
      headers: fetchHeaders,
    });
    if (capRes.ok) {
      const textBody = await capRes.text();
      if (textBody.trim().startsWith('{')) {
        const capJson = JSON.parse(textBody) as {
          events?: RawYouTubeEventCue[];
        };
        const normalized = normalizeYouTubeTrackCues(
          capJson.events ?? [],
          decodeHtmlEntitiesServer,
        );
        if (normalized.length > 0) return normalized;
      }
    }
  } catch {
    // Fall through to XML parser
  }

  try {
    const xmlRes = await fetch(normalizedUrl, {
      signal: AbortSignal.timeout(2200),
      headers: fetchHeaders,
    });
    if (xmlRes.ok) {
      const xml = await xmlRes.text();
      const xmlEvents: RawYouTubeEventCue[] = [];
      const regex = /<text\s+start="([^"]+)"(?:\s+dur="([^"]+)")?[^>]*>([\s\S]*?)<\/text>/g;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(xml)) !== null) {
        const startSec = Number(m[1]);
        const durSec = Number(m[2]) || 3.5;
        if (!Number.isFinite(startSec)) continue;
        xmlEvents.push({
          startSec: Math.max(0, startSec),
          durSec: Math.max(0.45, durSec),
          text: m[3],
        });
        if (xmlEvents.length >= 700) break;
      }
      const normalized = normalizeYouTubeTrackCues(xmlEvents, decodeHtmlEntitiesServer);
      if (normalized.length > 0) return normalized;
    }
  } catch {
    // Return empty cleanly
  }

  return [];
}

function classifyGeminiError(
  error: unknown,
  fallbackMessage: string,
): { status: number; code: string; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  const statusHint =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : undefined;

  if (statusHint === 429 || raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Hôm nay bạn đã dùng hết lượt AI. Thử lại sau ít phút.',
    };
  }
  if (
    statusHint === 403 ||
    raw.includes('PERMISSION_DENIED') ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid')
  ) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'Khóa Gemini API chưa hợp lệ hoặc chưa được bật quyền. Kiểm tra mục Settings > Secrets.',
    };
  }
  if (statusHint === 404 || raw.includes('NOT_FOUND')) {
    return {
      status: 502,
      code: 'MODEL_NOT_FOUND',
      message: 'Mô hình AI tạm thời không khả dụng.',
    };
  }
  return {
    status: 503,
    code: 'AI_UNAVAILABLE',
    message: fallbackMessage,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '4mb' }));

  const firebaseProjectId = (() => {
    try {
      const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
        return typeof parsed.projectId === 'string' ? parsed.projectId.trim() : '';
      }
    } catch {
      // Ignore missing config
    }
    return '';
  })();

  let cachedFirebaseCerts: Record<string, string> = {};
  let cachedFirebaseCertsExpiresAt = 0;

  async function getFirebasePublicCerts(): Promise<Record<string, string>> {
    if (Date.now() < cachedFirebaseCertsExpiresAt && Object.keys(cachedFirebaseCerts).length > 0) {
      return cachedFirebaseCerts;
    }
    const resp = await fetch(
      'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
      { signal: AbortSignal.timeout(4000) },
    );
    if (!resp.ok) {
      throw new Error(`CERT_FETCH_${resp.status}`);
    }
    const certs = (await resp.json()) as Record<string, string>;
    const cc = resp.headers.get('cache-control') || '';
    const maxAgeMatch = /max-age=(\d+)/i.exec(cc);
    const maxAgeMs = maxAgeMatch ? Math.min(Number(maxAgeMatch[1]), 21600) * 1000 : 3600_000;
    cachedFirebaseCerts = certs;
    cachedFirebaseCertsExpiresAt = Date.now() + Math.max(60_000, maxAgeMs);
    return certs;
  }

  async function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string } | null> {
    if (!firebaseProjectId || typeof idToken !== 'string') return null;
    const parts = idToken.trim().split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    if (!headerB64 || !payloadB64 || !sigB64) return null;

    let header: { alg?: string; kid?: string };
    let payload: {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email_verified?: boolean;
    };
    try {
      header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
      payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    } catch {
      return null;
    }

    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== firebaseProjectId ||
      payload.iss !== `https://securetoken.google.com/${firebaseProjectId}` ||
      !isValidExtensionUid(payload.sub) ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 60 ||
      payload.email_verified !== true
    ) {
      return null;
    }

    try {
      const certs = await getFirebasePublicCerts();
      const certPem = certs[header.kid];
      if (!certPem) return null;
      const verifier = crypto.createVerify('RSA-SHA256');
      verifier.update(`${headerB64}.${payloadB64}`);
      verifier.end();
      const ok = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
      if (!ok) return null;
      return { uid: payload.sub.trim() };
    } catch {
      return null;
    }
  }

  const extensionSigningSecret =
    process.env.EXTENSION_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
  const extensionInboxMap = new Map<string, SanitizedExtensionCaptureInput[]>();
  const syncTokenRateMap = new Map<string, { count: number; resetAt: number }>();

  function setBoundedInbox(uid: string, items: SanitizedExtensionCaptureInput[]): void {
    if (extensionInboxMap.has(uid)) {
      extensionInboxMap.delete(uid);
    } else if (extensionInboxMap.size >= 5000) {
      const oldestKey = extensionInboxMap.keys().next().value;
      if (oldestKey !== undefined) extensionInboxMap.delete(oldestKey);
    }
    extensionInboxMap.set(uid, items);
  }

  function isSyncTokenRateLimited(ip: string): boolean {
    const now = Date.now();
    const key = ip || 'unknown';
    const current = syncTokenRateMap.get(key);
    if (!current || now >= current.resetAt) {
      if (syncTokenRateMap.size >= 5000) {
        const firstKey = syncTokenRateMap.keys().next().value;
        if (firstKey !== undefined) syncTokenRateMap.delete(firstKey);
      }
      syncTokenRateMap.set(key, { count: 1, resetAt: now + 60_000 });
      return false;
    }
    if (current.count >= 25) return true;
    current.count += 1;
    return false;
  }

  function getAllowedExtensionOrigin(req: express.Request): string | null {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (!origin) return null;
    if (origin.startsWith('chrome-extension://') || origin.startsWith('moz-extension://')) {
      return origin;
    }
    const host = req.get('host');
    if (host && (origin === `http://${host}` || origin === `https://${host}`)) {
      return origin;
    }
    return null;
  }

  app.use(
    [
      '/api/define',
      '/api/explain-context',
      '/api/translate-cues',
      '/api/translate-inline',
      '/api/summarize-page',
      '/api/youtube-import',
      '/api/extension',
    ],
    (req, res, next) => {
    const allowedOrigin = getAllowedExtensionOrigin(req);
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  function authenticateExtensionRequest(req: express.Request): { uid: string } | null {
    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const match = /^Bearer\s+(.+)$/i.exec(authHeader);
    if (!match) return null;
    const verified = verifyExtensionSyncToken(match[1], extensionSigningSecret);
    return verified ? { uid: verified.uid } : null;
  }

  app.post('/api/extension/sync-token', async (req, res) => {
    if (isSyncTokenRateLimited(req.ip || '')) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Quá nhiều yêu cầu cấp mã đồng bộ. Vui lòng thử lại sau ít phút.',
      });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
    const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader);

    let verifiedUid: string;
    if (bearerMatch) {
      const fbUser = await verifyFirebaseIdToken(bearerMatch[1]);
      if (!fbUser) {
        res.status(401).json({
          code: 'UNAUTHORIZED',
          message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
        });
        return;
      }
      verifiedUid = fbUser.uid;
    } else {
      // Guest sessions never accept caller-chosen UIDs — reuse only a verified guest token
      // previously minted by this server, otherwise generate a high-entropy random guest ID.
      const existingToken =
        typeof req.body?.existingToken === 'string' ? req.body.existingToken.trim() : '';
      const verifiedGuest = existingToken
        ? verifyExtensionSyncToken(existingToken, extensionSigningSecret)
        : null;
      if (verifiedGuest && verifiedGuest.uid.startsWith('guest-')) {
        verifiedUid = verifiedGuest.uid;
      } else {
        verifiedUid = `guest-${crypto.randomBytes(16).toString('hex')}`;
      }
    }

    const syncToken = createExtensionSyncToken(verifiedUid, extensionSigningSecret);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ syncToken, expiresInDays: 30 });
  });

  app.post('/api/extension/save-word', (req, res) => {
    const authCtx = authenticateExtensionRequest(req);
    if (!authCtx) {
      res.status(401).json({
        code: 'UNAUTHORIZED',
        message: 'Mã đồng bộ Extension không hợp lệ hoặc đã hết hạn.',
      });
      return;
    }

    const sanitized = sanitizeExtensionCapturePayload(req.body);
    if (!sanitized) {
      res.status(400).json({
        code: 'BAD_PAYLOAD',
        message: 'Thiếu từ vựng hoặc nghĩa tiếng Việt hợp lệ.',
      });
      return;
    }

    const existing = extensionInboxMap.get(authCtx.uid) ?? [];
    const deduped = existing.filter(
      (item) =>
        !(
          item.word.toLowerCase() === sanitized.word.toLowerCase() &&
          item.sourceUrl === sanitized.sourceUrl
        ),
    );
    const updated = [sanitized, ...deduped].slice(0, 100);
    setBoundedInbox(authCtx.uid, updated);

    res.status(201).json({
      ok: true,
      item: sanitized,
      inboxCount: updated.length,
    });
  });

  app.get('/api/extension/inbox', (req, res) => {
    const authCtx = authenticateExtensionRequest(req);
    if (!authCtx) {
      res.status(401).json({
        code: 'UNAUTHORIZED',
        message: 'Mã đồng bộ Extension không hợp lệ hoặc đã hết hạn.',
      });
      return;
    }
    const items = extensionInboxMap.get(authCtx.uid) ?? [];
    res.setHeader('Cache-Control', 'no-store');
    res.json({ items });
  });

  const extensionWordbooksMap = new Map<string, Array<{ id: string; nameVi: string }>>();
  const DEFAULT_EXT_WORDBOOKS = [
    { id: 'wb-video', nameVi: 'Video eJOY & YouTube' },
    { id: 'wb-camera', nameVi: 'Camera Dex Thực địa' },
    { id: 'wb-reading', nameVi: 'Đọc hiểu & Báo chí' },
  ];

  app.post('/api/extension/wordbooks', (req, res) => {
    const authCtx = authenticateExtensionRequest(req);
    if (!authCtx) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Mã đồng bộ Extension không hợp lệ.' });
      return;
    }
    const rawList = Array.isArray(req.body?.wordbooks) ? req.body.wordbooks : [];
    const cleaned = rawList
      .slice(0, 30)
      .map((item: unknown) => {
        if (!item || typeof item !== 'object') return null;
        const row = item as Record<string, unknown>;
        const id = typeof row.id === 'string' ? row.id.trim() : '';
        const nameVi = typeof row.nameVi === 'string' ? row.nameVi.trim().slice(0, 80) : '';
        if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id) || !nameVi) return null;
        return { id, nameVi };
      })
      .filter((x: { id: string; nameVi: string } | null): x is { id: string; nameVi: string } => x !== null);

    if (extensionWordbooksMap.size >= 5000 && !extensionWordbooksMap.has(authCtx.uid)) {
      const oldest = extensionWordbooksMap.keys().next().value;
      if (oldest !== undefined) extensionWordbooksMap.delete(oldest);
    }
    extensionWordbooksMap.set(authCtx.uid, cleaned.length > 0 ? cleaned : DEFAULT_EXT_WORDBOOKS);
    res.json({ ok: true, count: cleaned.length });
  });

  app.get('/api/extension/stats', (req, res) => {
    const authCtx = authenticateExtensionRequest(req);
    if (!authCtx) {
      res.status(401).json({ code: 'UNAUTHORIZED', message: 'Mã đồng bộ Extension không hợp lệ.' });
      return;
    }
    const items = extensionInboxMap.get(authCtx.uid) ?? [];
    const wordbooks = extensionWordbooksMap.get(authCtx.uid) ?? DEFAULT_EXT_WORDBOOKS;
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      inboxCount: items.length,
      wordbooks,
    });
  });

  app.post('/api/extension/inbox/ack', (req, res) => {
    const authCtx = authenticateExtensionRequest(req);
    if (!authCtx) {
      res.status(401).json({
        code: 'UNAUTHORIZED',
        message: 'Mã đồng bộ Extension không hợp lệ.',
      });
      return;
    }
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.filter((id: unknown): id is string => typeof id === 'string').slice(0, 100)
      : [];
    const idSet = new Set(ids);
    const remaining = (extensionInboxMap.get(authCtx.uid) ?? []).filter(
      (item) => !idSet.has(item.id),
    );
    setBoundedInbox(authCtx.uid, remaining);
    res.json({ ok: true, remainingCount: remaining.length });
  });

  app.get('/api/extension/download.zip', async (req, res) => {
    try {
      const extDir = path.resolve(__dirname, 'extension');
      if (!fs.existsSync(extDir)) {
        res.status(404).json({ code: 'NOT_FOUND', message: 'Không tìm thấy gói Extension.' });
        return;
      }

      const forwardedProto = req.headers['x-forwarded-proto'];
      const rawProto =
        typeof forwardedProto === 'string' && forwardedProto.trim()
          ? forwardedProto.split(',')[0].trim().toLowerCase()
          : (req.protocol || 'http').toLowerCase();
      const proto = rawProto === 'https' ? 'https' : 'http';
      const rawHost = (req.get('host') || '').trim();
      const safeHost =
        rawHost.length > 0 && rawHost.length <= 253 && /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost)
          ? rawHost
          : `localhost:${PORT}`;
      const apiBaseUrl = `${proto}://${safeHost}`;

      const zip = new JSZip();
      const addDirectory = (dirPath: string, zipPrefix: string) => {
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dirPath, entry.name);
          const relZipPath = zipPrefix ? `${zipPrefix}/${entry.name}` : entry.name;
          if (entry.isDirectory()) {
            addDirectory(fullPath, relZipPath);
          } else if (entry.name === 'config.json') {
            zip.file(relZipPath, JSON.stringify({ apiBaseUrl }, null, 2));
          } else {
            zip.file(relZipPath, fs.readFileSync(fullPath));
          }
        }
      };

      addDirectory(extDir, '');
      const zipBuffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="hualolend-ejoy-extension.zip"',
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch (error) {
      console.error('/api/extension/download.zip error:', error);
      res.status(500).json({
        code: 'ZIP_FAILED',
        message: 'Không đóng gói được tệp Extension ZIP.',
      });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/usage', (req, res) => {
    const usage = getUsage(getClientKey(req));
    res.json({ usageToday: usage.count, dailyLimit: DAILY_IDENTIFY_LIMIT });
  });

  app.post('/api/identify', async (req, res) => {
    const clientKey = getClientKey(req);
    const usage = getUsage(clientKey);

    if (usage.count >= DAILY_IDENTIFY_LIMIT) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Hôm nay bạn đã dùng hết lượt nhận diện. Quay lại vào ngày mai.',
        usageToday: usage.count,
        dailyLimit: DAILY_IDENTIFY_LIMIT,
      });
      return;
    }

    const parsedImage = parseDataUrl(req.body?.imageDataUrl);
    if (!parsedImage) {
      res.status(400).json({
        code: 'BAD_IMAGE',
        message: 'Ảnh không đọc được. Chụp lại nhé.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {

      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: parsedImage.mimeType,
                  data: parsedImage.base64,
                },
              },
              {
                text:
                  'Identify the single main everyday physical object in the center of this photo for a Vietnamese learner of English. ' +
                  'Be specific and accurate (e.g. "ceramic mug", "wireless mouse", "ballpoint pen", "eyeglasses", "mechanical keyboard", "backpack" rather than vague generic words). ' +
                  'If the image is completely blurry, dark, blank, or has no clear object, set recognized=false and confidence=0.2. ' +
                  'Otherwise set recognized=true, estimate confidence from 0.0 to 1.0, provide the common singular English noun (lowercase), ' +
                  'standard IPA pronunciation enclosed in slashes (e.g. "/kʌp/"), concise natural Vietnamese meaning (lowercase, e.g. "cái cốc"), ' +
                  'one short natural English example sentence (6-10 words) using the word, and its natural Vietnamese translation.',
              },
            ],
          },
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are LinguaDex vocabulary assistant. Always respond strictly in the requested JSON schema. Keep Vietnamese meanings and translations natural and accurate for everyday learners.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                recognized: {
                  type: Type.BOOLEAN,
                  description: 'Whether a clear physical object is identifiable in the center.',
                },
                confidence: {
                  type: Type.NUMBER,
                  description: 'Confidence score between 0 and 1.',
                },
                word: {
                  type: Type.STRING,
                  description: 'English vocabulary word or short noun phrase.',
                },
                phonetic: {
                  type: Type.STRING,
                  description: 'IPA phonetic transcription, e.g. /kʌp/.',
                },
                meaningVi: {
                  type: Type.STRING,
                  description: 'Concise Vietnamese meaning.',
                },
                exampleEn: {
                  type: Type.STRING,
                  description: 'Short natural English example sentence.',
                },
                exampleVi: {
                  type: Type.STRING,
                  description: 'Vietnamese translation of the example sentence.',
                },
              },
              required: [
                'recognized',
                'confidence',
                'word',
                'phonetic',
                'meaningVi',
                'exampleEn',
                'exampleVi',
              ],
            },
          },
        }),
      );

      const rawText = (response.text || '').trim();
      if (!rawText) {
        res.status(503).json({
          code: 'AI_UNAVAILABLE',
          message: 'Dịch vụ đang bận. Thử lại sau ít phút.',
        });
        return;
      }

      const result = JSON.parse(rawText) as GeminiIdentifyResult;
      usage.count += 1;

      if (!result.recognized || Number(result.confidence) < 0.5 || !result.word?.trim()) {
        res.status(200).json({
          recognized: false,
          code: 'NOT_RECOGNIZED',
          message: 'Chưa nhận ra vật này. Thử đặt vật gần hơn, sáng hơn.',
          usageToday: usage.count,
          dailyLimit: DAILY_IDENTIFY_LIMIT,
        });
        return;
      }

      res.status(200).json({
        recognized: true,
        confidence: Math.max(0, Math.min(1, Number(result.confidence) || 0.85)),
        card: {
          lang: 'en',
          word: result.word.trim(),
          phonetic: result.phonetic?.trim() || '',
          meaningVi: result.meaningVi?.trim() || '',
          exampleEn: result.exampleEn?.trim() || '',
          exampleVi: result.exampleVi?.trim() || '',
        },
        usageToday: usage.count,
        dailyLimit: DAILY_IDENTIFY_LIMIT,
      });
    } catch (error) {
      console.error('/api/identify error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(error, 'Dịch vụ đang bận. Thử lại sau ít phút.');
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  app.post('/api/reading', async (req, res) => {
    const levelRaw = typeof req.body?.level === 'string' ? req.body.level.toUpperCase() : 'A1';
    const level = levelRaw === 'A2' || levelRaw === 'B1' || levelRaw === 'B2' ? levelRaw : 'A1';
    const topic =
      typeof req.body?.topic === 'string' && req.body.topic.trim()
        ? req.body.topic.trim().slice(0, 60)
        : 'Morning coffee at home';

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {

      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Write a short, natural everyday English reading passage (65-95 words) for a Vietnamese learner at CEFR ${level} level about the topic "${topic}". Also provide a natural Vietnamese translation of the passage and a concise title in English.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You create clear, graded English reading passages for Vietnamese learners. Always follow the JSON schema strictly.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                passageEn: { type: Type.STRING },
                translationVi: { type: Type.STRING },
              },
              required: ['title', 'passageEn', 'translationVi'],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        title?: string;
        passageEn?: string;
        translationVi?: string;
      }>(response.text);
      if (!parsed.passageEn) {
        res.status(503).json({
          code: 'AI_UNAVAILABLE',
          message: 'Dịch vụ đang bận. Thử lại sau ít phút.',
        });
        return;
      }

      res.json({
        level,
        title: String(parsed.title || topic),
        passageEn: String(parsed.passageEn),
        translationVi: String(parsed.translationVi || ''),
      });
    } catch (error) {
      console.error('/api/reading error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(error, 'Dịch vụ đang bận. Thử lại sau ít phút.');
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // SSRF-safe public web article extractor + AI bilingual reader importer
  app.post('/api/read-import', async (req, res) => {
    const rawUrl = req.body?.url;
    let currentUrl = validatePublicArticleUrl(rawUrl);
    if (!currentUrl) {
      res.status(400).json({
        code: 'BAD_ARTICLE_URL',
        message: 'Liên kết bài báo không hợp lệ. Chỉ hỗ trợ URL công khai http:// hoặc https://.',
      });
      return;
    }

    const resolveAndVerifyHost = async (target: URL): Promise<boolean> => {
      try {
        const records = await dns.lookup(target.hostname, { all: true });
        if (!Array.isArray(records) || records.length === 0) return false;
        return records.every((rec) => !isBlockedIpAddress(rec.address));
      } catch {
        return false;
      }
    };

    try {
      let response: Response | null = null;
      for (let hop = 0; hop < 3; hop += 1) {
        const dnsAllowed = await resolveAndVerifyHost(currentUrl);
        if (!dnsAllowed) {
          res.status(400).json({
            code: 'BLOCKED_HOST',
            message: 'Không thể truy cập địa chỉ mạng nội bộ hoặc miền không hợp lệ.',
          });
          return;
        }

        const attempt = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(9000),
          headers: {
            'User-Agent': 'LinguaLensReader/3.0 (+https://lingualens.app)',
            Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
          },
        });

        if (attempt.status >= 300 && attempt.status < 400) {
          const location = attempt.headers.get('location');
          if (!location) {
            res.status(422).json({
              code: 'REDIRECT_FAILED',
              message: 'Trang web chuyển hướng không hợp lệ.',
            });
            return;
          }
          let nextUrl: URL | null = null;
          try {
            nextUrl = validatePublicArticleUrl(new URL(location, currentUrl).toString());
          } catch {
            nextUrl = null;
          }
          if (!nextUrl) {
            res.status(400).json({
              code: 'BLOCKED_REDIRECT',
              message: 'Liên kết chuyển hướng không được phép.',
            });
            return;
          }
          currentUrl = nextUrl;
          continue;
        }

        response = attempt;
        break;
      }

      if (!response || !response.ok) {
        res.status(422).json({
          code: 'FETCH_FAILED',
          message: 'Trang web từ chối kết nối hoặc không tải được nội dung. Hãy thử dán trực tiếp đoạn văn bản.',
        });
        return;
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (
        !contentType.includes('text/html') &&
        !contentType.includes('application/xhtml+xml') &&
        !contentType.includes('text/plain')
      ) {
        res.status(422).json({
          code: 'UNSUPPORTED_CONTENT',
          message: 'Liên kết này không phải trang bài viết văn bản.',
        });
        return;
      }

      const reader = response.body?.getReader();
      let rawText = '';
      if (reader) {
        const decoder = new TextDecoder('utf-8');
        let receivedBytes = 0;
        const maxBytes = 1_500_000;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            receivedBytes += value.byteLength;
            if (receivedBytes > maxBytes) {
              await reader.cancel().catch(() => undefined);
              break;
            }
            rawText += decoder.decode(value, { stream: true });
          }
        }
        rawText += decoder.decode();
      } else {
        rawText = (await response.text()).slice(0, 800_000);
      }

      let extracted = contentType.includes('text/plain')
        ? {
            titleEn: currentUrl.hostname.replace(/^www\./, ''),
            paragraphs: rawText
              .split(/\r?\n\s*\r?\n/)
              .map((line) => line.replace(/\s+/g, ' ').trim())
              .filter((line) => line.length >= 30 && /[a-zA-Z]{3,}/.test(line))
              .slice(0, 14)
              .map((en) => ({ en: en.slice(0, 380), vi: '' })),
            keyWords: [] as string[],
          }
        : extractReadableArticleFromHtml(rawText, currentUrl.toString());

      if (extracted.paragraphs.length === 0) {
        res.status(422).json({
          code: 'NO_READABLE_TEXT',
          message: 'Không tách được đoạn văn tiếng Anh rõ ràng từ trang này (có thể trang dùng tường đăng nhập). Hãy thử bôi đen và dán đoạn văn trực tiếp.',
        });
        return;
      }

      let titleVi = extracted.titleEn;
      let level: 'A2' | 'B1' | 'B2' = 'B1';
      let categoryVi = currentUrl.hostname.replace(/^www\./, '');
      let summaryVi = `${extracted.paragraphs.length} đoạn trích từ ${categoryVi} · Chạm bất kỳ từ nào để tra IPA & lưu thẻ.`;
      let keyWords = extracted.keyWords;

      const ai = getGeminiClient();
      if (ai) {
        try {
          const numbered = extracted.paragraphs.map((p, idx) => `${idx + 1}. ${p.en}`).join('\n');
          const aiRes = await generateWithResilience(
            ai,
            ['gemini-3.5-flash-lite', 'gemini-helium'],
            (model) => ({
              model,
              contents: `Title: ${extracted.titleEn}\nParagraphs (${extracted.paragraphs.length}):\n${numbered}`,
              config: {
                systemInstruction:
                  'You are a bilingual English-Vietnamese reading editor. Translate the title and every numbered English paragraph concisely and naturally into Vietnamese. Classify difficulty as A2, B1, or B2, write a 1-sentence Vietnamese summary, and extract 5 useful English keyWords (lowercase single words from the text). Return JSON matching schema.',
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    titleVi: { type: Type.STRING },
                    level: { type: Type.STRING },
                    categoryVi: { type: Type.STRING },
                    summaryVi: { type: Type.STRING },
                    keyWords: { type: Type.ARRAY, items: { type: Type.STRING } },
                    translations: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['titleVi', 'level', 'summaryVi', 'translations'],
                },
              },
            }),
          );
          const parsed = parseJsonClean<{
            titleVi?: string;
            level?: string;
            categoryVi?: string;
            summaryVi?: string;
            keyWords?: string[];
            translations?: string[];
          }>(aiRes.text);

          if (parsed.titleVi?.trim()) titleVi = parsed.titleVi.trim().slice(0, 140);
          if (parsed.level === 'A2' || parsed.level === 'B1' || parsed.level === 'B2') {
            level = parsed.level;
          }
          if (parsed.categoryVi?.trim()) {
            categoryVi = parsed.categoryVi.trim().slice(0, 48);
          }
          if (parsed.summaryVi?.trim()) {
            summaryVi = parsed.summaryVi.trim().slice(0, 220);
          }
          if (Array.isArray(parsed.keyWords) && parsed.keyWords.length > 0) {
            keyWords = parsed.keyWords
              .filter((w): w is string => typeof w === 'string' && /^[a-zA-Z-]{3,24}$/.test(w.trim()))
              .map((w) => w.trim().toLowerCase())
              .slice(0, 5);
          }
          if (Array.isArray(parsed.translations)) {
            extracted = {
              ...extracted,
              paragraphs: extracted.paragraphs.map((p, idx) => ({
                en: p.en,
                vi: String(parsed.translations?.[idx] || '').trim(),
              })),
            };
          }
        } catch {
          // Keep English paragraphs without Vietnamese translation if AI fails
        }
      }

      res.json({
        sourceUrl: currentUrl.toString(),
        titleEn: extracted.titleEn,
        titleVi,
        level,
        categoryVi,
        summaryVi,
        keyWords: keyWords.length > 0 ? keyWords : ['reading', 'context', 'fluency'],
        paragraphs: extracted.paragraphs,
      });
    } catch (error) {
      console.error('/api/read-import error:', error instanceof Error ? error.message : error);
      res.status(502).json({
        code: 'IMPORT_TIMEOUT',
        message: 'Không tải kịp bài viết từ trang web này. Hãy thử dán trực tiếp đoạn văn bản.',
      });
    }
  });

  app.post('/api/define', async (req, res) => {
    const rawWord = typeof req.body?.word === 'string' ? req.body.word.trim() : '';
    const cleanedWord = rawWord.replace(/[^a-zA-Z'\s-]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!cleanedWord || cleanedWord.length > 60) {
      res.status(400).json({
        code: 'BAD_WORD',
        message: 'Từ không hợp lệ.',
      });
      return;
    }

    const contextSentence =
      typeof req.body?.contextSentence === 'string'
        ? req.body.contextSentence.trim().slice(0, 240)
        : '';

    const cacheKey = `${cleanedWord}::${contextSentence.slice(0, 80).toLowerCase()}`;
    const wordOnlyKey = `${cleanedWord}::`;
    const cached = defineWordCache.get(cacheKey) ?? defineWordCache.get(wordOnlyKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const fastCall = generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Define "${cleanedWord}"${
            contextSentence ? ` (in: "${contextSentence}")` : ''
          } for a Vietnamese learner. Return word, IPA in slashes, Vietnamese partOfSpeech, concise natural meaningVi, short exampleEn, exampleVi, up to 3 synonyms.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'Fast concise English-Vietnamese learner dictionary. Return valid JSON matching schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                phonetic: { type: Type.STRING },
                partOfSpeech: { type: Type.STRING },
                meaningVi: { type: Type.STRING },
                exampleEn: { type: Type.STRING },
                exampleVi: { type: Type.STRING },
                synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'word',
                'phonetic',
                'partOfSpeech',
                'meaningVi',
                'exampleEn',
                'exampleVi',
                'synonyms',
              ],
            },
          },
        }),
      );

      const response = await Promise.race([
        fastCall,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('DEFINE_TIMEOUT')), 4500),
        ),
      ]);

      const parsed = parseJsonClean<Partial<DefinedWordResult>>(response.text);
      const result: DefinedWordResult = {
        word: (parsed.word || cleanedWord).trim(),
        phonetic: (parsed.phonetic || '').trim(),
        partOfSpeech: (parsed.partOfSpeech || '').trim(),
        meaningVi: (parsed.meaningVi || '').trim(),
        exampleEn: (parsed.exampleEn || '').trim(),
        exampleVi: (parsed.exampleVi || '').trim(),
        synonyms: Array.isArray(parsed.synonyms)
          ? parsed.synonyms.filter((s): s is string => typeof s === 'string').slice(0, 3)
          : [],
      };
      if (defineWordCache.size > 1000) {
        defineWordCache.clear();
      }
      defineWordCache.set(cacheKey, result);
      defineWordCache.set(wordOnlyKey, result);
      res.json(result);
    } catch (error) {
      console.error('/api/define error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(error, 'Không tra được từ lúc này. Thử lại sau nhé.');
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  app.post('/api/explain-context', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 600) : '';
    if (rawText.length < 3) {
      res.status(400).json({
        code: 'BAD_TEXT',
        message: 'Vui lòng nhập ít nhất một câu hoặc cụm từ tiếng Anh.',
      });
      return;
    }

    const cacheKey = rawText.toLowerCase();
    const cached = explainContextCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {

      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Analyze this English text for a Vietnamese learner: "${rawText}". Provide:
1) Natural Vietnamese translation (translationVi).
2) 1 to 3 concise grammar notes in Vietnamese (grammarNotes).
3) Any notable idioms, collocations, or phrasal verbs in the text (idiomsOrPhrasalVerbs).
4) Up to 4 useful vocabulary items from the text (keyVocabulary) with phonetic IPA, Vietnamese part of speech, Vietnamese meaning, and short English/Vietnamese example.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are an expert English-Vietnamese language tutor (eJOY style). Explain grammar, idioms, and vocabulary clearly in natural Vietnamese. Always return valid JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translationVi: { type: Type.STRING },
                grammarNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
                idiomsOrPhrasalVerbs: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      phrase: { type: Type.STRING },
                      meaningVi: { type: Type.STRING },
                      note: { type: Type.STRING },
                    },
                    required: ['phrase', 'meaningVi', 'note'],
                  },
                },
                keyVocabulary: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      phonetic: { type: Type.STRING },
                      partOfSpeech: { type: Type.STRING },
                      meaningVi: { type: Type.STRING },
                      exampleEn: { type: Type.STRING },
                      exampleVi: { type: Type.STRING },
                    },
                    required: [
                      'word',
                      'phonetic',
                      'partOfSpeech',
                      'meaningVi',
                      'exampleEn',
                      'exampleVi',
                    ],
                  },
                },
              },
              required: [
                'translationVi',
                'grammarNotes',
                'idiomsOrPhrasalVerbs',
                'keyVocabulary',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<Partial<ContextAnalysisResult>>(response.text);
      const result: ContextAnalysisResult = {
        translationVi: String(parsed.translationVi || '').trim(),
        grammarNotes: Array.isArray(parsed.grammarNotes)
          ? parsed.grammarNotes.filter((s): s is string => typeof s === 'string').slice(0, 4)
          : [],
        idiomsOrPhrasalVerbs: Array.isArray(parsed.idiomsOrPhrasalVerbs)
          ? parsed.idiomsOrPhrasalVerbs.slice(0, 4)
          : [],
        keyVocabulary: Array.isArray(parsed.keyVocabulary)
          ? parsed.keyVocabulary.slice(0, 4)
          : [],
      };
      if (explainContextCache.size > 100) {
        explainContextCache.clear();
      }
      explainContextCache.set(cacheKey, result);
      res.json(result);
    } catch (error) {
      console.error('/api/explain-context error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Không phân tích được câu lúc này. Thử lại sau nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  app.post('/api/identify-scene', async (req, res) => {
    const clientKey = getClientKey(req);
    const usage = getUsage(clientKey);
    if (usage.count >= DAILY_IDENTIFY_LIMIT) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Hôm nay bạn đã dùng hết lượt nhận diện. Quay lại vào ngày mai.',
        usageToday: usage.count,
        dailyLimit: DAILY_IDENTIFY_LIMIT,
      });
      return;
    }

    const parsedImage = parseDataUrl(req.body?.imageDataUrl);
    if (!parsedImage) {
      res.status(400).json({
        code: 'BAD_IMAGE',
        message: 'Ảnh không đọc được. Chụp lại nhé.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    const rawMax = Number(req.body?.maxObjects);
    const maxObjects = Number.isFinite(rawMax)
      ? Math.max(1, Math.min(8, Math.round(rawMax)))
      : 4;

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: parsedImage.mimeType,
                  data: parsedImage.base64,
                },
              },
              {
                text:
                  `Identify up to ${maxObjects} distinct everyday physical objects clearly visible in this scene for a Vietnamese learner of English (order from most prominent to secondary; strictly max ${maxObjects}). ` +
                  'For each object provide: singular English noun (lowercase), standard IPA in slashes, Vietnamese part of speech ("danh từ"), ' +
                  'concise Vietnamese meaning, 2 useful English collocations, 1 natural bilingual example sentence (exampleEn, exampleVi) describing that specific object inside this exact scene, ' +
                  'and a tight bounding box box: [ymin, xmin, ymax, xmax] in integer percentages from 0 to 100 that tightly encloses the object without overlapping other labels where possible. ' +
                  'Then write a cohesive 2-sentence everyday English mini-story (storyEn) naturally describing the scene with those objects and its natural Vietnamese translation (storyVi). ' +
                  'Also include 1 friendly, natural English opening question about this exact photo (openingQuestionEn) for a speaking practice conversation with a cute owl tutor, its Vietnamese translation (openingQuestionVi), and 3 short natural English suggested replies (suggestedReplies) referencing the objects seen.',
              },
            ],
          },
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are Hualolend scene vocabulary tutor. Respond strictly in JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                objects: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      phonetic: { type: Type.STRING },
                      partOfSpeech: { type: Type.STRING },
                      meaningVi: { type: Type.STRING },
                      exampleEn: { type: Type.STRING },
                      exampleVi: { type: Type.STRING },
                      collocations: { type: Type.ARRAY, items: { type: Type.STRING } },
                      box: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                    },
                    required: [
                      'word',
                      'phonetic',
                      'partOfSpeech',
                      'meaningVi',
                      'exampleEn',
                      'exampleVi',
                      'collocations',
                      'box',
                    ],
                  },
                },
                storyEn: { type: Type.STRING },
                storyVi: { type: Type.STRING },
                openingQuestionEn: { type: Type.STRING },
                openingQuestionVi: { type: Type.STRING },
                suggestedReplies: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['objects', 'storyEn', 'storyVi', 'openingQuestionEn', 'openingQuestionVi', 'suggestedReplies'],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        objects?: Array<{
          word?: string;
          phonetic?: string;
          partOfSpeech?: string;
          meaningVi?: string;
          exampleEn?: string;
          exampleVi?: string;
          collocations?: string[];
          box?: number[];
        }>;
        storyEn?: string;
        storyVi?: string;
        openingQuestionEn?: string;
        openingQuestionVi?: string;
        suggestedReplies?: string[];
      }>(response.text);

      usage.count += 1;
      const defaultBoxes: [number, number, number, number][] = [
        [12, 8, 48, 38],
        [12, 54, 48, 86],
        [52, 8, 88, 38],
        [52, 54, 88, 86],
        [14, 34, 46, 66],
        [54, 34, 86, 66],
        [32, 6, 68, 34],
        [32, 64, 68, 94],
      ];
      const objects = Array.isArray(parsed.objects)
        ? parsed.objects
            .filter((o) => typeof o.word === 'string' && o.word.trim())
            .slice(0, maxObjects)
            .map((o, idx) => {
              const rawBox = Array.isArray(o.box) && o.box.length === 4 ? o.box : defaultBoxes[idx % defaultBoxes.length];
              const scaleFactor = rawBox.some((v) => Number(v) > 100) ? 0.1 : 1;
              const toPct = (val: unknown, fallback: number) => {
                const n = Number(val);
                if (!Number.isFinite(n)) return fallback;
                return Math.max(0, Math.min(100, Math.round(n * scaleFactor)));
              };
              const yMin = Math.min(88, toPct(rawBox[0], 15));
              const xMin = Math.min(88, toPct(rawBox[1], 15));
              const yMax = Math.min(98, Math.max(yMin + 10, toPct(rawBox[2], 65)));
              const xMax = Math.min(98, Math.max(xMin + 10, toPct(rawBox[3], 65)));
              return {
                word: (o.word || '').trim(),
                phonetic: (o.phonetic || '').trim(),
                partOfSpeech: (o.partOfSpeech || 'danh từ').trim(),
                meaningVi: (o.meaningVi || '').trim(),
                exampleEn: (o.exampleEn || '').trim(),
                exampleVi: (o.exampleVi || '').trim(),
                collocations: Array.isArray(o.collocations)
                  ? o.collocations.filter((c): c is string => typeof c === 'string').slice(0, 3)
                  : [],
                box: [yMin, xMin, yMax, xMax] as [
                  number,
                  number,
                  number,
                  number,
                ],
              };
            })
        : [];

      if (objects.length === 0) {
        res.status(200).json({
          recognized: false,
          message: 'Chưa nhận diện rõ đồ vật trong ảnh. Thử chụp gần và đủ sáng hơn nhé.',
          usageToday: usage.count,
          dailyLimit: DAILY_IDENTIFY_LIMIT,
        });
        return;
      }

      const suggestedReplies = Array.isArray(parsed.suggestedReplies)
        ? parsed.suggestedReplies
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim())
            .slice(0, 3)
        : [];

      res.json({
        recognized: true,
        objects,
        storyEn: String(parsed.storyEn || '').trim(),
        storyVi: String(parsed.storyVi || '').trim(),
        openingQuestionEn: String(parsed.openingQuestionEn || '').trim(),
        openingQuestionVi: String(parsed.openingQuestionVi || '').trim(),
        suggestedReplies,
        usageToday: usage.count,
        dailyLimit: DAILY_IDENTIFY_LIMIT,
      });
    } catch (error) {
      console.error('/api/identify-scene error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(error, 'Không quét được bối cảnh lúc này. Thử lại nhé.');
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  app.post('/api/coach-speaking', async (req, res) => {
    const targetSentence =
      typeof req.body?.targetSentence === 'string' ? req.body.targetSentence.trim().slice(0, 300) : '';
    const learnerInput =
      typeof req.body?.learnerInput === 'string' ? req.body.learnerInput.trim().slice(0, 300) : '';

    if (!targetSentence || !learnerInput) {
      res.status(400).json({
        code: 'BAD_INPUT',
        message: 'Vui lòng nhập hoặc đọc câu tiếng Anh trước khi chấm.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Target or reference English line: "${targetSentence}". Learner's spoken/typed response: "${learnerInput}". Give concise constructive feedback in Vietnamese (2 sentences max covering pronunciation/grammar/word choice) and one natural native alternative response.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are a warm, encouraging English speaking coach for Vietnamese learners. Always respond in strict JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                feedbackVi: { type: Type.STRING },
                naturalAlternative: { type: Type.STRING },
              },
              required: ['feedbackVi', 'naturalAlternative'],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{ feedbackVi?: string; naturalAlternative?: string }>(
        response.text,
      );
      res.json({
        feedbackVi: String(parsed.feedbackVi || '').trim(),
        naturalAlternative: String(parsed.naturalAlternative || '').trim(),
      });
    } catch (error) {
      console.error('/api/coach-speaking error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Không kết nối được gia sư AI lúc này. Điểm khớp từ vựng vẫn được giữ nguyên.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  app.post('/api/check-writing', async (req, res) => {
    const sentence =
      typeof req.body?.sentence === 'string' ? req.body.sentence.trim().slice(0, 500) : '';
    const targetWord =
      typeof req.body?.targetWord === 'string' ? req.body.targetWord.trim().slice(0, 60) : '';

    if (sentence.length < 4) {
      res.status(400).json({
        code: 'BAD_TEXT',
        message: 'Vui lòng viết ít nhất một câu hoàn chỉnh bằng tiếng Anh.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Check and upgrade this English sentence written by a Vietnamese learner: "${sentence}"${
            targetWord ? ` (target vocabulary word: "${targetWord}")` : ''
          }. Score from 1 to 10, give grammatically corrected version (correctedEn), natural Band 7.5+ native upgrade (nativeUpgradeEn), up to 3 concise grammar issues in Vietnamese (grammarIssues), and brief encouragement/explanation in Vietnamese (explanationVi).`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are an IELTS & communication English writing tutor for Vietnamese learners. Return strict JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.INTEGER },
                correctedEn: { type: Type.STRING },
                nativeUpgradeEn: { type: Type.STRING },
                grammarIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
                explanationVi: { type: Type.STRING },
              },
              required: [
                'score',
                'correctedEn',
                'nativeUpgradeEn',
                'grammarIssues',
                'explanationVi',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        score?: number;
        correctedEn?: string;
        nativeUpgradeEn?: string;
        grammarIssues?: string[];
        explanationVi?: string;
      }>(response.text);

      res.json({
        score: Math.max(1, Math.min(10, Number(parsed.score) || 7)),
        correctedEn: String(parsed.correctedEn || sentence).trim(),
        nativeUpgradeEn: String(parsed.nativeUpgradeEn || sentence).trim(),
        grammarIssues: Array.isArray(parsed.grammarIssues)
          ? parsed.grammarIssues.filter((g): g is string => typeof g === 'string').slice(0, 3)
          : [],
        explanationVi: String(parsed.explanationVi || '').trim(),
      });
    } catch (error) {
      console.error('/api/check-writing error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Không chấm được bài viết lúc này. Thử lại sau ít phút nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Real Gemini TTS audio endpoint (with memory cache)
  app.post('/api/tts', async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 260) : '';
    const slow = Boolean(req.body?.slow);
    if (!text) {
      res.status(400).json({ code: 'BAD_TEXT', message: 'Thiếu văn bản cần phát âm.' });
      return;
    }

    const cacheKey = `${text.toLowerCase()}::${slow ? 'slow' : 'normal'}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json({ audioBase64: cached, mimeType: 'audio/wav' });
      return;
    }

    const ttsAi = getGeminiTtsClient();
    if (!ttsAi) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      // Never prepend natural-language instructions to raw text on fallback TTS calls,
      // otherwise the model literally speaks "Speak slowly and clearly:" aloud.
      const ttsPrompt = text;
      const attempts = [
        () =>
          ttsAi.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text,
                    speechMetadata: {
                      style: slow
                        ? 'Clear, slow, deliberate English pronunciation teacher'
                        : 'Clear, natural American English speaker',
                    },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
              },
            },
          }),
        () =>
          ttsAi.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [{ role: 'user', parts: [{ text: ttsPrompt }] }],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
              },
            },
          }),
        () =>
          ttsAi.models.generateContent({
            model: 'gemini-3.8-flash-tts',
            contents: [{ role: 'user', parts: [{ text: ttsPrompt }] }],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
              },
            },
          }),
      ];

      let base64Audio: string | undefined;
      for (const runAttempt of attempts) {
        try {
          const response = await runAttempt();
          const parts = response.candidates?.[0]?.content?.parts ?? [];
          const candidateData = parts.find((p) => p.inlineData?.data)?.inlineData?.data;
          if (candidateData) {
            base64Audio = candidateData;
            break;
          }
        } catch (err) {
          console.warn(
            '/api/tts attempt failed:',
            err instanceof Error ? err.message : String(err),
          );
        }
      }

      if (!base64Audio) {
        res.json({ audioBase64: null, fallback: 'browser-tts' });
        return;
      }

      if (ttsCache.size > 150) {
        ttsCache.clear();
      }
      ttsCache.set(cacheKey, base64Audio);
      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch {
      res.json({ audioBase64: null, fallback: 'browser-tts' });
    }
  });

  const tedTranscriptCache = new Map<string, { cues: SubtitleCue[]; slug: string }>();

  function inferTedSpeakerName(title: string, author: string): string | undefined {
    const parts = title
      .split('|')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2 && !/^tedx?$/i.test(parts[1])) {
      return parts[1];
    }
    const colon = /^([^:]{3,40}):\s+/.exec(title);
    if (colon && !/^ted/i.test(colon[1])) {
      return colon[1].trim();
    }
    if (author && !/^tedx?(\s+talks)?$/i.test(author) && author !== 'YouTube') {
      return author;
    }
    return undefined;
  }

  async function fetchTedTalkTranscript(
    title: string,
    author: string,
    targetFirstStartSec?: number,
  ): Promise<{ cues: SubtitleCue[]; slug: string } | null> {
    const cacheKey = `${title}__${author}__${targetFirstStartSec ?? 'auto'}`.toLowerCase();
    const cached = tedTranscriptCache.get(cacheKey);
    if (cached) return cached;

    const candidates = buildTedSlugCandidates(title, author).slice(0, 5);
    const speaker = inferTedSpeakerName(title, author);

    const trySlug = async (slug: string): Promise<{ cues: SubtitleCue[]; slug: string } | null> => {
      try {
        const headers = {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        };
        const [enRes, viRes] = await Promise.all([
          fetch(`https://www.ted.com/talks/${slug}/transcript?language=en`, {
            signal: AbortSignal.timeout(4800),
            headers,
          }),
          fetch(`https://www.ted.com/talks/${slug}/transcript?language=vi`, {
            signal: AbortSignal.timeout(4800),
            headers,
          }).catch(() => null),
        ]);
        if (!enRes.ok) return null;
        const enHtml = await enRes.text();
        const viHtml = viRes && viRes.ok ? await viRes.text() : '';
        const rawCues = parseTedTranscriptHtml(enHtml, viHtml, speaker, 0);
        if (rawCues.length < 15) return null;

        let offsetSec = 0;
        if (typeof targetFirstStartSec === 'number' && Number.isFinite(targetFirstStartSec)) {
          offsetSec = targetFirstStartSec - rawCues[0].startSec;
        } else if (
          rawCues[0].startSec < 3 &&
          (/\bted\b/i.test(author) || /\|\s*ted\s*$/i.test(title))
        ) {
          offsetSec = 11.0;
        }

        const aligned =
          Math.abs(offsetSec) >= 0.2 ? shiftVideoCuesOffset(rawCues, offsetSec) : rawCues;
        const result = { cues: aligned, slug };
        if (tedTranscriptCache.size > 100) tedTranscriptCache.clear();
        tedTranscriptCache.set(cacheKey, result);
        return result;
      } catch {
        return null;
      }
    };

    for (const slug of candidates) {
      const hit = await trySlug(slug);
      if (hit) return hit;
    }

    // Fallback discovery on TED search if direct slug variations didn't match
    try {
      const cleanQ = title
        .replace(/\|\s*TEDx?\b.*$/i, '')
        .replace(/\|/g, ' ')
        .trim();
      if (cleanQ) {
        const searchRes = await fetch(
          `https://www.ted.com/search?q=${encodeURIComponent(cleanQ)}`,
          {
            signal: AbortSignal.timeout(3800),
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            },
          },
        );
        if (searchRes.ok) {
          const searchHtml = await searchRes.text();
          const slugMatches = Array.from(searchHtml.matchAll(/href="\/talks\/([a-z0-9_]+)(?:\?|")/gi))
            .map((m) => m[1])
            .filter((s) => s && !/^talk_\d+$/i.test(s) && s.includes('_') && !candidates.includes(s));
          for (const slug of slugMatches.slice(0, 2)) {
            const hit = await trySlug(slug);
            if (hit) return hit;
          }
        }
      }
    } catch {
      // Ignore TED search fallback failures
    }

    return null;
  }

  // Live YouTube search + curated index search ("nhập tên phát vào xem video")
  app.get('/api/youtube-search', async (req, res) => {
    const rawQ = typeof req.query?.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    if (!rawQ) {
      res.json({ curatedMatches: [], youtubeResults: [] });
      return;
    }

    const qLower = rawQ.toLowerCase();
    const cachedSearch = youtubeSearchCache.get(qLower);
    if (cachedSearch && Date.now() - cachedSearch.ts < YT_SEARCH_CACHE_TTL_MS) {
      res.json(cachedSearch.data);
      return;
    }

    const curatedMatches = CURATED_VIDEOS.filter(
      (v) =>
        v.titleVi.toLowerCase().includes(qLower) ||
        v.titleEn.toLowerCase().includes(qLower) ||
        v.channelVi.toLowerCase().includes(qLower) ||
        v.descriptionVi.toLowerCase().includes(qLower),
    ).map((v) => ({
      id: v.id,
      youtubeId: v.youtubeId,
      titleVi: v.titleVi,
      titleEn: v.titleEn,
      channelVi: v.channelVi,
      level: v.level,
      durationSec: v.durationSec,
      coverImageUrl: v.coverImageUrl,
      cueCount: v.cues.length,
    }));

    let youtubeResults: Array<
      ReturnType<typeof parseYouTubeSearchResponse>[number] & {
        hasCuratedSubs: boolean;
        isTedTalk: boolean;
      }
    > = [];

    try {
      const ytSearchRes = await fetch(
        'https://www.youtube.com/youtubei/v1/search?prettyPrint=false',
        {
          method: 'POST',
          signal: AbortSignal.timeout(4200),
          headers: {
            'Content-Type': 'application/json',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          body: JSON.stringify({
            context: {
              client: {
                clientName: 'WEB',
                clientVersion: '2.20240726.00.00',
                hl: 'en',
                gl: 'US',
              },
            },
            query: rawQ,
          }),
        },
      );

      if (ytSearchRes.ok) {
        const rawJson = await ytSearchRes.json();
        const parsed = parseYouTubeSearchResponse(rawJson, 12);
        youtubeResults = parsed.map((item) => ({
          ...item,
          hasCuratedSubs: CURATED_VIDEOS.some((v) => v.youtubeId === item.videoId),
          isTedTalk:
            /\btedx?\b/i.test(item.title) ||
            /\btedx?\b/i.test(item.author) ||
            /^ted/i.test(item.author.trim()),
        }));
      }
    } catch {
      youtubeResults = [];
    }

    const payload = { curatedMatches, youtubeResults };
    if (youtubeResults.length > 0 || curatedMatches.length > 0) {
      if (youtubeSearchCache.size >= 80) {
        const oldestKey = youtubeSearchCache.keys().next().value;
        if (oldestKey) youtubeSearchCache.delete(oldestKey);
      }
      youtubeSearchCache.set(qLower, { ts: Date.now(), data: payload });
    }
    res.json(payload);
  });

  // Auto-import YouTube metadata & public captions + progressive fast-start Gemini sync
  app.post('/api/youtube-import', async (req, res) => {
    const rawCandidate = req.body?.urlOrId ?? req.body?.url ?? req.body?.youtubeUrl;
    const rawUrl = typeof rawCandidate === 'string' ? rawCandidate.trim() : '';
    const youtubeId = extractYouTubeIdServer(rawUrl);
    if (!youtubeId) {
      res.status(400).json({
        code: 'BAD_YOUTUBE_URL',
        message: 'Liên kết YouTube chưa đúng định dạng (ví dụ youtube.com/watch?v=... hoặc youtu.be/...).',
      });
      return;
    }

    const fastStart = req.body?.fastStart !== false;
    const cachedImport = youtubeImportCache.get(youtubeId);
    if (
      cachedImport &&
      Date.now() - cachedImport.ts < YT_IMPORT_CACHE_TTL_MS &&
      cachedImport.payload.hasCaptions === true &&
      Array.isArray(cachedImport.payload.cues) &&
      (cachedImport.payload.cues as unknown[]).length > 0 &&
      (fastStart ||
        (!cachedImport.payload.hasMoreChunks && !cachedImport.payload.needsTranslation))
    ) {
      const rawCues = cachedImport.payload.cues as Array<{ en?: string; vi?: string } & Record<string, unknown>>;
      const isViOriginal = cachedImport.payload.originalLang === 'vi';
      const hydratedCues = rawCues.map((c) => {
        if (isViOriginal) {
          if (c.en && String(c.en).trim()) return c;
          const cachedEn = c.vi ? subtitleLineTranslationCache.get(`vi2en::${String(c.vi).trim().toLowerCase()}`) : '';
          return cachedEn ? { ...c, en: cachedEn } : c;
        }
        if (c.vi && String(c.vi).trim()) return c;
        const cachedVi = c.en ? subtitleLineTranslationCache.get(String(c.en).trim().toLowerCase()) : '';
        return cachedVi ? { ...c, vi: cachedVi } : c;
      });
      const stillNeedsTranslation = hydratedCues.some(
        (c) => !c.vi || !String(c.vi).trim() || !c.en || !String(c.en).trim(),
      );
      res.json({
        ...cachedImport.payload,
        cues: hydratedCues,
        needsTranslation: stillNeedsTranslation,
      });
      return;
    }

    const dedupeKey = `${youtubeId}:${fastStart ? 'fast' : 'full'}`;
    const existingInFlight = inFlightYoutubeImports.get(dedupeKey);
    if (existingInFlight) {
      try {
        const sharedPayload = await existingInFlight;
        res.json(sharedPayload);
      } catch {
        res.status(502).json({ code: 'YT_IMPORT_FAILED', message: 'Không nạp được phụ đề lúc này.' });
      }
      return;
    }

    const computeImportPayload = async (): Promise<Record<string, unknown>> => {
    let title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 140)
        : `Video YouTube (${youtubeId})`;
    let author =
      typeof req.body?.author === 'string' && req.body.author.trim()
        ? req.body.author.trim().slice(0, 80)
        : 'YouTube';
    let thumbnailUrl = `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
    const hintedDurationNum = Number(req.body?.durationSec);
    let ytDurationSec: number | undefined =
      Number.isFinite(hintedDurationNum) && hintedDurationNum > 0 ? hintedDurationNum : undefined;

    const curatedMatch = CURATED_VIDEOS.find((v) => v.youtubeId === youtubeId);
    if (curatedMatch && curatedMatch.cues.length > 0) {
      if (title.startsWith('Video YouTube (')) {
        title = curatedMatch.titleEn || curatedMatch.titleVi || title;
      }
      if (curatedMatch.coverImageUrl) {
        thumbnailUrl = curatedMatch.coverImageUrl;
      }
      if (curatedMatch.transcriptSource === 'ai-audio-transcript') {
        const verifiedPayload: Record<string, unknown> = {
          youtubeId,
          title: curatedMatch.titleEn || title,
          titleEn: curatedMatch.titleEn || title,
          titleVi: curatedMatch.titleVi || title,
          author: curatedMatch.channelVi || author,
          thumbnailUrl,
          durationSec: ytDurationSec || curatedMatch.durationSec,
          hasCaptions: true,
          source: 'ai-audio-transcript',
          transcribedUntilSec:
            curatedMatch.transcribedUntilSec ??
            curatedMatch.cues[curatedMatch.cues.length - 1]?.endSec ??
            60,
          hasMoreChunks: Boolean(curatedMatch.hasMoreChunks),
          cues: curatedMatch.cues,
        };
        setBoundedYoutubeImportCache(youtubeId, verifiedPayload);
        return verifiedPayload;
      }
    }

    const oembedTask = (async (): Promise<{
      title?: string;
      author?: string;
      thumbnailUrl?: string;
    } | null> => {
      if (!title.startsWith('Video YouTube (') && author !== 'YouTube') {
        return null;
      }
      try {
        const oembedRes = await fetch(
          `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${youtubeId}&format=json`,
          { signal: AbortSignal.timeout(1600) },
        );
        if (!oembedRes.ok) return null;
        const meta = (await oembedRes.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        return {
          title: meta.title,
          author: meta.author_name,
          thumbnailUrl: meta.thumbnail_url,
        };
      } catch {
        return null;
      }
    })();

    // 2. Race YouTube Watch HTML + Innertube clients + timedtext IN PARALLEL with realistic 2.8s budget
    // Return IMMEDIATELY on the first non-empty English caption track instead of waiting for all scrapers!
    type CaptionCandidateResult = {
      enCues: { startSec: number; endSec: number; en: string }[];
      enIsManual: boolean;
      viCues: { startSec: number; endSec: number; en: string }[];
      durationSec?: number;
    };

    const innertubeClients = [
      {
        clientName: 'ANDROID_VR',
        clientVersion: '1.60.19',
        deviceMake: 'Oculus',
        deviceModel: 'Quest 3',
        osName: 'Android',
        osVersion: '12L',
        hl: 'en',
        gl: 'US',
      },
      {
        clientName: 'IOS',
        clientVersion: '19.45.4',
        deviceMake: 'Apple',
        deviceModel: 'iPhone16,2',
        osName: 'iPhone',
        osVersion: '18.1.0',
        hl: 'en',
        gl: 'US',
      },
      {
        clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
        clientVersion: '2.0',
        hl: 'en',
        gl: 'US',
      },
    ];

    let firstWinner: CaptionCandidateResult | null = null;
    if (Date.now() >= youtubeBotBlockedUntilMs) {
      const botAbort = new AbortController();
      let botBlockedDetected = false;
      const markBotBlocked = () => {
        if (botBlockedDetected) return;
        botBlockedDetected = true;
        youtubeBotBlockedUntilMs = Date.now() + 5 * 60 * 1000;
        botAbort.abort();
      };

      const timedTextTask: Promise<CaptionCandidateResult> = fetchTrackCues(
        `https://www.youtube.com/api/timedtext?v=${youtubeId}&lang=en&fmt=json3`,
      )
        .then((enCues) => ({
          enCues,
          enIsManual: enCues.length > 0,
          viCues: [] as { startSec: number; endSec: number; en: string }[],
        }))
        .catch(() => ({
          enCues: [],
          enIsManual: false,
          viCues: [] as { startSec: number; endSec: number; en: string }[],
        }));

      const fastWatchTask = (async (): Promise<CaptionCandidateResult> => {
        try {
          const watchRes = await fetch(
            `https://www.youtube.com/watch?v=${youtubeId}&hl=en&bpctr=9999999999&has_verified=1`,
            {
              signal: AbortSignal.any([botAbort.signal, AbortSignal.timeout(1800)]),
              headers: {
                'User-Agent':
                  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                'Accept-Language': 'en-US,en;q=0.9',
              },
            },
          );
          if (!watchRes.ok) return { enCues: [], enIsManual: false, viCues: [] };
          const html = await watchRes.text();
          if (html.includes('"LOGIN_REQUIRED"') || html.includes('not a bot')) {
            markBotBlocked();
            return { enCues: [], enIsManual: false, viCues: [] };
          }
          let dur: number | undefined;
          const durMatch = /"lengthSeconds":"(\d+)"/.exec(html);
          if (durMatch?.[1]) {
            const d = Number(durMatch[1]);
            if (Number.isFinite(d) && d > 0) dur = d;
          }
          const rawTracksJson = extractJsonArrayAfterMarker(html, '"captionTracks":');
          if (!rawTracksJson) return { enCues: [], enIsManual: false, viCues: [], durationSec: dur };
          const tracks = JSON.parse(rawTracksJson) as CaptionTrackCandidate[];
          const enTrack = pickBestEnglishTrack(tracks);
          const viTrack = pickBestVietnameseTrack(tracks);
          const [enCues, viCues] = await Promise.all([
            enTrack?.baseUrl ? fetchTrackCues(enTrack.baseUrl) : Promise.resolve([]),
            viTrack?.baseUrl ? fetchTrackCues(viTrack.baseUrl) : Promise.resolve([]),
          ]);
          return {
            enCues,
            enIsManual: Boolean(enTrack && enTrack.kind !== 'asr'),
            viCues,
            durationSec: dur,
          };
        } catch {
          return { enCues: [], enIsManual: false, viCues: [] };
        }
      })();

      const fastInnertubeTasks = innertubeClients.map(async (client): Promise<CaptionCandidateResult> => {
        try {
          const playerRes = await fetch(
            'https://www.youtube.com/youtubei/v1/player?prettyPrint=false',
            {
              method: 'POST',
              signal: AbortSignal.any([botAbort.signal, AbortSignal.timeout(1600)]),
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                videoId: youtubeId,
                context: {
                  client,
                  thirdParty: { embedUrl: 'https://www.youtube.com/' },
                },
              }),
            },
          );
          if (!playerRes.ok) return { enCues: [], enIsManual: false, viCues: [] };
          const pJson = (await playerRes.json()) as {
            playabilityStatus?: { status?: string; reason?: string };
            videoDetails?: { lengthSeconds?: string };
            captions?: {
              playerCaptionsTracklistRenderer?: {
                captionTracks?: CaptionTrackCandidate[];
              };
            };
          };
          if (
            pJson.playabilityStatus?.status === 'LOGIN_REQUIRED' ||
            /not a bot/i.test(pJson.playabilityStatus?.reason || '')
          ) {
            markBotBlocked();
            return { enCues: [], enIsManual: false, viCues: [] };
          }
          const lenNum = Number(pJson.videoDetails?.lengthSeconds);
          const dur = Number.isFinite(lenNum) && lenNum > 0 ? lenNum : undefined;
          const tracks = pJson.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
          const enTrack = pickBestEnglishTrack(tracks);
          const viTrack = pickBestVietnameseTrack(tracks);
          const [enCues, viCues] = await Promise.all([
            enTrack?.baseUrl ? fetchTrackCues(enTrack.baseUrl) : Promise.resolve([]),
            viTrack?.baseUrl ? fetchTrackCues(viTrack.baseUrl) : Promise.resolve([]),
          ]);
          return {
            enCues,
            enIsManual: Boolean(enTrack && enTrack.kind !== 'asr'),
            viCues,
            durationSec: dur,
          };
        } catch {
          return { enCues: [], enIsManual: false, viCues: [] };
        }
      });

      const activeTasks = [fastWatchTask, ...fastInnertubeTasks, timedTextTask];
      let bestViFallback: CaptionCandidateResult | null = null;
      firstWinner = await new Promise<CaptionCandidateResult | null>((resolve) => {
        let remaining = activeTasks.length;
        let resolved = false;
        const onBotAbort = () => {
          if (!resolved) {
            resolved = true;
            resolve(bestViFallback);
          }
        };
        botAbort.signal.addEventListener('abort', onBotAbort, { once: true });
        for (const task of activeTasks) {
          task
            .then((resCand) => {
              if (!resolved && resCand.enCues.length > 0) {
                resolved = true;
                botAbort.signal.removeEventListener('abort', onBotAbort);
                resolve(resCand);
                return;
              }
              if (!bestViFallback && resCand.viCues.length > 0) {
                bestViFallback = resCand;
              }
              remaining -= 1;
              if (!resolved && remaining === 0) {
                botAbort.signal.removeEventListener('abort', onBotAbort);
                resolve(bestViFallback);
              }
            })
            .catch(() => {
              remaining -= 1;
              if (!resolved && remaining === 0) {
                botAbort.signal.removeEventListener('abort', onBotAbort);
                resolve(bestViFallback);
              }
            });
        }
      });
    }

    const oembedMeta = await Promise.race([
      oembedTask,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 250)),
    ]);

    let rawEnglishCues: { startSec: number; endSec: number; en: string }[] = firstWinner?.enCues ?? [];
    let rawEnglishIsManual = Boolean(firstWinner?.enIsManual);
    let rawVietnameseCues: { startSec: number; endSec: number; en: string }[] = firstWinner?.viCues ?? [];
    if (!ytDurationSec && firstWinner?.durationSec) {
      ytDurationSec = firstWinner.durationSec;
    }

    if (oembedMeta?.title && title.startsWith('Video YouTube (')) {
      title = oembedMeta.title;
    } else if (oembedMeta?.title && !req.body?.title) {
      title = oembedMeta.title;
    }
    if (oembedMeta?.author && author === 'YouTube') {
      author = oembedMeta.author;
    }
    if (oembedMeta?.thumbnailUrl) {
      thumbnailUrl = oembedMeta.thumbnailUrl;
    }

    // Only scrape search HTML for duration if caption tracks yielded nothing and duration is missing
    if (rawEnglishCues.length === 0 && !ytDurationSec) {
      try {
        const sRes = await fetch(
          `https://www.youtube.com/results?search_query=${encodeURIComponent(youtubeId)}&hl=en&gl=US`,
          {
            signal: AbortSignal.timeout(1400),
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            },
          },
        );
        if (sRes.ok) {
          const html = await sRes.text();
          const vidIdx = html.indexOf(`"videoId":"${youtubeId}"`);
          if (vidIdx >= 0) {
            const slice = html.slice(vidIdx, vidIdx + 2800);
            const durMatch = /"simpleText":"(\d{1,2}:\d{2}(?::\d{2})?)"/.exec(slice);
            if (durMatch?.[1]) {
              const parts = durMatch[1].split(':').map(Number);
              if (!parts.some((n) => !Number.isFinite(n))) {
                ytDurationSec =
                  parts.length === 2
                    ? parts[0] * 60 + parts[1]
                    : parts.length === 3
                      ? parts[0] * 3600 + parts[1] * 60 + parts[2]
                      : undefined;
              }
            }
          }
        }
      } catch {
        // Ignore duration lookup errors
      }
    }

    // Return curated >= 12 cues when YouTube itself yielded nothing
    if (rawEnglishCues.length === 0 && curatedMatch && curatedMatch.cues.length >= 12) {
      const curatedPayload = {
        youtubeId,
        title: curatedMatch.titleEn || title,
        titleEn: curatedMatch.titleEn || title,
        titleVi: curatedMatch.titleVi || title,
        author,
        thumbnailUrl,
        durationSec: ytDurationSec,
        hasCaptions: true,
        source: 'verified-library',
        hasMoreChunks: false,
        cues: curatedMatch.cues,
      };
      setBoundedYoutubeImportCache(youtubeId, curatedPayload);
      return curatedPayload;
    }

    // 3. Verified Synced Lyrics fallback (LRCLIB) strictly for matching STUDIO recordings (parallel, 1.5s budget)
    const ai = getGeminiClient();
    let captionSource: 'youtube-captions' | 'synced-lyrics' = 'youtube-captions';
    const isLiveOrEditedMusic =
      isNonStudioMusicTitle(title) || isNonStudioMusicTitle(author);
    if (
      rawEnglishCues.length === 0 &&
      !isLiveOrEditedMusic &&
      title &&
      !title.startsWith('Video YouTube (')
    ) {
      try {
        const primaryQuery = cleanSongSearchQuery(title, author);
        const titleOnlyQuery = cleanSongSearchQuery(title, '');
        const queries = Array.from(new Set([primaryQuery, titleOnlyQuery].filter((q) => q.length >= 3)));
        const candidateLists = await Promise.all(
          queries.map(async (songQuery) => {
            try {
              const lrcRes = await fetch(
                `https://lrclib.net/api/search?q=${encodeURIComponent(songQuery)}`,
                { signal: AbortSignal.timeout(1500) },
              );
              if (!lrcRes.ok) return [] as LrclibTrackCandidate[];
              return (await lrcRes.json()) as LrclibTrackCandidate[];
            } catch {
              return [] as LrclibTrackCandidate[];
            }
          }),
        );
        const combinedCandidates = candidateLists.flat();
        const matched = pickBestLrclibMatch(combinedCandidates, title, ytDurationSec);
        if (matched && matched.cues.length >= 8) {
          rawEnglishCues = matched.cues.map((c) => ({
            startSec: c.startSec,
            endSec: c.endSec,
            en: c.en,
          }));
          captionSource = 'synced-lyrics';
        }
      } catch {
        // Ignore LRCLIB network errors
      }
    }

    // 4. Native Gemini YouTube multimodal audio transcription (exact vocal onset + speaker attribution)
    if (rawEnglishCues.length === 0 && ai) {
      try {
        const initialSpanSec = fastStart ? 35 : 120;
        let chunkWindow = buildVideoChunkWindow(0, initialSpanSec, ytDurationSec);
        let aiCues = await transcribeYoutubeChunkWithGemini(
          ai,
          youtubeId,
          title,
          chunkWindow.startOffsetSec,
          chunkWindow.endOffsetSec,
          { fastMode: fastStart },
        );

        // If a song/video has a silent/instrumental intro, probe 35..95s once before returning empty
        if (
          fastStart &&
          aiCues.length < 2 &&
          (typeof ytDurationSec !== 'number' || ytDurationSec > 42)
        ) {
          chunkWindow = buildVideoChunkWindow(35, 95, ytDurationSec);
          aiCues = await transcribeYoutubeChunkWithGemini(
            ai,
            youtubeId,
            title,
            chunkWindow.startOffsetSec,
            chunkWindow.endOffsetSec,
            { fastMode: true },
          );
        }

        if (aiCues.length >= 2) {
          const lastCueEndSec = aiCues[aiCues.length - 1]?.endSec ?? chunkWindow.startOffsetSec;
          const windowSpan = chunkWindow.endOffsetSec - chunkWindow.startOffsetSec;
          const effectiveUntil =
            windowSpan >= 60 &&
            lastCueEndSec < chunkWindow.endOffsetSec - 25 &&
            (typeof ytDurationSec !== 'number' || chunkWindow.endOffsetSec < ytDurationSec)
              ? Math.max(chunkWindow.startOffsetSec + 20, Math.ceil(lastCueEndSec))
              : chunkWindow.endOffsetSec;
          const hasMore =
            typeof ytDurationSec === 'number' && ytDurationSec > 0
              ? effectiveUntil < ytDurationSec - 6
              : true;

          const aiPayload = {
            youtubeId,
            title: curatedMatch?.titleEn || title,
            titleEn: curatedMatch?.titleEn || title,
            titleVi: curatedMatch?.titleVi || title,
            author,
            thumbnailUrl,
            durationSec: ytDurationSec,
            hasCaptions: true,
            source: 'ai-audio-transcript',
            transcribedUntilSec: effectiveUntil,
            hasMoreChunks: hasMore,
            cues: aiCues,
          };
          setBoundedYoutubeImportCache(youtubeId, aiPayload);
          return aiPayload;
        }
      } catch (ytAiErr) {
        console.warn(
          'Gemini YouTube transcription fallback skipped:',
          ytAiErr instanceof Error ? ytAiErr.message : ytAiErr,
        );
      }
    }

    // 4b. TED Talk web transcript fallback ONLY as last resort if Gemini audio transcription returned nothing
    const isTedVideo =
      curatedMatch?.channelVi === 'TED & Truyền cảm hứng' ||
      /\btedx?\b/i.test(title) ||
      /\btedx?\b/i.test(author);
    if (rawEnglishCues.length === 0 && !rawEnglishIsManual && isTedVideo) {
      const anchorStart = curatedMatch?.cues[0]?.startSec;
      const tedTalk = await fetchTedTalkTranscript(
        title,
        author === 'YouTube' ? '' : author,
        anchorStart,
      );
      if (tedTalk && tedTalk.cues.length > 0) {
        const tedPayload = {
          youtubeId,
          title: curatedMatch?.titleEn || title,
          titleEn: curatedMatch?.titleEn || title,
          titleVi: curatedMatch?.titleVi || title,
          author,
          thumbnailUrl,
          durationSec: ytDurationSec,
          hasCaptions: true,
          source: 'ted-transcript',
          hasMoreChunks: false,
          cues: tedTalk.cues,
        };
        setBoundedYoutubeImportCache(youtubeId, tedPayload);
        return tedPayload;
      }
    }

    // NEVER hallucinate subtitles from title text when real audio/captions are unavailable
    if (rawEnglishCues.length === 0 && rawVietnameseCues.length === 0) {
      return {
        youtubeId,
        title,
        titleEn: title,
        titleVi: title,
        author,
        thumbnailUrl,
        durationSec: ytDurationSec,
        hasCaptions: false,
        code: 'NO_PUBLIC_CAPTIONS',
        messageVi:
          'Đoạn mở đầu chưa có lời thoại rõ ràng (có thể là nhạc nền). Tua đến đoạn có người nói rồi bấm "Tạo phụ đề AI".',
        cues: [],
      };
    }

    // Handle Vietnamese-only captions / Vietnamese LRCLIB lyrics by keeping original Vietnamese in `vi`
    // and translating `vi -> en` so bilingual EN + VI subtitles ALWAYS contain both languages!
    const treatSourceAsVietnamese =
      (rawEnglishCues.length === 0 && rawVietnameseCues.length > 0) ||
      (rawEnglishCues.length > 0 && isLikelyVietnameseCueSet(rawEnglishCues));

    if (treatSourceAsVietnamese) {
      const viSourceCues = rawEnglishCues.length > 0 ? rawEnglishCues : rawVietnameseCues;
      const viTexts = viSourceCues.map((c) => c.en.trim());
      let translatedEn: string[] = viTexts.map(
        (line) => subtitleLineTranslationCache.get(`vi2en::${line.toLowerCase()}`) || '',
      );
      let needsEnTranslation = translatedEn.some((e) => !e);

      if (needsEnTranslation && !fastStart && ai) {
        try {
          const linesToTranslate = viTexts.slice(0, 300);
          const chunkSize = 25;
          await Promise.all(
            Array.from({ length: Math.ceil(linesToTranslate.length / chunkSize) }, async (_, ci) => {
              const startIdx = ci * chunkSize;
              const chunk = linesToTranslate.slice(startIdx, startIdx + chunkSize);
              const missingInChunk = chunk
                .map((line, localIdx) => ({ line, globalIdx: startIdx + localIdx }))
                .filter((item) => item.line && !translatedEn[item.globalIdx]);
              if (missingInChunk.length === 0) return;

              const numbered = missingInChunk.map((item, idx) => `${idx + 1}. ${item.line}`).join('\n');
              const trRes = await Promise.race([
                generateWithResilience(
                  ai,
                  ['gemini-3.5-flash-lite', 'gemini-helium'],
                  (model) => ({
                    model,
                    contents: `Translate each numbered Vietnamese subtitle/lyric line below into natural, concise English for a Vietnamese learner of English. Return JSON with key "translations" (array of strings, exact length ${missingInChunk.length}):\n${numbered}`,
                    config: {
                      systemInstruction:
                        'Translate each Vietnamese subtitle line into natural English. Never return Vietnamese. Return JSON with key "translations".',
                      responseMimeType: 'application/json',
                      responseSchema: {
                        type: Type.OBJECT,
                        properties: {
                          translations: { type: Type.ARRAY, items: { type: Type.STRING } },
                        },
                        required: ['translations'],
                      },
                    },
                  }),
                ),
                new Promise<null>((resolve) => setTimeout(() => resolve(null), 18000)),
              ]);
              if (trRes && 'text' in trRes) {
                const parsedTr = parseJsonClean<{ translations?: string[] }>(trRes.text);
                if (Array.isArray(parsedTr.translations)) {
                  missingInChunk.forEach((item, idx) => {
                    const tr = String(parsedTr.translations?.[idx] || '').trim();
                    if (tr) {
                      translatedEn[item.globalIdx] = tr;
                      setBoundedSubtitleTranslation(`vi2en::${item.line}`, tr);
                    }
                  });
                }
              }
            }),
          );
          needsEnTranslation = translatedEn.some((e) => !e);
        } catch (err) {
          console.warn(
            '/api/youtube-import vi->en translation failed:',
            err instanceof Error ? err.message : err,
          );
        }
      }

      const viOriginCues = viSourceCues.map((c, idx) => ({
        id: `yt-${youtubeId}-${idx + 1}`,
        startSec: c.startSec,
        endSec: c.endSec,
        en: (translatedEn[idx] || '').trim(),
        vi: c.en.trim(),
      }));
      const viPayload = {
        youtubeId,
        title: curatedMatch?.titleEn || title,
        titleEn: curatedMatch?.titleEn || title,
        titleVi: curatedMatch?.titleVi || title,
        author,
        thumbnailUrl,
        durationSec: ytDurationSec,
        hasCaptions: true,
        source: captionSource,
        originalLang: 'vi',
        hasMoreChunks: false,
        needsTranslation: needsEnTranslation,
        cues: viOriginCues,
      };
      setBoundedYoutubeImportCache(youtubeId, viPayload);
      return viPayload;
    }

    // Fast-path: pair official Vietnamese track or cached line translations IMMEDIATELY (<5ms).
    // When fastStart=true, NEVER block returning English subtitles for 14s waiting on Gemini!
    let translatedVi: string[] = [];
    let needsTranslation = false;
    if (rawVietnameseCues.length > 0) {
      translatedVi = rawEnglishCues.map((c) =>
        rawVietnameseCues
          .filter((v) => v.startSec >= c.startSec - 0.8 && v.startSec < c.endSec + 0.4)
          .map((v) => v.en)
          .join(' ')
          .trim(),
      );
    } else {
      translatedVi = rawEnglishCues.map(
        (c) => subtitleLineTranslationCache.get(c.en.trim().toLowerCase()) || '',
      );
      needsTranslation = translatedVi.some((v) => !v);
      if (needsTranslation && !fastStart && ai) {
        try {
          const linesToTranslate = rawEnglishCues.slice(0, 300);
          const chunkSize = 60;
          const chunkResults = await Promise.all(
            Array.from({ length: Math.ceil(linesToTranslate.length / chunkSize) }, async (_, ci) => {
              const chunk = linesToTranslate.slice(ci * chunkSize, (ci + 1) * chunkSize);
              const numbered = chunk.map((c, idx) => `${idx + 1}. ${c.en}`).join('\n');
              const trRes = await Promise.race([
                ai.models.generateContent({
                  model: 'gemini-3.5-flash-lite',
                  contents: `Translate each numbered subtitle line below into natural Vietnamese for a learner. Return JSON with key "translations" (array of strings, exact length ${chunk.length}):\n${numbered}`,
                  config: {
                    systemInstruction:
                      'Translate subtitle lines into natural Vietnamese. Return JSON with key "translations".',
                    responseMimeType: 'application/json',
                    responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                        translations: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['translations'],
                    },
                  },
                }),
                new Promise<null>((resolve) => setTimeout(() => resolve(null), 9000)),
              ]);
              if (trRes && 'text' in trRes) {
                const parsedTr = parseJsonClean<{ translations?: string[] }>(trRes.text);
                if (Array.isArray(parsedTr.translations)) {
                  parsedTr.translations.forEach((tr, idx) => {
                    if (chunk[idx]?.en && tr) {
                      setBoundedSubtitleTranslation(chunk[idx].en, String(tr));
                    }
                  });
                  return parsedTr.translations;
                }
              }
              return chunk.map(() => '');
            }),
          );
          translatedVi = chunkResults.flat();
          needsTranslation = translatedVi.some((v) => !v);
        } catch {
          // Keep whatever cached lines existed
        }
      }
    }

    const cues = normalizeBilingualCues(
      rawEnglishCues.map((c, idx) => ({
        id: `yt-${youtubeId}-${idx + 1}`,
        startSec: c.startSec,
        endSec: c.endSec,
        en: c.en,
        vi: (translatedVi[idx] || '').trim(),
      })),
    ).cues;

    const finalPayload = {
      youtubeId,
      title: curatedMatch?.titleEn || title,
      titleEn: curatedMatch?.titleEn || title,
      titleVi: curatedMatch?.titleVi || title,
      author,
      thumbnailUrl,
      durationSec: ytDurationSec,
      hasCaptions: true,
      source: captionSource,
      originalLang: 'en',
      hasMoreChunks: false,
      needsTranslation: needsTranslation || cues.some((c) => !c.en || !c.vi),
      cues,
    };
    setBoundedYoutubeImportCache(youtubeId, finalPayload);
    return finalPayload;
    };

    const taskPromise = computeImportPayload().finally(() => {
      inFlightYoutubeImports.delete(dedupeKey);
    });
    inFlightYoutubeImports.set(dedupeKey, taskPromise);
    try {
      const payload = await taskPromise;
      res.json(payload);
    } catch {
      res.status(502).json({
        code: 'YT_IMPORT_FAILED',
        message: 'Không thể nạp phụ đề YouTube lúc này. Thử lại sau nhé.',
      });
    }
  });

  function formatMmSsParam(totalSec: number): string {
    const mins = Math.floor(totalSec / 60);
    const secs = Math.floor(totalSec % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  async function transcribeYoutubeChunkWithGemini(
    ai: GoogleGenAI,
    youtubeId: string,
    title: string,
    startSec: number,
    endSec: number,
    options?: { fastMode?: boolean },
  ): Promise<SubtitleCue[]> {
    const fastMode = Boolean(options?.fastMode);
    const watchUrl = `https://www.youtube.com/watch?v=${youtubeId}`;
    const startStr = `${Math.max(0, Math.floor(startSec))}s`;
    const endStr = `${Math.max(Math.floor(startSec) + 20, Math.floor(endSec))}s`;
    const windowSpan = Math.max(15, endSec - startSec);

    const buildRequest = (model: string) => ({
      model,
      contents: {
        parts: [
          {
            fileData: {
              fileUri: watchUrl,
              mimeType: 'video/mp4',
            },
            videoMetadata: {
              startOffset: startStr,
              endOffset: endStr,
              fps: fastMode ? 0.5 : 1,
            },
          },
          {
            text: `Listen carefully to the ENTIRE audio stream and watch who is speaking in this segment from ${formatMmSsParam(startSec)} through ${formatMmSsParam(endSec)} (title: "${title.slice(0, 120)}").
Transcribe EVERY spoken or sung line verbatim across the full ${Math.round(windowSpan)}-second span from ${formatMmSsParam(startSec)} all the way to ${formatMmSsParam(endSec)}. Do NOT stop early.
LANGUAGE RULE (CRITICAL):
- If the audio is in English: put the verbatim English line in "en" and its natural Vietnamese translation in "vi".
- If the audio is in Vietnamese (or another non-English language): put the verbatim original spoken/sung Vietnamese text in "vi" and a natural, accurate English translation in "en". NEVER put Vietnamese text in "en" and NEVER leave either "en" or "vi" blank.
Split into natural single-breath subtitle cues (4-14 words per cue) and ALWAYS identify the true speaker/character name in "speaker" (e.g. character name, host/speaker name, or "Speaker A" / "Speaker B" when multiple voices appear — never mix lines from two speakers into one cue).
CRITICAL TIMING RULE: Set "startTime" to the EXACT tenth of a second ("MM:SS.d") when the first audible syllable of that line starts (do NOT shift early or subtract any offset), and "endTime" to when that line finishes. Timestamps must be strictly increasing and NON-OVERLAPPING between ${formatMmSsParam(startSec)} and ${formatMmSsParam(endSec)}.
If there is genuinely no audible speech/singing anywhere in the window, return {"cues": []}. NEVER invent lines from the title.`,
          },
        ],
      },
      config: {
        ...(model === 'gemini-helium'
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
        systemInstruction:
          'You are a precision verbatim audio transcriber and bilingual English-Vietnamese subtitle editor. Always populate "en" with natural ENGLISH and "vi" with natural VIETNAMESE regardless of whether the speaker uses English or Vietnamese. Align timestamps strictly to exact vocal onset/offset within 0.1s precision, attribute every cue accurately to the speaking character/person, and never stop early. Return strict JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cues: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  startTime: { type: Type.STRING },
                  endTime: { type: Type.STRING },
                  speaker: { type: Type.STRING },
                  en: { type: Type.STRING },
                  vi: { type: Type.STRING },
                },
                required: ['startTime', 'endTime', 'speaker', 'en', 'vi'],
              },
            },
          },
          required: ['cues'],
        },
      },
    });

    const modelOrder = ['gemini-3.5-flash-lite', 'gemini-helium'];
    const timeoutMs = fastMode ? 12000 : 25000;

    const primaryRes = await Promise.race([
      generateWithResilience(ai, modelOrder, buildRequest),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);

    let bestCues: SubtitleCue[] = [];
    if (primaryRes && 'text' in primaryRes) {
      const parsed = parseJsonClean<{ cues?: Array<Record<string, unknown>> }>(primaryRes.text);
      bestCues = normalizeTranscribedCues(
        Array.isArray(parsed.cues) ? parsed.cues : [],
        startSec,
        endSec,
        `yt-${youtubeId}`,
      );
    }

    // Only escalate once if coverage stopped suspiciously early across a long non-fast window
    const lastEnd = bestCues[bestCues.length - 1]?.endSec ?? startSec;
    const looksTruncatedEarly =
      !fastMode &&
      windowSpan >= 50 &&
      (bestCues.length < 3 || (bestCues.length < 6 && lastEnd < endSec - 35));
    if (looksTruncatedEarly) {
      try {
        const retryRes = await Promise.race([
          ai.models.generateContent(buildRequest('gemini-3.5-flash-lite')),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 20000)),
        ]);
        if (retryRes && 'text' in retryRes) {
          const retryParsed = parseJsonClean<{ cues?: Array<Record<string, unknown>> }>(
            retryRes.text,
          );
          const retryCues = normalizeTranscribedCues(
            Array.isArray(retryParsed.cues) ? retryParsed.cues : [],
            startSec,
            endSec,
            `yt-${youtubeId}`,
          );
          if (retryCues.length > bestCues.length) {
            return retryCues;
          }
        }
      } catch {
        // Keep primary cues if retry fails
      }
    }

    return bestCues;
  }

  // On-demand chunk continuation for long YouTube videos ("Nạp tiếp phụ đề đoạn sau")
  app.post('/api/youtube-transcribe-chunk', async (req, res) => {
    const youtubeId = extractYouTubeIdServer(String(req.body?.youtubeId || req.body?.urlOrId || ''));
    if (!youtubeId) {
      res.status(400).json({ code: 'BAD_YOUTUBE_URL', message: 'Mã video YouTube không hợp lệ.' });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API để trích xuất đoạn tiếp theo.',
      });
      return;
    }

    const reqStart = Math.max(0, Math.floor(Number(req.body?.startSec) || 0));
    const reqDuration = Number(req.body?.durationSec);
    const totalDurationSec = Number.isFinite(reqDuration) && reqDuration > 0 ? reqDuration : undefined;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : `Video (${youtubeId})`;

    const chunkWindow = buildVideoChunkWindow(reqStart, 120, totalDurationSec);
    try {
      const cues = await transcribeYoutubeChunkWithGemini(
        ai,
        youtubeId,
        title,
        chunkWindow.startOffsetSec,
        chunkWindow.endOffsetSec,
      );
      const lastCueEndSec = cues[cues.length - 1]?.endSec ?? chunkWindow.startOffsetSec;
      const effectiveUntil =
        cues.length > 0 &&
        lastCueEndSec < chunkWindow.endOffsetSec - 25 &&
        (typeof totalDurationSec !== 'number' || chunkWindow.endOffsetSec < totalDurationSec)
          ? Math.max(chunkWindow.startOffsetSec + 20, Math.ceil(lastCueEndSec))
          : chunkWindow.endOffsetSec;
      const hasMoreChunks =
        typeof totalDurationSec === 'number' && totalDurationSec > 0
          ? effectiveUntil < totalDurationSec - 10
          : cues.length > 0 || chunkWindow.hasMore;

      const cached = youtubeImportCache.get(youtubeId);
      if (cached && cues.length > 0) {
        const existingCues = Array.isArray(cached.payload.cues)
          ? (cached.payload.cues as SubtitleCue[])
          : [];
        const mergedCues = mergeSubtitleChunks(existingCues, cues);
        const prevUntil =
          typeof cached.payload.transcribedUntilSec === 'number'
            ? cached.payload.transcribedUntilSec
            : 0;
        setBoundedYoutubeImportCache(youtubeId, {
          ...cached.payload,
          cues: mergedCues,
          transcribedUntilSec: Math.max(prevUntil, effectiveUntil),
          hasMoreChunks,
        });
      }

      res.json({
        youtubeId,
        cues,
        transcribedUntilSec: effectiveUntil,
        hasMoreChunks,
      });
    } catch (error) {
      const classified = classifyGeminiError(
        error,
        'Chưa trích xuất được đoạn phụ đề tiếp theo lúc này.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // ELSA-style phonetic, word-stress & connected-speech pronunciation coach
  app.post('/api/pronunciation-coach', async (req, res) => {
    const targetSentence =
      typeof req.body?.targetSentence === 'string' ? req.body.targetSentence.trim().slice(0, 320) : '';
    const spokenText =
      typeof req.body?.spokenText === 'string' ? req.body.spokenText.trim().slice(0, 320) : '';

    if (!targetSentence || !spokenText) {
      res.status(400).json({
        code: 'BAD_INPUT',
        message: 'Cần có cả câu mẫu và nội dung bạn đã nói hoặc nhập.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Target sentence: "${targetSentence}"
Learner spoke/typed: "${spokenText}"

Analyze like ELSA Speak for a Vietnamese learner of English and return JSON:
1. score: Integer 0-100 estimating pronunciation & accuracy fit.
2. phonemeTipVi: 1 concise Vietnamese sentence pinpointing the exact English sound/ending consonant (e.g. /θ/, /ʃ/, -ed, -s) the learner should watch out for.
3. stressTipVi: 1 concise Vietnamese sentence about word stress & sentence rhythm in targetSentence.
4. linkingTipVi: 1 concise Vietnamese tip on natural connected speech / linking words (nối âm) in targetSentence.
5. focusWords: Up to 3 key words from targetSentence with fields { word, ipa, issueVi }.
6. naturalAlternative: A smooth everyday native phrasing or the target sentence cleanly punctuated.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are an expert American/British English phonetics coach for Vietnamese learners. Give specific, actionable IPA & rhythm advice in clear Vietnamese.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                score: { type: Type.INTEGER },
                phonemeTipVi: { type: Type.STRING },
                stressTipVi: { type: Type.STRING },
                linkingTipVi: { type: Type.STRING },
                focusWords: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      ipa: { type: Type.STRING },
                      issueVi: { type: Type.STRING },
                    },
                    required: ['word', 'ipa', 'issueVi'],
                  },
                },
                naturalAlternative: { type: Type.STRING },
              },
              required: [
                'score',
                'phonemeTipVi',
                'stressTipVi',
                'linkingTipVi',
                'focusWords',
                'naturalAlternative',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        score?: number;
        phonemeTipVi?: string;
        stressTipVi?: string;
        linkingTipVi?: string;
        focusWords?: Array<{ word?: string; ipa?: string; issueVi?: string }>;
        naturalAlternative?: string;
      }>(response.text);

      res.json({
        score: Math.min(100, Math.max(0, Math.round(Number(parsed.score) || 75))),
        phonemeTipVi: String(parsed.phonemeTipVi || '').trim(),
        stressTipVi: String(parsed.stressTipVi || '').trim(),
        linkingTipVi: String(parsed.linkingTipVi || '').trim(),
        focusWords: Array.isArray(parsed.focusWords)
          ? parsed.focusWords.slice(0, 3).map((fw) => ({
              word: String(fw.word || '').trim(),
              ipa: String(fw.ipa || '').trim(),
              issueVi: String(fw.issueVi || '').trim(),
            }))
          : [],
        naturalAlternative: String(parsed.naturalAlternative || targetSentence).trim(),
      });
    } catch (error) {
      const classified = classifyGeminiError(
        error,
        'Huấn luyện viên phát âm AI đang bận, thử lại sau ít giây nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Batch translate subtitle lines bidirectionally (EN -> VI or VI -> EN)
  app.post('/api/translate-cues', async (req, res) => {
    const rawLines = Array.isArray(req.body?.lines)
      ? (req.body.lines as unknown[])
          .filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
          .slice(0, 60)
          .map((l) => l.trim().slice(0, 260))
      : [];

    if (rawLines.length === 0) {
      res.status(400).json({ code: 'BAD_INPUT', message: 'Không có dòng phụ đề để dịch.' });
      return;
    }

    const reqDirection =
      req.body?.direction === 'vi-to-en' || req.body?.direction === 'en-to-vi'
        ? req.body.direction
        : detectSubtitleDirection(rawLines);
    const cachePrefix = reqDirection === 'vi-to-en' ? 'vi2en::' : '';

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API để dịch tự động. Bạn vẫn có thể học phụ đề & tra từ 1 chạm ngay.',
      });
      return;
    }

    const cachedResults = rawLines.map(
      (line) => subtitleLineTranslationCache.get(`${cachePrefix}${line.toLowerCase()}`) || '',
    );
    const missingEntries = rawLines
      .map((line, idx) => ({ line, idx }))
      .filter((entry) => !cachedResults[entry.idx]);

    if (missingEntries.length === 0) {
      res.json({ translations: cachedResults, direction: reqDirection, cached: true });
      return;
    }

    try {
      const numbered = missingEntries.map((entry, i) => `${i + 1}. ${entry.line}`).join('\n');
      const prompt =
        reqDirection === 'vi-to-en'
          ? `Translate each numbered Vietnamese subtitle/lyric line below into natural, concise English for a Vietnamese learner of English. Return JSON with key "translations" (array of strings, exact length ${missingEntries.length}):\n${numbered}`
          : `Translate each numbered subtitle line below into natural, concise Vietnamese for an English learner. Keep exact length (${missingEntries.length}):\n${numbered}`;
      const sysInst =
        reqDirection === 'vi-to-en'
          ? 'Translate each Vietnamese subtitle line into natural English. Never return Vietnamese. Return JSON with key "translations" (array of strings).'
          : 'Translate each English or foreign-language subtitle line into natural Vietnamese. Return JSON with key "translations" (array of strings).';

      const trRes = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: prompt,
          config: {
            systemInstruction: sysInst,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['translations'],
            },
          },
        }),
      );
      const parsedTr = parseJsonClean<{ translations?: string[] }>(trRes.text);
      const incoming = Array.isArray(parsedTr.translations)
        ? parsedTr.translations.map((t) => String(t || '').trim())
        : [];
      const translations = [...cachedResults];
      missingEntries.forEach((entry, i) => {
        const translated = incoming[i] || '';
        if (translated) {
          translations[entry.idx] = translated;
          setBoundedSubtitleTranslation(`${cachePrefix}${entry.line}`, translated);
        }
      });
      res.json({ translations, direction: reqDirection });
    } catch (error) {
      const classified = classifyGeminiError(
        error,
        'Không thể dịch phụ đề lúc này. Vui lòng thử lại sau.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Ecosystem v5.0: Inline bilingual webpage paragraph translator
  app.post('/api/translate-inline', async (req, res) => {
    const rawParagraphs = Array.isArray(req.body?.paragraphs)
      ? (req.body.paragraphs as unknown[])
          .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
          .slice(0, 16)
          .map((p) => p.trim().slice(0, 700))
      : [];

    if (rawParagraphs.length === 0) {
      res.status(400).json({ code: 'BAD_INPUT', message: 'Không có đoạn văn bản để dịch song ngữ.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API để dịch song ngữ.',
      });
      return;
    }

    const cachedResults = rawParagraphs.map(
      (p) => subtitleLineTranslationCache.get(p.toLowerCase()) || '',
    );
    const missing = rawParagraphs
      .map((p, idx) => ({ p, idx }))
      .filter((entry) => !cachedResults[entry.idx]);

    if (missing.length === 0) {
      res.json({ translations: cachedResults, cached: true });
      return;
    }

    try {
      const numbered = missing.map((entry, i) => `[${i + 1}] ${entry.p}`).join('\n\n');
      const trRes = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Translate each numbered English paragraph into natural, accurate Vietnamese for a Vietnamese learner. Keep the exact array length (${missing.length}):\n\n${numbered}`,
          config: {
            systemInstruction:
              'Translate each numbered English paragraph faithfully into natural Vietnamese. Return JSON with key "translations" (array of strings matching the exact count).',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['translations'],
            },
          },
        }),
      );
      const parsed = parseJsonClean<{ translations?: string[] }>(trRes.text);
      const incoming = Array.isArray(parsed.translations)
        ? parsed.translations.map((t) => String(t || '').trim())
        : [];
      const translations = [...cachedResults];
      missing.forEach((entry, i) => {
        const vi = incoming[i] || '';
        if (vi) {
          translations[entry.idx] = vi;
          setBoundedSubtitleTranslation(entry.p, vi);
        }
      });
      res.json({ translations });
    } catch (error) {
      const classified = classifyGeminiError(
        error,
        'Không thể dịch song ngữ lúc này. Vui lòng thử lại sau.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Ecosystem v5.0: 1-Click AI Page / Article / Transcript Summarizer & Key Vocab Extractor
  app.post('/api/summarize-page', async (req, res) => {
    const title =
      typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 180) : '';
    const text =
      typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 7500) : '';
    if (text.length < 40) {
      res.status(400).json({
        code: 'BAD_INPUT',
        message: 'Nội dung trang quá ngắn để tóm tắt AI (cần tối thiểu 40 ký tự).',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API để tóm tắt AI.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Analyze this English article/page/transcript for a Vietnamese English learner.\nTitle: ${title || 'Untitled'}\nContent:\n${text}\n\nProvide:\n1. A concise 2-3 sentence summary in natural Vietnamese (summaryVi).\n2. 3-5 short key takeaway bullet points in Vietnamese (keyPointsVi).\n3. 5-8 high-value English words or phrases from the text with IPA, partOfSpeech, Vietnamese meaning, CEFR level, and a short example sentence EN/VI (keyVocab).`,
          config: {
            systemInstruction:
              'You are Hualolend eJOY AI reading assistant. Summarize accurately in Vietnamese and pick genuinely useful vocabulary from the provided text. Respond strictly in JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summaryVi: { type: Type.STRING },
                keyPointsVi: { type: Type.ARRAY, items: { type: Type.STRING } },
                keyVocab: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      phonetic: { type: Type.STRING },
                      partOfSpeech: { type: Type.STRING },
                      meaningVi: { type: Type.STRING },
                      level: { type: Type.STRING },
                      exampleEn: { type: Type.STRING },
                      exampleVi: { type: Type.STRING },
                    },
                    required: ['word', 'phonetic', 'meaningVi', 'level'],
                  },
                },
              },
              required: ['summaryVi', 'keyPointsVi', 'keyVocab'],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        summaryVi?: string;
        keyPointsVi?: string[];
        keyVocab?: Array<{
          word?: string;
          phonetic?: string;
          partOfSpeech?: string;
          meaningVi?: string;
          level?: string;
          exampleEn?: string;
          exampleVi?: string;
        }>;
      }>(response.text);

      res.json({
        summaryVi: String(parsed.summaryVi || '').trim().slice(0, 700),
        keyPointsVi: Array.isArray(parsed.keyPointsVi)
          ? parsed.keyPointsVi.slice(0, 5).map((k) => String(k || '').trim().slice(0, 220)).filter(Boolean)
          : [],
        keyVocab: Array.isArray(parsed.keyVocab)
          ? parsed.keyVocab.slice(0, 8).map((v) => ({
              word: String(v.word || '').trim().slice(0, 80),
              phonetic: String(v.phonetic || '').trim().slice(0, 80),
              partOfSpeech: String(v.partOfSpeech || '').trim().slice(0, 40),
              meaningVi: String(v.meaningVi || '').trim().slice(0, 180),
              level: String(v.level || 'B1').trim().slice(0, 8),
              exampleEn: String(v.exampleEn || '').trim().slice(0, 260),
              exampleVi: String(v.exampleVi || '').trim().slice(0, 260),
            })).filter((v) => v.word && v.meaningVi)
          : [],
      });
    } catch (error) {
      const classified = classifyGeminiError(
        error,
        'Không thể tóm tắt trang lúc này. Vui lòng thử lại sau.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Ecosystem v5.0: Bilingual PDF & Document Study Extractor
  app.post('/api/pdf-extract', async (req, res) => {
    const fileName =
      typeof req.body?.fileName === 'string'
        ? req.body.fileName.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120)
        : 'document.pdf';
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 12000) : '';
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';

    const pdfMatch = dataUrl
      ? /^data:application\/pdf;base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl)
      : null;

    if (!pdfMatch && rawText.length < 30) {
      res.status(400).json({
        code: 'BAD_PDF',
        message: 'Hãy tải lên tệp PDF hợp lệ (<= 2.5 MB) hoặc dán đoạn văn bản tiếng Anh (>= 30 ký tự).',
      });
      return;
    }

    if (pdfMatch && pdfMatch[1].length > 3_500_000) {
      res.status(413).json({
        code: 'PDF_TOO_LARGE',
        message: 'Tệp PDF vượt quá giới hạn 2.5 MB. Hãy chọn tài liệu ngắn hơn để xử lý nhanh.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API để trích xuất PDF song ngữ.',
      });
      return;
    }

    try {
      const promptText = `Extract and organize this English document ("${fileName}") for a Vietnamese English learner.\nReturn JSON with:\n- titleEn: concise English title\n- summaryVi: 2-3 sentence summary in natural Vietnamese\n- paragraphs: up to 12 clean English paragraphs (en) paired with natural Vietnamese translations (vi)\n- keyVocab: up to 8 high-value words/phrases with word, phonetic (IPA), partOfSpeech, meaningVi, level (CEFR), exampleEn, exampleVi.`;

      const contents = pdfMatch
        ? [
            { inlineData: { mimeType: 'application/pdf', data: pdfMatch[1] } },
            promptText,
          ]
        : `${promptText}\n\nDocument text:\n${rawText}`;

      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents,
          config: {
            systemInstruction:
              'You are Hualolend bilingual PDF study assistant. Extract real text faithfully from the document and translate each paragraph naturally into Vietnamese. Do not invent paragraphs absent from the document. Return strict JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                titleEn: { type: Type.STRING },
                summaryVi: { type: Type.STRING },
                paragraphs: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      en: { type: Type.STRING },
                      vi: { type: Type.STRING },
                    },
                    required: ['en', 'vi'],
                  },
                },
                keyVocab: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      phonetic: { type: Type.STRING },
                      partOfSpeech: { type: Type.STRING },
                      meaningVi: { type: Type.STRING },
                      level: { type: Type.STRING },
                      exampleEn: { type: Type.STRING },
                      exampleVi: { type: Type.STRING },
                    },
                    required: ['word', 'phonetic', 'meaningVi', 'level'],
                  },
                },
              },
              required: ['titleEn', 'summaryVi', 'paragraphs', 'keyVocab'],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        titleEn?: string;
        summaryVi?: string;
        paragraphs?: Array<{ en?: string; vi?: string }>;
        keyVocab?: Array<{
          word?: string;
          phonetic?: string;
          partOfSpeech?: string;
          meaningVi?: string;
          level?: string;
          exampleEn?: string;
          exampleVi?: string;
        }>;
      }>(response.text);

      res.json({
        titleEn: String(parsed.titleEn || fileName.replace(/\.pdf$/i, '')).trim().slice(0, 180),
        summaryVi: String(parsed.summaryVi || '').trim().slice(0, 800),
        paragraphs: Array.isArray(parsed.paragraphs)
          ? parsed.paragraphs
              .slice(0, 12)
              .map((p) => ({
                en: String(p.en || '').trim().slice(0, 900),
                vi: String(p.vi || '').trim().slice(0, 1100),
              }))
              .filter((p) => p.en.length > 0)
          : [],
        keyVocab: Array.isArray(parsed.keyVocab)
          ? parsed.keyVocab
              .slice(0, 8)
              .map((v) => ({
                word: String(v.word || '').trim().slice(0, 80),
                phonetic: String(v.phonetic || '').trim().slice(0, 80),
                partOfSpeech: String(v.partOfSpeech || '').trim().slice(0, 40),
                meaningVi: String(v.meaningVi || '').trim().slice(0, 180),
                level: String(v.level || 'B1').trim().slice(0, 8),
                exampleEn: String(v.exampleEn || '').trim().slice(0, 260),
                exampleVi: String(v.exampleVi || '').trim().slice(0, 260),
              }))
              .filter((v) => v.word && v.meaningVi)
          : [],
      });
    } catch (error) {
      const classified = classifyGeminiError(
        error,
        'Không thể trích xuất tệp PDF lúc này. Hãy thử tệp nhỏ hơn hoặc dán văn bản trực tiếp.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Multi-turn live AI Conversation Tutor (Duolingo Max Roleplay / eJOY AI)
  app.post('/api/roleplay-chat', async (req, res) => {
    const scenarioTitle =
      typeof req.body?.scenarioTitle === 'string' ? req.body.scenarioTitle.trim().slice(0, 120) : 'Daily English';
    const aiRoleName =
      typeof req.body?.aiRoleName === 'string' ? req.body.aiRoleName.trim().slice(0, 60) : 'Alex';
    const targetVocab = Array.isArray(req.body?.targetVocab)
      ? req.body.targetVocab.filter((v: unknown): v is string => typeof v === 'string').slice(0, 8)
      : [];
    const history = Array.isArray(req.body?.history)
      ? (req.body.history as Array<{ sender?: string; textEn?: string }>).slice(-8)
      : [];
    const learnerMessage =
      typeof req.body?.learnerMessage === 'string' ? req.body.learnerMessage.trim().slice(0, 400) : '';

    if (!learnerMessage) {
      res.status(400).json({ code: 'BAD_INPUT', message: 'Hãy nhập hoặc nói câu trả lời của bạn.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    const transcript = history
      .map((h) => `${h.sender === 'ai' ? aiRoleName : 'Learner'}: ${h.textEn || ''}`)
      .join('\n');

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Scenario: ${scenarioTitle}. You play "${aiRoleName}".
Target vocabulary to encourage naturally when relevant: ${targetVocab.join(', ') || 'everyday conversation'}.
Conversation so far:
${transcript}
Learner just said: "${learnerMessage}"

Respond strictly in JSON:
1. replyEn: Your natural, warm next conversational reply as ${aiRoleName} (1-2 concise sentences ending with a natural follow-up question to keep the dialogue moving).
2. replyVi: Natural Vietnamese translation of replyEn.
3. correctionVi: Constructive Vietnamese feedback on the learner's sentence (if great, praise briefly; if minor grammar/wording error, explain clearly in 1 short sentence).
4. naturalAlternative: How a native English speaker might phrase the learner's message smoothly.
5. suggestedReplies: Array of 2 short sample English replies the learner could say next.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are an engaging real-life English conversation tutor for Vietnamese learners. Always follow the JSON schema strictly.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                replyEn: { type: Type.STRING },
                replyVi: { type: Type.STRING },
                correctionVi: { type: Type.STRING },
                naturalAlternative: { type: Type.STRING },
                suggestedReplies: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'replyEn',
                'replyVi',
                'correctionVi',
                'naturalAlternative',
                'suggestedReplies',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        replyEn?: string;
        replyVi?: string;
        correctionVi?: string;
        naturalAlternative?: string;
        suggestedReplies?: string[];
      }>(response.text);

      res.json({
        replyEn: String(parsed.replyEn || '').trim(),
        replyVi: String(parsed.replyVi || '').trim(),
        correctionVi: String(parsed.correctionVi || '').trim(),
        naturalAlternative: String(parsed.naturalAlternative || '').trim(),
        suggestedReplies: Array.isArray(parsed.suggestedReplies)
          ? parsed.suggestedReplies.filter((s): s is string => typeof s === 'string').slice(0, 2)
          : [],
      });
    } catch (error) {
      console.error('/api/roleplay-chat error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Gia sư hội thoại đang bận. Thử gửi lại câu của bạn sau ít giây nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Live Lumi Mascot Conversation about a Newly Photographed Object, Scene, or OCR Text
  app.post('/api/object-chat', async (req, res) => {
    const modeRaw = typeof req.body?.mode === 'string' ? req.body.mode.trim() : 'object';
    const mode = modeRaw === 'scene' || modeRaw === 'ocr' ? modeRaw : 'object';
    const action = req.body?.action === 'start' ? 'start' : 'reply';
    const objectWord =
      typeof req.body?.objectWord === 'string' ? req.body.objectWord.trim().slice(0, 120) : '';
    const meaningVi =
      typeof req.body?.meaningVi === 'string' ? req.body.meaningVi.trim().slice(0, 180) : '';
    const exampleEn =
      typeof req.body?.exampleEn === 'string' ? req.body.exampleEn.trim().slice(0, 240) : '';
    const sceneStoryEn =
      typeof req.body?.sceneStoryEn === 'string' ? req.body.sceneStoryEn.trim().slice(0, 420) : '';
    const sceneObjects = Array.isArray(req.body?.sceneObjects)
      ? req.body.sceneObjects.filter((v: unknown): v is string => typeof v === 'string').slice(0, 8)
      : [];
    const ocrText =
      typeof req.body?.ocrText === 'string' ? req.body.ocrText.trim().slice(0, 420) : '';
    const history = Array.isArray(req.body?.history)
      ? (req.body.history as Array<{ sender?: string; textEn?: string }>).slice(-10)
      : [];
    const learnerMessage =
      typeof req.body?.learnerMessage === 'string'
        ? req.body.learnerMessage.trim().slice(0, 400)
        : '';

    if (action === 'reply' && !learnerMessage) {
      res.status(400).json({ code: 'BAD_INPUT', message: 'Hãy nhập hoặc nói câu trả lời của bạn.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    const photoContext =
      mode === 'scene'
        ? `Scanned scene objects: ${sceneObjects.join(', ') || objectWord}. Scene description: "${sceneStoryEn || exampleEn}"`
        : mode === 'ocr'
          ? `Scanned printed English text/sign: "${ocrText}". Key focus: ${objectWord}`
          : `Photographed physical object: "${objectWord}" (Vietnamese: "${meaningVi}"). Example: "${exampleEn}"`;

    const transcript = history
      .map((h) => `${h.sender === 'ai' ? 'Lumi' : 'Learner'}: ${String(h.textEn || '').slice(0, 240)}`)
      .join('\n');

    const promptText =
      action === 'start'
        ? `The learner just took a photo with LinguaLens!
${photoContext}

Start an upbeat, friendly A2-B1 daily English conversation as Lumi (a cheerful mascot tutor reacting to their photo) in strict JSON:
1. replyEn: Lumi's warm 1-2 sentence reaction directly mentioning what they photographed, ending with an easy, fun real-life question to kick off conversation.
2. replyVi: Natural Vietnamese translation of replyEn.
3. correctionVi: "" (empty string since learner hasn't spoken yet).
4. naturalAlternative: "" (empty string).
5. suggestedReplies: Array of 2 short, realistic English answers the learner could say right now (6-12 words each).
6. usefulPhrase: One practical everyday English collocation/phrase related to this photo with { phrase, ipa, meaningVi }.`
        : `You are Lumi, the friendly LinguaLens speaking companion discussing the learner's captured photo:
${photoContext}
Conversation so far:
${transcript}
Learner just said: "${learnerMessage}"

Respond strictly in JSON:
1. replyEn: Lumi's warm, natural 1-2 sentence English follow-up responding specifically to what the learner said and connecting back to the photographed object/situation, ending with a natural question.
2. replyVi: Natural Vietnamese translation of replyEn.
3. correctionVi: 1 concise Vietnamese feedback sentence (praise what sounds natural, or gently fix grammar/preposition/article errors).
4. naturalAlternative: A natural native speaker phrasing of the learner's sentence.
5. suggestedReplies: Array of 2 short next English replies the learner could use.
6. usefulPhrase: One practical collocation/phrase from your reply or topic with { phrase, ipa, meaningVi }.`;

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: promptText,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are Lumi, LinguaLens mascot and interactive English conversation partner. Speak warmly, concisely, and naturally about whatever the user just photographed. Always follow the JSON schema strictly.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                replyEn: { type: Type.STRING },
                replyVi: { type: Type.STRING },
                correctionVi: { type: Type.STRING },
                naturalAlternative: { type: Type.STRING },
                suggestedReplies: { type: Type.ARRAY, items: { type: Type.STRING } },
                usefulPhrase: {
                  type: Type.OBJECT,
                  properties: {
                    phrase: { type: Type.STRING },
                    ipa: { type: Type.STRING },
                    meaningVi: { type: Type.STRING },
                  },
                  required: ['phrase', 'ipa', 'meaningVi'],
                },
              },
              required: [
                'replyEn',
                'replyVi',
                'correctionVi',
                'naturalAlternative',
                'suggestedReplies',
                'usefulPhrase',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        replyEn?: string;
        replyVi?: string;
        correctionVi?: string;
        naturalAlternative?: string;
        suggestedReplies?: string[];
        usefulPhrase?: { phrase?: string; ipa?: string; meaningVi?: string };
      }>(response.text);

      res.json({
        replyEn: String(parsed.replyEn || '').trim(),
        replyVi: String(parsed.replyVi || '').trim(),
        correctionVi: String(parsed.correctionVi || '').trim(),
        naturalAlternative: String(parsed.naturalAlternative || '').trim(),
        suggestedReplies: Array.isArray(parsed.suggestedReplies)
          ? parsed.suggestedReplies.filter((s): s is string => typeof s === 'string').slice(0, 2)
          : [],
        usefulPhrase:
          parsed.usefulPhrase && parsed.usefulPhrase.phrase
            ? {
                phrase: String(parsed.usefulPhrase.phrase).trim(),
                ipa: String(parsed.usefulPhrase.ipa || '').trim(),
                meaningVi: String(parsed.usefulPhrase.meaningVi || '').trim(),
              }
            : null,
      });
    } catch (error) {
      console.error('/api/object-chat error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Lumi đang bận suy nghĩ chút xíu. Bạn thử gửi lại sau vài giây nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Optical Text/Sign/Menu Scanner (OCR + Natural Vietnamese Translation + Key Vocabulary)
  app.post('/api/identify-text', async (req, res) => {
    const clientKey = getClientKey(req);
    const usage = getUsage(clientKey);
    if (usage.count >= DAILY_IDENTIFY_LIMIT) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Hôm nay bạn đã dùng hết lượt quét ảnh. Quay lại vào ngày mai.',
        usageToday: usage.count,
        dailyLimit: DAILY_IDENTIFY_LIMIT,
      });
      return;
    }

    const parsedImage = parseDataUrl(req.body?.imageDataUrl);
    if (!parsedImage) {
      res.status(400).json({
        code: 'BAD_IMAGE',
        message: 'Ảnh không đọc được. Chụp rõ nét hơn nhé.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: parsedImage.mimeType,
                  data: parsedImage.base64,
                },
              },
              {
                text:
                  'Read all visible English text (signs, menus, labels, book pages, notes) in this image for a Vietnamese learner of English. ' +
                  'If no readable English text is visible in the image, set hasText=false and extractedTextEn="". ' +
                  'Otherwise set hasText=true, provide clean verbatim extractedTextEn, natural Vietnamese translation (translationVi), ' +
                  'one concise Vietnamese cultural/grammar note explaining the text (contextNoteVi), and up to 5 useful keyVocabulary items from the text (each with word, IPA phonetic in slashes, Vietnamese partOfSpeech, meaningVi, short exampleEn, exampleVi).',
              },
            ],
          },
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are LinguaDex OCR & English study assistant. Transcribe visible English text accurately without inventing words not in the image, and respond strictly in JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                hasText: { type: Type.BOOLEAN },
                extractedTextEn: { type: Type.STRING },
                translationVi: { type: Type.STRING },
                contextNoteVi: { type: Type.STRING },
                keyVocabulary: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      phonetic: { type: Type.STRING },
                      partOfSpeech: { type: Type.STRING },
                      meaningVi: { type: Type.STRING },
                      exampleEn: { type: Type.STRING },
                      exampleVi: { type: Type.STRING },
                    },
                    required: [
                      'word',
                      'phonetic',
                      'partOfSpeech',
                      'meaningVi',
                      'exampleEn',
                      'exampleVi',
                    ],
                  },
                },
              },
              required: [
                'hasText',
                'extractedTextEn',
                'translationVi',
                'contextNoteVi',
                'keyVocabulary',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        hasText?: boolean;
        extractedTextEn?: string;
        translationVi?: string;
        contextNoteVi?: string;
        keyVocabulary?: Array<{
          word?: string;
          phonetic?: string;
          partOfSpeech?: string;
          meaningVi?: string;
          exampleEn?: string;
          exampleVi?: string;
        }>;
      }>(response.text);

      usage.count += 1;
      const extractedTextEn = String(parsed.extractedTextEn || '').trim();
      if (!parsed.hasText || !extractedTextEn) {
        res.status(200).json({
          recognized: false,
          message: 'Không thấy chữ tiếng Anh rõ ràng trong ảnh. Thử chụp gần bảng hiệu, thực đơn hoặc trang sách hơn nhé.',
          usageToday: usage.count,
          dailyLimit: DAILY_IDENTIFY_LIMIT,
        });
        return;
      }

      const keyVocabulary = Array.isArray(parsed.keyVocabulary)
        ? parsed.keyVocabulary
            .filter((v) => typeof v.word === 'string' && v.word.trim())
            .slice(0, 5)
            .map((v) => ({
              word: String(v.word || '').trim(),
              phonetic: String(v.phonetic || '').trim(),
              partOfSpeech: String(v.partOfSpeech || 'từ vựng').trim(),
              meaningVi: String(v.meaningVi || '').trim(),
              exampleEn: String(v.exampleEn || '').trim(),
              exampleVi: String(v.exampleVi || '').trim(),
            }))
        : [];

      res.json({
        recognized: true,
        extractedTextEn,
        translationVi: String(parsed.translationVi || '').trim(),
        contextNoteVi: String(parsed.contextNoteVi || '').trim(),
        keyVocabulary,
        usageToday: usage.count,
        dailyLimit: DAILY_IDENTIFY_LIMIT,
      });
    } catch (error) {
      console.error('/api/identify-text error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(error, 'Chưa đọc được chữ trong ảnh lúc này. Thử lại nhé.');
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Adaptive AI Grammar Drill Generator per Knowledge Topic
  app.post('/api/grammar-practice', async (req, res) => {
    const topicTitle =
      typeof req.body?.topicTitle === 'string' ? req.body.topicTitle.trim().slice(0, 140) : '';
    const formulaEn =
      typeof req.body?.formulaEn === 'string' ? req.body.formulaEn.trim().slice(0, 220) : '';
    const levelRaw = typeof req.body?.level === 'string' ? req.body.level.toUpperCase() : 'A2';
    const level = levelRaw === 'A1' || levelRaw === 'B1' || levelRaw === 'B2' ? levelRaw : 'A2';

    if (!topicTitle) {
      res.status(400).json({ code: 'BAD_INPUT', message: 'Thiếu chủ điểm ngữ pháp cần luyện.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Create 3 fresh, practical multiple-choice English grammar questions for a Vietnamese learner (CEFR ${level}) practicing: "${topicTitle}" (pattern: "${formulaEn}").
Each question must have:
- promptVi: short Vietnamese instruction (e.g. "Chọn đáp án đúng hoàn thành câu:")
- questionEn: realistic everyday English sentence with a blank "_____" or natural question
- options: array of exactly 4 plausible English choices
- correctIndex: integer 0-3
- explanationVi: concise 1-sentence Vietnamese explanation of WHY the answer is right and common trap to avoid.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are a precision English grammar tutor for Vietnamese learners. Never repeat textbook clichés; use realistic daily/workplace sentences and return strict JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      promptVi: { type: Type.STRING },
                      questionEn: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      explanationVi: { type: Type.STRING },
                    },
                    required: ['promptVi', 'questionEn', 'options', 'correctIndex', 'explanationVi'],
                  },
                },
              },
              required: ['questions'],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        questions?: Array<{
          promptVi?: string;
          questionEn?: string;
          options?: string[];
          correctIndex?: number;
          explanationVi?: string;
        }>;
      }>(response.text);

      const questions = Array.isArray(parsed.questions)
        ? parsed.questions
            .filter(
              (q) =>
                typeof q.questionEn === 'string' &&
                Array.isArray(q.options) &&
                q.options.length >= 2,
            )
            .slice(0, 3)
            .map((q) => {
              const opts = (q.options || []).map((o) => String(o)).slice(0, 4);
              const safeIdx = Math.max(0, Math.min(opts.length - 1, Number(q.correctIndex) || 0));
              return {
                promptVi: String(q.promptVi || 'Chọn đáp án đúng nhất:').trim(),
                questionEn: String(q.questionEn || '').trim(),
                options: opts,
                correctIndex: safeIdx,
                explanationVi: String(q.explanationVi || '').trim(),
              };
            })
        : [];

      if (questions.length === 0) {
        res.status(503).json({
          code: 'AI_UNAVAILABLE',
          message: 'Chưa tạo được bộ câu hỏi mới. Bạn thử bấm tạo lại nhé.',
        });
        return;
      }

      res.json({ questions });
    } catch (error) {
      console.error('/api/grammar-practice error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'AI đang bận tạo bài tập. Bạn thử lại sau ít giây nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Roleplay End-of-Session CEFR Scorecard & Key Takeaways
  app.post('/api/roleplay-summary', async (req, res) => {
    const scenarioTitle =
      typeof req.body?.scenarioTitle === 'string'
        ? req.body.scenarioTitle.trim().slice(0, 140)
        : 'Daily English';
    const history = Array.isArray(req.body?.history)
      ? (req.body.history as Array<{ sender?: string; textEn?: string }>).slice(-16)
      : [];

    const learnerLines = history.filter((h) => h.sender === 'user' && typeof h.textEn === 'string');
    if (learnerLines.length === 0) {
      res.status(400).json({
        code: 'BAD_INPUT',
        message: 'Hãy trả lời ít nhất 1 lượt trước khi tổng kết phiên hội thoại.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    const transcript = history
      .map((h) => `${h.sender === 'ai' ? 'Tutor' : 'Learner'}: ${String(h.textEn || '').slice(0, 240)}`)
      .join('\n');

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Evaluate this English roleplay session ("${scenarioTitle}") for a Vietnamese learner:
${transcript}

Return JSON scorecard:
- overallScore, fluencyScore, grammarScore, vocabScore: integers 0-100
- cefrEstimate: one of "A1", "A2", "B1", "B2"
- strengthsVi: 2 short Vietnamese bullet strings praising what the learner did well
- nextStepsVi: 2 short actionable Vietnamese bullet strings to sound more natural next time
- keyTakeaways: up to 3 high-value English phrases from this conversation (with phrase + concise Vietnamese meaningVi) worth saving to flashcards.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are a supportive CEFR English speaking examiner for Vietnamese learners. Return strict JSON matching the schema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallScore: { type: Type.INTEGER },
                fluencyScore: { type: Type.INTEGER },
                grammarScore: { type: Type.INTEGER },
                vocabScore: { type: Type.INTEGER },
                cefrEstimate: { type: Type.STRING },
                strengthsVi: { type: Type.ARRAY, items: { type: Type.STRING } },
                nextStepsVi: { type: Type.ARRAY, items: { type: Type.STRING } },
                keyTakeaways: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      phrase: { type: Type.STRING },
                      meaningVi: { type: Type.STRING },
                    },
                    required: ['phrase', 'meaningVi'],
                  },
                },
              },
              required: [
                'overallScore',
                'fluencyScore',
                'grammarScore',
                'vocabScore',
                'cefrEstimate',
                'strengthsVi',
                'nextStepsVi',
                'keyTakeaways',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        overallScore?: number;
        fluencyScore?: number;
        grammarScore?: number;
        vocabScore?: number;
        cefrEstimate?: string;
        strengthsVi?: string[];
        nextStepsVi?: string[];
        keyTakeaways?: Array<{ phrase?: string; meaningVi?: string }>;
      }>(response.text);

      const rawLvl = String(parsed.cefrEstimate || 'A2').toUpperCase();
      const cefrEstimate =
        rawLvl === 'A1' || rawLvl === 'B1' || rawLvl === 'B2' ? rawLvl : 'A2';
      const clampScore = (v: unknown) => Math.min(100, Math.max(40, Math.round(Number(v) || 75)));

      res.json({
        overallScore: clampScore(parsed.overallScore),
        fluencyScore: clampScore(parsed.fluencyScore),
        grammarScore: clampScore(parsed.grammarScore),
        vocabScore: clampScore(parsed.vocabScore),
        cefrEstimate,
        strengthsVi: Array.isArray(parsed.strengthsVi)
          ? parsed.strengthsVi.filter((s): s is string => typeof s === 'string').slice(0, 2)
          : [],
        nextStepsVi: Array.isArray(parsed.nextStepsVi)
          ? parsed.nextStepsVi.filter((s): s is string => typeof s === 'string').slice(0, 2)
          : [],
        keyTakeaways: Array.isArray(parsed.keyTakeaways)
          ? parsed.keyTakeaways
              .filter((k) => typeof k.phrase === 'string' && k.phrase.trim())
              .slice(0, 3)
              .map((k) => ({
                phrase: String(k.phrase || '').trim(),
                meaningVi: String(k.meaningVi || '').trim(),
              }))
          : [],
      });
    } catch (error) {
      console.error('/api/roleplay-summary error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Chưa tổng kết được hội thoại lúc này. Bạn thử lại nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // ELSA-style Ephemeral Real-Audio Pronunciation Scoring (Zero Audio Persistence)
  const ALLOWED_AUDIO_MIME_TYPES = new Set([
    'audio/webm',
    'audio/mp4',
    'audio/ogg',
    'audio/wav',
    'audio/mpeg',
  ]);
  const MAX_AUDIO_BYTES = 2_500_000;

  app.post('/api/analyze-pronunciation-audio', async (req, res) => {
    const targetText =
      typeof req.body?.targetText === 'string' ? req.body.targetText.trim().slice(0, 320) : '';
    const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
    const baseMime = rawMime.split(';')[0].trim().toLowerCase();
    const rawBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const accent = req.body?.accent === 'UK' ? 'UK' : 'US';

    if (targetText.length < 2) {
      res.status(400).json({
        code: 'BAD_INPUT',
        message: 'Vui lòng nhập hoặc chọn câu tiếng Anh mẫu trước khi thu âm.',
      });
      return;
    }

    if (!ALLOWED_AUDIO_MIME_TYPES.has(baseMime)) {
      res.status(400).json({
        code: 'UNSUPPORTED_AUDIO',
        message: 'Định dạng âm thanh trình duyệt chưa được hỗ trợ để chấm điểm.',
      });
      return;
    }

    const cleanBase64 = rawBase64.replace(/^data:audio\/[a-z0-9.+-]+(?:;[^,]+)*;base64,/i, '');
    if (!cleanBase64) {
      res.status(400).json({
        code: 'EMPTY_AUDIO',
        message: 'Chưa nhận được dữ liệu âm thanh. Bạn hãy giữ mic và nói rõ ràng nhé.',
      });
      return;
    }

    const decodedBytes = Buffer.from(cleanBase64, 'base64').byteLength;
    if (decodedBytes < 200 || decodedBytes > MAX_AUDIO_BYTES) {
      res.status(400).json({
        code: 'INVALID_AUDIO_SIZE',
        message:
          decodedBytes < 200
            ? 'Đoạn ghi âm quá ngắn. Hãy nói trọn vẹn câu trong khoảng 2–15 giây.'
            : 'Đoạn ghi âm vượt quá giới hạn 2.5MB. Hãy thu câu ngắn gọn hơn.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  data: cleanBase64,
                  mimeType: baseMime,
                },
              },
              {
                text: `Listen carefully to the learner's English audio recording and evaluate it against the target sentence (${accent} English accent):
Target sentence: "${targetText}"

Score objectively from 0 to 100 like an ELSA Speak pronunciation coach for Vietnamese learners:
- If the audio is silent, noise-only, or completely unrelated, return low scores (0-25) and mark missing words as "missing".
- overallScore, clarityScore, intonationScore, endingSoundsScore: integers 0-100.
- heardTranscript: exact words you actually heard spoken in the recording.
- summaryVi: 1-2 encouraging yet honest sentences in Vietnamese evaluating clarity, rhythm, and accent.
- focusTipVi: 1 specific mouth/tongue tip in Vietnamese (prioritize ending sounds -s/-ed/-t/-d, word stress, or vowel length like /iː/ vs /ɪ/, /æ/ vs /e/).
- words: evaluate EVERY word in the target sentence in order, giving:
  - word: exact target word
  - ipa: standard ${accent} IPA in slashes
  - status: "good" | "needs_work" | "missing"
  - tipVi: very short Vietnamese note (e.g. "Rõ âm cuối /t/", "Cần bật hơi /p/ nhẹ hơn", or "Bị nuốt âm").`,
              },
            ],
          },
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are an acoustic English pronunciation examiner for Vietnamese speakers. Analyze the raw audio accurately without storing it and respond strictly in JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallScore: { type: Type.INTEGER },
                clarityScore: { type: Type.INTEGER },
                intonationScore: { type: Type.INTEGER },
                endingSoundsScore: { type: Type.INTEGER },
                heardTranscript: { type: Type.STRING },
                summaryVi: { type: Type.STRING },
                focusTipVi: { type: Type.STRING },
                words: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      ipa: { type: Type.STRING },
                      status: { type: Type.STRING },
                      tipVi: { type: Type.STRING },
                    },
                    required: ['word', 'ipa', 'status', 'tipVi'],
                  },
                },
              },
              required: [
                'overallScore',
                'clarityScore',
                'intonationScore',
                'endingSoundsScore',
                'heardTranscript',
                'summaryVi',
                'focusTipVi',
                'words',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        overallScore?: number;
        clarityScore?: number;
        intonationScore?: number;
        endingSoundsScore?: number;
        heardTranscript?: string;
        summaryVi?: string;
        focusTipVi?: string;
        words?: Array<{
          word?: string;
          ipa?: string;
          status?: string;
          tipVi?: string;
        }>;
      }>(response.text);

      const clampScore = (v: unknown, fallback: number) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(0, Math.min(100, Math.round(n)));
      };

      const words = Array.isArray(parsed.words)
        ? parsed.words
            .filter((w) => typeof w.word === 'string' && w.word.trim())
            .slice(0, 40)
            .map((w) => {
              const rawStatus = String(w.status || '').toLowerCase();
              const status: 'good' | 'needs_work' | 'missing' =
                rawStatus === 'good' || rawStatus === 'missing' ? rawStatus : 'needs_work';
              return {
                word: String(w.word || '').trim(),
                ipa: String(w.ipa || '').trim(),
                status,
                tipVi: String(w.tipVi || '').trim(),
              };
            })
        : [];

      res.json({
        overallScore: clampScore(parsed.overallScore, 70),
        clarityScore: clampScore(parsed.clarityScore, 70),
        intonationScore: clampScore(parsed.intonationScore, 68),
        endingSoundsScore: clampScore(parsed.endingSoundsScore, 65),
        heardTranscript: String(parsed.heardTranscript || '').trim(),
        summaryVi: String(parsed.summaryVi || 'Đã hoàn tất phân tích âm thanh phát âm của bạn.').trim(),
        focusTipVi: String(
          parsed.focusTipVi || 'Chú ý bật rõ phụ âm cuối (-s, -ed, -t, -d) và giữ trọng âm từ chính.',
        ).trim(),
        words,
      });
    } catch (error) {
      console.error('/api/analyze-pronunciation-audio error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Chưa chấm được file ghi âm lúc này. Bạn thử thu lại ngắn gọn hơn nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // AI Writing Prompt Generator (Office Email, IELTS Task 1/2, Job Interview)
  const VALID_WRITING_GENRES = new Set(['office-email', 'ielts-task2', 'ielts-task1', 'interview']);

  app.post('/api/generate-writing-prompt', async (req, res) => {
    const rawGenre = typeof req.body?.genre === 'string' ? req.body.genre.trim() : 'office-email';
    const genre = VALID_WRITING_GENRES.has(rawGenre) ? rawGenre : 'office-email';

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Generate 1 fresh, practical English writing prompt for genre "${genre}" tailored for a Vietnamese learner preparing for Workplace English & IELTS:
- titleVi: concise Vietnamese title (max 80 chars)
- promptEn: clear English writing task/scenario (max 320 chars)
- targetWordsMin: realistic minimum word count (e.g. 60 for email/interview, 120 for IELTS Task 1, 160 for IELTS Task 2)
- targetWordsMax: realistic recommended maximum word count
- keyHintsVi: 3 short Vietnamese tips/structures to score high on this prompt.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are an experienced IELTS & Business English curriculum designer for Vietnamese professionals. Return strict JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                titleVi: { type: Type.STRING },
                promptEn: { type: Type.STRING },
                targetWordsMin: { type: Type.INTEGER },
                targetWordsMax: { type: Type.INTEGER },
                keyHintsVi: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['titleVi', 'promptEn', 'targetWordsMin', 'targetWordsMax', 'keyHintsVi'],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        titleVi?: string;
        promptEn?: string;
        targetWordsMin?: number;
        targetWordsMax?: number;
        keyHintsVi?: string[];
      }>(response.text);

      const minW = Math.max(40, Math.min(250, Math.round(Number(parsed.targetWordsMin) || 80)));
      const maxW = Math.max(minW + 30, Math.min(400, Math.round(Number(parsed.targetWordsMax) || 180)));

      res.json({
        titleVi: String(parsed.titleVi || 'Đề luyện viết mới').trim(),
        promptEn: String(parsed.promptEn || '').trim(),
        targetWordsMin: minW,
        targetWordsMax: maxW,
        keyHintsVi: Array.isArray(parsed.keyHintsVi)
          ? parsed.keyHintsVi.filter((h): h is string => typeof h === 'string' && Boolean(h.trim())).slice(0, 3)
          : [],
      });
    } catch (error) {
      console.error('/api/generate-writing-prompt error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Chưa tạo được đề mới lúc này. Bạn có thể chọn đề gợi ý có sẵn nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // AI Paragraph, Office Email & IELTS Writing Grader
  app.post('/api/grade-essay', async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim().slice(0, 3500) : '';
    const rawGenre = typeof req.body?.genre === 'string' ? req.body.genre.trim() : 'office-email';
    const genre = VALID_WRITING_GENRES.has(rawGenre) ? rawGenre : 'office-email';
    const promptEn =
      typeof req.body?.promptEn === 'string' ? req.body.promptEn.trim().slice(0, 500) : '';

    const wordCount = text.split(/\s+/).filter(Boolean).length;
    if (text.length < 20 || wordCount < 6) {
      res.status(400).json({
        code: 'BAD_INPUT',
        message: 'Hãy viết ít nhất 6 từ (một đoạn ngắn) để AI có đủ ngữ cảnh chấm điểm chuẩn xác.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Grade this Vietnamese learner's English writing (${genre}):
${promptEn ? `Prompt: "${promptEn}"\n` : ''}Learner submission (${wordCount} words):
"""
${text}
"""

Provide an accurate, constructive IELTS/Workplace writing evaluation JSON:
- bandScore: realistic IELTS band estimate from 4.0 to 9.0 in 0.5 increments (e.g. 5.5, 6.0, 6.5, 7.0)
- cefrEstimate: "A1" | "A2" | "B1" | "B2"
- scores: { grammar, vocabulary, coherence, taskResponse } each integer 0-100
- correctedText: faithful grammatically fixed version of the learner's text
- band75Upgrade: elevated Band 7.5+ / natural native-professional rewrite preserving the same message
- overallFeedbackVi: concise 2-3 sentence Vietnamese summary highlighting strongest point and top 1-2 priorities to raise the score
- issues: up to 5 specific fixes { original, correction, reasonVi }
- upgradedPhrases: up to 4 high-value phrases/collocations used in band75Upgrade with { phrase, ipa, meaningVi, exampleEn } suitable for flashcard review.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are a certified IELTS Writing & Business Communication examiner for Vietnamese learners. Give honest, calibrated scores and strict JSON output.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                bandScore: { type: Type.NUMBER },
                cefrEstimate: { type: Type.STRING },
                scores: {
                  type: Type.OBJECT,
                  properties: {
                    grammar: { type: Type.INTEGER },
                    vocabulary: { type: Type.INTEGER },
                    coherence: { type: Type.INTEGER },
                    taskResponse: { type: Type.INTEGER },
                  },
                  required: ['grammar', 'vocabulary', 'coherence', 'taskResponse'],
                },
                correctedText: { type: Type.STRING },
                band75Upgrade: { type: Type.STRING },
                overallFeedbackVi: { type: Type.STRING },
                issues: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      original: { type: Type.STRING },
                      correction: { type: Type.STRING },
                      reasonVi: { type: Type.STRING },
                    },
                    required: ['original', 'correction', 'reasonVi'],
                  },
                },
                upgradedPhrases: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      phrase: { type: Type.STRING },
                      ipa: { type: Type.STRING },
                      meaningVi: { type: Type.STRING },
                      exampleEn: { type: Type.STRING },
                    },
                    required: ['phrase', 'ipa', 'meaningVi', 'exampleEn'],
                  },
                },
              },
              required: [
                'bandScore',
                'cefrEstimate',
                'scores',
                'correctedText',
                'band75Upgrade',
                'overallFeedbackVi',
                'issues',
                'upgradedPhrases',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        bandScore?: number;
        cefrEstimate?: string;
        scores?: {
          grammar?: number;
          vocabulary?: number;
          coherence?: number;
          taskResponse?: number;
        };
        correctedText?: string;
        band75Upgrade?: string;
        overallFeedbackVi?: string;
        issues?: Array<{ original?: string; correction?: string; reasonVi?: string }>;
        upgradedPhrases?: Array<{
          phrase?: string;
          ipa?: string;
          meaningVi?: string;
          exampleEn?: string;
        }>;
      }>(response.text);

      const rawBand = Number(parsed.bandScore);
      const bandScore = Number.isFinite(rawBand)
        ? Math.max(4, Math.min(9, Math.round(rawBand * 2) / 2))
        : 6.0;
      const rawCefr = String(parsed.cefrEstimate || 'B1').toUpperCase();
      const cefrEstimate =
        rawCefr === 'A1' || rawCefr === 'A2' || rawCefr === 'B2' ? rawCefr : 'B1';
      const clamp100 = (v: unknown) => Math.max(20, Math.min(100, Math.round(Number(v) || 70)));

      res.json({
        bandScore,
        cefrEstimate,
        scores: {
          grammar: clamp100(parsed.scores?.grammar),
          vocabulary: clamp100(parsed.scores?.vocabulary),
          coherence: clamp100(parsed.scores?.coherence),
          taskResponse: clamp100(parsed.scores?.taskResponse),
        },
        correctedText: String(parsed.correctedText || text).trim(),
        band75Upgrade: String(parsed.band75Upgrade || parsed.correctedText || text).trim(),
        overallFeedbackVi: String(parsed.overallFeedbackVi || '').trim(),
        issues: Array.isArray(parsed.issues)
          ? parsed.issues
              .filter((i) => typeof i.original === 'string' && typeof i.correction === 'string')
              .slice(0, 5)
              .map((i) => ({
                original: String(i.original || '').trim(),
                correction: String(i.correction || '').trim(),
                reasonVi: String(i.reasonVi || '').trim(),
              }))
          : [],
        upgradedPhrases: Array.isArray(parsed.upgradedPhrases)
          ? parsed.upgradedPhrases
              .filter((p) => typeof p.phrase === 'string' && p.phrase.trim())
              .slice(0, 4)
              .map((p) => ({
                phrase: String(p.phrase || '').trim(),
                ipa: String(p.ipa || '').trim(),
                meaningVi: String(p.meaningVi || '').trim(),
                exampleEn: String(p.exampleEn || '').trim(),
              }))
          : [],
      });
    } catch (error) {
      console.error('/api/grade-essay error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'AI đang bận chấm bài viết. Bạn thử lại sau ít giây nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Timed Mock Exam AI Question Generator (Office/TOEIC, IELTS Academic, Mixed CEFR)
  const VALID_EXAM_TRACKS = new Set(['office-toeic', 'ielts-academic', 'mixed-cefr']);

  app.post('/api/generate-mock-exam', async (req, res) => {
    const rawTrack = typeof req.body?.track === 'string' ? req.body.track.trim() : 'mixed-cefr';
    const track = VALID_EXAM_TRACKS.has(rawTrack) ? rawTrack : 'mixed-cefr';
    const rawCount = Number(req.body?.count);
    const count = Number.isFinite(rawCount) ? Math.max(6, Math.min(9, Math.round(rawCount))) : 6;

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Create a balanced ${count}-question English mock exam for track "${track}" tailored to Vietnamese learners:
- Include a mix of skills: "listening" (2 questions), "grammar" (2+ questions), and "reading" (2 questions).
- For "listening": write a natural spoken dialogue/announcement in passageOrScriptEn (2-3 sentences, max 420 chars) so TTS can read it aloud, and ask a comprehension question in questionEn WITHOUT spoiling the script.
- For "grammar": set passageOrScriptEn to "" (or brief workplace context) and put a realistic cloze/error sentence in questionEn.
- For "reading": put a concise 3-4 sentence email/excerpt/abstract in passageOrScriptEn (max 650 chars) and ask an inference/detail question in questionEn.
- Each question MUST have:
  - skill: "listening" | "grammar" | "reading"
  - promptVi: short Vietnamese task line (max 140 chars)
  - passageOrScriptEn: English audio script or reading passage (empty string for grammar)
  - questionEn: English question/sentence
  - options: array of EXACTLY 4 concise English answer choices
  - correctIndex: integer 0-3
  - explanationVi: clear 1-2 sentence Vietnamese explanation covering why the right option works and the trap in distractors.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are a senior TOEIC, IELTS, and CEFR assessment author for Vietnamese learners. Produce original, unambiguous questions in strict JSON.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      skill: { type: Type.STRING },
                      promptVi: { type: Type.STRING },
                      passageOrScriptEn: { type: Type.STRING },
                      questionEn: { type: Type.STRING },
                      options: { type: Type.ARRAY, items: { type: Type.STRING } },
                      correctIndex: { type: Type.INTEGER },
                      explanationVi: { type: Type.STRING },
                    },
                    required: [
                      'skill',
                      'promptVi',
                      'passageOrScriptEn',
                      'questionEn',
                      'options',
                      'correctIndex',
                      'explanationVi',
                    ],
                  },
                },
              },
              required: ['questions'],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        questions?: Array<{
          skill?: string;
          promptVi?: string;
          passageOrScriptEn?: string;
          questionEn?: string;
          options?: string[];
          correctIndex?: number;
          explanationVi?: string;
        }>;
      }>(response.text);

      const questions = Array.isArray(parsed.questions)
        ? parsed.questions
            .filter(
              (q) =>
                typeof q.questionEn === 'string' &&
                q.questionEn.trim().length > 0 &&
                Array.isArray(q.options) &&
                q.options.length >= 2,
            )
            .slice(0, count)
            .map((q, idx) => {
              const rawSkill = String(q.skill || 'grammar').toLowerCase();
              const skill: 'listening' | 'grammar' | 'reading' =
                rawSkill === 'listening' || rawSkill === 'reading' ? rawSkill : 'grammar';
              const opts = (q.options || [])
                .map((o) => String(o || '').trim().slice(0, 175))
                .filter(Boolean)
                .slice(0, 4);
              while (opts.length < 4) {
                opts.push(`Option ${opts.length + 1}`);
              }
              const correctIndex = Math.max(0, Math.min(3, Math.round(Number(q.correctIndex) || 0)));
              return {
                id: `ai-${track}-${Date.now()}-${idx}`,
                skill,
                track,
                promptVi: String(q.promptVi || 'Chọn đáp án đúng nhất:').trim().slice(0, 175),
                passageOrScriptEn: String(q.passageOrScriptEn || '').trim().slice(0, 880),
                questionEn: String(q.questionEn || '').trim().slice(0, 350),
                options: [opts[0], opts[1], opts[2], opts[3]] as [string, string, string, string],
                correctIndex,
                explanationVi: String(q.explanationVi || '').trim().slice(0, 480),
              };
            })
        : [];

      if (questions.length === 0) {
        res.status(503).json({
          code: 'AI_UNAVAILABLE',
          message: 'AI chưa tạo được đề thi thử mới. Bạn có thể thi ngay bộ đề chuẩn có sẵn!',
        });
        return;
      }

      res.json({ questions });
    } catch (error) {
      console.error('/api/generate-mock-exam error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Chưa tạo được đề thi AI lúc này. Bạn thử dùng bộ đề chuẩn có sẵn nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  // Multi-Functional LinguaDex AI Dossier Enrichment (word family, real-life scenarios, confusables, fact)
  const dexDossierCache = new Map<string, { data: Record<string, unknown>; expiresAt: number }>();

  app.post('/api/dex-enrich', async (req, res) => {
    const word = typeof req.body?.word === 'string' ? req.body.word.trim().slice(0, 100) : '';
    const meaningVi =
      typeof req.body?.meaningVi === 'string' ? req.body.meaningVi.trim().slice(0, 180) : '';
    const contextSentence =
      typeof req.body?.contextSentence === 'string'
        ? req.body.contextSentence.trim().slice(0, 260)
        : '';

    if (!word) {
      res.status(400).json({ code: 'BAD_INPUT', message: 'Thiếu từ cần phân tích Dex.' });
      return;
    }

    const cacheKey = word.toLowerCase();
    const cached = dexDossierCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await generateWithResilience(
        ai,
        ['gemini-3.5-flash-lite', 'gemini-helium'],
        (model) => ({
          model,
          contents: `Create a practical, multi-functional LinguaDex dossier for a Vietnamese learner of English about "${word}"${
            meaningVi ? ` (meaning: "${meaningVi}")` : ''
          }${contextSentence ? ` from context: "${contextSentence}"` : ''}.
Return strict JSON:
1. phonetic: standard IPA (e.g. "/kʌp/").
2. partOfSpeech: short Vietnamese part of speech (e.g. "danh từ", "động từ", "cụm từ").
3. usageGuideVi: 1-2 crisp sentences in Vietnamese explaining register (formal/casual), grammar pattern, or preposition tips.
4. funFactVi: 1 memorable cultural, everyday life, or word-origin insight in Vietnamese (max 25 words).
5. wordFamily: array of 3-4 related "evolution" words/derivatives/compound objects around "${word}" (each with { word, ipa, partOfSpeech, meaningVi, relationVi }).
6. realLifeSituations: array of 3 practical daily scenarios (each with { situationVi, sentenceEn, sentenceVi }).
7. confusables: array of 1-2 similar or easily confused English words (each with { word, ipa, differenceVi }).
8. collocations: array of up to 4 natural everyday collocations with "${word}".
9. synonyms: array of up to 4 useful synonyms or close expressions.`,
          config: {
            ...(model === 'gemini-helium'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are LinguaDex Field Intelligence for Vietnamese English learners. Be accurate, practical, natural, and concise. Always match the JSON schema strictly.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                phonetic: { type: Type.STRING },
                partOfSpeech: { type: Type.STRING },
                usageGuideVi: { type: Type.STRING },
                funFactVi: { type: Type.STRING },
                wordFamily: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      ipa: { type: Type.STRING },
                      partOfSpeech: { type: Type.STRING },
                      meaningVi: { type: Type.STRING },
                      relationVi: { type: Type.STRING },
                    },
                    required: ['word', 'ipa', 'partOfSpeech', 'meaningVi', 'relationVi'],
                  },
                },
                realLifeSituations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      situationVi: { type: Type.STRING },
                      sentenceEn: { type: Type.STRING },
                      sentenceVi: { type: Type.STRING },
                    },
                    required: ['situationVi', 'sentenceEn', 'sentenceVi'],
                  },
                },
                confusables: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      ipa: { type: Type.STRING },
                      differenceVi: { type: Type.STRING },
                    },
                    required: ['word', 'ipa', 'differenceVi'],
                  },
                },
                collocations: { type: Type.ARRAY, items: { type: Type.STRING } },
                synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                'phonetic',
                'partOfSpeech',
                'usageGuideVi',
                'funFactVi',
                'wordFamily',
                'realLifeSituations',
                'confusables',
                'collocations',
                'synonyms',
              ],
            },
          },
        }),
      );

      const parsed = parseJsonClean<{
        phonetic?: string;
        partOfSpeech?: string;
        usageGuideVi?: string;
        funFactVi?: string;
        wordFamily?: Array<{
          word?: string;
          ipa?: string;
          partOfSpeech?: string;
          meaningVi?: string;
          relationVi?: string;
        }>;
        realLifeSituations?: Array<{
          situationVi?: string;
          sentenceEn?: string;
          sentenceVi?: string;
        }>;
        confusables?: Array<{
          word?: string;
          ipa?: string;
          differenceVi?: string;
        }>;
        collocations?: string[];
        synonyms?: string[];
      }>(response.text);

      const payload = {
        word,
        phonetic: String(parsed.phonetic || '').trim(),
        partOfSpeech: String(parsed.partOfSpeech || '').trim(),
        usageGuideVi: String(parsed.usageGuideVi || '').trim(),
        funFactVi: String(parsed.funFactVi || '').trim(),
        wordFamily: Array.isArray(parsed.wordFamily)
          ? parsed.wordFamily
              .filter((item) => item && typeof item.word === 'string' && item.word.trim())
              .slice(0, 4)
              .map((item) => ({
                word: String(item.word || '').trim(),
                ipa: String(item.ipa || '').trim(),
                partOfSpeech: String(item.partOfSpeech || '').trim(),
                meaningVi: String(item.meaningVi || '').trim(),
                relationVi: String(item.relationVi || '').trim(),
              }))
          : [],
        realLifeSituations: Array.isArray(parsed.realLifeSituations)
          ? parsed.realLifeSituations
              .filter((item) => item && typeof item.sentenceEn === 'string' && item.sentenceEn.trim())
              .slice(0, 3)
              .map((item) => ({
                situationVi: String(item.situationVi || '').trim(),
                sentenceEn: String(item.sentenceEn || '').trim(),
                sentenceVi: String(item.sentenceVi || '').trim(),
              }))
          : [],
        confusables: Array.isArray(parsed.confusables)
          ? parsed.confusables
              .filter((item) => item && typeof item.word === 'string' && item.word.trim())
              .slice(0, 2)
              .map((item) => ({
                word: String(item.word || '').trim(),
                ipa: String(item.ipa || '').trim(),
                differenceVi: String(item.differenceVi || '').trim(),
              }))
          : [],
        collocations: Array.isArray(parsed.collocations)
          ? parsed.collocations.filter((c): c is string => typeof c === 'string' && c.trim().length > 0).slice(0, 4)
          : [],
        synonyms: Array.isArray(parsed.synonyms)
          ? parsed.synonyms.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 4)
          : [],
        updatedAt: new Date().toISOString(),
      };

      if (dexDossierCache.size >= 250) {
        const oldestKey = dexDossierCache.keys().next().value;
        if (oldestKey) dexDossierCache.delete(oldestKey);
      }
      dexDossierCache.set(cacheKey, {
        data: payload,
        expiresAt: Date.now() + 6 * 60 * 60 * 1000,
      });

      res.json(payload);
    } catch (error) {
      console.error('/api/dex-enrich error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Chưa phân tích được hồ sơ Dex lúc này. Thử lại sau ít giây nhé.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  const cartoonSvgCache = new Map<string, string>();
  const cartoonRateMap = new Map<string, { count: number; resetAt: number }>();

  app.post('/api/cartoon-svg', async (req, res) => {
    const rawWord = typeof req.body?.word === 'string' ? req.body.word.trim().slice(0, 64) : '';
    const rawMeaning =
      typeof req.body?.meaningVi === 'string' ? req.body.meaningVi.trim().slice(0, 120) : '';
    const force = req.body?.force === true;

    if (!rawWord || !/[a-zA-Z0-9\p{L}]/u.test(rawWord)) {
      res.status(400).json({ code: 'BAD_WORD', message: 'Thiếu từ vựng để vẽ tranh hoạt hình.' });
      return;
    }

    const cacheKey = normalizeCartoonCacheKey(rawWord);
    if (!force && cartoonSvgCache.has(cacheKey)) {
      res.json({ svg: cartoonSvgCache.get(cacheKey), cached: true });
      return;
    }

    const clientKey = getClientKey(req);
    const now = Date.now();
    const rate = cartoonRateMap.get(clientKey);
    if (!rate || now >= rate.resetAt) {
      if (cartoonRateMap.size >= 2000) {
        const firstKey = cartoonRateMap.keys().next().value;
        if (firstKey !== undefined) cartoonRateMap.delete(firstKey);
      }
      cartoonRateMap.set(clientKey, { count: 1, resetAt: now + 60_000 });
    } else if (rate.count >= 30) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Bạn đang tạo tranh hơi nhanh, thử lại sau ít giây nhé.',
      });
      return;
    } else {
      rate.count += 1;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        code: 'AI_KEY_MISSING',
        message: 'Chưa cấu hình khóa Gemini API trong Settings > Secrets.',
      });
      return;
    }

    try {
      const prompt = [
        `Draw a cute, vibrant, sticker-style cartoon vector illustration of the everyday object "${rawWord}"${rawMeaning ? ` (Vietnamese meaning: "${rawMeaning}")` : ''}.`,
        'Output ONLY a single valid SVG element with viewBox="0 0 240 240" and NO markdown fences, NO explanation.',
        'Style rules:',
        '- Thick dark ink outlines (stroke="#0F172A", stroke-width="6" to "7", stroke-linejoin="round", stroke-linecap="round").',
        '- Bright playful flat colors, glossy white highlight shapes, rosy cheeks, and two big expressive kawaii eyes + cute smile on the main body of the object.',
        '- Centered prominently, filling roughly 70% of the 240x240 canvas (no background rectangle — transparent outer canvas).',
        '- Rich silhouette with 8 to 22 clean geometric primitives (<path>, <rect>, <circle>, <ellipse>, <polygon>, <line>).',
        '- STRICTLY NO <text>, <image>, <script>, <style>, <foreignObject>, <use>, event handlers, or external URLs.',
      ].join('\n');

      const models = ['gemini-helium', 'gemini-3.5-flash-lite'];
      let sanitized: string | null = null;
      let lastError: unknown;

      for (const model of models) {
        try {
          const interaction = await ai.interactions.create({
            model,
            input: prompt,
            system_instruction:
              'You are a talented children-book and Duolingo-style vector illustrator. Return only a clean, expressive SVG illustration with viewBox="0 0 240 240". Never return text or markdown.',
            store: false,
            ...(model === 'gemini-helium'
              ? { generation_config: { thinking_level: 'low' as const } }
              : {}),
          });
          const candidate = sanitizeCartoonSvg(interaction.output_text ?? '');
          if (candidate) {
            sanitized = candidate;
            break;
          }
        } catch (err) {
          lastError = err;
        }
      }

      if (!sanitized) {
        if (lastError) {
          const classified = classifyGeminiError(
            lastError,
            'Chưa vẽ được tranh hoạt hình lúc này.',
          );
          res.status(classified.status).json({
            code: classified.code,
            message: classified.message,
          });
          return;
        }
        res.status(502).json({
          code: 'INVALID_SVG',
          message: 'Không tạo được tranh hoạt hình hợp lệ cho từ này.',
        });
        return;
      }

      if (cartoonSvgCache.size >= 300) {
        const oldestKey = cartoonSvgCache.keys().next().value;
        if (oldestKey !== undefined) cartoonSvgCache.delete(oldestKey);
      }
      cartoonSvgCache.set(cacheKey, sanitized);
      res.json({ svg: sanitized, cached: false });
    } catch (error) {
      console.error('/api/cartoon-svg error:', error instanceof Error ? error.message : error);
      const classified = classifyGeminiError(
        error,
        'Chưa vẽ được tranh hoạt hình lúc này.',
      );
      res.status(classified.status).json({
        code: classified.code,
        message: classified.message,
      });
    }
  });

  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Hualolend server listening on http://localhost:${PORT}`);
  });
}

void startServer();
