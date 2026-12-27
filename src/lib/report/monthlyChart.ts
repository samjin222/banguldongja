// src/lib/report/monthlyChart.ts
// v3.5 「12개월 운세 한눈에 보기」 미니 그래프(MonthlyScoreChart)와 공유 카드가 함께 쓰는
// 순수 계산 유틸. DOM · React · 외부 라이브러리 없이 12개월 점수 배열을 그래프 모델로 정리한다.
// - 리포트 newYearMeta.monthlyFortunes(양력 1~12월, 12개)를 받아 평균·최고/주의 달·정렬된 점수를 돌려준다.
// - 데이터가 없거나 깨진 경우(개수 불일치·월 누락·숫자 아님) 예외 없이 null 을 돌려 그래프만 조용히 생략한다.

export type MonthlyTag = "BEST" | "CAUTION" | "NORMAL";

export interface MonthlyFortunePoint {
  month: number;
  score: number;
  tag: string;
}

export interface MonthlyChartPoint {
  month: number;
  score: number;
  tag: MonthlyTag;
}

export interface MonthlyChartModel {
  /** 1~12월 순서로 정렬된 점수·태그 */
  points: MonthlyChartPoint[];
  /** 12개월 평균 점수 (정수 반올림) */
  average: number;
  bestMonths: number[];
  cautionMonths: number[];
  minScore: number;
  maxScore: number;
}

/** 그래프 막대·범례 색 — screen: 화면(다크 테마), print: 인쇄/PDF 라이트 팔레트 */
export const MONTHLY_TAG_COLORS: Record<MonthlyTag, { screen: string; print: string }> = {
  BEST: { screen: "#10b981", print: "#10b981" },
  NORMAL: { screen: "#64748b", print: "#94a3b8" },
  CAUTION: { screen: "#f97316", print: "#f97316" },
};

/** 알 수 없는 태그(구버전·오타 등)는 안전하게 NORMAL 로 본다. */
export function normalizeMonthlyTag(tag: unknown): MonthlyTag {
  const upper = typeof tag === "string" ? tag.trim().toUpperCase() : "";
  if (upper === "BEST" || upper === "CAUTION" || upper === "NORMAL") return upper;
  return "NORMAL";
}

function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.min(100, Math.max(0, Math.round(score)));
}

/**
 * monthlyFortunes(12개월) → 그래프 모델.
 * 양력 1~12월이 빠짐없이 하나씩 있는 정상 데이터가 아니면 null.
 */
export function buildMonthlyChartModel(
  monthly: readonly MonthlyFortunePoint[] | null | undefined
): MonthlyChartModel | null {
  if (!Array.isArray(monthly) || monthly.length !== 12) return null;

  const byMonth = new Map<number, MonthlyFortunePoint>();
  for (const item of monthly) {
    if (!item || typeof item !== "object") return null;
    const month = item.month;
    if (typeof month !== "number" || !Number.isInteger(month) || month < 1 || month > 12) return null;
    if (typeof item.score !== "number" || !Number.isFinite(item.score)) return null;
    if (byMonth.has(month)) return null;
    byMonth.set(month, item);
  }

  const points: MonthlyChartPoint[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const item = byMonth.get(month);
    if (!item) return null;
    points.push({ month, score: clampScore(item.score), tag: normalizeMonthlyTag(item.tag) });
  }

  const total = points.reduce((sum, p) => sum + p.score, 0);
  const scores = points.map((p) => p.score);

  return {
    points,
    average: Math.round(total / points.length),
    bestMonths: points.filter((p) => p.tag === "BEST").map((p) => p.month),
    cautionMonths: points.filter((p) => p.tag === "CAUTION").map((p) => p.month),
    minScore: Math.min(...scores),
    maxScore: Math.max(...scores),
  };
}
