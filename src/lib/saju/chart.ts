// src/lib/saju/chart.ts
// 사주 원국 카드(SajuChartCard)가 그리는 데 필요한 만세력 데이터만 추려 담는 타입·정규화 함수.
// - 무료 맛보기 응답(/api/saju/preview)과 유료 리포트 응답(/api/reports/[token] 의 saju / sajuPreview)이
//   서로 모양은 달라도(전체 SajuResult vs { me, partner } 래핑) 이 모양 하나로 통일해 카드에 넘긴다.
// - 구버전 리포트처럼 원국 데이터가 빠졌거나 일부만 있는 경우에도 예외 없이 null 을 돌려주어
//   카드만 조용히 생략되게 한다(안전한 하위 호환).
// - 생년월일·시각 등 개인 식별 정보(inputNormalized 등)는 절대 담지 않는다.
import type { FiveElement, KoreaDstPeriodMeta } from "./manseryeok";

/** 카드 4칸(연·월·일·시주)이 실제로 표시하는 글자·십성만 담은 최소 기둥 모양 (Pillar 를 그대로 받을 수 있다) */
export interface ChartPillar {
  stem: string;
  stemHanja: string;
  branch: string;
  branchHanja: string;
  tenGod: string;
  branchTenGod: string;
}

export interface SajuChartData {
  engineVersion?: string;
  pillars: {
    year: ChartPillar;
    month: ChartPillar;
    day: ChartPillar;
    hour: ChartPillar | null;
  };
  fiveElements: Record<FiveElement, number>;
  targetYearFortune?: {
    year: number;
    ganji: string;
    stemTenGod: string;
    branchTenGod: string;
  };
  boundary?: { yearBoundaryUncertain: boolean; monthBoundaryUncertain: boolean };
  warnings?: string[];
  dstApplied?: boolean;
  dstPeriod?: KoreaDstPeriodMeta | null;
  dstInPeriod?: boolean;
  /** 적용된 진태양시 보정(분, v3.10) — 기준 문구에 표시 */
  solarCorrectionMinutes?: number;
  /** 출생지 지역 코드(v3.10) */
  birthRegion?: string | null;
}

export interface ReportSajuCharts {
  me: SajuChartData | null;
  partner: SajuChartData | null;
}

const FIVE_ELEMENT_KEYS: FiveElement[] = ["wood", "fire", "earth", "metal", "water"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** 카드가 실제로 그리는 필드만 뽑아 정규화한다. 필수 글자가 없으면 null */
function normalizePillar(raw: unknown): ChartPillar | null {
  if (!isRecord(raw)) return null;
  const stem = str(raw.stem);
  const stemHanja = str(raw.stemHanja);
  const branch = str(raw.branch);
  const branchHanja = str(raw.branchHanja);
  const tenGod = str(raw.tenGod);
  const branchTenGod = str(raw.branchTenGod);
  if (!stem || !stemHanja || !branch || !branchHanja || !tenGod || !branchTenGod) {
    return null;
  }
  return { stem, stemHanja, branch, branchHanja, tenGod, branchTenGod };
}

function normalizeFiveElements(raw: unknown): Record<FiveElement, number> | null {
  if (!isRecord(raw)) return null;
  const out = {} as Record<FiveElement, number>;
  for (const key of FIVE_ELEMENT_KEYS) {
    const value = raw[key];
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
    out[key] = value;
  }
  return out;
}

function normalizeTargetYearFortune(raw: unknown): SajuChartData["targetYearFortune"] {
  if (!isRecord(raw)) return undefined;
  const year = raw.year;
  const ganji = str(raw.ganji);
  const stemTenGod = str(raw.stemTenGod);
  const branchTenGod = str(raw.branchTenGod);
  if (typeof year !== "number" || !Number.isFinite(year) || !ganji || !stemTenGod || !branchTenGod) {
    return undefined;
  }
  return { year, ganji, stemTenGod, branchTenGod };
}

function normalizeBoundary(raw: unknown): SajuChartData["boundary"] {
  if (!isRecord(raw)) return undefined;
  if (
    typeof raw.yearBoundaryUncertain !== "boolean" ||
    typeof raw.monthBoundaryUncertain !== "boolean"
  ) {
    return undefined;
  }
  return {
    yearBoundaryUncertain: raw.yearBoundaryUncertain,
    monthBoundaryUncertain: raw.monthBoundaryUncertain,
  };
}

function normalizeDstPeriod(raw: unknown): KoreaDstPeriodMeta | null {
  if (!isRecord(raw)) return null;
  const { year, startDate, endDate } = raw;
  if (typeof year !== "number" || !Number.isFinite(year)) return null;
  if (typeof startDate !== "string" || typeof endDate !== "string") return null;
  if (!startDate || !endDate) return null;
  return { year, startDate, endDate };
}

/**
 * 만세력 결과(SajuResult · 무료 맛보기 응답 · sajuPreview)에서 사주 원국 카드용 데이터만 추출한다.
 * 4기둥(연·월·일주) 또는 오행 분포가 없으면 카드 대신 null 을 돌려준다(조용히 생략).
 */
export function extractSajuChartData(raw: unknown): SajuChartData | null {
  if (!isRecord(raw)) return null;
  const pillarsRaw = raw.pillars;
  if (!isRecord(pillarsRaw)) return null;
  const year = normalizePillar(pillarsRaw.year);
  const month = normalizePillar(pillarsRaw.month);
  const day = normalizePillar(pillarsRaw.day);
  const fiveElements = normalizeFiveElements(raw.fiveElements);
  if (!year || !month || !day || !fiveElements) return null;
  // 시주는 원래 null(시각 모름)일 수 있다. 값이 있는데 형식이 깨졌으면 시각 모름으로 처리.
  const hour = normalizePillar(pillarsRaw.hour);

  const chart: SajuChartData = {
    pillars: { year, month, day, hour },
    fiveElements,
  };

  const engineVersion = str(raw.engineVersion);
  if (engineVersion) chart.engineVersion = engineVersion;

  const targetYearFortune = normalizeTargetYearFortune(raw.targetYearFortune);
  if (targetYearFortune) chart.targetYearFortune = targetYearFortune;

  const boundary = normalizeBoundary(raw.boundary);
  if (boundary) chart.boundary = boundary;

  if (Array.isArray(raw.warnings)) {
    chart.warnings = raw.warnings.filter((w): w is string => typeof w === "string");
  }
  if (typeof raw.dstApplied === "boolean") chart.dstApplied = raw.dstApplied;
  if ("dstPeriod" in raw) chart.dstPeriod = normalizeDstPeriod(raw.dstPeriod);
  if (typeof raw.dstInPeriod === "boolean") chart.dstInPeriod = raw.dstInPeriod;

  // v3.10: 적용된 진태양시 보정값·출생지 (inputNormalized 안에 들어 있다)
  const inputNorm = isRecord(raw.inputNormalized) ? raw.inputNormalized : null;
  if (inputNorm) {
    if (typeof inputNorm.solarCorrectionMinutes === "number" && Number.isFinite(inputNorm.solarCorrectionMinutes)) {
      chart.solarCorrectionMinutes = inputNorm.solarCorrectionMinutes;
    }
    const region = str(inputNorm.birthRegion);
    chart.birthRegion = region;
  }

  return chart;
}

/**
 * 리포트 응답의 `saju`(단품: SajuResult 또는 { me }, 궁합: { me, partner })에서
 * 본인·상대방 원국 카드 데이터를 꺼낸다. 어느 쪽이 없어도 null 로 안전하게 돌려준다.
 */
export function extractReportSajuCharts(raw: unknown): ReportSajuCharts {
  if (!isRecord(raw)) return { me: null, partner: null };
  if ("me" in raw) {
    return {
      me: extractSajuChartData(raw.me),
      partner: raw.partner === undefined || raw.partner === null ? null : extractSajuChartData(raw.partner),
    };
  }
  return { me: extractSajuChartData(raw), partner: null };
}
