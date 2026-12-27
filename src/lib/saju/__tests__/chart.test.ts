import { describe, expect, it } from "vitest";
import { calculateManseryeok, type SajuInput } from "@/lib/saju/manseryeok";
import { withSajuPolicy } from "@/lib/saju/policy";
import { extractReportSajuCharts, extractSajuChartData } from "@/lib/saju/chart";
import { buildSajuPreviewFromInput } from "@/lib/saju/chartCompute";

const meInput: SajuInput = {
  gender: "F",
  calendarType: "SOLAR",
  year: 1976,
  month: 2,
  day: 18,
  hour: 16,
  minute: 0,
};

const partnerInput: SajuInput = {
  gender: "M",
  calendarType: "SOLAR",
  year: 1974,
  month: 9,
  day: 3,
  hour: 9,
  minute: 30,
};

function fullResult(input: SajuInput) {
  return calculateManseryeok(withSajuPolicy(input));
}

describe("extractSajuChartData — 사주 원국 카드 데이터 정규화", () => {
  it("전체 SajuResult 에서 4기둥·오행 분포·세운·엔진 버전을 그대로 추출한다", () => {
    const result = fullResult(meInput);
    const chart = extractSajuChartData(result);
    expect(chart).not.toBeNull();
    expect(chart!.engineVersion).toBe(result.engineVersion);
    expect(chart!.pillars.year).toMatchObject({
      stem: result.pillars.year.stem,
      stemHanja: result.pillars.year.stemHanja,
      branch: result.pillars.year.branch,
      branchHanja: result.pillars.year.branchHanja,
      tenGod: result.pillars.year.tenGod,
      branchTenGod: result.pillars.year.branchTenGod,
    });
    expect(chart!.pillars.day.branchHanja).toBe(result.pillars.day.branchHanja);
    expect(chart!.pillars.hour).not.toBeNull();
    expect(chart!.fiveElements).toEqual(result.fiveElements);
    expect(chart!.targetYearFortune).toEqual(result.targetYearFortune);
    expect(chart!.boundary).toEqual(result.boundary);
    expect(chart!.dstApplied).toBe(result.dstApplied);
    expect(chart!.dstPeriod).toEqual(result.dstPeriod ?? null);
  });

  it("무료 맛보기 응답(부분 집합)도 같은 카드 데이터로 추출한다", () => {
    const result = fullResult(meInput);
    const previewLike = {
      engineVersion: result.engineVersion,
      pillars: result.pillars,
      fiveElements: result.fiveElements,
      targetYearFortune: result.targetYearFortune,
      boundary: result.boundary,
      warnings: result.warnings,
      dstApplied: result.dstApplied,
      dstPeriod: result.dstPeriod ?? null,
      dstInPeriod: result.dstInPeriod ?? false,
    };
    const chart = extractSajuChartData(previewLike);
    expect(chart).not.toBeNull();
    expect(chart!.pillars.month.stemHanja).toBe(result.pillars.month.stemHanja);
    expect(chart!.fiveElements).toEqual(result.fiveElements);
    expect(chart!.warnings).toEqual(result.warnings);
  });

  it("시각 모름(시주 null)도 그대로 살려 시주 없음으로 표시한다", () => {
    const result = fullResult({ ...meInput, hour: null, minute: null, isTimeUnknown: true });
    expect(result.pillars.hour).toBeNull();
    const chart = extractSajuChartData(result);
    expect(chart).not.toBeNull();
    expect(chart!.pillars.hour).toBeNull();
  });

  it("서머타임 출생자는 dstApplied·dstPeriod·dstInPeriod 를 보존한다", () => {
    const result = fullResult({ ...meInput, year: 1987, month: 6, day: 15, hour: 10, minute: 0 });
    expect(result.dstApplied).toBe(true);
    const chart = extractSajuChartData(result);
    expect(chart!.dstApplied).toBe(true);
    expect(chart!.dstPeriod).toMatchObject({ year: 1987 });
  });

  it("생년월일·시각 등 개인 식별 정보(inputNormalized)는 카드 데이터에 담지 않는다", () => {
    const chart = extractSajuChartData(fullResult(meInput));
    expect(chart).not.toBeNull();
    const serialized = JSON.stringify(chart);
    expect(serialized).not.toContain("inputNormalized");
    expect(serialized).not.toContain("solarDate");
    expect(serialized).not.toContain("birthTimeClock");
    expect(serialized).not.toContain("1976-02-18");
    expect(Object.keys(chart!)).not.toContain("inputNormalized");
  });

  it("구버전·손상 데이터는 예외 없이 null (해당 카드만 조용히 생략)", () => {
    expect(extractSajuChartData(null)).toBeNull();
    expect(extractSajuChartData(undefined)).toBeNull();
    expect(extractSajuChartData({})).toBeNull();
    expect(extractSajuChartData({ pillars: {}, fiveElements: {} })).toBeNull();
    expect(extractSajuChartData("broken")).toBeNull();
    expect(extractSajuChartData({ ...fullResult(meInput), fiveElements: undefined })).toBeNull();
    // 기둥 글자가 하나라도 망가지면 카드 없음
    const broken = structuredClone(fullResult(meInput)) as unknown as {
      pillars: { year: { stem?: string } };
    };
    delete broken.pillars.year.stem;
    expect(extractSajuChartData(broken)).toBeNull();
  });

  it("선택 필드(세운·경계·서머타임)가 없어도 4기둥·오행만 있으면 카드를 그린다", () => {
    const result = fullResult(meInput);
    const minimal = extractSajuChartData({
      pillars: { year: result.pillars.year, month: result.pillars.month, day: result.pillars.day, hour: null },
      fiveElements: result.fiveElements,
    });
    expect(minimal).not.toBeNull();
    expect(minimal!.engineVersion).toBeUndefined();
    expect(minimal!.targetYearFortune).toBeUndefined();
    expect(minimal!.boundary).toBeUndefined();
  });
});

describe("extractReportSajuCharts — 리포트 응답(saju) 해석", () => {
  it("단품 리포트: { me } 래핑과 SajuResult 직접 모두 본인 원국으로 읽는다", () => {
    const result = fullResult(meInput);
    const wrapped = extractReportSajuCharts({ me: result });
    expect(wrapped.me).not.toBeNull();
    expect(wrapped.partner).toBeNull();
    const direct = extractReportSajuCharts(result);
    expect(direct.me).not.toBeNull();
    expect(direct.partner).toBeNull();
  });

  it("궁합 리포트: { me, partner } 에서 두 원국을 모두 꺼낸다", () => {
    const charts = extractReportSajuCharts({
      me: fullResult(meInput),
      partner: fullResult(partnerInput),
    });
    expect(charts.me).not.toBeNull();
    expect(charts.partner).not.toBeNull();
    expect(charts.partner!.pillars.year.branchHanja).toBe(
      fullResult(partnerInput).pillars.year.branchHanja
    );
  });

  it("궁합인데 partner 가 없거나 깨져 있어도 본인 원국은 살린다", () => {
    const charts = extractReportSajuCharts({ me: fullResult(meInput), partner: {} });
    expect(charts.me).not.toBeNull();
    expect(charts.partner).toBeNull();
  });

  it("saju 가 없거나 구버전 형태여도 null 로 안전하다", () => {
    expect(extractReportSajuCharts(null)).toEqual({ me: null, partner: null });
    expect(extractReportSajuCharts({ dstApplied: true })).toEqual({ me: null, partner: null });
  });
});

describe("buildSajuPreviewFromInput — orders.saju_input 폴백 계산", () => {
  it("단품 주문 입력({ ...sajuInput, locale })으로 본인 원국을 다시 계산한다", () => {
    const preview = buildSajuPreviewFromInput({ ...meInput, locale: "ko" });
    expect(preview).not.toBeNull();
    expect(preview!.partner).toBeUndefined();
    const direct = fullResult(meInput);
    expect(preview!.me.pillars.day.stemHanja).toBe(direct.pillars.day.stemHanja);
    expect(preview!.me.fiveElements).toEqual(direct.fiveElements);
    expect(preview!.me.engineVersion).toBe(direct.engineVersion);
    expect(JSON.stringify(preview)).not.toContain("solarDate");
  });

  it("궁합 주문 입력({ me, partner, locale })은 두 원국을 모두 계산한다", () => {
    const preview = buildSajuPreviewFromInput({ me: meInput, partner: partnerInput, locale: "ja" });
    expect(preview).not.toBeNull();
    expect(preview!.partner).toBeDefined();
    expect(preview!.me.pillars.year.branchHanja).toBe(fullResult(meInput).pillars.year.branchHanja);
    expect(preview!.partner!.pillars.year.branchHanja).toBe(
      fullResult(partnerInput).pillars.year.branchHanja
    );
  });

  it("파기된 주문·잘못된 입력은 null (카드 생략)", () => {
    expect(buildSajuPreviewFromInput(null)).toBeNull();
    expect(buildSajuPreviewFromInput({ purged: true })).toBeNull();
    expect(buildSajuPreviewFromInput({ year: 1990 })).toBeNull();
    expect(buildSajuPreviewFromInput({ ...meInput, month: 13 })).toBeNull();
  });
});
