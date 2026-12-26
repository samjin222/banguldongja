"use client";

// src/lib/i18n/I18nProvider.tsx
// 경량 i18n 컨텍스트: 선택 언어는 localStorage + <html lang> + React Context로 관리한다.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  DEFAULT_LOCALE,
  HTML_LANG,
  LOCALE_STORAGE_KEY,
  isLocale,
  type Locale,
} from "./config";
import { MESSAGES, formatMessage, type Messages } from "./messages";

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Messages;
  format: (template: string, params: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: DEFAULT_LOCALE,
  setLocale: () => {},
  t: MESSAGES[DEFAULT_LOCALE],
  format: formatMessage,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  // 서버 렌더와 첫 하이드레이션은 항상 ko로 맞추고, 마운트 후 저장된 언어를 적용한다.
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (isLocale(saved) && saved !== DEFAULT_LOCALE) {
        setLocaleState(saved);
      }
    } catch {
      // localStorage 접근이 막힌 환경(사생활 보호 모드 등)에서는 기본 언어 유지
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale];
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    const safe = isLocale(next) ? next : DEFAULT_LOCALE;
    setLocaleState(safe);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, safe);
    } catch {
      // 저장 실패는 무시(이번 세션 동안만 유지)
    }
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: MESSAGES[locale],
      format: formatMessage,
    }),
    [locale, setLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
