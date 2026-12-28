'use client';

let sharedContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedContext) {
      sharedContext = new AudioCtx();
    }
    if (sharedContext.state === 'suspended') {
      void sharedContext.resume().catch(() => undefined);
    }
    return sharedContext;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.14
): void {
  const now = ctx.currentTime + startOffset;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain);
  gain.connect(ctx.destination);

  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

export function playClickSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 520, 0, 0.06, 'triangle', 0.08);
}

export function playCorrectSound(streak = 1): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const boost = Math.min(Math.max(streak - 1, 0), 6) * 24;
  playTone(ctx, 523.25 + boost, 0, 0.13, 'triangle', 0.15);
  playTone(ctx, 659.25 + boost, 0.08, 0.18, 'triangle', 0.15);
  if (streak >= 3) {
    playTone(ctx, 783.99 + boost, 0.16, 0.24, 'sine', 0.12);
  }
}

export function playCoinSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 987.77, 0, 0.09, 'sine', 0.13);
  playTone(ctx, 1318.51, 0.07, 0.22, 'triangle', 0.12);
}

export function playWrongSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 310, 0, 0.14, 'sine', 0.11);
  playTone(ctx, 250, 0.1, 0.2, 'sine', 0.1);
}

export function playTickSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 880, 0, 0.045, 'square', 0.03);
}

export function playFinishSound(stars: 1 | 2 | 3): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes =
    stars === 3
      ? [523.25, 659.25, 783.99, 1046.5]
      : stars === 2
        ? [523.25, 659.25, 783.99]
        : [440, 523.25, 659.25];

  notes.forEach((freq, idx) => {
    playTone(ctx, freq, idx * 0.11, idx === notes.length - 1 ? 0.42 : 0.2, 'triangle', 0.14);
  });
}
