// src/lib/client/sajuStorage.ts — v3.6 페이지 분리용 생년월일시 저장 유틸
//
// `/preview` 에서 무료 사주를 본 생년월일 정보를 localStorage 에 저장해 두고,
// `/products` 에서 그대로 불러와 결제(주문)에 쓸 수 있게 한다.
// - 브라우저 저장소는 사생활 보호 모드 등에서 예외를 던질 수 있으므로 모두 try/catch 로 감싼다.
// - 읽어 온 값은 항상 검증(parseSajuInput)해 형식이 깨진 데이터는 무시한다.
import type { CalendarType, Gender, SajuInput } from "@/lib/saju/manseryeok";
import { isBirthRegionCode, type BirthRegionCode } from "@/lib/saju/policy";

export const SAJU_INPUT_STORAGE_KEY = "bangul_last_saju_input_v1";

/** BirthInputForm 의 폼 상태와 같은 모양(순환 import 를 피하려고 이 파일에서 기준 타입을 둔다) */
export interface PersonFormDraft {
  gender: Gender | "";
  calendarType: CalendarType;
  birthDate: string;
  isLeapMonth: boolean;
  timeMode: "EXACT" | "BRANCH" | "UNKNOWN";
  exactTime: string;
  branchCode: string;
  confirmedMidnightDate: boolean;
  /** v3.10: 출생지(지역 경도로 진태양시 보정). 비어 있으면 서울 기준 */
  birthRegion?: BirthRegionCode;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function isIntInRange(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

/** 저장용 직렬화 — 필요한 필드만 남기고 정규화한다 */
export function serializeSajuInput(input: SajuInput): string {
  const clean: SajuInput = {
    gender: input.gender,
    calendarType: input.calendarType ?? "SOLAR",
    year: input.year,
    month: input.month,
    day: input.day,
    isLeapMonth: input.calendarType === "LUNAR" ? Boolean(input.isLeapMonth) : false,
    hour: input.isTimeUnknown ? null : (input.hour ?? null),
    minute: input.isTimeUnknown ? null : (input.minute ?? 0),
    isTimeUnknown: Boolean(input.isTimeUnknown),
    ...(isBirthRegionCode(input.birthRegion) ? { birthRegion: input.birthRegion } : {}),
  };
  return JSON.stringify(clean);
}

/** localStorage 문자열 → SajuInput. 형식이 어긋나면 null */
export function parseSajuInput(raw: string | null | undefined): SajuInput | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const r = data as Record<string, unknown>;

  if (r.gender !== "M" && r.gender !== "F") return null;
  const calendarType: CalendarType = r.calendarType === "LUNAR" ? "LUNAR" : "SOLAR";
  if (!isIntInRange(r.year, 1900, 2050)) return null;
  if (!isIntInRange(r.month, 1, 12)) return null;
  if (!isIntInRange(r.day, 1, 31)) return null;

  const isTimeUnknown = r.isTimeUnknown === true;
  let hour: number | null = null;
  let minute: number | null = null;
  if (!isTimeUnknown && r.hour !== null && r.hour !== undefined) {
    // 시각을 안다고 했는데 시간 값이 범위를 벗어나면 깨진 데이터로 본다.
    if (!isIntInRange(r.hour, 0, 23)) return null;
    hour = r.hour;
    if (r.minute === null || r.minute === undefined) {
      minute = 0;
    } else if (isIntInRange(r.minute, 0, 59)) {
      minute = r.minute;
    } else {
      return null;
    }
  }

  // 시각을 모른다고 했으면 시·분은 비운다. 시각을 아는데 hour 가 없으면 시각 미상으로 본다.
  const timeUnknown = isTimeUnknown || hour === null;

  return {
    gender: r.gender,
    calendarType,
    year: r.year,
    month: r.month,
    day: r.day,
    isLeapMonth: calendarType === "LUNAR" ? r.isLeapMonth === true : false,
    hour: timeUnknown ? null : hour,
    minute: timeUnknown ? null : minute,
    isTimeUnknown: timeUnknown,
    ...(isBirthRegionCode(r.birthRegion) ? { birthRegion: r.birthRegion } : {}),
  };
}

/** 저장된 사주 입력을 폼 상태(PersonFormDraft)로 되돌린다 — /preview 재방문 시 폼 미리 채우기용 */
export function toPersonFormDraft(input: SajuInput): PersonFormDraft {
  const hasTime = !input.isTimeUnknown && typeof input.hour === "number";
  return {
    gender: input.gender,
    calendarType: input.calendarType ?? "SOLAR",
    birthDate: `${input.year}-${pad2(input.month)}-${pad2(input.day)}`,
    isLeapMonth: Boolean(input.isLeapMonth),
    timeMode: hasTime ? "EXACT" : "UNKNOWN",
    exactTime: hasTime ? `${pad2(input.hour as number)}:${pad2(input.minute ?? 0)}` : "",
    branchCode: "",
    confirmedMidnightDate: false,
    birthRegion: isBirthRegionCode(input.birthRegion) ? input.birthRegion : undefined,
  };
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function saveSajuInput(input: SajuInput, storage: StorageLike | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAJU_INPUT_STORAGE_KEY, serializeSajuInput(input));
    return true;
  } catch {
    return false;
  }
}

export function loadSajuInput(storage: StorageLike | null = defaultStorage()): SajuInput | null {
  if (!storage) return null;
  try {
    return parseSajuInput(storage.getItem(SAJU_INPUT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function clearSajuInput(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SAJU_INPUT_STORAGE_KEY);
  } catch {
    // 무시
  }
}
