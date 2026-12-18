import net from 'node:net';

export interface ExtractedArticleParagraph {
  en: string;
  vi: string;
}

export interface ExtractedWebArticle {
  titleEn: string;
  paragraphs: ExtractedArticleParagraph[];
  keyWords: string[];
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (!Number.isInteger(num) || num < 0 || num > 255) return null;
    value = (value << 8) | num;
  }
  return value >>> 0;
}

function isBlockedIpv4(ip: string): boolean {
  const num = ipv4ToInt(ip);
  if (num === null) return true;

  const first = (num >>> 24) & 0xff;
  const second = (num >>> 16) & 0xff;
  const third = (num >>> 8) & 0xff;

  if (first === 0) return true; // 0.0.0.0/8
  if (first === 10) return true; // 10.0.0.0/8
  if (first === 100 && second >= 64 && second <= 127) return true; // 100.64.0.0/10 CGNAT
  if (first === 127) return true; // 127.0.0.0/8 loopback
  if (first === 169 && second === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (first === 172 && second >= 16 && second <= 31) return true; // 172.16.0.0/12
  if (first === 192 && second === 0 && (third === 0 || third === 2)) return true; // 192.0.0.0/24, 192.0.2.0/24
  if (first === 192 && second === 168) return true; // 192.168.0.0/16
  if (first === 198 && (second === 18 || second === 19)) return true; // 198.18.0.0/15
  if (first >= 224) return true; // multicast & reserved
  return false;
}

export function isBlockedIpAddress(rawIp: string): boolean {
  if (typeof rawIp !== 'string') return true;
  const cleaned = rawIp.trim().replace(/^\[|\]$/g, '').split('%')[0].toLowerCase();
  if (!cleaned) return true;

  const ipType = net.isIP(cleaned);
  if (ipType === 4) {
    return isBlockedIpv4(cleaned);
  }
  if (ipType === 6) {
    if (cleaned === '::' || cleaned === '::1' || cleaned === '0:0:0:0:0:0:0:1' || cleaned === '0:0:0:0:0:0:0:0') {
      return true;
    }
    if (cleaned.startsWith('::ffff:')) {
      const mapped = cleaned.slice(7);
      if (net.isIP(mapped) === 4) {
        return isBlockedIpv4(mapped);
      }
      const hexPair = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(mapped);
      if (hexPair) {
        const hi = parseInt(hexPair[1], 16);
        const lo = parseInt(hexPair[2], 16);
        const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isBlockedIpv4(v4);
      }
      return true;
    }
    const firstHextet = cleaned.split(':')[0] || '0';
    const firstVal = parseInt(firstHextet, 16);
    if (!Number.isFinite(firstVal)) return true;
    if ((firstVal & 0xfe00) === 0xfc00) return true; // fc00::/7 Unique Local Address
    if ((firstVal & 0xffc0) === 0xfe80) return true; // fe80::/10 Link-Local
    if ((firstVal & 0xff00) === 0xff00) return true; // ff00::/8 Multicast
    return false;
  }

  return true;
}

export function validatePublicArticleUrl(rawUrl: unknown): URL | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 600) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }
  if (parsed.username || parsed.password) {
    return null;
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return null;
  }

  const hostIpType = net.isIP(host.replace(/^\[|\]$/g, ''));
  if (hostIpType !== 0 && isBlockedIpAddress(host)) {
    return null;
  }

  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '...')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 32 && code < 1114111
        ? String.fromCodePoint(code)
        : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 && code < 1114111
        ? String.fromCodePoint(code)
        : ' ';
    });
}

function stripTagsToPlainText(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]{0,300}>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function stripNoiseBlocks(html: string): string {
  let result = html;
  const noisyTags = ['script', 'style', 'noscript', 'svg', 'nav', 'footer', 'aside', 'form'];
  for (const tag of noisyTags) {
    const openRe = new RegExp(`<${tag}\\b[^>]*>`, 'gi');
    const closeTag = `</${tag}>`;
    let cleaned = '';
    let cursor = 0;
    while (cursor < result.length) {
      openRe.lastIndex = cursor;
      const match = openRe.exec(result);
      if (!match) {
        cleaned += result.slice(cursor);
        break;
      }
      cleaned += result.slice(cursor, match.index);
      const closeIdx = result.toLowerCase().indexOf(closeTag, openRe.lastIndex);
      if (closeIdx === -1) {
        cursor = result.length;
      } else {
        cursor = closeIdx + closeTag.length;
      }
    }
    result = cleaned;
  }
  return result;
}

export function extractReadableArticleFromHtml(
  html: string,
  sourceUrl: string,
): ExtractedWebArticle {
  const safeHtml = html.slice(0, 600_000);

  let titleEn = '';
  const ogTitleMatch =
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{2,220})["'][^>]*>/i.exec(safeHtml) ||
    /<meta[^>]+content=["']([^"']{2,220})["'][^>]+property=["']og:title["'][^>]*>/i.exec(safeHtml);
  if (ogTitleMatch?.[1]) {
    titleEn = stripTagsToPlainText(ogTitleMatch[1]).slice(0, 160);
  }
  if (!titleEn) {
    const titleMatch = /<title[^>]*>([\s\S]{1,300}?)<\/title>/i.exec(safeHtml);
    if (titleMatch?.[1]) {
      titleEn = stripTagsToPlainText(titleMatch[1]).slice(0, 160);
    }
  }
  if (!titleEn) {
    try {
      titleEn = new URL(sourceUrl).hostname.replace(/^www\./, '');
    } catch {
      titleEn = 'Web English Article';
    }
  }

  const cleaned = stripNoiseBlocks(safeHtml);
  const articleMatch = /<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(cleaned);
  const mainMatch = !articleMatch ? /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(cleaned) : null;
  const scope = articleMatch?.[1] && articleMatch[1].length > 300
    ? articleMatch[1]
    : mainMatch?.[1] && mainMatch[1].length > 300
      ? mainMatch[1]
      : cleaned;

  const paragraphs: ExtractedArticleParagraph[] = [];
  const seen = new Set<string>();
  const blockRegex = /<(p|blockquote|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let blockMatch: RegExpExecArray | null;

  while ((blockMatch = blockRegex.exec(scope)) !== null) {
    const plain = stripTagsToPlainText(blockMatch[2]);
    if (plain.length < 32 || plain.length > 520) continue;
    if (!/[a-zA-Z]{3,}/.test(plain)) continue;
    const lowered = plain.toLowerCase();
    if (
      lowered.includes('cookie policy') ||
      lowered.includes('all rights reserved') ||
      lowered.includes('subscribe now') ||
      lowered.includes('sign in to continue')
    ) {
      continue;
    }
    if (seen.has(lowered)) continue;
    seen.add(lowered);
    paragraphs.push({ en: plain.slice(0, 380), vi: '' });
    if (paragraphs.length >= 16) break;
  }

  const wordCounts = new Map<string, number>();
  const stopWords = new Set([
    'about', 'after', 'again', 'against', 'could', 'every', 'first', 'found', 'great', 'their',
    'there', 'these', 'thing', 'think', 'those', 'through', 'under', 'using', 'where', 'which',
    'while', 'would', 'people', 'other', 'years', 'because', 'before', 'between', 'should',
  ]);
  for (const p of paragraphs) {
    const tokens = p.en.toLowerCase().match(/[a-z]{5,18}/g) ?? [];
    for (const token of tokens) {
      if (stopWords.has(token)) continue;
      wordCounts.set(token, (wordCounts.get(token) ?? 0) + 1);
    }
  }
  const keyWords = Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word]) => word);

  return { titleEn, paragraphs, keyWords };
}
