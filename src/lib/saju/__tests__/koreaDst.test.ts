import { describe, expect, it } from "vitest";
import KoreanLunarCalendar from "korean-lunar-calendar";
import {
  calculateManseryeok,
  koreaUtcOffsetMinute,
  type SajuResult,
} from "@/lib/saju/manseryeok";
import {
  KOREA_DST_PERIODS,
  formatKoreaDstPeriodLabel,
  getKoreaDstInfo,
  getKoreaDstYears,
} from "@/lib/saju/koreaDst";
import { REPORT_PART_SPECS, buildPartUserPrompt } from "@/lib/ai/prompts";
import { previewKoreaDst } from "@/lib/saju/policy";

function pillarStr(r: SajuResult) {
  const { year, month, day, hour } = r.pillars;
  const h = hour ? `${hour.stemHanja}${hour.branchHanja}` : "NULL";
  return `${year.stemHanja}${year.branchHanja} ${month.stemHanja}${month.branchHanja} ${day.stemHanja}${day.branchHanja} ${h}`;
}

function dstOf(year: number, month: number, day: number, hour: number, minute: number) {
  return getKoreaDstInfo("SOLAR", year, month, day, hour, minute, false);
}

describe("한국 서머타임 공식 기간 테이블", () => {
  it("1948~1951, 1955~1960, 1987~1988년 총 12개 구간만 존재한다(1961년·1952~1954년·1986/1989년 없음)", () => {
    expect(KOREA_DST_PERIODS).toHaveLength(12);
    expect(getKoreaDstYears()).toEqual([
      1948, 1949, 1950, 1951, 1955, 1956, 1957, 1958, 1959, 1960, 1987, 1988,
    ]);
    expect(getKoreaDstYears()).not.toContain(1961);
    expect(getKoreaDstYears()).not.toContain(1954);
  });

  it("각 구간의 시작·종료 날짜와 시각이 KASI/IANA tzdb 기록과 일치한다", () => {
    const rows = KOREA_DST_PERIODS.map((p) => [
      p.year,
      p.startDate,
      p.endDate,
      p.jumpClock,
      p.startWallClock,
      p.endWallClock,
      p.endBackClock,
    ]);
    expect(rows).toEqual([
      [1948, "1948-06-01", "1948-09-13", "00:00", "01:00", "00:00", "23:00"],
      [1949, "1949-04-03", "1949-09-11", "00:00", "01:00", "00:00", "23:00"],
      [1950, "1950-04-01", "1950-09-10", "00:00", "01:00", "00:00", "23:00"],
      [1951, "1951-05-06", "1951-09-09", "00:00", "01:00", "00:00", "23:00"],
      [1955, "1955-05-05", "1955-09-09", "00:00", "01:00", "00:00", "23:00"],
      [1956, "1956-05-20", "1956-09-30", "00:00", "01:00", "00:00", "23:00"],
      [1957, "1957-05-05", "1957-09-22", "00:00", "01:00", "00:00", "23:00"],
      [1958, "1958-05-04", "1958-09-21", "00:00", "01:00", "00:00", "23:00"],
      [1959, "1959-05-03", "1959-09-20", "00:00", "01:00", "00:00", "23:00"],
      [1960, "1960-05-01", "1960-09-18", "00:00", "01:00", "00:00", "23:00"],
      [1987, "1987-05-10", "1987-10-11", "02:00", "03:00", "03:00", "02:00"],
      [1988, "1988-05-08", "1988-10-09", "02:00", "03:00", "03:00", "02:00"],
    ]);
  });

  it("기간 라벨은 연도와 시작·종료일을 담는다", () => {
    const p1987 = KOREA_DST_PERIODS.find((p) => p.year === 1987)!;
    expect(formatKoreaDstPeriodLabel(p1987)).toBe(
      "1987년 서머타임 (1987-05-10 ~ 1987-10-11)"
    );
  });
});

describe("1987·1988년 서머타임 경계 판별", () => {
  it("1987년 시작(5/10 02:00→03:00) 직전·사라진 시각·직후", () => {
    const before = dstOf(1987, 5, 9, 23, 59);
    expect(before.applied).toBe(false);
    expect(before.period).toBeNull();

    const justBefore = dstOf(1987, 5, 10, 1, 59);
    expect(justBefore.applied).toBe(false);
    expect(justBefore.boundary).toBe(true);

    const gap = dstOf(1987, 5, 10, 2, 30);
    expect(gap.applied).toBe(false);
    expect(gap.inTransitionGap).toBe(true);
    expect(gap.boundary).toBe(true);

    const after = dstOf(1987, 5, 10, 3, 0);
    expect(after.applied).toBe(true);
    expect(after.offsetMinutes).toBe(-60);
    expect(after.period?.year).toBe(1987);
    expect(after.boundary).toBe(true);
  });

  it("1987년 종료(10/11 03:00→02:00) 직전·두 번 지나간 시각·직후", () => {
    const before = dstOf(1987, 10, 11, 1, 59);
    expect(before.applied).toBe(true);
    expect(before.inOverlapHour).toBe(false);

    const overlap = dstOf(1987, 10, 11, 2, 30);
    expect(overlap.applied).toBe(true);
    expect(overlap.inOverlapHour).toBe(true);
    expect(overlap.boundary).toBe(true);

    const justAfter = dstOf(1987, 10, 11, 3, 0);
    expect(justAfter.applied).toBe(false);
    expect(justAfter.offsetMinutes).toBe(0);
    expect(justAfter.boundary).toBe(true);

    const later = dstOf(1987, 10, 12, 0, 0);
    expect(later.applied).toBe(false);
    expect(later.period).toBeNull();
  });

  it("1988년 시작(5/8 02:00→03:00)·종료(10/9 03:00→02:00) 직전/직후", () => {
    expect(dstOf(1988, 5, 8, 1, 59).applied).toBe(false);
    expect(dstOf(1988, 5, 8, 2, 30).inTransitionGap).toBe(true);
    expect(dstOf(1988, 5, 8, 3, 0).applied).toBe(true);

    const overlap = dstOf(1988, 10, 9, 2, 30);
    expect(overlap.applied).toBe(true);
    expect(overlap.inOverlapHour).toBe(true);
    expect(dstOf(1988, 10, 9, 3, 0).applied).toBe(false);
    expect(dstOf(1988, 10, 8, 23, 59).applied).toBe(true);
  });

  it("koreaUtcOffsetMinute도 서머타임 구간에서 +60분(UTC+10)을 반영한다", () => {
    expect(koreaUtcOffsetMinute(1987, 5, 10, 1, 59)).toBe(540);
    expect(koreaUtcOffsetMinute(1987, 5, 10, 3, 0)).toBe(600);
    expect(koreaUtcOffsetMinute(1987, 7, 15, 10, 0)).toBe(600);
    expect(koreaUtcOffsetMinute(1987, 10, 11, 2, 30)).toBe(600);
    expect(koreaUtcOffsetMinute(1987, 10, 11, 3, 0)).toBe(540);
    expect(koreaUtcOffsetMinute(1988, 7, 15, 10, 0)).toBe(600);
  });
});

describe("1948~1951·1955~1960년 대표 날짜", () => {
  const samples: [number, number, number, number][] = [
    [1948, 6, 1, 1],
    [1948, 7, 15, 12],
    [1948, 9, 12, 23],
    [1949, 4, 3, 1],
    [1949, 7, 1, 9],
    [1950, 4, 1, 1],
    [1950, 8, 15, 15],
    [1951, 5, 6, 1],
    [1951, 8, 1, 10],
    [1955, 5, 5, 1],
    [1955, 7, 15, 10],
    [1956, 5, 20, 1],
    [1956, 8, 15, 12],
    [1957, 5, 5, 1],
    [1957, 7, 7, 7],
    [1958, 5, 4, 1],
    [1958, 8, 8, 8],
    [1959, 5, 3, 1],
    [1959, 9, 19, 22],
    [1960, 5, 1, 1],
    [1960, 8, 15, 12],
  ];

  it("각 해 대표 날짜에서 applied=true, offsetMinutes=-60, 해당 연도 period", () => {
    for (const [y, m, d, h] of samples) {
      const info = dstOf(y, m, d, h, 0);
      expect(info.applied, `${y}-${m}-${d} ${h}:00`).toBe(true);
      expect(info.offsetMinutes).toBe(-60);
      expect(info.period?.year).toBe(y);
    }
  });

  it("1948~1960년 전환 경계: 시작일 00시대는 사라진 시각, 01:00부터 적용 / 종료일 00:00부터 미적용", () => {
    const gap1948 = dstOf(1948, 6, 1, 0, 30);
    expect(gap1948.applied).toBe(false);
    expect(gap1948.inTransitionGap).toBe(true);
    expect(dstOf(1948, 6, 1, 1, 0).applied).toBe(true);

    const last1955 = dstOf(1955, 9, 8, 23, 30);
    expect(last1955.applied).toBe(true);
    expect(last1955.inOverlapHour).toBe(true);
    expect(dstOf(1955, 9, 9, 0, 0).applied).toBe(false);

    expect(dstOf(1950, 9, 9, 23, 59).applied).toBe(true);
    expect(dstOf(1950, 9, 10, 0, 0).applied).toBe(false);
    expect(dstOf(1951, 9, 8, 23, 59).applied).toBe(true);
    expect(dstOf(1951, 9, 9, 0, 0).applied).toBe(false);
    expect(dstOf(1956, 9, 29, 23, 59).applied).toBe(true);
    expect(dstOf(1956, 9, 30, 0, 0).applied).toBe(false);
    expect(dstOf(1960, 9, 18, 0, 0).applied).toBe(false);
  });

  it("서머타임이 없던 해(1952~1954, 1961, 1986, 1989)는 적용되지 않는다", () => {
    expect(dstOf(1952, 7, 15, 12, 0).applied).toBe(false);
    expect(dstOf(1954, 7, 15, 12, 0).applied).toBe(false);
    expect(dstOf(1961, 7, 15, 12, 0).applied).toBe(false);
    expect(dstOf(1986, 7, 15, 12, 0).applied).toBe(false);
    expect(dstOf(1989, 7, 15, 12, 0).applied).toBe(false);
  });
});

describe("만세력 엔진 연동 — 서머타임 −60분 + 진태양시 −32분", () => {
  it("1987-07-15 10:00 → utcOffset 600, 표준시 09:00, 보정 08:28(총 −92분), 메타데이터 채움", () => {
    const r = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1987,
      month: 7,
      day: 15,
      hour: 10,
      minute: 0,
    });
    expect(r.dstApplied).toBe(true);
    expect(r.dstOffsetMinutes).toBe(-60);
    expect(r.dstPeriodLabel).toBe("1987년 서머타임 (1987-05-10 ~ 1987-10-11)");
    expect(r.dstPeriod).toEqual({
      year: 1987,
      startDate: "1987-05-10",
      endDate: "1987-10-11",
    });
    expect(r.inputNormalized.utcOffsetMinutes).toBe(600);
    expect(r.inputNormalized.solarDateKST).toContain("1987-07-15T09:00:00");
    expect(r.inputNormalized.solarTimeAdjustedKST).toContain("1987-07-15T08:28:00");
    expect(r.warnings.some((w) => w.includes("서머타임"))).toBe(true);
  });

  it("1955-07-15 10:00 → 서머타임 −60분 적용(총 UTC+9:30), 당시 표준시 +8:30 보정은 별도 유지", () => {
    const r = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1955,
      month: 7,
      day: 15,
      hour: 10,
      minute: 0,
    });
    expect(r.dstApplied).toBe(true);
    expect(r.dstOffsetMinutes).toBe(-60);
    expect(r.dstPeriodLabel).toContain("1955년 서머타임");
    expect(r.inputNormalized.utcOffsetMinutes).toBe(570);
    expect(r.inputNormalized.solarDateKST).toContain("1955-07-15T09:30:00");
    expect(r.inputNormalized.solarTimeAdjustedKST).toContain("1955-07-15T08:58:00");
  });

  it("자정 경계: 1987-07-15 00:20(KDT) → 전날 22:48, 일주·시주가 전날 기준으로 바뀐다", () => {
    const dst = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1987,
      month: 7,
      day: 15,
      hour: 0,
      minute: 20,
    });
    // 00:20 KDT = 7/14 23:20 KST → 진태양시 −32분 = 7/14 22:48
    expect(dst.inputNormalized.solarTimeAdjustedKST).toContain("1987-07-14T22:48:00");
    expect(dst.dstApplied).toBe(true);
    expect(pillarStr(dst)).toBe("丁卯 丁未 甲子 乙亥");
    // 7/14 일주(甲子)와 같고, 7/15 일주(乙丑)와 다르다
    expect(dst.pillars.day.stemHanja + dst.pillars.day.branchHanja).toBe("甲子");
    expect(dst.pillars.hour?.branchHanja).toBe("亥");
    const sameDateNoon = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1987,
      month: 7,
      day: 14,
      hour: 12,
      minute: 0,
    });
    expect(sameDateNoon.pillars.day.stemHanja + sameDateNoon.pillars.day.branchHanja).toBe(
      "甲子"
    );
    expect(dst.inputNormalized.solarDate).toBe("1987-07-15");
  });

  it("절입 경계: 1987-07-08 00:45 KDT는 표준시 7/7 23:45(소서 00:39 이전) → 월주가 午月로 남는다", () => {
    // 소서(小暑) 1987-07-08 00:39 KST. 같은 시각을 서머타임 없이 보면 00:45 > 00:39라 未月가 되지만,
    // 서머타임 보정(00:45 KDT = 전날 23:45 KST)으로 절입 전 → 午月가 맞다.
    const beforeTerm = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1987,
      month: 7,
      day: 8,
      hour: 0,
      minute: 45,
    });
    expect(beforeTerm.dstApplied).toBe(true);
    expect(beforeTerm.pillars.month.branchHanja).toBe("午");
    expect(beforeTerm.pillars.month.stemHanja + beforeTerm.pillars.month.branchHanja).toBe("丙午");

    // 01:39 KDT = 00:39 KST(절입 시각) 이후 → 未月
    const afterTerm = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1987,
      month: 7,
      day: 8,
      hour: 1,
      minute: 39,
    });
    expect(afterTerm.pillars.month.stemHanja + afterTerm.pillars.month.branchHanja).toBe("丁未");
  });

  it("음력 입력: 양력 변환 후 서머타임 판별 — 같은 양력 입력과 결과가 일치한다", () => {
    // 1987년 음력 6월 1일 = 양력 1987-06-26
    const cal = new KoreanLunarCalendar();
    expect(cal.setLunarDate(1987, 6, 1, false)).toBe(true);
    const solar = cal.getSolarCalendar();
    expect([solar.year, solar.month, solar.day]).toEqual([1987, 6, 26]);

    const lunarInfo = getKoreaDstInfo("LUNAR", 1987, 6, 1, 10, 0, false);
    const solarInfo = getKoreaDstInfo(
      "SOLAR",
      solar.year,
      solar.month,
      solar.day,
      10,
      0,
      false
    );
    expect(lunarInfo.applied).toBe(true);
    expect(lunarInfo.period?.year).toBe(1987);
    expect(lunarInfo.offsetMinutes).toBe(-60);
    expect(lunarInfo).toEqual(solarInfo);

    const byLunar = calculateManseryeok({
      gender: "M",
      calendarType: "LUNAR",
      year: 1987,
      month: 6,
      day: 1,
      hour: 10,
      minute: 0,
    });
    const bySolar = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: solar.year,
      month: solar.month,
      day: solar.day,
      hour: 10,
      minute: 0,
    });
    expect(pillarStr(byLunar)).toBe(pillarStr(bySolar));
    expect(byLunar.dstApplied).toBe(true);
    expect(byLunar.dstOffsetMinutes).toBe(-60);
    expect(byLunar.dstPeriodLabel).toBe("1987년 서머타임 (1987-05-10 ~ 1987-10-11)");

    // 음력이지만 양력으로 바꾸면 서머타임 기간 밖인 날(1987년 음력 12월 1일 → 양력 1988-01-19)
    const outside = getKoreaDstInfo("LUNAR", 1987, 12, 1, 10, 0, false);
    expect(outside.applied).toBe(false);
    expect(outside.period).toBeNull();
  });

  it("출생 시각 미상: 시주 없이 계산하고, 날짜가 기간 내이면 안내 정보만 남긴다(보정 미적용)", () => {
    const unknownIn = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1987,
      month: 7,
      day: 15,
      isTimeUnknown: true,
    });
    expect(unknownIn.pillars.hour).toBeNull();
    expect(unknownIn.dstApplied).toBe(false);
    expect(unknownIn.dstOffsetMinutes).toBe(0);
    expect(unknownIn.dstInPeriod).toBe(true);
    expect(unknownIn.dstPeriod).toEqual({
      year: 1987,
      startDate: "1987-05-10",
      endDate: "1987-10-11",
    });
    expect(unknownIn.dstPeriodLabel).toBeNull();
    expect(unknownIn.inputNormalized.utcOffsetMinutes).toBe(540);
    expect(unknownIn.warnings.some((w) => w.includes("서머타임"))).toBe(true);

    const unknownOut = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1987,
      month: 11,
      day: 15,
      isTimeUnknown: true,
    });
    expect(unknownOut.dstApplied).toBe(false);
    expect(unknownOut.dstInPeriod).toBe(false);
    expect(unknownOut.dstPeriod).toBeNull();

    // 시각 인자를 비워도 안전
    const noTimeArgs = getKoreaDstInfo("SOLAR", 1987, 7, 15, null, null, true);
    expect(noTimeArgs.applied).toBe(false);
    expect(noTimeArgs.dateOnly).toBe(true);
    expect(noTimeArgs.inPeriod).toBe(true);

    // 경계일(전환일)은 시각을 모르면 boundary=true
    const boundaryUnknown = getKoreaDstInfo("SOLAR", 1987, 5, 10, null, null, true);
    expect(boundaryUnknown.applied).toBe(false);
    expect(boundaryUnknown.boundary).toBe(true);
    expect(boundaryUnknown.inPeriod).toBe(true);
  });

  it("비-서머타임 날짜는 dstApplied=false, dstOffsetMinutes=0, dstPeriodLabel=null", () => {
    const r = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1976,
      month: 2,
      day: 18,
      hour: 16,
      minute: 0,
    });
    expect(r.dstApplied).toBe(false);
    expect(r.dstOffsetMinutes).toBe(0);
    expect(r.dstPeriodLabel).toBeNull();
    expect(r.dstPeriod).toBeNull();
    expect(r.dstInPeriod).toBe(false);
    expect(r.inputNormalized.utcOffsetMinutes).toBe(540);
    expect(r.inputNormalized.solarTimeAdjustedKST).toContain("1976-02-18T15:28:00");

    const r1986 = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: 1986,
      month: 7,
      day: 15,
      hour: 10,
      minute: 0,
    });
    expect(r1986.dstApplied).toBe(false);
    expect(r1986.dstOffsetMinutes).toBe(0);
    expect(r1986.inputNormalized.solarTimeAdjustedKST).toContain("1986-07-15T09:28:00");
  });
});

describe("정책·프롬프트 연동", () => {
  it("previewKoreaDst(폼 미리보기)가 엔진과 같은 판별을 돌려준다", () => {
    const preview = previewKoreaDst("SOLAR", 1987, 7, 15, 10, 0, false);
    expect(preview.applied).toBe(true);
    expect(preview.offsetMinutes).toBe(-60);
    expect(preview.period?.year).toBe(1987);
  });

  it("AI 리포트 프롬프트에 '한국 서머타임(−60분) 자동 보정 적용됨' 한 줄 메모가 들어간다", () => {
    const me = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1987,
      month: 7,
      day: 15,
      hour: 10,
      minute: 0,
    });
    const part = REPORT_PART_SPECS.SAJU_LIFETIME[0];
    const prompt = buildPartUserPrompt("SAJU_LIFETIME", part, { me }, "ko");
    expect(prompt).toContain("한국 서머타임(−60분) 자동 보정 적용됨");
    expect(prompt).toContain("1987년 서머타임");

    // 궁합: 상대방에게도 서머타임 메모가 별도로 들어간다
    const partner = calculateManseryeok({
      gender: "M",
      calendarType: "SOLAR",
      year: 1988,
      month: 6,
      day: 1,
      hour: 9,
      minute: 0,
    });
    const compatPart = REPORT_PART_SPECS.COMPATIBILITY[0];
    const compatPrompt = buildPartUserPrompt(
      "COMPATIBILITY",
      compatPart,
      { me, partner },
      "ko"
    );
    expect(compatPrompt).toContain("[본인 서머타임 보정]");
    expect(compatPrompt).toContain("[상대방 서머타임 보정]");
  });

  it("서머타임이 아닌 출생자 프롬프트에는 서머타임 보정 메모가 들어가지 않는다", () => {
    const me = calculateManseryeok({
      gender: "F",
      calendarType: "SOLAR",
      year: 1976,
      month: 2,
      day: 18,
      hour: 16,
      minute: 0,
    });
    const part = REPORT_PART_SPECS.SAJU_LIFETIME[0];
    const prompt = buildPartUserPrompt("SAJU_LIFETIME", part, { me }, "ko");
    expect(prompt).not.toContain("서머타임 보정");
  });
});
