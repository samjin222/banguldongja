import { describe, expect, it } from "vitest";
import {
  BELL_FREQUENCIES,
  BELL_LIT_THRESHOLDS,
  CHILSEONG_BELL_COUNT,
  FINALE_DURATION_MS,
  GREETING_MS,
  MESSAGE_INTERVAL_MS,
  RITUAL_STAGE_BOUNDS,
  createDustParticles,
  getBellFrequency,
  getLitBellCount,
  getNextBellIndex,
  getRitualStageStates,
  getTimeSlot,
  pickRandomBellIndex,
  selectLoadingDialogue,
} from "../bangulLoading";

const atHour = (hour: number) => new Date(2026, 11, 28, hour, 15, 0);

describe("칠성방울 상수와 점등 개수", () => {
  it("방울은 정확히 7개이고 임계값도 7개로 오름차순이다", () => {
    expect(CHILSEONG_BELL_COUNT).toBe(7);
    expect(BELL_LIT_THRESHOLDS).toHaveLength(7);
    for (let i = 1; i < BELL_LIT_THRESHOLDS.length; i += 1) {
      expect(BELL_LIT_THRESHOLDS[i]).toBeGreaterThan(BELL_LIT_THRESHOLDS[i - 1]);
    }
    expect(BELL_LIT_THRESHOLDS[6]).toBeLessThan(100);
  });

  it("진행률 0%에서는 꺼져 있고 진행률에 따라 1번부터 순서대로 켜진다", () => {
    expect(getLitBellCount(0)).toBe(0);
    expect(getLitBellCount(3.9)).toBe(0);
    expect(getLitBellCount(4)).toBe(1);
    expect(getLitBellCount(13)).toBe(1);
    expect(getLitBellCount(15)).toBe(2);
    expect(getLitBellCount(75)).toBe(6); // 10초(75%) 시점: 다수 점등
    expect(getLitBellCount(78)).toBe(7); // 대기 구간에서 7번째 방울까지
    expect(getLitBellCount(99)).toBe(7);
    expect(getLitBellCount(100)).toBe(7);
  });

  it("점등 개수는 0~7 범위를 벗어나지 않고 완료 시 항상 7개다", () => {
    expect(getLitBellCount(-50)).toBe(0);
    expect(getLitBellCount(150)).toBe(7);
    expect(getLitBellCount(Number.NaN)).toBe(0);
    expect(getLitBellCount(0, true)).toBe(7);
    expect(getLitBellCount(120, true)).toBe(7);
  });
});

describe("4단계 의식 도장 상태", () => {
  it("구간 경계는 0·25·50·78·100이다", () => {
    expect([...RITUAL_STAGE_BOUNDS]).toEqual([0, 25, 50, 78, 100]);
  });

  it("진행률 구간에 따라 차례대로 활성화되고 지나간 단계는 완료된다", () => {
    expect(getRitualStageStates(0)).toEqual(["active", "pending", "pending", "pending"]);
    expect(getRitualStageStates(24.9)).toEqual(["active", "pending", "pending", "pending"]);
    expect(getRitualStageStates(25)).toEqual(["done", "active", "pending", "pending"]);
    expect(getRitualStageStates(49)).toEqual(["done", "active", "pending", "pending"]);
    expect(getRitualStageStates(50)).toEqual(["done", "done", "active", "pending"]);
    expect(getRitualStageStates(77)).toEqual(["done", "done", "active", "pending"]);
    expect(getRitualStageStates(78)).toEqual(["done", "done", "done", "active"]);
    expect(getRitualStageStates(99)).toEqual(["done", "done", "done", "active"]);
  });

  it("100% 또는 완료 순간에는 4단계 모두 금빛 완료 도장이 된다", () => {
    expect(getRitualStageStates(100)).toEqual(["done", "done", "done", "done"]);
    expect(getRitualStageStates(0, true)).toEqual(["done", "done", "done", "done"]);
    expect(getRitualStageStates(150)).toEqual(["done", "done", "done", "done"]);
    expect(getRitualStageStates(Number.NaN)).toEqual(["active", "pending", "pending", "pending"]);
  });
});

describe("시간대별 첫인사 구분", () => {
  it("새벽 00~05시는 dawn", () => {
    expect(getTimeSlot(atHour(0))).toBe("dawn");
    expect(getTimeSlot(atHour(3))).toBe("dawn");
    expect(getTimeSlot(atHour(5))).toBe("dawn");
  });
  it("아침 06~11시는 morning", () => {
    expect(getTimeSlot(atHour(6))).toBe("morning");
    expect(getTimeSlot(atHour(11))).toBe("morning");
  });
  it("오후 12~17시는 afternoon", () => {
    expect(getTimeSlot(atHour(12))).toBe("afternoon");
    expect(getTimeSlot(atHour(17))).toBe("afternoon");
  });
  it("밤 18~23시는 evening", () => {
    expect(getTimeSlot(atHour(18))).toBe("evening");
    expect(getTimeSlot(atHour(23))).toBe("evening");
  });
});

describe("방울동자 말풍선 대사 선택", () => {
  const base = {
    greeting: "새벽 인사",
    messages: ["대사0", "대사1", "대사2"],
    waitingMessages: ["대기0", "대기1"],
  };

  it("처음 3.5초는 시간대별 첫인사를 보여준다", () => {
    const first = selectLoadingDialogue({ ...base, elapsedMs: 0 });
    expect(first).toMatchObject({ text: "새벽 인사", kind: "greeting", key: "greeting" });
    expect(selectLoadingDialogue({ ...base, elapsedMs: GREETING_MS - 1 }).kind).toBe("greeting");
  });

  it("3.5초 뒤부터 3.2초마다 대사를 순환하고 끝나면 처음으로 돌아온다", () => {
    expect(selectLoadingDialogue({ ...base, elapsedMs: GREETING_MS })).toMatchObject({
      text: "대사0",
      kind: "message",
      index: 0,
    });
    expect(selectLoadingDialogue({ ...base, elapsedMs: GREETING_MS + MESSAGE_INTERVAL_MS })).toMatchObject({
      text: "대사1",
      index: 1,
    });
    expect(selectLoadingDialogue({ ...base, elapsedMs: GREETING_MS + MESSAGE_INTERVAL_MS * 2 })).toMatchObject({
      text: "대사2",
      index: 2,
    });
    expect(selectLoadingDialogue({ ...base, elapsedMs: GREETING_MS + MESSAGE_INTERVAL_MS * 3 })).toMatchObject({
      text: "대사0",
      index: 0,
    });
  });

  it("10초 경과 후 서버 대기 상태(isWaitingExtra)에서는 대기 전용 대사를 순환한다", () => {
    const waitLine = selectLoadingDialogue({ ...base, elapsedMs: 12_000, isWaitingExtra: true });
    expect(waitLine.kind).toBe("waiting");
    expect(base.waitingMessages).toContain(waitLine.text);
    const next = selectLoadingDialogue({
      ...base,
      elapsedMs: 12_000 + MESSAGE_INTERVAL_MS,
      isWaitingExtra: true,
    });
    expect(next.text).not.toBe(waitLine.text);
  });

  it("대기 대사가 비어 있으면 일반 대사로 폴백하고, 음수/NaN 경과는 첫인사로 처리한다", () => {
    const fallback = selectLoadingDialogue({
      ...base,
      elapsedMs: 20_000,
      isWaitingExtra: true,
      waitingMessages: [],
    });
    expect(fallback.kind).toBe("message");
    expect(selectLoadingDialogue({ ...base, elapsedMs: -500 }).kind).toBe("greeting");
    expect(selectLoadingDialogue({ ...base, elapsedMs: Number.NaN }).kind).toBe("greeting");
  });
});

describe("탭했을 때 울릴 방울 선택", () => {
  it("다음 방울은 0→1→…→6→0으로 돈다", () => {
    expect(getNextBellIndex(-1)).toBe(0);
    expect(getNextBellIndex(0)).toBe(1);
    expect(getNextBellIndex(5)).toBe(6);
    expect(getNextBellIndex(6)).toBe(0);
    expect(getNextBellIndex(99)).toBe(0);
  });

  it("랜덤 방울은 범위 안에 있고 직전 방울(exclude)을 피한다", () => {
    expect(pickRandomBellIndex(7, () => 0)).toBe(0);
    expect(pickRandomBellIndex(7, () => 0, 0)).toBe(1);
    expect(pickRandomBellIndex(7, () => 0.999999)).toBe(6);
    expect(pickRandomBellIndex(7, () => 0.999999, 6)).toBe(0);
    expect(pickRandomBellIndex(7, () => 0.5)).toBe(3);
    expect(pickRandomBellIndex(7, () => 1)).toBe(6);
    expect(pickRandomBellIndex(7, () => -1)).toBe(0);
    expect(pickRandomBellIndex(1, () => 0.5)).toBe(0);
  });
});

describe("칠성음 주파수", () => {
  it("7개 음이 오름차순이고 들을 수 있는 고음 범위(1~2.4kHz)에 있다", () => {
    expect(BELL_FREQUENCIES).toHaveLength(7);
    for (let i = 0; i < BELL_FREQUENCIES.length; i += 1) {
      expect(BELL_FREQUENCIES[i]).toBeGreaterThanOrEqual(1000);
      expect(BELL_FREQUENCIES[i]).toBeLessThanOrEqual(2400);
      if (i > 0) expect(BELL_FREQUENCIES[i]).toBeGreaterThan(BELL_FREQUENCIES[i - 1]);
    }
  });

  it("인덱스가 범위를 벗어나면 순환하고 NaN은 첫 음을 돌려준다", () => {
    expect(getBellFrequency(0)).toBe(BELL_FREQUENCIES[0]);
    expect(getBellFrequency(7)).toBe(BELL_FREQUENCIES[0]);
    expect(getBellFrequency(-1)).toBe(BELL_FREQUENCIES[6]);
    expect(getBellFrequency(Number.NaN)).toBe(BELL_FREQUENCIES[0]);
  });
});

describe("금빛 먼지 파티클 생성", () => {
  it("기본 20개(16~24개 범위)를 결정적으로 만든다", () => {
    const a = createDustParticles();
    const b = createDustParticles();
    expect(a).toHaveLength(20);
    expect(a).toEqual(b);
    expect(createDustParticles(20, 123)).not.toEqual(a);
  });

  it("각 파티클 값이 지정된 범위 안에 있다", () => {
    for (const p of createDustParticles(24, 42)) {
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left).toBeLessThanOrEqual(100);
      expect(p.top).toBeGreaterThanOrEqual(0);
      expect(p.top).toBeLessThanOrEqual(100);
      expect(p.size).toBeGreaterThanOrEqual(3);
      expect(p.size).toBeLessThanOrEqual(8);
      expect(p.delay).toBeGreaterThanOrEqual(0);
      expect(p.delay).toBeLessThanOrEqual(9);
      expect(p.duration).toBeGreaterThanOrEqual(7);
      expect(p.duration).toBeLessThanOrEqual(15);
      expect(p.drift).toBeGreaterThanOrEqual(-60);
      expect(p.drift).toBeLessThanOrEqual(60);
      expect(p.opacity).toBeGreaterThanOrEqual(0.25);
      expect(p.opacity).toBeLessThanOrEqual(0.7);
    }
  });

  it("개수는 0~64로 제한된다", () => {
    expect(createDustParticles(0)).toEqual([]);
    expect(createDustParticles(100)).toHaveLength(64);
    expect(createDustParticles(-3)).toEqual([]);
  });
});

describe("완료 피날레 시간", () => {
  it("250~400ms 사이의 짧은 공명 뒤 전환한다", () => {
    expect(FINALE_DURATION_MS).toBeGreaterThanOrEqual(250);
    expect(FINALE_DURATION_MS).toBeLessThanOrEqual(400);
  });
});
