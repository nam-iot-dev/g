let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  delaySec: number,
  type: OscillatorType,
  gainPeak: number,
  endFreq?: number,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const startTime = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  } catch {
    // Ignore audio context errors on restricted devices
  }
}

export function playTapSfx(): void {
  playTone(540, 0.05, 0, 'sine', 0.045, 620);
}

export function playFlipSfx(): void {
  playTone(360, 0.075, 0, 'sine', 0.04, 520);
}

export function playCorrectSfx(): void {
  playTone(523.25, 0.11, 0, 'triangle', 0.09);
  playTone(659.25, 0.14, 0.07, 'triangle', 0.1);
  playTone(783.99, 0.18, 0.14, 'sine', 0.08);
}

export function playWrongSfx(): void {
  playTone(250, 0.12, 0, 'triangle', 0.07, 210);
  playTone(190, 0.18, 0.09, 'triangle', 0.06, 155);
}

export function playGemSfx(): void {
  playTone(880, 0.09, 0, 'sine', 0.065);
  playTone(1174.66, 0.16, 0.06, 'sine', 0.07);
}

export function playCelebrateSfx(): void {
  playTone(523.25, 0.12, 0, 'triangle', 0.09);
  playTone(659.25, 0.12, 0.08, 'triangle', 0.09);
  playTone(783.99, 0.14, 0.16, 'triangle', 0.1);
  playTone(1046.5, 0.3, 0.24, 'triangle', 0.11);
}
