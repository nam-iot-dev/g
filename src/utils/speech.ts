import {
  BACKEND_TTS_COOLDOWN_MS,
  isAutoplayBlockedError,
  isIgnoredSpeechError,
  sanitizeSpeechText,
  type SpeechAccent,
} from './speechLogic';

export type EnglishAccent = SpeechAccent;

export interface SpeakCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (code: 'NO_TTS_VOICE') => void;
}

const aiAudioCache = new Map<string, string>();
let activeHtmlAudio: HTMLAudioElement | null = null;
let backendTtsCooldownUntil = 0;
let activeSpeechId = 0;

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
  // Bump generation FIRST so any synchronous onerror('canceled') or pending /api/tts fetch is ignored
  activeSpeechId += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors on restricted browsers
    }
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onplay = null;
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore audio element stop errors
    }
    activeHtmlAudio = null;
  }
}

async function playViaBackendTts(
  text: string,
  rate: number,
  callbacks: SpeakCallbacks,
  speechId: number,
): Promise<'played' | 'aborted' | 'autoplay-blocked' | 'failed'> {
  const clean = sanitizeSpeechText(text, 260);
  if (!clean) return 'failed';
  if (speechId !== activeSpeechId) return 'aborted';

  const cacheKey = `${clean.toLowerCase()}::${rate < 0.85 ? 'slow' : 'normal'}`;
  let audioErrorFired = false;

  try {
    let audioSrc = aiAudioCache.get(cacheKey);
    if (!audioSrc) {
      if (Date.now() < backendTtsCooldownUntil) {
        return 'failed';
      }
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: clean,
          slow: rate < 0.85,
        }),
      });
      if (speechId !== activeSpeechId) return 'aborted';
      if (!res.ok) {
        backendTtsCooldownUntil = Date.now() + BACKEND_TTS_COOLDOWN_MS;
        return 'failed';
      }
      const data = (await res.json()) as { audioBase64?: string | null; mimeType?: string };
      if (speechId !== activeSpeechId) return 'aborted';
      if (!data.audioBase64) {
        backendTtsCooldownUntil = Date.now() + BACKEND_TTS_COOLDOWN_MS;
        return 'failed';
      }
      audioSrc = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      if (aiAudioCache.size > 120) {
        aiAudioCache.clear();
      }
      aiAudioCache.set(cacheKey, audioSrc);
    }

    if (speechId !== activeSpeechId) return 'aborted';

    // Stop any lingering browser audio without invalidating our own speechId
    if (activeHtmlAudio) {
      try {
        activeHtmlAudio.onplay = null;
        activeHtmlAudio.onended = null;
        activeHtmlAudio.onerror = null;
        activeHtmlAudio.pause();
        activeHtmlAudio.currentTime = 0;
      } catch {
        // Ignore cleanup errors
      }
      activeHtmlAudio = null;
    }

    const audio = new Audio(audioSrc);
    audio.playbackRate = Math.max(0.65, Math.min(1.3, rate));
    activeHtmlAudio = audio;
    audio.onplay = () => {
      if (speechId === activeSpeechId) callbacks.onStart?.();
    };
    audio.onended = () => {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      if (speechId === activeSpeechId) callbacks.onEnd?.();
    };
    audio.onerror = () => {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
      if (speechId !== activeSpeechId || audioErrorFired) return;
      audioErrorFired = true;
      callbacks.onEnd?.();
      callbacks.onError?.('NO_TTS_VOICE');
    };
    await audio.play();
    return speechId === activeSpeechId ? 'played' : 'aborted';
  } catch (err) {
    if (speechId !== activeSpeechId || audioErrorFired) return 'aborted';
    if (isAutoplayBlockedError(err)) {
      callbacks.onEnd?.();
      return 'autoplay-blocked';
    }
    return 'failed';
  }
}

export function speakEnglishWord(
  text: string,
  rate: number,
  callbacks: SpeakCallbacks = {},
  accent: EnglishAccent = 'US',
): boolean {
  const clean = sanitizeSpeechText(text, 260);
  if (!clean) return false;

  stopSpeaking();
  const speechId = activeSpeechId;

  const canUseSynth =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  if (!canUseSynth) {
    void playViaBackendTts(clean, rate, callbacks, speechId).then((status) => {
      if (status === 'failed' && speechId === activeSpeechId) {
        callbacks.onEnd?.();
        callbacks.onError?.('NO_TTS_VOICE');
      }
    });
    return true;
  }

  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  const voice = pickEnglishVoice(voices, accent);

  // If browser has populated voices with zero English voices (or headless Linux), use Gemini TTS API!
  if (voices.length > 0 && !voice) {
    void playViaBackendTts(clean, rate, callbacks, speechId).then((status) => {
      if (status === 'failed' && speechId === activeSpeechId) {
        callbacks.onEnd?.();
        callbacks.onError?.('NO_TTS_VOICE');
      }
    });
    return true;
  }

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = voice?.lang || (accent === 'UK' ? 'en-GB' : 'en-US');
  if (voice) {
    utterance.voice = voice;
  }
  utterance.rate = Math.max(0.55, Math.min(1.4, rate));

  utterance.onstart = () => {
    if (speechId === activeSpeechId) callbacks.onStart?.();
  };
  utterance.onend = () => {
    if (speechId === activeSpeechId) callbacks.onEnd?.();
  };
  utterance.onerror = (event) => {
    // Expected cancellations (switching words / stopping) must never overlap audio or toast errors
    if (speechId !== activeSpeechId || isIgnoredSpeechError(event?.error)) {
      return;
    }
    void playViaBackendTts(clean, rate, callbacks, speechId).then((status) => {
      if (status === 'failed' && speechId === activeSpeechId) {
        callbacks.onEnd?.();
        callbacks.onError?.('NO_TTS_VOICE');
      }
    });
  };

  try {
    synth.speak(utterance);
  } catch {
    void playViaBackendTts(clean, rate, callbacks, speechId).then((status) => {
      if (status === 'failed' && speechId === activeSpeechId) {
        callbacks.onEnd?.();
        callbacks.onError?.('NO_TTS_VOICE');
      }
    });
  }
  return true;
}

export async function speakEnglishWithAiVoice(
  text: string,
  rate: number,
  callbacks: SpeakCallbacks = {},
): Promise<boolean> {
  stopSpeaking();
  const speechId = activeSpeechId;
  const status = await playViaBackendTts(text, rate, callbacks, speechId);
  if (status === 'aborted' || status === 'played' || status === 'autoplay-blocked') {
    return status !== 'aborted';
  }
  return speakEnglishWord(text, rate, callbacks);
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
  const clean = sanitizeSpeechText(text, 280);
  const words = clean.split(/\s+/).filter(Boolean);
  if (!clean || words.length === 0) {
    callbacks.onEnd?.();
    return () => undefined;
  }

  stopSpeaking();
  const speechId = activeSpeechId;

  let stopped = false;
  let fallbackTimer: number | null = null;
  let boundarySeen = false;

  const isAlive = () => !stopped && speechId === activeSpeechId;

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
    if (speechId === activeSpeechId) {
      stopSpeaking();
    }
  };

  const startFallbackTicker = () => {
    clearTimer();
    let idx = 0;
    if (!isAlive()) return;
    onWordIndex(0);
    const msPerWord = Math.max(220, Math.round(350 / Math.max(0.55, rate)));
    if (typeof window !== 'undefined') {
      fallbackTimer = window.setInterval(() => {
        if (!isAlive() || boundarySeen) {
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

  const playBackendSynced = () => {
    startFallbackTicker();
    void playViaBackendTts(
      clean,
      rate,
      {
        onStart: () => {
          if (isAlive()) callbacks.onStart?.();
        },
        onEnd: () => {
          clearTimer();
          if (isAlive()) {
            onWordIndex(-1);
            callbacks.onEnd?.();
          }
        },
        onError: (code) => {
          clearTimer();
          if (isAlive()) {
            onWordIndex(-1);
            callbacks.onError?.(code);
          }
        },
      },
      speechId,
    ).then((status) => {
      if (status === 'failed' && isAlive()) {
        clearTimer();
        onWordIndex(-1);
        callbacks.onEnd?.();
        callbacks.onError?.('NO_TTS_VOICE');
      }
      if (status === 'autoplay-blocked' && isAlive()) {
        clearTimer();
        onWordIndex(-1);
      }
    });
  };

  const canUseSynth =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  if (!canUseSynth) {
    playBackendSynced();
    return cleanup;
  }

  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  const voice = pickEnglishVoice(voices, accent);

  if (voices.length > 0 && !voice) {
    playBackendSynced();
    return cleanup;
  }

  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = voice?.lang || (accent === 'UK' ? 'en-GB' : 'en-US');
  if (voice) utterance.voice = voice;
  utterance.rate = Math.max(0.55, Math.min(1.4, rate));

  utterance.onstart = () => {
    if (!isAlive()) return;
    callbacks.onStart?.();
    startFallbackTicker();
  };

  utterance.onboundary = (event) => {
    if (!isAlive() || event.name !== 'word') return;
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
    if (isAlive()) {
      onWordIndex(-1);
      callbacks.onEnd?.();
    }
  };

  utterance.onerror = (event) => {
    clearTimer();
    if (!isAlive() || isIgnoredSpeechError(event?.error)) {
      return;
    }
    playBackendSynced();
  };

  try {
    synth.speak(utterance);
  } catch {
    playBackendSynced();
  }
  return cleanup;
}
