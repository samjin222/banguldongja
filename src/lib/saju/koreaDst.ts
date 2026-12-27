// src/lib/saju/koreaDst.ts
// ─────────────────────────────────────────────────────────────────────────────
// 한국 과거 서머타임(일광절약시간제) 공식 기간 테이블 + 판별 유틸
//
// [검증 출처 — 2026-12-27 확인]
// 1) 한국천문연구원(KASI) 만세력 「일광 절약 시간제 실시연혁」 (12회)
//    - 역학동 카페에 전재된 KASI 답변: https://m.cafe.daum.net/2040/MsI/27583
//    - 동일 연혁 전재: https://wjy148.tistory.com/1052 , https://guide.8-codes.com/lecture/elementary/08.html
// 2) 한국표준과학연구원(KRISS) 한국표준연력 「일광 절약 시간제 실시연혁」
//    - http://manse.kisti.re.kr/contents-2.html
//    ※ 이 표는 1950/1951/1955/1956 종료일을 "9월 11일 0시 / 9월 8일 / 9월 8일 / 9월 29일"로 적지만,
//      1956년은 국가기록원 원문 "9월 29일 24시"(= 9월 30일 0시)와 같고, 나머지도 종료일/전환시각 표기 차이로
//      KASI 연혁·IANA tzdb의 전환 시각(1950-09-10 00:00, 1951-09-09 00:00, 1955-09-09 00:00)과 같은 순간을 가리킨다.
// 3) 한국천문연구원 논문 「한국에서 최적의 일광절약시간제 시행기간에 대한 연구」 (2009)
//    - https://doi.org/10.5140/jass.2009.26.3.329 (한국은 1948~1988년 12회 시행)
// 4) 국가기록원 「기록으로 만나는 대한민국 > 서머타임제」
//    - https://theme.archives.go.kr/next/koreaOfRecord/summerTime.do
//    - 1956년 국무회의 안건(개시 5월 20일 0시, 종료 9월 29일 24시):
//      https://theme.archives.go.kr/next/chronology/archiveDetail.do?evntId=0049272167&flag=2&page=208&sort=
// 5) IANA Time Zone Database, Asia/Seoul (tzdata 2026e, Rule ROK 12개 구간) — https://www.iana.org/time-zones
//    - 로컬 Node v22 ICU(Asia/Seoul)로 전환 전후 오프셋(+9 / +9:30 / +10)을 직접 대조 확인
// 6) timeanddate.com — 1987·1988 서울 전환 시각
//    - https://www.timeanddate.com/time/change/south-korea/seoul?year=1987
//    - https://www.timeanddate.com/time/change/south-korea/seoul?year=1988
//
// [표기 규칙]
// - 1948~1960년: 시작일 00:00에 시계를 01:00으로 당기고, 종료일 00:00에 시계를 전날 23:00으로 되돌린다.
//   → DST가 실제로 가리키는 벽시계 구간은 [시작일 01:00, 종료일 00:00).
// - 1987~1988년: 시작일 02:00 → 03:00, 종료일 03:00 → 02:00.
//   → DST 벽시계 구간은 [시작일 03:00, 종료일 03:00). 종료일 02:00~02:59는 두 번 지나가며,
//     시각만으로는 구분할 수 없어 IANA tzdb/JS Date와 같은 "먼저 지나간 시각(서머타임)"으로 판정한다.
//
// [범위 주의]
// - 1954-03-21 ~ 1961-08-09 표준시 동경 127.5°(UTC+8:30) 보정은 이 파일에서 다루지 않는다.
//   (서머타임은 표준시와 별개로 "시계를 1시간 앞당긴 것"만 −60분으로 보정한다.
//    +8:30 표준시 보정은 manseryeok.js의 KOREA_STANDARD_UTC_OFFSETS에서 별도 처리.)
// ─────────────────────────────────────────────────────────────────────────────
import KoreanLunarCalendar from "korean-lunar-calendar";
import type { CalendarType } from "./manseryeok";

export interface KoreaDstPeriod {
  /** 시행 연도 */
  year: number;
  /** 공식 시작일 (YYYY-MM-DD, 시계를 앞당기는 날) */
  startDate: string;
  /** 공식 종료일 (YYYY-MM-DD, 시계를 되돌리는 날) */
  endDate: string;
  /** 시작일 시계 이동 전 시각 (HH:MM) — 예: 1987년 "02:00" → 03:00, 1948~1960년 "00:00" → 01:00 */
  jumpClock: string;
  /** 시작 직후 시계가 가리키는 첫 DST 벽시계 시각 (HH:MM) — DST 구간 시작(포함) */
  startWallClock: string;
  /** 종료 시계 이동 전 DST 벽시계 시각 (HH:MM) — DST 구간 끝(미포함) */
  endWallClock: string;
  /** 종료 시계를 되돌린 뒤의 표준시 벽시계 시각 (HH:MM) — 예: 1987년 "02:00" */
  endBackClock: string;
}

/**
 * 한국 서머타임 12개 구간 (공식 기록 검증값).
 * DST 벽시계 구간은 [startDate startWallClock, endDate endWallClock).
 */
export const KOREA_DST_PERIODS: readonly KoreaDstPeriod[] = Object.freeze([
  { year: 1948, startDate: "1948-06-01", endDate: "1948-09-13", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1949, startDate: "1949-04-03", endDate: "1949-09-11", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1950, startDate: "1950-04-01", endDate: "1950-09-10", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1951, startDate: "1951-05-06", endDate: "1951-09-09", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1955, startDate: "1955-05-05", endDate: "1955-09-09", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1956, startDate: "1956-05-20", endDate: "1956-09-30", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1957, startDate: "1957-05-05", endDate: "1957-09-22", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1958, startDate: "1958-05-04", endDate: "1958-09-21", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1959, startDate: "1959-05-03", endDate: "1959-09-20", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1960, startDate: "1960-05-01", endDate: "1960-09-18", jumpClock: "00:00", startWallClock: "01:00", endWallClock: "00:00", endBackClock: "23:00" },
  { year: 1987, startDate: "1987-05-10", endDate: "1987-10-11", jumpClock: "02:00", startWallClock: "03:00", endWallClock: "03:00", endBackClock: "02:00" },
  { year: 1988, startDate: "1988-05-08", endDate: "1988-10-09", jumpClock: "02:00", startWallClock: "03:00", endWallClock: "03:00", endBackClock: "02:00" },
] as const);

/** 서머타임으로 되돌려야 하는 분 (시계를 1시간 앞당겼으므로 −60분) */
export const KOREA_DST_OFFSET_MINUTES = -60;

export interface KoreaDstMatch {
  /** 서머타임 보정(−60분)을 적용해야 하는지. 시각 미상이면 확정할 수 없으므로 false */
  applied: boolean;
  /** 해당하는 서머타임 구간 (없으면 null) */
  period: KoreaDstPeriod | null;
  /** 해당 날짜가 서머타임 기간 안인지 (시각 미상이면 날짜 기준 포함 여부) */
  inPeriod: boolean;
  /** 출생 시각을 몰라 날짜만으로 판별했는지 */
  dateOnly: boolean;
  /** 전환일(경계일)이라 출생 시각에 따라 결과가 달라질 수 있는지 */
  boundary: boolean;
  /** 시작일 시계를 당기면서 사라진 시각(예: 1987-05-10 02:00~02:59)인지 */
  inTransitionGap: boolean;
  /** 종료일 시계를 되돌리면서 두 번 지나간 시각(예: 1987-10-11 02:00~02:59)인지 */
  inOverlapHour: boolean;
  /** 보정 분 (적용 시 −60, 미적용 시 0) */
  offsetMinutes: number;
}

const NO_MATCH: KoreaDstMatch = Object.freeze({
  applied: false,
  period: null,
  inPeriod: false,
  dateOnly: false,
  boundary: false,
  inTransitionGap: false,
  inOverlapHour: false,
  offsetMinutes: 0,
});

function parseDateParts(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y, m, d];
}

function parseClockParts(clock: string): [number, number] {
  const [hh, mm] = clock.split(":").map(Number);
  return [hh, mm];
}

/** YYYY-MM-DD HH:MM 비교용 정수 키 (연도 4자리 고정) */
function wallKey(y: number, m: number, d: number, hh: number, mi: number): number {
  return (((y * 100 + m) * 100 + d) * 100 + hh) * 100 + mi;
}

function dateKey(y: number, m: number, d: number): number {
  return (y * 100 + m) * 100 + d;
}

/** 시작일부터 DST가 끝나는 마지막 벽시계 분의 날짜까지 (날짜 기준 포함 범위) */
function lastDstDateOf(period: KoreaDstPeriod): [number, number, number] {
  const [ey, em, ed] = parseDateParts(period.endDate);
  const [eh, emi] = parseClockParts(period.endWallClock);
  // endWallClock이 00:00이면 마지막 DST 벽시계 분은 전날 23:59 → 날짜도 전날
  if (eh === 0 && emi === 0) {
    const prev = new Date(Date.UTC(ey, em - 1, ed) - 86400000);
    return [prev.getUTCFullYear(), prev.getUTCMonth() + 1, prev.getUTCDate()];
  }
  return [ey, em, ed];
}

/** 음력 → 양력 변환. 변환이 불가능하면 null */
export function toSolarYmd(
  calendarType: CalendarType,
  year: number,
  month: number,
  day: number,
  isLeapMonth = false
): { year: number; month: number; day: number } | null {
  if (calendarType !== "LUNAR") {
    return { year, month, day };
  }
  try {
    const cal = new KoreanLunarCalendar();
    const ok = cal.setLunarDate(year, month, day, Boolean(isLeapMonth));
    if (!ok) return null;
    const meta = cal.getLunarCalendar();
    if (isLeapMonth && !(meta && meta.intercalation)) return null;
    const s = cal.getSolarCalendar();
    return { year: s.year, month: s.month, day: s.day };
  } catch {
    return null;
  }
}

/**
 * 한국 과거 서머타임 판별.
 *
 * - 입력은 "당시 한국 시계로 적힌 생년월일시"(KST/KDT 벽시계). 음력이면 먼저 양력으로 변환한 뒤 판별한다.
 * - 시각을 모르는 경우(isTimeUnknown=true 또는 hour=null): 날짜만으로 기간 포함 여부(inPeriod)와
 *   경계일 여부(boundary)를 반환하고, applied=false·offsetMinutes=0 (시각 미상이면 −60분 보정을 확정 적용하지 않음).
 * - 시각이 있는 경우: DST 벽시계 구간 [시작일 첫 DST 시각, 종료일 되돌림 직전 시각) 이면 applied=true, offsetMinutes=-60.
 */
export function getKoreaDstInfo(
  calendarType: CalendarType,
  year: number,
  month: number,
  day: number,
  hour: number | null | undefined,
  minute: number | null | undefined,
  isTimeUnknown = false,
  isLeapMonth = false
): KoreaDstMatch {
  const solar = toSolarYmd(calendarType, year, month, day, isLeapMonth);
  if (!solar) return NO_MATCH;

  const timeUnknown =
    isTimeUnknown || hour === null || hour === undefined || !Number.isFinite(hour);
  const hh = timeUnknown ? 0 : Number(hour);
  const mi = timeUnknown ? 0 : Number.isFinite(minute) && minute !== null && minute !== undefined ? Number(minute) : 0;

  for (let i = 0; i < KOREA_DST_PERIODS.length; i++) {
    const period = KOREA_DST_PERIODS[i];
    if (period.year !== solar.year) continue;

    const [sy, sm, sd] = parseDateParts(period.startDate);
    const [swh, swm] = parseClockParts(period.startWallClock);
    const [ey, em, ed] = parseDateParts(period.endDate);
    const [ewh, ewm] = parseClockParts(period.endWallClock);
    const startWall = wallKey(sy, sm, sd, swh, swm);
    const endWall = wallKey(ey, em, ed, ewh, ewm);

    // 시작일 00:00→01:00 (또는 02:00→03:00) 처럼 시계를 당겨 사라진 시각
    const [jwh, jwm] = parseClockParts(period.jumpClock);
    const jumpStart = wallKey(sy, sm, sd, jwh, jwm);
    // 종료일 시계를 되돌리면서 두 번 지나간 1시간의 시작 (되돌림 직전 60분, 예: 03:00→02:00이면 02:00,
    // 00:00→전날 23:00이면 전날 23:00)
    const overlapStartD = new Date(Date.UTC(ey, em - 1, ed, ewh, ewm) - 60 * 60000);
    const overlapStartWall = wallKey(
      overlapStartD.getUTCFullYear(),
      overlapStartD.getUTCMonth() + 1,
      overlapStartD.getUTCDate(),
      overlapStartD.getUTCHours(),
      overlapStartD.getUTCMinutes()
    );

    const day = dateKey(solar.year, solar.month, solar.day);
    const startDayKey = dateKey(sy, sm, sd);
    const [ly, lm, ld] = lastDstDateOf(period);
    const lastDstDayKey = dateKey(ly, lm, ld);

    if (timeUnknown) {
      const inPeriod = day >= startDayKey && day <= lastDstDayKey;
      if (!inPeriod) return NO_MATCH;
      const boundary = day === startDayKey || day === lastDstDayKey;
      return {
        applied: false,
        period,
        inPeriod: true,
        dateOnly: true,
        boundary,
        inTransitionGap: false,
        inOverlapHour: false,
        offsetMinutes: 0,
      };
    }

    const w = wallKey(solar.year, solar.month, solar.day, hh, mi);
    const inTransitionGap = solar.month === sm && solar.day === sd && w >= jumpStart && w < startWall;
    const inOverlapHour = w >= overlapStartWall && w < endWall;

    if (w >= startWall && w < endWall) {
      return {
        applied: true,
        period,
        inPeriod: true,
        dateOnly: false,
        boundary: day === startDayKey || day === lastDstDayKey,
        inTransitionGap: false,
        inOverlapHour,
        offsetMinutes: KOREA_DST_OFFSET_MINUTES,
      };
    }

    // 기간 밖이지만 전환일 경계(사라진 시각·당일 00:00~01:00 등)인 경우 안내용 정보를 남긴다.
    const sameYearBoundaryDay = day === startDayKey || day === lastDstDayKey;
    if (sameYearBoundaryDay) {
      return {
        applied: false,
        period,
        inPeriod: false,
        dateOnly: false,
        boundary: true,
        inTransitionGap,
        inOverlapHour,
        offsetMinutes: 0,
      };
    }
    return NO_MATCH;
  }

  return NO_MATCH;
}

/** 기간 표시용 라벨 (예: "1987년 서머타임 (1987-05-10 ~ 1987-10-11)") */
export function formatKoreaDstPeriodLabel(period: KoreaDstPeriod): string {
  return `${period.year}년 서머타임 (${period.startDate} ~ ${period.endDate})`;
}

/** 서머타임 기간이 시행된 전체 연도 목록 */
export function getKoreaDstYears(): number[] {
  return KOREA_DST_PERIODS.map((p) => p.year);
}
