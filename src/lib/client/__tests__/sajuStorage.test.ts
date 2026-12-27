import { describe, expect, it } from "vitest";
import type { SajuInput } from "@/lib/saju/manseryeok";
import {
  SAJU_INPUT_STORAGE_KEY,
  clearSajuInput,
  loadSajuInput,
  parseSajuInput,
  saveSajuInput,
  serializeSajuInput,
  toPersonFormDraft,
  type StorageLike,
} from "@/lib/client/sajuStorage";

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

const withTime: SajuInput = {
  gender: "F",
  calendarType: "SOLAR",
  year: 1976,
  month: 2,
  day: 18,
  hour: 16,
  minute: 0,
  isTimeUnknown: false,
};

describe("sajuStorage — /preview → /products 생년월일 전달", () => {
  it("시각을 아는 양력 입력은 직렬화→파싱 왕복에서 그대로 보존된다", () => {
    const parsed = parseSajuInput(serializeSajuInput(withTime));
    expect(parsed).toEqual({
      gender: "F",
      calendarType: "SOLAR",
      year: 1976,
      month: 2,
      day: 18,
      isLeapMonth: false,
      hour: 16,
      minute: 0,
      isTimeUnknown: false,
    });
  });

  it("시각 모름은 시·분을 비우고 isTimeUnknown=true 로 보존한다", () => {
    const input: SajuInput = {
      gender: "M",
      calendarType: "LUNAR",
      year: 1965,
      month: 12,
      day: 8,
      isLeapMonth: true,
      hour: null,
      minute: null,
      isTimeUnknown: true,
    };
    const parsed = parseSajuInput(serializeSajuInput(input));
    expect(parsed).toMatchObject({
      calendarType: "LUNAR",
      isLeapMonth: true,
      hour: null,
      minute: null,
      isTimeUnknown: true,
    });
  });

  it("양력이면 윤달 플래그를 저장하지 않는다", () => {
    const parsed = parseSajuInput(
      serializeSajuInput({ ...withTime, isLeapMonth: true })
    );
    expect(parsed?.isLeapMonth).toBe(false);
  });

  it("형식이 깨진 저장값은 null 로 무시한다", () => {
    expect(parseSajuInput(null)).toBeNull();
    expect(parseSajuInput("")).toBeNull();
    expect(parseSajuInput("{not json")).toBeNull();
    expect(parseSajuInput("[]")).toBeNull();
    expect(parseSajuInput(JSON.stringify({ ...withTime, gender: "X" }))).toBeNull();
    expect(parseSajuInput(JSON.stringify({ ...withTime, year: 1800 }))).toBeNull();
    expect(parseSajuInput(JSON.stringify({ ...withTime, month: 13 }))).toBeNull();
    expect(parseSajuInput(JSON.stringify({ ...withTime, hour: 99 }))).toBeNull();
  });

  it("hour 가 null 인데 시각 모름 표시가 없으면 시각 모름으로 정규화한다", () => {
    const parsed = parseSajuInput(
      JSON.stringify({ gender: "F", year: 1990, month: 5, day: 1, hour: null })
    );
    expect(parsed).toMatchObject({ hour: null, minute: null, isTimeUnknown: true, calendarType: "SOLAR" });
  });

  it("saveSajuInput / loadSajuInput / clearSajuInput 이 저장소를 오간다", () => {
    const storage = memoryStorage();
    expect(saveSajuInput(withTime, storage)).toBe(true);
    expect(storage.data[SAJU_INPUT_STORAGE_KEY]).toContain("\"year\":1976");
    expect(loadSajuInput(storage)).toMatchObject({ year: 1976, month: 2, day: 18, hour: 16 });
    clearSajuInput(storage);
    expect(loadSajuInput(storage)).toBeNull();
  });

  it("저장소가 예외를 던져도(사생활 보호 모드 등) 조용히 실패한다", () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(saveSajuInput(withTime, broken)).toBe(false);
    expect(loadSajuInput(broken)).toBeNull();
    expect(() => clearSajuInput(broken)).not.toThrow();
    expect(saveSajuInput(withTime, null)).toBe(false);
    expect(loadSajuInput(null)).toBeNull();
  });

  it("toPersonFormDraft 는 /preview 폼을 미리 채울 값으로 되돌린다", () => {
    expect(toPersonFormDraft(withTime)).toEqual({
      gender: "F",
      calendarType: "SOLAR",
      birthDate: "1976-02-18",
      isLeapMonth: false,
      timeMode: "EXACT",
      exactTime: "16:00",
      branchCode: "",
      confirmedMidnightDate: false,
    });

    const noHour = toPersonFormDraft({
      gender: "M",
      calendarType: "LUNAR",
      year: 1965,
      month: 1,
      day: 2,
      isLeapMonth: true,
      isTimeUnknown: true,
    });
    expect(noHour).toMatchObject({
      calendarType: "LUNAR",
      birthDate: "1965-01-02",
      isLeapMonth: true,
      timeMode: "UNKNOWN",
      exactTime: "",
    });
  });
});
