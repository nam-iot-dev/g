export type EnglishAccent = 'US' | 'UK';

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (code: 'NO_TTS_VOICE') => void;
}

const aiAudioCache = new Map<string, string>();
let activeHtmlAudio: HTMLAudioElement | null = null;
let backendTtsCooldownUntil = 0;

export function pickEnglishVoice(
  voices: SpeechSynthesisVoice[],
  accent: EnglishAccent = 'US',
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const preferredPrefix = accent === 'UK' ? 'en-gb' : 'en-us';
  const secondaryPrefix = accent === 'UK' ? 'en-us' : 'en-gb';

  // Prefer natural/neural/Google voices first within preferred accent
  const preferredPool = voices.filter((v) => v.lang.toLowerCase().startsWith(preferredPrefix));
  const preferredNatural = preferredPool.find((v) =>
    /natural|google|samantha|daniel|aria|jenny|libby/i.test(v.name),
  );
  if (preferredNatural) return preferredNatural;
  if (preferredPool[0]) return preferredPool[0];

  const secondary = voices.find((v) => v.lang.toLowerCase().startsWith(secondaryPrefix));
  if (secondary) return secondary;

  const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return anyEn ?? null;
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (activeHtmlAudio) {
    activeHtmlAudio.pause();
    activeHtmlAudio.currentTime = 0;
    activeHtmlAudio = null;
  }
}

async function playViaBackendTts(
  text: string,
  rate: number,
  callbacks: SpeakCallbacks,
): Promise<boolean> {
  const clean = text.trim().slice(0, 260);
  if (!clean) return false;
  const cacheKey = `${clean.toLowerCase()}::${rate < 0.85 ? 'slow' : 'normal'}`;

  try {
    let audioSrc = aiAudioCache.get(cacheKey);
    if (!audioSrc) {
      if (Date.now() < backendTtsCooldownUntil) {
        return false;
      }
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean,
          slow: rate < 0.85,
        }),
      });
      if (!res.ok) {
        backendTtsCooldownUntil = Date.now() + 5 * 60_000;
        return false;
      }
      const data = (await res.json()) as { audioBase64?: string | null; mimeType?: string };
      if (!data.audioBase64) {
        backendTtsCooldownUntil = Date.now() + 5 * 60_000;
        return false;
      }
      audioSrc = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      if (aiAudioCache.size > 120) {
        aiAudioCache.clear();
      }
      aiAudioCache.set(cacheKey, audioSrc);
    }

    stopSpeaking();
    const audio = new Audio(audioSrc);
    audio.playbackRate = Math.max(0.65, Math.min(1.3, rate));
    activeHtmlAudio = audio;
    audio.onplay = () => callbacks.onStart?.();
    audio.onended = () => {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      callbacks.onEnd?.();
    };
    audio.onerror = () => {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      callbacks.onEnd?.();
      callbacks.onError?.('NO_TTS_VOICE');
    };
    await audio.play();
    return true;
  } catch {
    return false;
  }
}

export function speakEnglishWord(
  text: string,
  rate: number,
  callbacks: SpeakCallbacks = {},
  accent: EnglishAccent = 'US',
): boolean {
  const clean = text.trim();
  if (!clean) return false;

  const canUseSynth =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  if (!canUseSynth) {
    void playViaBackendTts(clean, rate, callbacks).then((ok) => {
      if (!ok) callbacks.onError?.('NO_TTS_VOICE');
    });
    return true;
  }

  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  const voice = pickEnglishVoice(voices, accent);

  // If browser has populated voices with zero English voices (or headless Linux), use Gemini TTS API!
  if (voices.length > 0 && !voice) {
    void playViaBackendTts(clean, rate, callbacks).then((ok) => {
      if (!ok) callbacks.onError?.('NO_TTS_VOICE');
    });
    return true;
  }

  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = voice?.lang || (accent === 'UK' ? 'en-GB' : 'en-US');
  if (voice) {
    utterance.voice = voice;
  }
  utterance.rate = rate;

  utterance.onstart = () => {
    callbacks.onStart?.();
  };
  utterance.onend = () => {
    callbacks.onEnd?.();
  };
  utterance.onerror = () => {
    void playViaBackendTts(clean, rate, callbacks).then((ok) => {
      if (!ok) {
        callbacks.onEnd?.();
        callbacks.onError?.('NO_TTS_VOICE');
      }
    });
  };

  synth.speak(utterance);
  return true;
}

export async function speakEnglishWithAiVoice(
  text: string,
  rate: number,
  callbacks: SpeakCallbacks = {},
): Promise<boolean> {
  const ok = await playViaBackendTts(text, rate, callbacks);
  if (!ok) {
    return speakEnglishWord(text, rate, callbacks);
  }
  return true;
}

/**
 * Speaks an English sentence/phrase aloud and invokes `onWordIndex` as each word is spoken
 * so parallel subtitles highlight word-by-word in sync. Returns a cleanup/stop callback.
 */
export function speakWithSyncedSubtitles(
  text: string,
  rate: number,
  onWordIndex: (wordIndex: number) => void,
  callbacks: SpeakCallbacks = {},
  accent: EnglishAccent = 'US',
): () => void {
  const clean = text.trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (!clean || words.length === 0) {
    callbacks.onEnd?.();
    return () => undefined;
  }

  let stopped = false;
  let fallbackTimer: number | null = null;
  let boundarySeen = false;

  const wordStarts: number[] = [];
  let searchOffset = 0;
  for (const w of words) {
    const idx = clean.indexOf(w, searchOffset);
    wordStarts.push(idx >= 0 ? idx : searchOffset);
    searchOffset = (idx >= 0 ? idx : searchOffset) + w.length;
  }

  const clearTimer = () => {
    if (fallbackTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const cleanup = () => {
    stopped = true;
    clearTimer();
    stopSpeaking();
  };

  const startFallbackTicker = () => {
    clearTimer();
    let idx = 0;
    onWordIndex(0);
    const msPerWord = Math.max(220, Math.round(350 / Math.max(0.55, rate)));
    if (typeof window !== 'undefined') {
      fallbackTimer = window.setInterval(() => {
        if (stopped || boundarySeen) {
          clearTimer();
          return;
        }
        idx += 1;
        if (idx < words.length) {
          onWordIndex(idx);
        } else {
          clearTimer();
        }
      }, msPerWord);
    }
  };

  const canUseSynth =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  if (!canUseSynth) {
    startFallbackTicker();
    void playViaBackendTts(clean, rate, {
      onStart: callbacks.onStart,
      onEnd: () => {
        clearTimer();
        onWordIndex(-1);
        callbacks.onEnd?.();
      },
      onError: (code) => {
        clearTimer();
        onWordIndex(-1);
        callbacks.onError?.(code);
      },
    });
    return cleanup;
  }

  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  const voice = pickEnglishVoice(voices, accent);

  if (voices.length > 0 && !voice) {
    startFallbackTicker();
    void playViaBackendTts(clean, rate, {
      onStart: callbacks.onStart,
      onEnd: () => {
        clearTimer();
        onWordIndex(-1);
        callbacks.onEnd?.();
      },
      onError: (code) => {
        clearTimer();
        onWordIndex(-1);
        callbacks.onError?.(code);
      },
    });
    return cleanup;
  }

  stopSpeaking();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = voice?.lang || (accent === 'UK' ? 'en-GB' : 'en-US');
  if (voice) utterance.voice = voice;
  utterance.rate = rate;

  utterance.onstart = () => {
    if (stopped) return;
    callbacks.onStart?.();
    startFallbackTicker();
  };

  utterance.onboundary = (event) => {
    if (stopped || event.name !== 'word') return;
    boundarySeen = true;
    clearTimer();
    const charIdx = event.charIndex ?? 0;
    let matchedIdx = 0;
    for (let i = 0; i < wordStarts.length; i += 1) {
      if (wordStarts[i] <= charIdx + 1) matchedIdx = i;
    }
    onWordIndex(matchedIdx);
  };

  utterance.onend = () => {
    clearTimer();
    onWordIndex(-1);
    if (!stopped) callbacks.onEnd?.();
  };

  utterance.onerror = () => {
    clearTimer();
    void playViaBackendTts(clean, rate, {
      onStart: callbacks.onStart,
      onEnd: () => {
        onWordIndex(-1);
        if (!stopped) callbacks.onEnd?.();
      },
      onError: (code) => {
        onWordIndex(-1);
        if (!stopped) callbacks.onError?.(code);
      },
    });
  };

  synth.speak(utterance);
  return cleanup;
}
