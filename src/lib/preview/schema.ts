// src/lib/preview/schema.ts — v3.6 무료 사주 풀이(4개 카드) 스키마·검증·호환 유틸
//
// 무료 맛보기 응답의 `preview` 객체는 아래 두 모양 중 하나다.
//  - v3.6 구조화 풀이(PreviewContent): 성격·2027 흐름·강점/함정·실천 팁 + 키워드 3개
//  - v5 이전 캐시 등 구형 요약(LegacyPreviewOutput): dayMasterTitle / summary / teaserHook
// UI 는 isPreviewContent() 로 구분해 새 카드 4개를 그리고, 구형이면 기존 summary 한 덩어리로 보여 준다.
import { z } from "zod";
import type { Locale } from "@/lib/i18n/config";

export interface PreviewContent {
  /** 일간을 비유한 짧은 별명 (예: "갑자 일간 · 큰 나무의 기운") */
  dayMasterTitle: string;
  /** 1. 타고난 성격 & 기질 — 2~3문단(개행 포함), ko 250~350자 */
  personality: string;
  /** 2. 2027 정미년 핵심 분위기 — ko 200~300자 */
  yearOutlook: string;
  /** 2번 카드에 함께 노출하는 핵심 키워드 정확히 3개 */
  keywords: string[];
  /** 3. 강점 — ko 120~180자 */
  strength: string;
  /** 3. 조심할 함정 — ko 120~180자 */
  caution: string;
  /** 4. 오늘의 한 줄 조언 / 실천 팁 — 1~2문장 */
  actionTip: string;
  /** 유료 리포트로 이어지는 티저 한 문장 */
  teaserHook: string;
}

export interface LegacyPreviewOutput {
  dayMasterTitle: string;
  summary: string;
  teaserHook: string;
}

const keywordList = (maxLen: number) =>
  z.array(z.string().min(1).max(maxLen)).length(3);

// 길이 하한은 "목표 분량보다 조금 짧게 써도 카드가 비어 보이지 않을 만큼"으로 여유를 두고,
// 상한은 모델이 폭주해도 스키마에서 걸러지도록 잡는다. (목표 분량은 PREVIEW_TARGET_CHARS)
export const PREVIEW_CONTENT_SCHEMAS: Record<Locale, z.ZodType<PreviewContent>> = {
  ko: z.object({
    dayMasterTitle: z.string().min(4).max(60),
    personality: z.string().min(180).max(600),
    yearOutlook: z.string().min(140).max(520),
    keywords: keywordList(24),
    strength: z.string().min(80).max(320),
    caution: z.string().min(80).max(320),
    actionTip: z.string().min(25).max(220),
    teaserHook: z.string().min(10).max(180),
  }),
  en: z.object({
    dayMasterTitle: z.string().min(2).max(120),
    personality: z.string().min(360).max(1300),
    yearOutlook: z.string().min(240).max(1000),
    keywords: keywordList(40),
    strength: z.string().min(140).max(600),
    caution: z.string().min(140).max(600),
    actionTip: z.string().min(40).max(420),
    teaserHook: z.string().min(10).max(400),
  }),
  ja: z.object({
    dayMasterTitle: z.string().min(2).max(80),
    personality: z.string().min(180).max(700),
    yearOutlook: z.string().min(140).max(600),
    keywords: keywordList(24),
    strength: z.string().min(80).max(400),
    caution: z.string().min(80).max(400),
    actionTip: z.string().min(25).max(280),
    teaserHook: z.string().min(8).max(250),
  }),
};

/** 언어별 무료 풀이 목표 분량(문자 수) — 프롬프트 안내·검증 테스트에서 사용 */
export const PREVIEW_TARGET_CHARS: Record<Locale, { min: number; max: number }> = {
  ko: { min: 800, max: 1200 },
  en: { min: 800, max: 2200 },
  ja: { min: 800, max: 1400 },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** v3.6 구조화 풀이인지(키워드 3개·섹션 문자열이 모두 있는지) 확인 */
export function isPreviewContent(value: unknown): value is PreviewContent {
  if (!isRecord(value)) return false;
  const stringKeys: (keyof PreviewContent)[] = [
    "dayMasterTitle",
    "personality",
    "yearOutlook",
    "strength",
    "caution",
    "actionTip",
    "teaserHook",
  ];
  if (!stringKeys.every((k) => typeof value[k] === "string" && (value[k] as string).trim().length > 0)) {
    return false;
  }
  const kw = value.keywords;
  return Array.isArray(kw) && kw.length === 3 && kw.every((k) => typeof k === "string" && k.trim().length > 0);
}

/** v3.5 이하의 짧은 요약(summary)인지 확인 */
export function isLegacyPreview(value: unknown): value is LegacyPreviewOutput {
  return (
    isRecord(value) &&
    typeof value.dayMasterTitle === "string" &&
    typeof value.summary === "string" &&
    typeof value.teaserHook === "string"
  );
}

/** 풀이 본문 5개 섹션 + 제목·키워드·티저를 합친 전체 문자 수(공백 제외) */
export function countPreviewChars(content: PreviewContent): number {
  const body = [
    content.dayMasterTitle,
    content.personality,
    content.yearOutlook,
    ...content.keywords,
    content.strength,
    content.caution,
    content.actionTip,
    content.teaserHook,
  ].join("");
  return body.replace(/\s+/g, "").length;
}
