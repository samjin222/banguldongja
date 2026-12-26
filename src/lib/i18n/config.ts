// src/lib/i18n/config.ts
// 방울동자 다국어(한국어·영어·일본어) 공통 설정
export const LOCALES = ["ko", "en", "ja"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ko";

export const LOCALE_STORAGE_KEY = "bangul_locale";

/** <html lang> 및 날짜·숫자 포맷에 쓰는 BCP 47 태그 */
export const HTML_LANG: Record<Locale, string> = {
  ko: "ko",
  en: "en",
  ja: "ja",
};

/** 헤더 언어 전환 버튼에 표시할 짧은 라벨 */
export const LOCALE_SHORT_LABEL: Record<Locale, string> = {
  ko: "KO",
  en: "EN",
  ja: "JA",
};

/** 언어 선택기의 접근성 라벨(각 언어의 자기 이름) */
export const LOCALE_FULL_LABEL: Record<Locale, string> = {
  ko: "한국어",
  en: "English",
  ja: "日本語",
};

export function isLocale(value: unknown): value is Locale {
  return value === "ko" || value === "en" || value === "ja";
}

export function normalizeLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}
