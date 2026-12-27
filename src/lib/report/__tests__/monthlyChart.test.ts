import { describe, expect, it } from "vitest";
import {
  MONTHLY_TAG_COLORS,
  buildMonthlyChartModel,
  normalizeMonthlyTag,
  type MonthlyFortunePoint,
} from "@/lib/report/monthlyChart";

const SCORES = [70, 72, 74, 76, 78, 80, 82, 84, 86, 88, 90, 92];

function makeMonths(overrides: Partial<Record<number, Partial<MonthlyFortunePoint>>> = {}): MonthlyFortunePoint[] {
  return SCORES.map((score, idx) => {
    const month = idx + 1;
    const tag = month === 2 || month === 7 ? "BEST" : month === 5 || month === 11 ? "CAUTION" : "NORMAL";
    return { month, score, tag, ...overrides[month] } as MonthlyFortunePoint;
  });
}

describe("buildMonthlyChartModel — 12개월 미니 그래프 모델", () => {
  it("12개월 점수를 1~12월 순서로 정리하고 평균·최고/주의 달을 계산한다", () => {
    const model = buildMonthlyChartModel(makeMonths());
    expect(model).not.toBeNull();
    expect(model!.points.map((p) => p.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(model!.points.map((p) => p.score)).toEqual(SCORES);
    expect(model!.average).toBe(81); // 합 972 / 12 = 81
    expect(model!.bestMonths).toEqual([2, 7]);
    expect(model!.cautionMonths).toEqual([5, 11]);
    expect(model!.minScore).toBe(70);
    expect(model!.maxScore).toBe(92);
  });

  it("순서가 뒤섞여 들어와도 월 기준으로 다시 정렬한다", () => {
    const shuffled = [...makeMonths()].reverse();
    const model = buildMonthlyChartModel(shuffled);
    expect(model).not.toBeNull();
    expect(model!.points[0]).toMatchObject({ month: 1, score: 70, tag: "NORMAL" });
    expect(model!.points[11]).toMatchObject({ month: 12, score: 92 });
  });

  it("점수는 0~100으로 반올림·보정한다", () => {
    const model = buildMonthlyChartModel(
      makeMonths({ 1: { score: 130 }, 2: { score: -20 }, 3: { score: 80.6 } })
    );
    expect(model!.points[0].score).toBe(100);
    expect(model!.points[1].score).toBe(0);
    expect(model!.points[2].score).toBe(81);
  });

  it("알 수 없는 태그는 NORMAL 로 안전하게 본다", () => {
    const model = buildMonthlyChartModel(
      makeMonths({ 3: { tag: "unknown" }, 4: { tag: "best" } })
    );
    expect(model!.points[2].tag).toBe("NORMAL");
    expect(model!.points[3].tag).toBe("BEST");
    expect(normalizeMonthlyTag(undefined)).toBe("NORMAL");
    expect(normalizeMonthlyTag("CAUTION")).toBe("CAUTION");
  });

  it("데이터가 깨졌으면 예외 없이 null 을 돌려 그래프를 생략한다", () => {
    expect(buildMonthlyChartModel(undefined)).toBeNull();
    expect(buildMonthlyChartModel(null)).toBeNull();
    expect(buildMonthlyChartModel([])).toBeNull();
    expect(buildMonthlyChartModel(makeMonths().slice(0, 11))).toBeNull();

    const dup = makeMonths();
    dup[1] = { ...dup[1], month: 1 };
    expect(buildMonthlyChartModel(dup)).toBeNull();

    const gap = makeMonths();
    gap[5] = { ...gap[5], month: 13 };
    expect(buildMonthlyChartModel(gap)).toBeNull();

    const nan = makeMonths();
    nan[0] = { ...nan[0], score: Number.NaN };
    expect(buildMonthlyChartModel(nan)).toBeNull();
  });

  it("태그별 색은 BEST #10b981 · CAUTION #f97316 · NORMAL 화면 #64748b / 인쇄 #94a3b8", () => {
    expect(MONTHLY_TAG_COLORS.BEST).toEqual({ screen: "#10b981", print: "#10b981" });
    expect(MONTHLY_TAG_COLORS.CAUTION).toEqual({ screen: "#f97316", print: "#f97316" });
    expect(MONTHLY_TAG_COLORS.NORMAL).toEqual({ screen: "#64748b", print: "#94a3b8" });
  });
});
