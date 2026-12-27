import type { CalendarType, SajuInput, YajasiMode } from "./manseryeok";
import {
  getKoreaDstInfo,
  KOREA_DST_OFFSET_MINUTES,
  type KoreaDstMatch,
} from "./koreaDst";

/**
 * 방울동자 서비스 단일 만세력 정책 (UI 토글 노출 금지)
 * - 서울 경도(126.98°E) 기준 진태양시 보정 -32분
 * - 한국 과거 서머타임(1948~1951·1955~1960·1987~1988) 자동 감지 → 추가 -60분 (진태양시와 합산 시 -92분)
 *   ※ 서머타임 판별은 koreaDst.ts 공식 기간 테이블, 적용은 manseryeok.js 엔진이 수행
 * - 보정 시각 23:00(야자시)부터 다음 날 일주 적용(NEXT_DAY)
 */
export const SAJU_POLICY = {
  solarCorrectionMinutes: -32,
  dstAutoCorrection: true,
  dstCorrectionMinutes: KOREA_DST_OFFSET_MINUTES,
  yajasiMode: "NEXT_DAY" as YajasiMode,
  targetYear: 2027,
  targetYears: [2027, 2028, 2029],
} as const;

/**
 * 입력 폼에서 생년월일시를 입력하는 즉시 서머타임 해당 여부를 미리 확인한다(안내 배지용).
 * 실제 계산·보정은 서버의 manseryeok.js 엔진이 같은 함수로 판별해 적용하므로 결과가 일치한다.
 */
export function previewKoreaDst(
  calendarType: CalendarType,
  year: number,
  month: number,
  day: number,
  hour: number | null | undefined,
  minute: number | null | undefined,
  isTimeUnknown = false,
  isLeapMonth = false
): KoreaDstMatch {
  return getKoreaDstInfo(calendarType, year, month, day, hour, minute, isTimeUnknown, isLeapMonth);
}

export function withSajuPolicy(input: SajuInput): SajuInput {
  return {
    gender: input.gender,
    calendarType: input.calendarType ?? "SOLAR",
    year: input.year,
    month: input.month,
    day: input.day,
    isLeapMonth: input.calendarType === "LUNAR" ? Boolean(input.isLeapMonth) : false,
    hour: input.isTimeUnknown ? null : (input.hour ?? null),
    minute: input.isTimeUnknown ? null : (input.minute ?? 0),
    isTimeUnknown: Boolean(input.isTimeUnknown),
    solarCorrectionMinutes: SAJU_POLICY.solarCorrectionMinutes,
    yajasiMode: SAJU_POLICY.yajasiMode,
    targetYear: SAJU_POLICY.targetYear,
    targetYears: [...SAJU_POLICY.targetYears],
  };
}

export interface TwelveBranchTimeOption {
  code: string;
  label: string;
  rangeText: string;
  hour: number;
  minute: number;
  crossesMidnight?: boolean;
  notice?: string;
}

/**
 * 정확한 시각(HH:MM)을 모르는 사용자 전용 12지시 → 한국 벽시계 대표 시각 변환표
 * - 엔진이 -32분 보정을 수행하므로, 각 지지의 가운데 한국 벽시계 시각을 그대로 전달
 * - 자시(23:32~01:31)는 자정을 넘나들므로 새벽/밤을 구분해 날짜 확인을 받음
 */
export const TWELVE_BRANCH_TIME_OPTIONS: readonly TwelveBranchTimeOption[] = [
  {
    code: "JA_EARLY",
    label: "자시 (새벽)",
    rangeText: "00:00 ~ 01:31",
    hour: 0,
    minute: 30,
    crossesMidnight: true,
    notice: "자정(00:00)이 지난 새벽 출생인지 날짜를 한 번 더 확인해 주세요.",
  },
  {
    code: "CHUK",
    label: "축시",
    rangeText: "01:32 ~ 03:31",
    hour: 2,
    minute: 0,
  },
  {
    code: "IN",
    label: "인시",
    rangeText: "03:32 ~ 05:31",
    hour: 4,
    minute: 0,
  },
  {
    code: "MYO",
    label: "묘시",
    rangeText: "05:32 ~ 07:31",
    hour: 6,
    minute: 0,
  },
  {
    code: "JIN",
    label: "진시",
    rangeText: "07:32 ~ 09:31",
    hour: 8,
    minute: 0,
  },
  {
    code: "SA",
    label: "사시",
    rangeText: "09:32 ~ 11:31",
    hour: 10,
    minute: 0,
  },
  {
    code: "O",
    label: "오시",
    rangeText: "11:32 ~ 13:31",
    hour: 12,
    minute: 0,
  },
  {
    code: "MI",
    label: "미시",
    rangeText: "13:32 ~ 15:31",
    hour: 14,
    minute: 0,
  },
  {
    code: "SIN",
    label: "신시",
    rangeText: "15:32 ~ 17:31",
    hour: 16,
    minute: 0,
  },
  {
    code: "YU",
    label: "유시",
    rangeText: "17:32 ~ 19:31",
    hour: 18,
    minute: 0,
  },
  {
    code: "SUL",
    label: "술시",
    rangeText: "19:32 ~ 21:31",
    hour: 20,
    minute: 0,
  },
  {
    code: "HAE",
    label: "해시",
    rangeText: "21:32 ~ 23:31",
    hour: 22,
    minute: 0,
  },
  {
    code: "JA_LATE",
    label: "자시 (밤)",
    rangeText: "23:32 ~ 23:59",
    hour: 23,
    minute: 45,
    crossesMidnight: true,
    notice: "밤 11시 32분 이후 출생은 자정 전 날짜를 입력해 주세요. (명리 기준 익일 일주 자동 반영)",
  },
] as const;
