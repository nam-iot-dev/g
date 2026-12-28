const MAX_SVG_LENGTH = 18_000;

const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'ellipse',
  'rect',
  'polygon',
  'polyline',
  'line',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
]);

const FORBIDDEN_CONTAINER_RE =
  /<(script|foreignObject|style|iframe|object|embed|image|use|animate|animateTransform|animateMotion|set|feImage|text|tspan|a)\b[^>]*>[\s\S]*?<\/\1>/gi;
const FORBIDDEN_SELF_CLOSING_RE =
  /<(script|foreignObject|style|iframe|object|embed|image|use|animate|animateTransform|animateMotion|set|feImage|text|tspan|a)\b[^>]*\/?>/gi;
const DRAWING_PRIMITIVE_RE = /<(path|circle|ellipse|rect|polygon|polyline|line)\b/gi;

/**
 * Normalizes a vocabulary word into a stable cache key.
 */
export function normalizeCartoonCacheKey(word: string): string {
  return word.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 64);
}

/**
 * Sanitizes an AI-generated cartoon SVG string so it contains only safe geometric
 * vector primitives and internal gradient/clip definitions, with no scripting or external loads.
 * Returns null if the input is unsafe or does not contain a usable illustration.
 */
export function sanitizeCartoonSvg(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  let trimmed = raw
    .trim()
    .replace(/^```(?:svg|xml|html)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const startIdx = trimmed.search(/<svg\b/i);
  const endIdx = trimmed.toLowerCase().lastIndexOf('</svg>');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return null;

  trimmed = trimmed.slice(startIdx, endIdx + 6);
  if (trimmed.length > MAX_SVG_LENGTH) return null;

  // Strip comments, XML processing instructions, and dangerous tags
  trimmed = trimmed
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(FORBIDDEN_CONTAINER_RE, '')
    .replace(FORBIDDEN_SELF_CLOSING_RE, '');

  // Strip unsafe attributes (event handlers, hrefs, external style urls, javascript/data urls)
  trimmed = trimmed
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(?:xlink:)?href\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+style\s*=\s*(?:"[^"]*url\(\s*['"]?(?!#)[^)]*\)[^"]*"|'[^']*url\(\s*['"]?(?!#)[^)]*\)[^']*')/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/url\(\s*['"]?\s*(?!#)[^)]*\)/gi, 'none');

  // Verify every tag belongs to our strict geometric allowlist
  const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9:-]*)\b[^>]*>/g;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(trimmed)) !== null) {
    const tagName = match[1].toLowerCase();
    if (!ALLOWED_TAGS.has(tagName)) {
      return null;
    }
  }

  // Require at least 2 drawing primitives so we never accept an empty/blank box
  const primitives = trimmed.match(DRAWING_PRIMITIVE_RE);
  if (!primitives || primitives.length < 2) return null;

  // Ensure the root <svg> has xmlns and a valid viewBox
  const openTagMatch = /^<svg\b([^>]*)>/i.exec(trimmed);
  if (!openTagMatch) return null;
  let attrs = openTagMatch[1];

  if (!/\bxmlns\s*=/i.test(attrs)) {
    attrs += ' xmlns="http://www.w3.org/2000/svg"';
  }
  const viewBoxMatch = /\bviewBox\s*=\s*["']([^"']+)["']/i.exec(attrs);
  const validViewBox =
    viewBoxMatch && /^\s*-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s+\d+(?:\.\d+)?\s*$/.test(viewBoxMatch[1]);
  if (!validViewBox) {
    attrs = attrs.replace(/\bviewBox\s*=\s*["'][^"']*["']/i, '');
    attrs += ' viewBox="0 0 240 240"';
  }

  // Remove fixed width/height so the vector scales crisply inside responsive containers
  attrs = attrs
    .replace(/\s+\bwidth\s*=\s*["'][^"']*["']/gi, '')
    .replace(/\s+\bheight\s*=\s*["'][^"']*["']/gi, '');

  const normalized = `<svg${attrs}>${trimmed.slice(openTagMatch[0].length)}`;
  return normalized.length <= MAX_SVG_LENGTH ? normalized : null;
}

/**
 * Encodes a sanitized SVG string into an image data URL safe for <img src="..." />.
 */
export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
