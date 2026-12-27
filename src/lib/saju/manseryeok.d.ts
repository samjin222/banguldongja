// 방울동자 만세력 엔진 v2 타입 선언 (manseryeok.js 와 같은 폴더에 두세요)

export type Gender = "M" | "F";
export type CalendarType = "SOLAR" | "LUNAR";
export type YajasiMode = "KEEP_DAY" | "NEXT_DAY";
export type FiveElement = "wood" | "fire" | "earth" | "metal" | "water";

export interface SajuInput {
  gender: Gender;
  /** 기본 "SOLAR" */
  calendarType?: CalendarType;
  year: number;
  month: number;
  day: number;
  /** calendarType === "LUNAR" 일 때만 */
  isLeapMonth?: boolean;
  /** 0~23. 태어난 시 모름이면 생략하거나 null */
  hour?: number | null;
  minute?: number | null;
  isTimeUnknown?: boolean;
  /** 진태양시 보정(분). 기본 -32 (서울 127°E) */
  solarCorrectionMinutes?: number;
  /** 출생지 지역 코드(v3.10, 예: "SEOUL" | "BUSAN"). withSajuPolicy가 이 값으로 보정 분을 정한다 */
  birthRegion?: string;
  /** 자시(보정 시각 23:00~) 일주 전환 정책. 기본 "NEXT_DAY" */
  yajasiMode?: YajasiMode;
  /** 세운 기준 연도. 기본 2027 */
  targetYear?: number;
  /** 세운을 낼 연도 목록. 기본 [2027, 2028, 2029] */
  targetYears?: number[];
  /** 현재 대운 계산 기준일 "YYYY-MM-DD" (미지정 시 오늘 KST) */
  referenceDate?: string;
}

export interface HiddenStem {
  stem: string;
  stemHanja: string;
  tenGod: string;
}

export interface Pillar {
  stem: string;
  stemHanja: string;
  branch: string;
  branchHanja: string;
  stemElement: FiveElement;
  branchElement: FiveElement;
  /** 천간 십성 (일주는 "일간(본원)") */
  tenGod: string;
  /** 지지 본기(本氣) 십성 */
  branchTenGod: string;
  /** 지장간 (본기→중기→여기) */
  hiddenStems: HiddenStem[];
}

export interface DaewoonCycle {
  age: number;
  ganji: string;
  stem: string;
  branch: string;
  tenGod: string;
  branchTenGod: string;
}

export interface SaeunItem {
  year: number;
  ganji: string;
  stem: string;
  branch: string;
  stemTenGod: string;
  branchTenGod: string;
}

export interface MonthlyItem {
  month: number;
  fromKST: string;
  toKST: string;
  monthBranch: string;
  monthBranchHanja: string;
  ganji: string;
  stemTenGod: string;
  branchTenGod: string;
}

export interface KoreaDstPeriodMeta {
  year: number;
  /** 서머타임 시작일 (YYYY-MM-DD) */
  startDate: string;
  /** 서머타임 종료일 (YYYY-MM-DD) */
  endDate: string;
}

export interface SajuResult {
  engineVersion: string;
  /** 한국 과거 서머타임(−60분) 자동 보정 적용 여부 (출생 시각을 아는 경우에만 true) */
  dstApplied: boolean;
  /** 적용된 서머타임 보정 분 (적용 시 -60, 미적용 시 0) */
  dstOffsetMinutes: number;
  /** 적용된 서머타임 기간 라벨 (예: "1987년 서머타임 (1987-05-10 ~ 1987-10-11)") */
  dstPeriodLabel?: string | null;
  /** 해당 서머타임 기간 메타 (기간 내 출생이 아니면 null) */
  dstPeriod?: KoreaDstPeriodMeta | null;
  /** 날짜가 서머타임 기간 안인지 (시각 미상이면 날짜 기준 포함 여부) */
  dstInPeriod?: boolean;
  /** 서머타임 전환일(경계일) 여부 */
  dstBoundary?: boolean;
  inputNormalized: {
    gender: Gender;
    calendarType: CalendarType;
    lunarDate: { year: number; month: number; day: number; isLeapMonth: boolean } | null;
    solarDate: string;
    birthTimeClock: string | null;
    isTimeUnknown: boolean;
    utcOffsetMinutes: number;
    solarCorrectionMinutes: number;
    birthRegion?: string | null;
    yajasiMode: YajasiMode;
    solarDateKST: string;
    solarTimeAdjustedKST: string;
    sunLongitudeDeg: number;
  };
  pillars: {
    year: Pillar;
    month: Pillar;
    day: Pillar;
    hour: Pillar | null;
  };
  fiveElements: Record<FiveElement, number>;
  daewoon: {
    direction: "순행" | "역행";
    startAge: number;
    startAgeDetail: { years: number; months: number };
    currentIndex: number;
    cycles: DaewoonCycle[];
  };
  targetYearFortune: {
    year: number;
    ganji: string;
    stemTenGod: string;
    branchTenGod: string;
  };
  saeun: SaeunItem[];
  monthly: { year: number; months: MonthlyItem[] };
  boundary: { yearBoundaryUncertain: boolean; monthBoundaryUncertain: boolean };
  warnings: string[];
}

export class SajuInputError extends Error {
  messages: string[];
}

export const ENGINE_VERSION: string;

/** 해당 KST 벽시계 시각의 실제 UTC 오프셋(분) — 표준시 + 과거 서머타임(+60분) 포함 */
export function calculateManseryeok(input: SajuInput): SajuResult;
export function validateSajuInput(input: unknown): { calendarType: CalendarType; isTimeUnknown: boolean };
export function koreaUtcOffsetMinute(y: number, m: number, d: number, hh: number, mi: number): number;
export function getTermsOfYear(y: number): { idx: number; name: string; lon: number; kstText: string }[];
