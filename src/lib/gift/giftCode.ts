// src/lib/gift/giftCode.ts
// 방울동자 v3.20 사주 선물권(기프티콘 링크) — 선물 코드 생성·검증·공유 문구 유틸.
// 클라이언트(발급 결과·수령 페이지)와 서버(API 라우트·테스트)에서 함께 사용한다.
import type { Locale } from "@/lib/i18n/config";

/** 선물 코드 앞 2자리 접두사 (예: BG7K2P9Q) */
export const GIFT_CODE_PREFIX = "BG";
/** 선물 코드 전체 길이(접두사 포함) */
export const GIFT_CODE_LENGTH = 8;
/**
 * 코드에 쓰는 32글자 — 혼동하기 쉬운 0 / O / 1 / I 를 뺀 대문자 + 숫자.
 * 32는 256을 나누어떨어지게 나누므로 바이트 % 32 는 편향이 없다.
 */
export const GIFT_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
/** 정규화된 선물 코드 형식: BG + 혼동 문자를 뺀 6글자 */
export const GIFT_CODE_PATTERN = /^BG[2-9A-HJ-NP-Z]{6}$/;
/** 선물 링크 기본 유효기간(일) — DB default(now() + interval '90 days')와 동일 */
export const DEFAULT_GIFT_EXPIRY_DAYS = 90;
export const GIFT_SENDER_NAME_MAX_LENGTH = 20;
export const GIFT_MESSAGE_MAX_LENGTH = 200;

/** 테스트에서 결정적 코드를 만들기 위해 주입할 수 있는 난수 바이트 공급자 */
export type RandomBytesFn = (size: number) => Uint8Array;

function defaultRandomBytes(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

/**
 * 선물 코드 생성기 — "BG" + 혼동 문자(0/O/1/I)를 뺀 6글자 = 총 8자리.
 * 예: "BG7K2P9Q"
 */
export function generateGiftCode(randomBytes: RandomBytesFn = defaultRandomBytes): string {
  const randomLength = GIFT_CODE_LENGTH - GIFT_CODE_PREFIX.length;
  const chars: string[] = [];
  let pool = randomBytes(randomLength + 4);
  let cursor = 0;

  while (chars.length < randomLength) {
    if (cursor >= pool.length) pool = randomBytes(16);
    const byte = pool[cursor++];
    // 256 % 32 === 0 이므로 모듈러 편향 없음
    chars.push(GIFT_CODE_ALPHABET[byte % GIFT_CODE_ALPHABET.length]);
  }

  return `${GIFT_CODE_PREFIX}${chars.join("")}`;
}

/** 입력 코드를 정규화한다: 공백 제거, 하이픈·공백 제거, 대문자. (URL 경로·복사 붙여넣기 대비) */
export function normalizeGiftCode(input: unknown): string {
  if (typeof input !== "string") return "";
  return input.trim().toUpperCase().replace(/[\s\-_]/g, "");
}

/** 정규화 후 선물 코드 형식(BG + 6글자)이 맞는지 검사한다. */
export function isValidGiftCode(input: unknown): boolean {
  const normalized = normalizeGiftCode(input);
  return GIFT_CODE_PATTERN.test(normalized);
}

/** 지금부터 days일 뒤 만료 시각을 ISO 문자열로 돌려준다. */
export function computeGiftExpiry(
  now: Date = new Date(),
  days: number = DEFAULT_GIFT_EXPIRY_DAYS
): string {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

function truncateCodePoints(text: string, maxLength: number): string {
  return Array.from(text).slice(0, maxLength).join("");
}

/** 보낸 사람 이름 정리 — 제어문자 제거·공백 정리·최대 20자, 비면 null */
export function sanitizeGiftSenderName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const cleaned = input
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;
  return truncateCodePoints(cleaned, GIFT_SENDER_NAME_MAX_LENGTH).trim() || null;
}

/** 선물 메시지 정리 — 제어문자 제거·줄바꿈 정리·최대 200자, 비면 null */
export function sanitizeGiftMessage(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const cleaned = input
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!cleaned) return null;
  return truncateCodePoints(cleaned, GIFT_MESSAGE_MAX_LENGTH).trim() || null;
}

/** 선물 수령 페이지 경로 */
export function buildGiftPath(code: string): string {
  return `/gift/${normalizeGiftCode(code)}`;
}

/** 사이트 origin + 선물 수령 페이지 경로 */
export function buildGiftUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}${buildGiftPath(code)}`;
}

/** 만료 ISO 시각을 한국 시간 기준 YYYY.MM.DD 로 표기 (ko/en/ja 공통) */
export function formatGiftExpiry(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  // Asia/Seoul = UTC+9 (서머타임 없음)
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kst.getUTCDate()).padStart(2, "0");
  return `${y}.${m}.${d}`;
}

export interface GiftShareMessageInput {
  giftUrl: string;
  productTitle: string;
  senderName?: string | null;
  giftMessage?: string | null;
  expiresAt?: string | null;
}

const SHARE_TEMPLATES: Record<
  Locale,
  {
    withSender: (name: string) => string;
    anonymous: string;
    productLine: (title: string) => string;
    messageLine: (message: string) => string;
    howTo: string;
    expiryLine: (date: string) => string;
  }
> = {
  ko: {
    withSender: (name) => `${name}님이 보내신 사주 풀이 선물이에요! 🎁`,
    anonymous: "사주 풀이 선물이 도착했어요! 🎁",
    productLine: (title) => `📜 ${title}`,
    messageLine: (message) => `💌 "${message}"`,
    howTo:
      "아래 링크에서 받으실 분의 생년월일시를 입력하시면 바로 풀이를 받아보실 수 있어요.",
    expiryLine: (date) => `⏳ 유효기간: ${date}까지 · 1회 사용`,
  },
  en: {
    withSender: (name) => `${name} sent you a saju reading gift! 🎁`,
    anonymous: "A saju reading gift has arrived for you! 🎁",
    productLine: (title) => `📜 ${title}`,
    messageLine: (message) => `💌 "${message}"`,
    howTo:
      "Open the link below, enter the recipient's birth date and time, and the reading starts right away.",
    expiryLine: (date) => `⏳ Valid until ${date} · single use`,
  },
  ja: {
    withSender: (name) => `${name}さんからの四柱推命プレゼントです！🎁`,
    anonymous: "四柱推命のプレゼントが届きました！🎁",
    productLine: (title) => `📜 ${title}`,
    messageLine: (message) => `💌「${message}」`,
    howTo:
      "下のリンクから受け取る方の生年月日と時刻を入力すると、すぐに鑑定をお読みいただけます。",
    expiryLine: (date) => `⏳ 有効期限：${date}まで・1回限り`,
  },
};

/**
 * 카카오톡 등에 붙여넣을 선물 공유 문구 생성기 (ko / en / ja).
 * - 보낸 사람 이름이 없으면 익명 문구, 메시지가 없으면 메시지 줄 생략
 * - expiresAt이 있으면 만료일 줄을 붙인다
 */
export function buildGiftShareMessage(
  input: GiftShareMessageInput,
  locale: Locale = "ko"
): string {
  const tpl = SHARE_TEMPLATES[locale] ?? SHARE_TEMPLATES.ko;
  const senderName = sanitizeGiftSenderName(input.senderName);
  const giftMessage = sanitizeGiftMessage(input.giftMessage);
  const expiryDate = formatGiftExpiry(input.expiresAt);

  const lines: string[] = [
    senderName ? tpl.withSender(senderName) : tpl.anonymous,
    "",
    tpl.productLine(input.productTitle.trim()),
  ];

  if (giftMessage) {
    lines.push(tpl.messageLine(giftMessage));
  }

  lines.push("", tpl.howTo, input.giftUrl.trim());

  if (expiryDate) {
    lines.push(tpl.expiryLine(expiryDate));
  }

  return lines.join("\n");
}
