// src/lib/loading/bellAudio.ts
// Web Audio API로 합성하는 놋쇠 칠성방울 소리(0바이트 · 외부 파일 없음).
// 브라우저에서만 동작하며, 서버 렌더/테스트 환경에서는 조용히 false를 돌려준다.

import { getBellFrequency } from "./bangulLoading";

type AudioContextCtor = typeof AudioContext;

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & { webkitAudioContext?: AudioContextCtor };
  const Ctor: AudioContextCtor | undefined = window.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return sharedCtx;
}

/** 사용자 제스처 안에서 AudioContext를 깨운다(모바일 정책 대응). */
export function unlockBellAudio(): AudioContext | null {
  const ctx = getAudioContext();
  if (!ctx) return null;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

// 놋쇠 방울의 배음 구성 — 기본음 + 비정수 배음이 짧게 번지는 맑은 고음 차임.
const BELL_PARTIALS = [
  { ratio: 1, gain: 1, decay: 1.2 },
  { ratio: 2.01, gain: 0.42, decay: 0.8 },
  { ratio: 2.98, gain: 0.26, decay: 0.55 },
  { ratio: 4.17, gain: 0.14, decay: 0.38 },
  { ratio: 5.43, gain: 0.08, decay: 0.26 },
] as const;

function playBrassTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  volume: number
): void {
  const t0 = ctx.currentTime + Math.max(0, startOffset);
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, t0);
  master.gain.exponentialRampToValueAtTime(volume, t0 + 0.008);
  master.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.25);
  master.connect(ctx.destination);

  for (const partial of BELL_PARTIALS) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequency * partial.ratio, t0);

    const voice = ctx.createGain();
    voice.gain.setValueAtTime(0.0001, t0);
    voice.gain.exponentialRampToValueAtTime(partial.gain, t0 + 0.006);
    voice.gain.exponentialRampToValueAtTime(0.0001, t0 + partial.decay);

    osc.connect(voice);
    voice.connect(master);
    osc.start(t0);
    osc.stop(t0 + partial.decay + 0.05);
  }
}

export interface BellChimeOptions {
  volume?: number;
  delay?: number;
}

/** 방울 하나(0-based, 7개 순환)를 맑은 놋쇠 차임으로 울린다. */
export function playBellChime(bellIndex: number, opts: BellChimeOptions = {}): boolean {
  const ctx = unlockBellAudio();
  if (!ctx) return false;
  playBrassTone(ctx, getBellFrequency(bellIndex), opts.delay ?? 0, opts.volume ?? 0.14);
  return true;
}

export interface BellArpeggioOptions {
  step?: number;
  volume?: number;
}

/** 여러 방울을 아르페지오로 잇달아 울린다(환영 차임). */
export function playBellArpeggio(
  indices: readonly number[],
  opts: BellArpeggioOptions = {}
): boolean {
  const ctx = unlockBellAudio();
  if (!ctx) return false;
  const step = opts.step ?? 0.085;
  const volume = opts.volume ?? 0.1;
  indices.forEach((index, order) => {
    playBrassTone(ctx, getBellFrequency(index), order * step, volume);
  });
  return true;
}

// 우아한 전통 놋쇠/범종 공명("촹~") 배음 — 날카로운 고음을 덜어내고 깊고 은은한 여운을 남긴다.
const RESONANCE_PARTIALS = [
  { ratio: 0.5, gain: 0.42, decay: 2.0 },
  { ratio: 1.0, gain: 1.0, decay: 1.9 },
  { ratio: 1.5, gain: 0.24, decay: 1.35 },
  { ratio: 2.008, gain: 0.34, decay: 1.2 },
  { ratio: 2.756, gain: 0.12, decay: 0.72 },
] as const;

function playResonanceStrike(
  ctx: AudioContext,
  baseFreq: number,
  startOffset: number,
  volume: number,
  decayScale = 1
): void {
  const t0 = ctx.currentTime + Math.max(0, startOffset);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1650, t0);
  filter.frequency.exponentialRampToValueAtTime(620, t0 + 1.8 * decayScale);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, t0);
  master.gain.linearRampToValueAtTime(volume, t0 + 0.022);
  master.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.05 * decayScale);

  filter.connect(master);
  master.connect(ctx.destination);

  for (const partial of RESONANCE_PARTIALS) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq * partial.ratio, t0);

    const voice = ctx.createGain();
    voice.gain.setValueAtTime(0.0001, t0);
    voice.gain.linearRampToValueAtTime(partial.gain, t0 + 0.014);
    voice.gain.exponentialRampToValueAtTime(0.0001, t0 + partial.decay * decayScale);

    osc.connect(voice);
    voice.connect(filter);
    osc.start(t0);
    osc.stop(t0 + partial.decay * decayScale + 0.06);
  }
}

export interface FinaleResonanceOptions {
  volume?: number;
}

/**
 * 완료 피날레 전용 전통 놋쇠 방울 공명("촹~ 촹~ 촹~").
 * 경박한 고음 아르페지오 대신, 낮고 풍성한 화음 세 번이 2.5초 피날레에 맞춰 잔잔히 퍼진다.
 */
export function playFinaleResonance(opts: FinaleResonanceOptions = {}): boolean {
  const ctx = unlockBellAudio();
  if (!ctx) return false;
  const vol = opts.volume ?? 0.22;
  playResonanceStrike(ctx, 523.25, 0.0, vol * 0.85, 0.92); // C5 — 첫 번째 촹~
  playResonanceStrike(ctx, 659.25, 0.72, vol * 0.95, 0.96); // E5 — 두 번째 촹~
  playResonanceStrike(ctx, 783.99, 1.44, vol * 1.05, 1.08); // G5 — 마지막 촹~~~ (여운)
  playResonanceStrike(ctx, 392.0, 1.44, vol * 0.55, 1.12); // G4 저음 받침
  return true;
}
