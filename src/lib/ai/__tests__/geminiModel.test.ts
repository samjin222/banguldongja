import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_PREVIEW_MODEL,
  DEFAULT_REPORT_MODEL,
  getFallbackReportModel,
  getPreviewModel,
  getReportModel,
  normalizeModelName,
} from "@/lib/ai/gemini";

afterEach(() => {
  delete process.env.GEMINI_MODEL;
  delete process.env.GEMINI_FALLBACK_MODEL;
  delete process.env.GEMINI_PREVIEW_MODEL;
});

describe("normalizeModelName — 모델명 환경변수 정리", () => {
  it("정상 모델명은 그대로 둔다", () => {
    expect(normalizeModelName("gemini-3.6-flash", DEFAULT_REPORT_MODEL)).toBe("gemini-3.6-flash");
  });

  it("휴대폰 자동 대문자로 들어와도 소문자로 고친다", () => {
    expect(normalizeModelName("Gemini-3.8-Flash", DEFAULT_REPORT_MODEL)).toBe("gemini-3.8-flash");
  });

  it("models/ 접두사·따옴표·공백을 떼어 낸다", () => {
    expect(normalizeModelName("models/gemini-3.8-flash", DEFAULT_REPORT_MODEL)).toBe("gemini-3.8-flash");
    expect(normalizeModelName(" \"models/models/gemini-3.6-flash\" ", DEFAULT_REPORT_MODEL)).toBe("gemini-3.6-flash");
    expect(normalizeModelName("gemini-3.6-flash ", DEFAULT_REPORT_MODEL)).toBe("gemini-3.6-flash");
  });

  it("형식이 깨진 값은 기본값으로 되돌린다", () => {
    expect(normalizeModelName("Name GEMINI_MODEL", DEFAULT_REPORT_MODEL)).toBe(DEFAULT_REPORT_MODEL);
    expect(normalizeModelName("gemini 3.8 flash", DEFAULT_REPORT_MODEL)).toBe(DEFAULT_REPORT_MODEL);
    expect(normalizeModelName("gemini-3.8-flash models/gemini", DEFAULT_REPORT_MODEL)).toBe(DEFAULT_REPORT_MODEL);
    expect(normalizeModelName("", DEFAULT_REPORT_MODEL)).toBe(DEFAULT_REPORT_MODEL);
    expect(normalizeModelName(undefined, DEFAULT_REPORT_MODEL)).toBe(DEFAULT_REPORT_MODEL);
  });
});

describe("getReportModel / getPreviewModel / getFallbackReportModel", () => {
  it("GEMINI_MODEL=Gemini-3.8-Flash → gemini-3.8-flash", () => {
    process.env.GEMINI_MODEL = "Gemini-3.8-Flash";
    expect(getReportModel()).toBe("gemini-3.8-flash");
  });

  it("GEMINI_MODEL이 깨졌으면 기본 gemini-3.6-flash", () => {
    process.env.GEMINI_MODEL = "models/gemini-3.8-flash api";
    expect(getReportModel()).toBe(DEFAULT_REPORT_MODEL);
  });

  it("GEMINI_PREVIEW_MODEL 같은 정리 규칙, 기본은 gemini-3.5-flash-lite", () => {
    expect(getPreviewModel()).toBe(DEFAULT_PREVIEW_MODEL);
    process.env.GEMINI_PREVIEW_MODEL = "Gemini-3.5-Flash-Lite";
    expect(getPreviewModel()).toBe("gemini-3.5-flash-lite");
  });

  it("GEMINI_FALLBACK_MODEL off/none은 끄고, 깨진 값은 기본 폴백 모델", () => {
    process.env.GEMINI_FALLBACK_MODEL = "off";
    expect(getFallbackReportModel()).toBe("");
    process.env.GEMINI_FALLBACK_MODEL = "Gemini-3.5-Flash-Lite";
    expect(getFallbackReportModel()).toBe("gemini-3.5-flash-lite");
    process.env.GEMINI_FALLBACK_MODEL = "bad value";
    expect(getFallbackReportModel()).toBe("gemini-3.5-flash-lite");
  });
});
