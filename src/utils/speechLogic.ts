export type SpeechAccent = 'US' | 'UK';

export const BACKEND_TTS_COOLDOWN_MS = 15_000;

/**
 * Cleans arbitrary UI/AI/OCR text before handing it to speech synthesis so voices
 * never read IPA brackets, markdown punctuation, emojis, or stray symbols aloud.
 */
export function sanitizeSpeechText(raw: string, maxLen = 280): string {
  if (!raw) return '';
  let cleaned = raw
    // Strip URLs
    .replace(/https?:\/\/\S+/gi, ' ')
    // Strip IPA slash blocks like /ˈkɒf.i/
    .replace(/\/[^/\n]{1,40}\//g, (match) =>
      /[ˈˌːəɪʊɛæɑɔʌɜθðʃʒŋɡɾ]|^[a-z.'\s-]{2,}$/i.test(match.slice(1, -1)) ? ' ' : match,
    )
    // Strip markdown formatting characters and brackets used for cues like [Music]
    .replace(/\[(?:music|applause|laughter|silence|inaudible|cheering)[^\]]*\]/gi, ' ')
    .replace(/[*_`~#<>]+/g, ' ')
    // Replace decorative bullets/dashes/smart quotes with readable equivalents
    .replace(/[•·▪►▸◆●]/g, ', ')
    .replace(/[“”„‟]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, ', ')
    // Strip emojis & pictographs while preserving Latin/accented letters, digits & punctuation
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ' ')
    // Collapse whitespace and tidy spacing before punctuation
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/^[,\s.;:]+|[,\s]+$/g, '')
    .trim();

  if (cleaned.length > maxLen) {
    cleaned = cleaned.slice(0, maxLen).trim();
    const lastSpace = cleaned.lastIndexOf(' ');
    if (lastSpace > maxLen * 0.6) {
      cleaned = cleaned.slice(0, lastSpace).trim();
    }
  }
  return cleaned;
}

/**
 * Browser `SpeechSynthesisErrorEvent.error` values that represent expected cancellations
 * (e.g. user tapped another word or stopped playback) rather than missing voice hardware.
 */
export function isIgnoredSpeechError(errorCode?: string | null): boolean {
  if (!errorCode) return false;
  const code = errorCode.toLowerCase();
  return code === 'canceled' || code === 'cancelled' || code === 'interrupted';
}

/**
 * Detects browser autoplay restriction errors (common on iOS Safari before gesture unlock),
 * which should NOT be misreported as "device has no English voice".
 */
export function isAutoplayBlockedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = 'name' in err ? String((err as { name?: unknown }).name ?? '') : '';
  return name === 'NotAllowedError' || name === 'AbortError';
}
