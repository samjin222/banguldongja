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

/**
 * 환경변수에 들어온 모델명을 SDK가 받아들이는 형식으로 정리한다.
 * - 앞뒤 따옴표·공백 제거, 소문자 정규화(휴대폰 자동 대문자로 "Gemini-3.8-Flash"가 들어와도 동작)
 * - `models/` 접두사가 붙어 있으면 떼어 낸다(@google/genai가 다시 붙이면 400 unexpected model name format)
 * - 형식이 어긋나면(공백 포함, gemini 접두사 없음, 설명 문구 등) 안전하게 기본값으로 되돌린다.
 */
export function normalizeModelName(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? "").trim().replace(/^["'`]+|["'`]+$/g, "").trim();
  if (!cleaned) return fallback;
  const name = cleaned.replace(/^(?:models\/)+/i, "").toLowerCase();
  if (!/^gemini[a-z0-9.-]*$/.test(name)) {
    console.warn(
      `[gemini] 모델명 환경변수 값이 형식에 맞지 않아 기본값으로 대체합니다: "${cleaned}" → "${fallback}"`
    );
    return fallback;
  }
  return name;
}

/** 유료 리포트(파트별 병렬 생성 포함) 공통 모델명 */
export function getReportModel(): string {
  return normalizeModelName(process.env.GEMINI_MODEL, DEFAULT_REPORT_MODEL);
}

/** 예비(폴백) 리포트 모델명. 비활성화("off"/"none")면 빈 문자열 */
export function getFallbackReportModel(): string {
  const raw = process.env.GEMINI_FALLBACK_MODEL?.trim();
  if (raw && (raw.toLowerCase() === "off" || raw.toLowerCase() === "none")) return "";
  return normalizeModelName(raw, DEFAULT_FALLBACK_REPORT_MODEL);
}

/** 무료 맛보기 전용 모델명 (빠른 응답 유지) */
export function getPreviewModel(): string {
  return normalizeModelName(process.env.GEMINI_PREVIEW_MODEL, DEFAULT_PREVIEW_MODEL);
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
