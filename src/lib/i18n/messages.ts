// src/lib/i18n/messages.ts
import type { Locale } from "./config";
import { ko, type Messages } from "./locales/ko";
import { en } from "./locales/en";
import { ja } from "./locales/ja";

export type { Messages };

export const MESSAGES: Record<Locale, Messages> = {
  ko,
  en,
  ja,
};

/** "{name}" 형태의 자리표시자를 값으로 치환한다. */
export function formatMessage(
  template: string,
  params: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    params[key] !== undefined ? String(params[key]) : match
  );
}
