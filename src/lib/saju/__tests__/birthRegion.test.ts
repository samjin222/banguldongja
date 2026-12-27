import { describe, expect, it } from "vitest";
import {
  BIRTH_REGIONS,
  DEFAULT_BIRTH_REGION,
  correctionMinutesForRegion,
  formatSolarCorrection,
  getBirthRegion,
  withSajuPolicy,
} from "@/lib/saju/policy";
import { calculateManseryeok } from "@/lib/saju/manseryeok";
import { serializeSajuInput, parseSajuInput } from "@/lib/client/sajuStorage";

const lunarInput = (over: Record<string, unknown> = {}) =>
  ({
    gender: "M",
    calendarType: "LUNAR",
    year: 1975,
    month: 10,
    day: 25,
    isLeapMonth: false,
    hour: 3,
    minute: 0,
    isTimeUnknown: false,
    ...over,
  }) as any;

describe("출생지별 진태양시 보정 (v3.10)", () => {
  it("지역 표가 경도 공식 (경도−135)×4 와 맞는다", () => {
    for (const r of BIRTH_REGIONS) {
      expect(r.correctionMinutes).toBe(Math.round((r.longitude - 135) * 4));
    }
    expect(new Set(BIRTH_REGIONS.map((r) => r.code)).size).toBe(BIRTH_REGIONS.length);
    expect(getBirthRegion(DEFAULT_BIRTH_REGION)?.correctionMinutes).toBe(-32);
  });

  it("출생지를 모르면 서울(−32분) 기준", () => {
    expect(correctionMinutesForRegion(undefined)).toBe(-32);
    expect(correctionMinutesForRegion("UNKNOWN")).toBe(-32);
    expect(withSajuPolicy(lunarInput()).solarCorrectionMinutes).toBe(-32);
  });

  it("부산 출생이면 −24분으로 보정한다", () => {
    const pol = withSajuPolicy(lunarInput({ birthRegion: "BUSAN" }));
    expect(pol.birthRegion).toBe("BUSAN");
    expect(pol.solarCorrectionMinutes).toBe(-24);
    const r = calculateManseryeok(pol);
    expect(r.inputNormalized.solarCorrectionMinutes).toBe(-24);
    expect(r.inputNormalized.solarTimeAdjustedKST).toContain("02:36");
    // 03:00 부산(−24분) → 02:36 → 여전히 축시 辛丑 → 금 1개 (서울 기준과 같은 차트)
    expect(r.pillars.hour?.stemHanja).toBe("辛");
    expect(r.fiveElements.metal).toBe(1);
  });

  it("부산 03:30 은 인시(壬寅·금 0), 서울 03:30 은 축시(辛丑·금 1) — 경계가 8분 당겨진다", () => {
    const busan = calculateManseryeok(withSajuPolicy(lunarInput({ birthRegion: "BUSAN", hour: 3, minute: 30 })));
    const seoul = calculateManseryeok(withSajuPolicy(lunarInput({ birthRegion: "SEOUL", hour: 3, minute: 30 })));
    expect(busan.pillars.hour?.stemHanja).toBe("壬");
    expect(busan.fiveElements.metal).toBe(0);
    expect(seoul.pillars.hour?.stemHanja).toBe("辛");
    expect(seoul.fiveElements.metal).toBe(1);
  });

  it("표시 문자열은 로케일별로 나온다", () => {
    expect(formatSolarCorrection(-24, "BUSAN", "ko")).toBe("−24분 (부산)");
    expect(formatSolarCorrection(-24, "BUSAN", "en")).toBe("−24 min (Busan)");
    expect(formatSolarCorrection(-24, "BUSAN", "ja")).toBe("−24分（プサン）");
    expect(formatSolarCorrection(-32, null, "ko")).toBe("−32분");
  });

  it("저장/복원에서도 출생지가 유지된다", () => {
    const raw = serializeSajuInput(lunarInput({ birthRegion: "BUSAN" }));
    expect(parseSajuInput(raw)?.birthRegion).toBe("BUSAN");
    // 출생지 없는 옛 저장값은 그대로 서울 기준
    expect(parseSajuInput(serializeSajuInput(lunarInput()))?.birthRegion).toBeUndefined();
  });
});
