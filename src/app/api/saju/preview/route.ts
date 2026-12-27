// src/app/api/saju/preview/route.ts
import crypto from "crypto";
import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { z } from "zod";
import {
  calculateManseryeok,
  type FiveElement,
  type SajuResult,
} from "@/lib/saju/manseryeok";
import { withSajuPolicy } from "@/lib/saju/policy";
import {
  extractValidationMessages,
  SajuInputZodSchema,
} from "@/lib/saju/validation";
import { getGenAI, getPreviewModel, isAiConfigured } from "@/lib/ai/gemini";
import { checkRateLimit, getClientIp, getRedisClient } from "@/lib/http/rateLimit";
import { normalizeLocale, type Locale } from "@/lib/i18n/config";
import { ELEMENT_LABELS, translateTenGod } from "@/lib/i18n/saju-terms";

export const maxDuration = 60;

interface PreviewOutput {
  dayMasterTitle: string;
  summary: string;
  teaserHook: string;
}

/** 언어별 무료 맛보기 출력 검증 범위(영어·일본어는 한국어보다 문자 수가 길어지는 점을 반영) */
const PREVIEW_SCHEMAS: Record<Locale, z.ZodType<PreviewOutput>> = {
  ko: z.object({
    dayMasterTitle: z.string().min(4).max(60),
    summary: z.string().min(60).max(500),
    teaserHook: z.string().min(10).max(160),
  }),
  en: z.object({
    dayMasterTitle: z.string().min(2).max(120),
    summary: z.string().min(80).max(1500),
    teaserHook: z.string().min(10).max(400),
  }),
  ja: z.object({
    dayMasterTitle: z.string().min(2).max(80),
    summary: z.string().min(50).max(800),
    teaserHook: z.string().min(8).max(250),
  }),
};

const ELEMENT_KO: Record<FiveElement, string> = {
  wood: "목(木)",
  fire: "화(火)",
  earth: "토(土)",
  metal: "금(金)",
  water: "수(水)",
};

const ELEMENT_TRAIT: Record<Locale, Record<FiveElement, string>> = {
  ko: {
    wood: "새로운 것을 기획하고 곧게 뻗어 나가는 성장의 기운",
    fire: "주변을 밝히고 감정을 솔직하게 표현하는 열정의 기운",
    earth: "중심을 잡고 묵묵히 기반을 다지는 신뢰의 기운",
    metal: "기준이 분명하고 맺고 끊음이 깔끔한 결단의 기운",
    water: "깊이 생각하고 유연하게 흐르는 지혜의 기운",
  },
  en: {
    wood: "the growing energy that plans new things and reaches straight upward",
    fire: "the passionate energy that brightens those around you and expresses feelings honestly",
    earth: "the trusting energy that keeps you centered and quietly lays a firm foundation",
    metal: "the decisive energy that knows its standards and cuts cleanly where needed",
    water: "the wise energy that thinks deeply and flows with flexibility",
  },
  ja: {
    wood: "新しいものを企画し真っすぐ伸びていく成長の気",
    fire: "周囲を明るく照らし感情を素直に表す情熱の気",
    earth: "軸を保ち黙々と土台を固める信頼の気",
    metal: "基準がはっきりしけじめのつけ方がすっきりした決断の気",
    water: "深く考え柔軟に流れる知恵の気",
  },
};

/** 세운 간지 "정미(丁未)"에서 언어별 표기용 한자 부분을 뽑는다 */
function ganjiForLocale(ganji: string, locale: Locale): string {
  if (locale === "ko") return ganji;
  const hanja = ganji.match(/\(([^)]+)\)/)?.[1];
  return hanja ?? ganji;
}

/** AI 키가 없거나 AI 호출이 실패했을 때 쓰는 규칙 기반 무료 요약 (결정론적 · 언어별) */
function buildFallbackPreview(saju: SajuResult, locale: Locale): PreviewOutput {
  const day = saju.pillars.day;
  const dayEl = day.stemElement;
  const entries = Object.entries(saju.fiveElements) as [FiveElement, number][];
  const sortedDesc = [...entries].sort((a, b) => b[1] - a[1]);
  const sortedAsc = [...entries].sort((a, b) => a[1] - b[1]);
  const strongest = sortedDesc[0];
  const weakest = sortedAsc[0];
  const isNoHour = saju.pillars.hour === null;
  const yearGanji = ganjiForLocale(saju.targetYearFortune.ganji, locale);
  const year = saju.targetYearFortune.year;

  if (locale === "en") {
    const el = ELEMENT_LABELS.en;
    const hourNote = isNoHour
      ? "Looking at the six characters (year, month, and day) without the birth hour, "
      : "Looking at all eight characters of the chart, ";
    return {
      dayMasterTitle: `${day.stemHanja}${day.branchHanja} Day Master · ${el[dayEl]} energy`,
      summary: `${hourNote}your innate Day Master is ${day.stemHanja}, born with the ${el[dayEl]} element, and the main-qi ten god of your day branch ${day.branchHanja} is ${translateTenGod(day.branchTenGod, "en")}. You were born with ${ELEMENT_TRAIT.en[dayEl]}. In your Five Elements balance, ${el[strongest[0]]} is the most plentiful at ${strongest[1]} and ${el[weakest[0]]} is the lowest at ${weakest[1]}. If you trim what is excessive and fill what is lacking through daily habits, your balance will improve.`,
      teaserHook: `${year} ${yearGanji} brings the flow of ${translateTenGod(saju.targetYearFortune.stemTenGod, "en")} on the heavenly stem and ${translateTenGod(saju.targetYearFortune.branchTenGod, "en")} on the earthly branch. Check the month-by-month flow and your 10-year major luck cycles in the paid reading.`,
    };
  }

  if (locale === "ja") {
    const el = ELEMENT_LABELS.ja;
    const hourNote = isNoHour
      ? "出生時刻を除いた6文字（年・月・日）で見ると、"
      : "四柱8文字で見ると、";
    return {
      dayMasterTitle: `${day.stemHanja}${day.branchHanja} 日干 · ${el[dayEl]}の気`,
      summary: `${hourNote}生まれ持った日干は${day.stemHanja}で五行は${el[dayEl]}、日支${day.branchHanja}の本気の十神は${translateTenGod(day.branchTenGod, "ja")}です。${ELEMENT_TRAIT.ja[dayEl]}を受け継いでいます。五行の分布は${el[strongest[0]]}が${strongest[1]}個で最も多く、${el[weakest[0]]}が${weakest[1]}個で最も少なくなっています。過剰な気は手放し、不足する気を日々の習慣で補うとバランスが整いやすくなります。`,
      teaserHook: `${year}年 ${yearGanji}年は、天干に${translateTenGod(saju.targetYearFortune.stemTenGod, "ja")}・地支に${translateTenGod(saju.targetYearFortune.branchTenGod, "ja")}の流れが巡ります。有料鑑定で月ごとの流れと10年の大運をご確認ください。`,
    };
  }

  const hourNote = isNoHour
    ? "태어난 시각을 제외한 6글자를 기준으로 보면"
    : "사주 8글자를 기준으로 보면";

  const dayMasterTitle = `${day.stem}${day.branch} 일간 · ${ELEMENT_KO[dayEl]}의 기운`;
  const summary = `${hourNote} 타고난 일간은 ${day.stem}(${ELEMENT_KO[dayEl]})이고, 일지 ${day.branch}의 본기 십성은 ${day.branchTenGod}이에요. ${ELEMENT_TRAIT.ko[dayEl]}을 타고났어요. 오행 분포는 ${ELEMENT_KO[strongest[0]]} ${strongest[1]}개로 가장 넉넉하고 ${ELEMENT_KO[weakest[0]]} ${weakest[1]}개로 가장 적어요. 남는 기운은 덜어내고 부족한 기운은 생활 습관으로 채워 주면 균형이 좋아져요.`;
  const teaserHook = `${year}년 ${saju.targetYearFortune.ganji}년은 천간 ${saju.targetYearFortune.stemTenGod}·지지 ${saju.targetYearFortune.branchTenGod}의 흐름이에요. 유료 풀이에서 월별 흐름과 10년 대운을 확인해 보세요.`;

  return { dayMasterTitle, summary, teaserHook };
}

function buildPreviewPrompt(saju: SajuResult, locale: Locale): string {
  const day = saju.pillars.day;
  const fiveElements = saju.fiveElements;
  const boundaryUncertain =
    saju.boundary.yearBoundaryUncertain || saju.boundary.monthBoundaryUncertain;
  const dstNote = saju.dstApplied
    ? (saju.dstPeriodLabel ?? "한국 과거 서머타임")
    : "";

  if (locale === "en") {
    return `
Write a free-preview summary using ONLY the Manseryeok data below as fact.
- Language: natural, friendly ENGLISH. Do not use Korean sentences.
- Tone: warm, clear and encouraging, in the voice of Bangul Dongja.
- Prohibited: exaggeration, fear-mongering, definitive predictions, asserting 'yongsin'/'sinsal'/'hapchung', mentioning shamanic rituals or talismans.
- Data:
Day Master: ${day.stem}${day.branch} (${day.stemHanja}${day.branchHanja}), element ${ELEMENT_LABELS.en[day.stemElement]}
Day branch main-qi ten god: ${translateTenGod(day.branchTenGod, "en")}
Five Elements: Wood(${fiveElements.wood}) Fire(${fiveElements.fire}) Earth(${fiveElements.earth}) Metal(${fiveElements.metal}) Water(${fiveElements.water})
2027 annual fortune: ${ganjiForLocale(saju.targetYearFortune.ganji, "en")} (stem ${translateTenGod(saju.targetYearFortune.stemTenGod, "en")} / branch ${translateTenGod(saju.targetYearFortune.branchTenGod, "en")})
Hour pillar unknown: ${saju.inputNormalized.isTimeUnknown}
Solar-term boundary uncertainty: year(${saju.boundary.yearBoundaryUncertain}), month(${saju.boundary.monthBoundaryUncertain})
${boundaryUncertain ? "- The birth date may fall on a solar-term boundary, so mention in one short sentence that the month (or year) pillar could differ." : ""}
${saju.inputNormalized.isTimeUnknown ? "- Add naturally that this reading is based on six characters without the birth hour." : ""}
${saju.dstApplied ? `- Korean daylight saving time was in effect at birth (${dstNote}), so the recorded clock time was corrected by −60 minutes (automatic DST correction). Mention this correction once in one natural sentence.` : ""}
`.trim();
  }

  if (locale === "ja") {
    return `
下の万歳暦データのみを事実として、無料お試しの要約を書いてください。
- 言語：自然で親しみやすい日本語。韓国語の文は使わないでください。
- 語調：パンウルドンジャの明るく親しみやすい丁寧な「です・ます」体。
- 禁止：誇張、恐怖の煽り、断定的な予言、「用神」「神殺」「合冲」の断定、お祓い・お札への言及。
- データ：
日干：${day.stem}${day.branch}（${day.stemHanja}${day.branchHanja}）、五行 ${ELEMENT_LABELS.ja[day.stemElement]}
日支の本気の十神：${translateTenGod(day.branchTenGod, "ja")}
五行の分布：木(${fiveElements.wood}) 火(${fiveElements.fire}) 土(${fiveElements.earth}) 金(${fiveElements.metal}) 水(${fiveElements.water})
2027年の歳運：${ganjiForLocale(saju.targetYearFortune.ganji, "ja")}（天干 ${translateTenGod(saju.targetYearFortune.stemTenGod, "ja")} / 地支 ${translateTenGod(saju.targetYearFortune.branchTenGod, "ja")}）
時柱不明：${saju.inputNormalized.isTimeUnknown}
節気境界の不確実性：年柱(${saju.boundary.yearBoundaryUncertain})、月柱(${saju.boundary.monthBoundaryUncertain})
${boundaryUncertain ? "- 節気の境界日生まれのため、月柱（または年柱）が変わる可能性があることを1文で短く案内してください。" : ""}
${saju.inputNormalized.isTimeUnknown ? "- 出生時刻を除いた6文字（年・月・日）基準の解釈であることを自然に添えてください。" : ""}
${saju.dstApplied ? `- 出生当時は韓国のサマータイム（夏時間）実施期間（${dstNote}）だったため、記録された時計時刻を−60分補正（サマータイム自動補正）して計算しました。この補正を1文で自然に触れてください。` : ""}
`.trim();
  }

  return `
아래 만세력 데이터만을 사실로 삼아 무료 맛보기 요약을 작성하세요.
- 말투: 방울동자의 맑고 친근한 해요체
- 금지: 과장, 공포 유발, 확정적 예언, '용신'·'신살'·'합충' 단정, 굿·부적 언급
- 데이터:
일간: ${day.stem}${day.branch}(${day.stemHanja}${day.branchHanja})
일지 본기 십성: ${day.branchTenGod}
오행 분포: 목(${fiveElements.wood}) 화(${fiveElements.fire}) 토(${fiveElements.earth}) 금(${fiveElements.metal}) 수(${fiveElements.water})
2027 세운: ${saju.targetYearFortune.ganji} (천간 ${saju.targetYearFortune.stemTenGod} / 지지 ${saju.targetYearFortune.branchTenGod})
시주 미상 여부: ${saju.inputNormalized.isTimeUnknown}
절기 경계 불확실: 연주(${saju.boundary.yearBoundaryUncertain}), 월주(${saju.boundary.monthBoundaryUncertain})
${boundaryUncertain ? "- 절기 경계일 출생이므로 월주(또는 연주)가 달라질 수 있음을 1문장으로 짧게 안내하세요." : ""}
${saju.inputNormalized.isTimeUnknown ? "- 태어난 시간을 제외한 6글자 기준 해석임을 자연스럽게 덧붙이세요." : ""}
${saju.dstApplied ? `- 출생 당시는 한국 서머타임(일광절약시간제) 시행 기간(${dstNote})이어서 기록된 시계 시각을 −60분 보정(서머타임 자동 보정)해 계산했습니다. 이 보정 사실을 1문장으로 자연스럽게 언급하세요.` : ""}
`.trim();
}

const PREVIEW_SCHEMA_DESCRIPTIONS: Record<
  Locale,
  { dayMasterTitle: string; summary: string; teaserHook: string }
> = {
  ko: {
    dayMasterTitle: "일간을 비유한 짧은 별명 (4~30자)",
    summary: "타고난 기질과 오행 균형 핵심 요약 3~4문장 (120~260자)",
    teaserHook: "2027년 흐름이나 재물·인연에 대한 궁금증을 여는 1문장",
  },
  en: {
    dayMasterTitle: "A short nickname for the Day Master (2-6 words)",
    summary:
      "Core summary of innate temperament and Five Elements balance, 3-4 sentences (about 350-700 characters)",
    teaserHook:
      "One sentence that opens curiosity about the 2027 flow, wealth, or relationships",
  },
  ja: {
    dayMasterTitle: "日干をたとえた短い呼び名（10〜20文字）",
    summary: "生まれ持った気質と五行バランスの要点 3〜4文（180〜320字）",
    teaserHook: "2027年の流れや金運・ご縁への興味を開く1文",
  },
};

/** Gemini 빠른 모델(getPreviewModel) 호출 → JSON.parse → zod 검증. 실패 시 1회 재시도 후 null. */
async function tryGenerateAiPreview(
  saju: SajuResult,
  locale: Locale
): Promise<PreviewOutput | null> {
  if (!isAiConfigured()) return null;

  const prompt = buildPreviewPrompt(saju, locale);
  const descriptions = PREVIEW_SCHEMA_DESCRIPTIONS[locale];
  const schema = PREVIEW_SCHEMAS[locale];

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await getGenAI().models.generateContent({
        // 무료 맛보기는 빠른 응답이 우선 — 기본 gemini-3.5-flash-lite, GEMINI_PREVIEW_MODEL로 교체 가능
        model: getPreviewModel(),
        contents: prompt,
        config: {
          maxOutputTokens: locale === "ko" ? 800 : 1200,
          temperature: 0.7,
          thinkingConfig: {
            thinkingBudget: 0,
          },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dayMasterTitle: {
                type: Type.STRING,
                description: descriptions.dayMasterTitle,
              },
              summary: {
                type: Type.STRING,
                description: descriptions.summary,
              },
              teaserHook: {
                type: Type.STRING,
                description: descriptions.teaserHook,
              },
            },
            propertyOrdering: ["dayMasterTitle", "summary", "teaserHook"],
            required: ["dayMasterTitle", "summary", "teaserHook"],
          },
        },
      });

      const finishReason = response.candidates?.[0]?.finishReason;
      if (finishReason === "MAX_TOKENS") {
        console.error(`[Preview] attempt=${attempt} Output truncated by MAX_TOKENS`);
        continue;
      }

      const rawText = response.text;
      if (!rawText) {
        console.error(`[Preview] attempt=${attempt} AI 응답 본문이 비어 있음`);
        continue;
      }

      const rawParsed: unknown = JSON.parse(rawText);
      const validated = schema.safeParse(rawParsed);
      if (!validated.success) {
        console.error(
          `[Preview] attempt=${attempt} Zod validation failed:`,
          validated.error.issues
        );
        continue;
      }
      return validated.data;
    } catch (err) {
      console.error(`[Preview] attempt=${attempt} Gemini 호출/파싱 실패:`, err);
    }
  }
  return null;
}

export async function POST(request: Request) {
  try {
    // 1. IP 기준 Rate Limit (Upstash Redis → 미설정 시 인메모리 폴백)
    const ip = getClientIp(request);
    const rl = await checkRateLimit("bangul:preview:rl", ip, 10);
    if (!rl.success) {
      return NextResponse.json(
        {
          error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
          messages: ["요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."],
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSec) },
        }
      );
    }

    // 2. 요청 본문 JSON 파싱 및 Zod 검증
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "올바른 JSON 형식이 아닙니다.", messages: ["올바른 JSON 형식이 아닙니다."] },
        { status: 400 }
      );
    }

    // 선택 언어(ko | en | ja, 기본 ko) — 만세력 입력과 별개로 본문 최상위에서 읽는다.
    const locale = normalizeLocale(
      body && typeof body === "object"
        ? (body as { locale?: unknown }).locale
        : undefined
    );

    const parsed = SajuInputZodSchema.safeParse(body);
    if (!parsed.success) {
      const messages = extractValidationMessages(parsed.error) ?? [
        "입력 형식이 올바르지 않습니다.",
      ];
      return NextResponse.json({ error: messages[0], messages }, { status: 400 });
    }

    const normalizedInput = withSajuPolicy(parsed.data);
    const redis = getRedisClient();
    // 캐시 키에 언어를 포함해 언어가 섞이지 않게 한다(v3: 다국어 도입).
    const cacheKey =
      `bangul:preview:cache:v4:${locale}:` +
      crypto.createHash("sha256").update(JSON.stringify(normalizedInput)).digest("hex");

    // 3. Redis 24시간 캐시 조회 (AI 요약이 성공했던 결과만 캐시)
    if (redis) {
      try {
        const cached = await redis.get<Record<string, unknown>>(cacheKey);
        if (cached) {
          return NextResponse.json(cached);
        }
      } catch (cacheErr) {
        console.error("[Preview] Redis cache read error:", cacheErr);
      }
    }

    // 4. 만세력 엔진 v2 계산 (SajuInputError 발생 시 catch에서 400 처리)
    const saju = calculateManseryeok(normalizedInput);

    // 5. 무료 맛보기 요약 — AI 키가 없거나 실패하면 규칙 기반 기본 문구로 폴백
    const aiPreview = await tryGenerateAiPreview(saju, locale);
    const preview = aiPreview ?? buildFallbackPreview(saju, locale);
    const previewSource: "AI" | "RULE" = aiPreview ? "AI" : "RULE";

    const resultPayload = {
      engineVersion: saju.engineVersion,
      pillars: saju.pillars,
      fiveElements: saju.fiveElements,
      targetYearFortune: saju.targetYearFortune,
      boundary: saju.boundary,
      warnings: saju.warnings,
      // 서머타임 자동 보정 메타 (UI 배지·안내용)
      dstApplied: saju.dstApplied,
      dstOffsetMinutes: saju.dstOffsetMinutes,
      dstPeriodLabel: saju.dstPeriodLabel ?? null,
      dstPeriod: saju.dstPeriod ?? null,
      dstInPeriod: saju.dstInPeriod ?? false,
      dstBoundary: saju.dstBoundary ?? false,
      solarCorrectionMinutes: saju.inputNormalized.solarCorrectionMinutes,
      preview,
      previewSource,
      locale,
    };

    if (redis && aiPreview) {
      try {
        await redis.set(cacheKey, resultPayload, { ex: 86400 });
      } catch (cacheErr) {
        console.error("[Preview] Redis cache write error:", cacheErr);
      }
    }

    return NextResponse.json(resultPayload);
  } catch (err) {
    const validationMessages = extractValidationMessages(err);
    if (validationMessages) {
      return NextResponse.json(
        { error: validationMessages[0], messages: validationMessages },
        { status: 400 }
      );
    }

    console.error("[POST /api/saju/preview]", err);
    return NextResponse.json(
      { error: "사주 요약 생성 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
