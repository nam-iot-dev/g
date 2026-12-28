import { useCallback, useEffect, useState } from 'react';
import {
  normalizeCartoonCacheKey,
  sanitizeCartoonSvg,
  svgToDataUrl,
} from './cartoonSvg';

const STORAGE_KEY = 'hualolend_cartoon_svg_v1';
const MAX_LOCAL_ENTRIES = 80;

const memoryCache = new Map<string, string>();
const failedKeys = new Set<string>();
const inFlightRequests = new Map<string, Promise<string | null>>();
let hydrated = false;

function hydrateFromStorage(): void {
  if (hydrated || typeof window === 'undefined') return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string') {
        const clean = sanitizeCartoonSvg(v);
        if (clean) {
          memoryCache.set(normalizeCartoonCacheKey(k), clean);
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistToStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Array.from(memoryCache.entries());
    const trimmed = entries.slice(Math.max(0, entries.length - MAX_LOCAL_ENTRIES));
    const obj: Record<string, string> = {};
    for (const [k, v] of trimmed) {
      obj[k] = v;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

export function getCachedCartoonSvg(word: string): string | null {
  hydrateFromStorage();
  const key = normalizeCartoonCacheKey(word);
  if (!key) return null;
  return memoryCache.get(key) ?? null;
}

export async function fetchCartoonSvg(
  word: string,
  meaningVi = '',
  options?: { force?: boolean },
): Promise<string | null> {
  hydrateFromStorage();
  const key = normalizeCartoonCacheKey(word);
  if (!key) return null;

  const force = options?.force === true;
  if (!force) {
    const cached = memoryCache.get(key);
    if (cached) return cached;
    if (failedKeys.has(key)) return null;
  } else {
    failedKeys.delete(key);
  }

  const existing = inFlightRequests.get(key);
  if (existing && !force) return existing;

  let req: Promise<string | null>;
  req = (async () => {
    try {
      const resp = await fetch('/api/cartoon-svg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: word.trim().slice(0, 64),
          meaningVi: meaningVi.trim().slice(0, 120),
          force,
        }),
      });
      if (!resp.ok) {
        if (resp.status >= 400 && resp.status < 500) {
          failedKeys.add(key);
        }
        return null;
      }
      const data = (await resp.json()) as { svg?: unknown };
      const clean = typeof data.svg === 'string' ? sanitizeCartoonSvg(data.svg) : null;
      if (!clean) {
        failedKeys.add(key);
        return null;
      }
      memoryCache.set(key, clean);
      failedKeys.delete(key);
      persistToStorage();
      return clean;
    } catch {
      return null;
    }
  })();

  inFlightRequests.set(key, req);
  void req.finally(() => {
    if (inFlightRequests.get(key) === req) {
      inFlightRequests.delete(key);
    }
  });
  return req;
}

export function prefetchCartoonSvg(word: string, meaningVi = ''): void {
  if (!word.trim()) return;
  void fetchCartoonSvg(word, meaningVi);
}

export function useCartoonIllustration(
  word: string,
  meaningVi: string,
  enabled: boolean,
): {
  dataUrl: string | null;
  loading: boolean;
  regenerate: () => void;
} {
  const key = normalizeCartoonCacheKey(word);
  const [svg, setSvg] = useState<string | null>(() =>
    enabled ? getCachedCartoonSvg(word) : null,
  );
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!enabled || !key) {
      setSvg(null);
      setLoading(false);
      return;
    }
    const cached = getCachedCartoonSvg(word);
    if (cached) {
      setSvg(cached);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setSvg(null);
    setLoading(true);
    void fetchCartoonSvg(word, meaningVi).then((result) => {
      if (cancelled) return;
      setSvg(result);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, key, word, meaningVi]);

  const regenerate = useCallback(() => {
    if (!key) return;
    setLoading(true);
    void fetchCartoonSvg(word, meaningVi, { force: true }).then((result) => {
      if (result) {
        setSvg(result);
      }
      setLoading(false);
    });
  }, [key, word, meaningVi]);

  return {
    dataUrl: svg ? svgToDataUrl(svg) : null,
    loading,
    regenerate,
  };
}
