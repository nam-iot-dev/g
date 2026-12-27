import crypto from 'node:crypto';

export interface ExtensionTokenPayload {
  uid: string;
  iat: number;
}

export interface SanitizedExtensionCaptureInput {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  sourceUrl: string;
  sourceTitle: string;
  capturedAt: string;
  wordbookId?: string;
}

const VALID_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const TOKEN_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function isValidExtensionUid(uid: unknown): uid is string {
  return typeof uid === 'string' && VALID_UID_REGEX.test(uid.trim());
}

export function createExtensionSyncToken(uid: string, secret: string): string {
  if (!isValidExtensionUid(uid)) {
    throw new Error('INVALID_UID');
  }
  const payload: ExtensionTokenPayload = {
    uid: uid.trim(),
    iat: Date.now(),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyExtensionSyncToken(
  token: string | undefined | null,
  secret: string,
  nowMs: number = Date.now(),
): ExtensionTokenPayload | null {
  if (typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as Partial<ExtensionTokenPayload>;
    if (!isValidExtensionUid(parsed.uid) || typeof parsed.iat !== 'number') {
      return null;
    }
    if (!Number.isFinite(parsed.iat) || nowMs - parsed.iat > TOKEN_MAX_AGE_MS || parsed.iat > nowMs + 60_000) {
      return null;
    }
    return { uid: parsed.uid.trim(), iat: parsed.iat };
  } catch {
    return null;
  }
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeExtensionCapturePayload(
  raw: unknown,
): SanitizedExtensionCaptureInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;
  const word = clampString(body.word, 120);
  const meaningVi = clampString(body.meaningVi, 240);
  if (word.length < 1 || meaningVi.length < 1) {
    return null;
  }

  const nowIso = new Date().toISOString();
  const id = `ext-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const rawWordbookId =
    typeof body.wordbookId === 'string' ? body.wordbookId.trim() : '';
  const wordbookId = /^[a-zA-Z0-9_-]{1,64}$/.test(rawWordbookId) ? rawWordbookId : undefined;

  return {
    id,
    word,
    phonetic: clampString(body.phonetic, 120),
    partOfSpeech: clampString(body.partOfSpeech, 40),
    meaningVi,
    exampleEn: clampString(body.exampleEn, 320),
    exampleVi: clampString(body.exampleVi, 320),
    sourceUrl: sanitizeHttpUrl(body.sourceUrl),
    sourceTitle: clampString(body.sourceTitle, 140),
    capturedAt: nowIso,
    ...(wordbookId ? { wordbookId } : {}),
  };
}
