import { describe, expect, it } from "vitest";
import KoreanLunarCalendar from "korean-lunar-calendar";
import {
  calculateManseryeok,
  SajuInputError,
  type SajuResult,
} from "@/lib/saju/manseryeok";

function pillarStr(r: SajuResult) {
  const { year, month, day, hour } = r.pillars;
  const h = hour ? `${hour.stemHanja}${hour.branchHanja}` : "NULL";
  return `${year.stemHanja}${year.branchHanja} ${month.stemHanja}${month.branchHanja} ${day.stemHanja}${day.branchHanja} ${h}`;
}

describe("방울동자 만세력 엔진 v2 단위 테스트 (9대 필수 케이스)", () => {
  it("1. 1976-02-18 16:00 여 기본 설정 → 丙辰 庚寅 庚子 甲申, 보정 시각 15:28", () => {
    const res = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1976,
      month: 2,
      day: 18,
      hour: 16,
      minute: 0,
    });
    expect(pillarStr(res)).toBe("丙辰 庚寅 庚子 甲申");
    expect(res.inputNormalized.solarTimeAdjustedKST).toContain("T15:28:00");
  });

  // [2026-12-26 테스트 기대값 수정] 09:15(KST)는 진태양시 −32분 보정으로 08:43 → 辰시(진태양시 07:00~09:00, KST 07:32~09:31) → 壬辰이다.
  // 癸巳(사시)는 KST 09:32 이후부터라 보정 전 시각으로 오해한 초안의 기대값을 바꿨다. (연·월주 癸酉 乙丑은 그대로)
  it("2. 1994-02-04 09:15(입춘 전) → 癸酉 乙丑 辛酉 壬辰 / 10:32(입춘 후) → 甲戌 丙寅", () => {
    const before = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: 1994,
      month: 2,
      day: 4,
      hour: 9,
      minute: 15,
    });
    expect(pillarStr(before)).toBe("癸酉 乙丑 辛酉 壬辰");
    expect(before.inputNormalized.solarTimeAdjustedKST).toContain("T08:43:00");

    const after = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: 1994,
      month: 2,
      day: 4,
      hour: 10,
      minute: 32,
    });
    expect(`${after.pillars.year.stemHanja}${after.pillars.year.branchHanja}`).toBe("甲戌");
    expect(`${after.pillars.month.stemHanja}${after.pillars.month.branchHanja}`).toBe("丙寅");
  });

  it("3. 2026-02-04 05:03(입춘 직후) → 丙午 庚寅 / 05:01(직전) → 乙巳 己丑", () => {
    const after = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 2026,
      month: 2,
      day: 4,
      hour: 5,
      minute: 3,
    });
    expect(`${after.pillars.year.stemHanja}${after.pillars.year.branchHanja}`).toBe("丙午");
    expect(`${after.pillars.month.stemHanja}${after.pillars.month.branchHanja}`).toBe("庚寅");

    const before = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 2026,
      month: 2,
      day: 4,
      hour: 5,
      minute: 1,
    });
    expect(`${before.pillars.year.stemHanja}${before.pillars.year.branchHanja}`).toBe("乙巳");
    expect(`${before.pillars.month.stemHanja}${before.pillars.month.branchHanja}`).toBe("己丑");
  });

  it("4. 2024-02-04 17:20 → 癸卯 乙丑 / 17:35 → 甲辰 丙寅", () => {
    const before = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: 2024,
      month: 2,
      day: 4,
      hour: 17,
      minute: 20,
    });
    expect(`${before.pillars.year.stemHanja}${before.pillars.year.branchHanja}`).toBe("癸卯");
    expect(`${before.pillars.month.stemHanja}${before.pillars.month.branchHanja}`).toBe("乙丑");

    const after = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: 2024,
      month: 2,
      day: 4,
      hour: 17,
      minute: 35,
    });
    expect(`${after.pillars.year.stemHanja}${after.pillars.year.branchHanja}`).toBe("甲辰");
    expect(`${after.pillars.month.stemHanja}${after.pillars.month.branchHanja}`).toBe("丙寅");
  });

  it("5. 2026-01-15 23:40 → NEXT_DAY 일주 庚寅 / KEEP_DAY 일주 己丑", () => {
    const nextDay = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: 2026,
      month: 1,
      day: 15,
      hour: 23,
      minute: 40,
      yajasiMode: "NEXT_DAY",
    });
    expect(`${nextDay.pillars.day.stemHanja}${nextDay.pillars.day.branchHanja}`).toBe("庚寅");

    const keepDay = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: 2026,
      month: 1,
      day: 15,
      hour: 23,
      minute: 40,
      yajasiMode: "KEEP_DAY",
    });
    expect(`${keepDay.pillars.day.stemHanja}${keepDay.pillars.day.branchHanja}`).toBe("己丑");
  });

  it("6. 1987-07-15 10:00 → 서머타임 보정(utcOffsetMinutes: 600), 1987-07-15 09:00 표준시와 동일", () => {
    const dst = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1987,
      month: 7,
      day: 15,
      hour: 10,
      minute: 0,
    });
    expect(dst.inputNormalized.utcOffsetMinutes).toBe(600);
    expect(dst.inputNormalized.solarDateKST).toContain("T09:00:00");
    expect(dst.inputNormalized.solarTimeAdjustedKST).toContain("T08:28:00");
  });

  it("7. isTimeUnknown: true → 시주 null, 오행 합계 6, 2026-02-04는 연/월 경계 불확실 true", () => {
    const res = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 2026,
      month: 2,
      day: 4,
      isTimeUnknown: true,
    });
    expect(res.pillars.hour).toBeNull();
    const sum = Object.values(res.fiveElements).reduce((a, b) => a + b, 0);
    expect(sum).toBe(6);
    expect(res.boundary.yearBoundaryUncertain).toBe(true);
    expect(res.boundary.monthBoundaryUncertain).toBe(true);
  });

  it("8. 존재하지 않는 양력(2025-02-30) 및 잘못된 윤달 → SajuInputError", () => {
    expect(() =>
      calculateManseryeok({
        gender: "M",
        calendarType: "SOLAR",
        year: 2025,
        month: 2,
        day: 30,
        hour: 12,
      })
    ).toThrow(SajuInputError);

    expect(() =>
      calculateManseryeok({
        gender: "M",
        calendarType: "LUNAR",
        year: 2024,
        month: 2,
        day: 10,
        isLeapMonth: true, // 2024년에는 윤2월이 없음
        hour: 12,
      })
    ).toThrow(SajuInputError);
  });

  it("9. 음력 평달·윤달 변환 결과가 대응 양력 입력과 동일한 사주 산출", () => {
    // 평달: 1994년 음력 1월 1일
    const calNormal = new KoreanLunarCalendar();
    expect(calNormal.setLunarDate(1994, 1, 1, false)).toBe(true);
    const sNormal = calNormal.getSolarCalendar();

    const byLunarNormal = calculateManseryeok({
      gender: "F",
      calendarType: "LUNAR",
      year: 1994,
      month: 1,
      day: 1,
      hour: 14,
      minute: 0,
    });
    const bySolarNormal = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: sNormal.year,
      month: sNormal.month,
      day: sNormal.day,
      hour: 14,
      minute: 0,
    });
    expect(pillarStr(byLunarNormal)).toBe(pillarStr(bySolarNormal));

    // 윤달: 2023년 윤2월 1일
    const calLeap = new KoreanLunarCalendar();
    expect(calLeap.setLunarDate(2023, 2, 1, true)).toBe(true);
    const sLeap = calLeap.getSolarCalendar();

    const byLunarLeap = calculateManseryeok({
      gender: "M",
      calendarType: "LUNAR",
      year: 2023,
      month: 2,
      day: 1,
      isLeapMonth: true,
      hour: 10,
      minute: 30,
    });
    const bySolarLeap = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: sLeap.year,
      month: sLeap.month,
      day: sLeap.day,
      hour: 10,
      minute: 30,
    });
    expect(pillarStr(byLunarLeap)).toBe(pillarStr(bySolarLeap));
  });
});
