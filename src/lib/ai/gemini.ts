import { GoogleGenAI } from "@google/genai";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.");
    this.name = "AiNotConfiguredError";
  }
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * 유료 사주 리포트 생성에 쓰는 기본 모델.
 * - `gemini-3.8-flash`는 thinking 과다로 생성 시간이 길어 불안정하고, `3.5-flash-lite`는 깊이가 얕다.
 * - 그 사이의 안정적 고품질 Flash 모델(`gemini-3.6-flash`)을 기본값으로 두고,
 *   환경변수 `GEMINI_MODEL`로 배포 없이 교체할 수 있게 한다.
 */
export const DEFAULT_REPORT_MODEL = "gemini-3.6-flash";

/** 무료 맛보기(짧은 요약)에 쓰는 빠른 기본 모델. 환경변수 `GEMINI_PREVIEW_MODEL`로 교체 가능. */
export const DEFAULT_PREVIEW_MODEL = "gemini-3.5-flash-lite";

/**
 * 기본 모델이 503/429 등 일시적 과부하로 계속 실패할 때 자동으로 갈아타는 예비 모델.
 * 환경변수 `GEMINI_FALLBACK_MODEL`로 교체할 수 있고, "off"/"none"이면 폴백을 끈다.
 */
export const DEFAULT_FALLBACK_REPORT_MODEL = "gemini-3.5-flash-lite";

/** 유료 리포트(파트별 병렬 생성 포함) 공통 모델명 */
export function getReportModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_REPORT_MODEL;
}

/** 예비(폴백) 리포트 모델명. 비활성화("off"/"none")면 빈 문자열 */
export function getFallbackReportModel(): string {
  const raw = process.env.GEMINI_FALLBACK_MODEL?.trim();
  if (raw && (raw.toLowerCase() === "off" || raw.toLowerCase() === "none")) return "";
  return raw || DEFAULT_FALLBACK_REPORT_MODEL;
}

/** 무료 맛보기 전용 모델명 (빠른 응답 유지) */
export function getPreviewModel(): string {
  return process.env.GEMINI_PREVIEW_MODEL?.trim() || DEFAULT_PREVIEW_MODEL;
}

let cachedClient: GoogleGenAI | null = null;

/** 요청 처리 시점에만 Gemini 클라이언트를 만든다(모듈 최상단에서 throw 하지 않음). */
export function getGenAI(): GoogleGenAI {
  if (cachedClient) return cachedClient;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AiNotConfiguredError();
  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}
