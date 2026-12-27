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
 * 출생지(지역)별 대표 경도와 진태양시 보정(분).
 * 보정(분) = (경도 − 135°) × 4. 도청 소재지·대표 도시 기준 근사치이며, 같은 도 안에서도
 * 수십 km 차이로 1~2분 정도 달라질 수 있다.
 * v3.10: 출생지 선택에 따라 서울(−32분) 대신 그 지역의 경도로 보정한다.
 */
export type BirthRegionCode =
  | "SEOUL"
  | "BUSAN"
  | "DAEGU"
  | "INCHEON"
  | "GWANGJU"
  | "DAEJEON"
  | "ULSAN"
  | "SEJONG"
  | "GYEONGGI"
  | "GANGWON"
  | "CHUNGBUK"
  | "CHUNGNAM"
  | "JEONBUK"
  | "JEONNAM"
  | "GYEONGBUK"
  | "GYEONGNAM"
  | "JEJU";

export interface BirthRegionOption {
  code: BirthRegionCode;
  names: { ko: string; en: string; ja: string };
  longitude: number;
  correctionMinutes: number;
}

export const BIRTH_REGIONS: readonly BirthRegionOption[] = [
  { code: "SEOUL", names: { ko: "서울", en: "Seoul", ja: "ソウル" }, longitude: 126.98, correctionMinutes: -32 },
  { code: "BUSAN", names: { ko: "부산", en: "Busan", ja: "プサン" }, longitude: 129.07, correctionMinutes: -24 },
  { code: "DAEGU", names: { ko: "대구", en: "Daegu", ja: "テグ" }, longitude: 128.6, correctionMinutes: -26 },
  { code: "INCHEON", names: { ko: "인천", en: "Incheon", ja: "インチョン" }, longitude: 126.7, correctionMinutes: -33 },
  { code: "GWANGJU", names: { ko: "광주", en: "Gwangju", ja: "クァンジュ" }, longitude: 126.85, correctionMinutes: -33 },
  { code: "DAEJEON", names: { ko: "대전", en: "Daejeon", ja: "テジョン" }, longitude: 127.38, correctionMinutes: -30 },
  { code: "ULSAN", names: { ko: "울산", en: "Ulsan", ja: "ウルサン" }, longitude: 129.31, correctionMinutes: -23 },
  { code: "SEJONG", names: { ko: "세종", en: "Sejong", ja: "セジョン" }, longitude: 127.29, correctionMinutes: -31 },
  { code: "GYEONGGI", names: { ko: "경기", en: "Gyeonggi", ja: "京畿" }, longitude: 127.0, correctionMinutes: -32 },
  { code: "GANGWON", names: { ko: "강원", en: "Gangwon", ja: "江原" }, longitude: 127.73, correctionMinutes: -29 },
  { code: "CHUNGBUK", names: { ko: "충북", en: "Chungbuk", ja: "忠北" }, longitude: 127.49, correctionMinutes: -30 },
  { code: "CHUNGNAM", names: { ko: "충남", en: "Chungnam", ja: "忠南" }, longitude: 126.66, correctionMinutes: -33 },
  { code: "JEONBUK", names: { ko: "전북", en: "Jeonbuk", ja: "全北" }, longitude: 127.15, correctionMinutes: -31 },
  { code: "JEONNAM", names: { ko: "전남", en: "Jeonnam", ja: "全南" }, longitude: 126.48, correctionMinutes: -34 },
  { code: "GYEONGBUK", names: { ko: "경북", en: "Gyeongbuk", ja: "慶北" }, longitude: 128.73, correctionMinutes: -25 },
  { code: "GYEONGNAM", names: { ko: "경남", en: "Gyeongnam", ja: "慶南" }, longitude: 128.68, correctionMinutes: -25 },
  { code: "JEJU", names: { ko: "제주", en: "Jeju", ja: "済州" }, longitude: 126.53, correctionMinutes: -34 },
] as const;

/** 기본 출생지(기존 동작과 동일한 서울 기준) */
export const DEFAULT_BIRTH_REGION: BirthRegionCode = "SEOUL";

export function isBirthRegionCode(value: unknown): value is BirthRegionCode {
  return typeof value === "string" && BIRTH_REGIONS.some((r) => r.code === value);
}

export function getBirthRegion(code: unknown): BirthRegionOption | null {
  if (typeof code !== "string") return null;
  return BIRTH_REGIONS.find((r) => r.code === code) ?? null;
}

/** 출생지별 진태양시 보정(분). 모르는 코드면 서울(−32분) 기준 */
export function correctionMinutesForRegion(code: unknown): number {
  return getBirthRegion(code)?.correctionMinutes ?? SAJU_POLICY.solarCorrectionMinutes;
}

/** 진태양시 보정 표시용 문자열: ko "−24분 (부산)" / en "−24 min (Busan)" / ja "−24分（プサン）" */
export function formatSolarCorrection(
  minutes: number,
  regionCode: unknown,
  locale: "ko" | "en" | "ja"
): string {
  const sign = minutes < 0 ? "−" : "+";
  const abs = Math.abs(minutes);
  const region = getBirthRegion(regionCode);
  if (locale === "en") return `${sign}${abs} min${region ? ` (${region.names.en})` : ""}`;
  if (locale === "ja") return `${sign}${abs}分${region ? `（${region.names.ja}）` : ""}`;
  return `${sign}${abs}분${region ? ` (${region.names.ko})` : ""}`;
}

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
  const region = getBirthRegion(input.birthRegion);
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
    // v3.10: 출생지(지역 경도)가 있으면 그 지역 기준, 없으면 서울(−32분) 기준
    birthRegion: region ? region.code : undefined,
    solarCorrectionMinutes: region
      ? region.correctionMinutes
      : SAJU_POLICY.solarCorrectionMinutes,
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
