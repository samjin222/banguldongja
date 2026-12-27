// src/lib/loading/bangulLoading.ts
// v3.11 로딩 화면(칠성방울 7개 · 4단계 의식 · 시간대 인사 · 탭 파동)의 순수 계산 유틸.
// DOM/Web Audio에 의존하지 않으므로 단위 테스트로 그대로 검증할 수 있다.

export const CHILSEONG_BELL_COUNT = 7;

/**
 * 진행률(0~100)에서 1번~7번 방울이 차례로 점등되는 임계값 (v3.16: 약 30% 여유 있게 조정).
 * 10초(75%) 시점에 5개, 대기 구간(76~86%)에서 6·7번째 방울이 차분히 완성된다.
 */
export const BELL_LIT_THRESHOLDS = [6, 19, 34, 49, 63, 76, 86] as const;

/** 4단계 의식(① 원국 열기 → ② 오행 살피기 → ③ 대운·2027 훑기 → ④ 문장 봉인)의 구간 경계. */
export const RITUAL_STAGE_BOUNDS = [0, 25, 50, 78, 100] as const;

export type RitualStageState = "pending" | "active" | "done";

export function clampProgress(progressPct: number): number {
  if (!Number.isFinite(progressPct)) return 0;
  return Math.min(100, Math.max(0, progressPct));
}

/** 진행률에 따라 불이 켜진 칠성방울 개수(0~7). 완료 순간에는 7개 모두 켜진다. */
export function getLitBellCount(progressPct: number, isComplete = false): number {
  if (isComplete) return CHILSEONG_BELL_COUNT;
  const pct = clampProgress(progressPct);
  let count = 0;
  for (const threshold of BELL_LIT_THRESHOLDS) {
    if (pct >= threshold) count += 1;
  }
  return Math.min(count, CHILSEONG_BELL_COUNT);
}

/** 4단계 도장의 상태 배열(길이 4). 완료(100%) 전까지는 현재 단계가 항상 하나만 active다. */
export function getRitualStageStates(
  progressPct: number,
  isComplete = false
): RitualStageState[] {
  const pct = clampProgress(progressPct);
  const doneAll = isComplete || pct >= 100;
  return [0, 1, 2, 3].map((index): RitualStageState => {
    if (doneAll) return "done";
    const start = RITUAL_STAGE_BOUNDS[index];
    const end = RITUAL_STAGE_BOUNDS[index + 1];
    if (pct >= end) return "done";
    if (pct >= start) return "active";
    return "pending";
  });
}

export type TimeSlot = "dawn" | "morning" | "afternoon" | "evening";

export const TIME_SLOTS: readonly TimeSlot[] = [
  "dawn",
  "morning",
  "afternoon",
  "evening",
];

/** 00~05시 새벽, 06~11시 아침, 12~17시 오후, 18~23시 밤 (사용자 기기 로컬 시각 기준). */
export function getTimeSlot(date: Date = new Date()): TimeSlot {
  const hour = date.getHours();
  if (hour < 6) return "dawn";
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

export const GREETING_MS = 3500;
export const MESSAGE_INTERVAL_MS = 3200;

export interface LoadingDialogueInput {
  elapsedMs: number;
  greeting: string;
  messages: readonly string[];
  waitingMessages?: readonly string[];
  isWaitingExtra?: boolean;
}

export interface LoadingDialogueLine {
  text: string;
  kind: "greeting" | "message" | "waiting";
  index: number;
  key: string;
}

/**
 * 말풍선에 띄울 대사 한 줄을 고른다.
 * - 처음 3.5초: 시간대별 첫인사
 * - 이후 3.2초마다 캐릭터 대사 순환
 * - 10초 경과 후 서버 대기 중(isWaitingExtra): 대기 전용 대사 순환
 */
export function selectLoadingDialogue({
  elapsedMs,
  greeting,
  messages,
  waitingMessages,
  isWaitingExtra = false,
}: LoadingDialogueInput): LoadingDialogueLine {
  const ms = Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0;
  const waiting = waitingMessages ?? [];
  if (isWaitingExtra && waiting.length > 0) {
    const index = Math.floor(ms / MESSAGE_INTERVAL_MS) % waiting.length;
    return {
      text: waiting[index],
      kind: "waiting",
      index,
      key: `waiting-${index}`,
    };
  }
  const list = messages.length > 0 ? messages : [greeting];
  if (ms < GREETING_MS) {
    return { text: greeting, kind: "greeting", index: 0, key: "greeting" };
  }
  const index =
    Math.floor((ms - GREETING_MS) / MESSAGE_INTERVAL_MS) % list.length;
  return { text: list[index], kind: "message", index, key: `message-${index}` };
}

/** 탭할 때 다음에 울릴 방울(0-based). 마지막 방울 다음에는 1번으로 돌아온다. */
export function getNextBellIndex(
  lastIndex: number,
  total: number = CHILSEONG_BELL_COUNT
): number {
  const n = Number.isFinite(total) && total > 0 ? Math.floor(total) : CHILSEONG_BELL_COUNT;
  if (!Number.isFinite(lastIndex) || lastIndex < 0 || lastIndex >= n) return 0;
  return (Math.floor(lastIndex) + 1) % n;
}

/** 랜덤 방울(0-based). exclude로 직전에 울린 방울만 피한다. */
export function pickRandomBellIndex(
  total: number = CHILSEONG_BELL_COUNT,
  random: () => number = Math.random,
  exclude = -1
): number {
  const n = Number.isFinite(total) && total > 0 ? Math.floor(total) : CHILSEONG_BELL_COUNT;
  if (n <= 1) return 0;
  const raw = random();
  const r = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  let index = Math.floor(r * n) % n;
  if (index === exclude) index = (index + 1) % n;
  return index;
}

/** 칠성음(도·레·미·솔·라·도·레) — 방울 1~7번에 대응하는 놋쇠 차임 기본 주파수(Hz). */
export const BELL_FREQUENCIES = [
  1046.5, 1174.66, 1318.51, 1568.0, 1760.0, 2093.0, 2349.32,
] as const;

export function getBellFrequency(index: number): number {
  const n = BELL_FREQUENCIES.length;
  if (!Number.isFinite(index)) return BELL_FREQUENCIES[0];
  const i = ((Math.floor(index) % n) + n) % n;
  return BELL_FREQUENCIES[i];
}

export interface DustParticle {
  id: number;
  left: number; // %
  top: number; // %
  size: number; // px
  delay: number; // s
  duration: number; // s
  drift: number; // px
  opacity: number;
}

/**
 * 금빛 먼지 파티클을 결정적으로 생성한다(SSR/하이드레이션 불일치 방지용 시드 PRNG).
 * 기본 20개(권장 16~24개 범위), 최대 64개로 제한.
 */
export function createDustParticles(count = 20, seed = 20270301): DustParticle[] {
  const n = Math.max(0, Math.min(64, Math.floor(count)));
  let state = (Math.floor(seed) >>> 0) || 1;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  return Array.from({ length: n }, (_, id) => ({
    id,
    left: Math.round(next() * 1000) / 10,
    top: Math.round(next() * 1000) / 10,
    size: Math.round((3 + next() * 5) * 10) / 10,
    delay: Math.round(next() * 90) / 10,
    duration: Math.round((7 + next() * 8) * 10) / 10,
    drift: Math.round((next() * 2 - 1) * 60),
    opacity: Math.round((0.25 + next() * 0.45) * 100) / 100,
  }));
}

/** 완료 피날레 유지 시간(ms). 7개 칠성방울이 우아하게 3번 공명(촹~ 촹~ 촹~)하도록 2.5초 유지한다. */
export const FINALE_DURATION_MS = 2500;
