// src/app/api/saju/preview/route.ts
// v3.6: 무료 사주 풀이를 4개 카드(성격·2027 흐름·강점/함정·실천 팁, 800~1,200자)로 확장.
// 응답 `preview` 객체는 { dayMasterTitle, personality, yearOutlook, keywords[3], strength, caution, actionTip, teaserHook }.
import crypto from "crypto";
import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { calculateManseryeok, type SajuResult } from "@/lib/saju/manseryeok";
import { withSajuPolicy } from "@/lib/saju/policy";
import {
  extractValidationMessages,
  SajuInputZodSchema,
} from "@/lib/saju/validation";
import { getGenAI, getPreviewModel, isAiConfigured } from "@/lib/ai/gemini";
import { checkRateLimit, getClientIp, getRedisClient } from "@/lib/http/rateLimit";
import { normalizeLocale, type Locale } from "@/lib/i18n/config";
import { ELEMENT_LABELS, translateTenGod } from "@/lib/i18n/saju-terms";
import {
  PREVIEW_CONTENT_SCHEMAS,
  type PreviewContent,
} from "@/lib/preview/schema";
import { buildFallbackPreview, ganjiForLocale } from "@/lib/preview/fallback";

export const maxDuration = 60;

/** 503/429 등 일시적 과부하 뒤 짧게 쉬었다가 한 번만 더 시도한다. */
const PREVIEW_RETRY_DELAY_MS = 700;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 한국어 일간 표기: "갑(甲)" 처럼 한글+한자를 함께 쓴다 */
function dayStemText(saju: SajuResult): string {
  const { stem, stemHanja } = saju.pillars.day;
  return `${stem}(${stemHanja})`;
}

function pillarLine(
  label: string,
  pillar: SajuResult["pillars"]["year"] | null,
  locale: Locale,
  dayMaster = false
): string {
  if (!pillar) {
    return locale === "ko" ? "- 시주: 없음(태어난 시각 모름 — 6글자 기준)" : `- Hour pillar: unknown (six-character reading)`;
  }
  const stemTG = dayMaster
    ? locale === "ko"
      ? "일간(본원)"
      : translateTenGod("일간(본원)", locale)
    : translateTenGod(pillar.tenGod, locale);
  const branchTG = translateTenGod(pillar.branchTenGod, locale);
  if (locale === "ko") {
    return `- ${label}: ${pillar.stem}${pillar.branch} (천간 십성 ${stemTG} / 지지 본기 십성 ${branchTG})`;
  }
  return `- ${label}: ${pillar.stemHanja}${pillar.branchHanja} (stem ten god ${stemTG} / branch main-qi ten god ${branchTG})`;
}

/** 무료 사주 풀이 프롬프트 (ko/en/ja) — 만세력 데이터만을 사실로 삼는다 */
function buildPreviewPrompt(saju: SajuResult, locale: Locale): string {
  const day = saju.pillars.day;
  const fiveElements = saju.fiveElements;
  const boundaryUncertain =
    saju.boundary.yearBoundaryUncertain || saju.boundary.monthBoundaryUncertain;
  const dstNote = saju.dstApplied ? (saju.dstPeriodLabel ?? "한국 과거 서머타임") : "";
  const yearGanji = ganjiForLocale(saju.targetYearFortune.ganji, locale);
  const pillarLabels =
    locale === "en"
      ? { year: "Year pillar", month: "Month pillar", day: "Day pillar" }
      : locale === "ja"
        ? { year: "年柱", month: "月柱", day: "日柱" }
        : { year: "년주", month: "월주", day: "일주" };
  const pillarsText = [
    pillarLine(pillarLabels.year, saju.pillars.year, locale),
    pillarLine(pillarLabels.month, saju.pillars.month, locale),
    pillarLine(pillarLabels.day, saju.pillars.day, locale, true),
    pillarLine("시주", saju.pillars.hour, locale),
  ].join("\n");

  if (locale === "en") {
    return `
You are Bangul Dongja, writing the FREE saju preview for a visitor. Use ONLY the Manseryeok data below as fact.
Output JSON with these exact keys: dayMasterTitle, personality, yearOutlook, keywords, strength, caution, actionTip, teaserHook.

- Language: natural, warm ENGLISH. No Korean sentences.
- Voice: bright, friendly and specific — the reader should think "this really sounds like me!"
- Total length: about 800–1,200 characters.
- Prohibited: exaggeration, fear-mongering, definitive predictions, asserting 'yongsin'/'sinsal'/'hapchung', mentioning shamanic rituals or talismans.
- Length per field:
  · dayMasterTitle: a short nickname for the Day Master (2–6 words)
  · personality: "Innate personality & temperament" — 2–3 paragraphs separated by \\n\\n, based on the Day Master element, the strongest/weakest elements and the day-branch main-qi ten god. About 550–800 characters.
  · yearOutlook: "2027, Year of the Fire Goat — the core mood" — how the 2027 annual ten gods relate to this chart and the year's big flow. About 400–650 characters.
  · keywords: exactly 3 short keywords for 2027 (2–20 characters each, no '#')
  · strength: "Strength" — a concrete strength from the innate temperament and the strongest element. About 200–350 characters.
  · caution: "Trap to watch" — where an excess element or a neglected weak element can trip the reader up, plus this year's habit to watch. About 200–350 characters.
  · actionTip: "One-line advice for today" — 1–2 concrete actions the reader can do right away. About 70–160 characters.
  · teaserHook: one sentence that makes the reader curious about the paid report (12-month monthly flow, wealth/career timing, major luck cycles).
- Data:
Day Master: ${day.stemHanja}${day.branchHanja} (${day.stem}${day.branch}), element ${ELEMENT_LABELS.en[day.stemElement]}
Day branch main-qi ten god: ${translateTenGod(day.branchTenGod, "en")}
Pillars:
${pillarsText}
Five Elements: Wood(${fiveElements.wood}) Fire(${fiveElements.fire}) Earth(${fiveElements.earth}) Metal(${fiveElements.metal}) Water(${fiveElements.water})
2027 annual fortune: ${yearGanji} (stem ${translateTenGod(saju.targetYearFortune.stemTenGod, "en")} / branch ${translateTenGod(saju.targetYearFortune.branchTenGod, "en")})
Hour pillar unknown: ${saju.inputNormalized.isTimeUnknown}
Solar-term boundary uncertainty: year(${saju.boundary.yearBoundaryUncertain}), month(${saju.boundary.monthBoundaryUncertain})
${boundaryUncertain ? "- The birth date may fall on a solar-term boundary, so mention in one short sentence that the month (or year) pillar could differ." : ""}
${saju.inputNormalized.isTimeUnknown ? "- Add naturally that this reading is based on six characters without the birth hour." : ""}
${saju.dstApplied ? `- Korean daylight saving time was in effect at birth (${dstNote}), so the recorded clock time was corrected by −60 minutes (automatic DST correction). Mention this correction once in one natural sentence.` : ""}
`.trim();
  }

  if (locale === "ja") {
    return `
パンウルドンジャとして、訪問者向けの無料四柱推命お試しを書いてください。下の万歳暦データのみを事実として扱ってください。
出力は次のキーを持つ JSON にしてください：dayMasterTitle, personality, yearOutlook, keywords, strength, caution, actionTip, teaserHook。

- 言語：自然で親しみやすい日本語。韓国語の文は使わないでください。
- 語調：明るく親しみやすい丁寧な「です・ます」体。「あ、本当に自分のことみたい」と思える具体性で。
- 全体の分量：800〜1,200字程度。
- 禁止：誇張、恐怖の煽り、断定的な予言、「用神」「神殺」「合冲」の断定、お祓い・お札への言及。
- 項目ごとの分量：
  · dayMasterTitle：日干をたとえた短い呼び名（10〜20文字）
  · personality：「生まれ持った性格と気質」— 日干の五行・最も多い/少ない五行・日支の本気の十神を根拠に2〜3段落（段落の間は \\n\\n）。250〜350字。
  · yearOutlook：「2027 丁未年の核心ムード」— 2027年の歳運（天干・地支の十神）と自分の四柱の関係、今年の大きな流れ。200〜300字。
  · keywords：2027年を貫くキーワード3つ（各2〜12文字、#なし）
  · strength：「強み」— 生まれ持った気質と強い五行から出る具体的な強み。120〜180字。
  · caution：「気をつけたい落とし穴」— 強く出すぎる気・不足する気、今年特に気をつける習慣。120〜180字。
  · actionTip：「今日のひとことアドバイス」— すぐ実践できる具体的な行動1〜2文。
  · teaserHook：有料レポート（12か月の月別の流れ・金運/仕事のタイミング・大運）への興味を開く1文。
- データ：
日干：${day.stemHanja}${day.branchHanja}（${day.stem}${day.branch}）、五行 ${ELEMENT_LABELS.ja[day.stemElement]}
日支の本気の十神：${translateTenGod(day.branchTenGod, "ja")}
四柱：
${pillarsText}
五行の分布：木(${fiveElements.wood}) 火(${fiveElements.fire}) 土(${fiveElements.earth}) 金(${fiveElements.metal}) 水(${fiveElements.water})
2027年の歳運：${yearGanji}（天干 ${translateTenGod(saju.targetYearFortune.stemTenGod, "ja")} / 地支 ${translateTenGod(saju.targetYearFortune.branchTenGod, "ja")}）
時柱不明：${saju.inputNormalized.isTimeUnknown}
節気境界の不確実性：年柱(${saju.boundary.yearBoundaryUncertain})、月柱(${saju.boundary.monthBoundaryUncertain})
${boundaryUncertain ? "- 節気の境界日生まれのため、月柱（または年柱）が変わる可能性があることを1文で短く案内してください。" : ""}
${saju.inputNormalized.isTimeUnknown ? "- 出生時刻を除いた6文字（年・月・日）基準の解釈であることを自然に添えてください。" : ""}
${saju.dstApplied ? `- 出生当時は韓国のサマータイム（夏時間）実施期間（${dstNote}）だったため、記録された時計時刻を−60分補正（サマータイム自動補正）して計算しました。この補正を1文で自然に触れてください。` : ""}
`.trim();
  }

  return `
아래 만세력 데이터만을 사실로 삼아 방문자용 '무료 사주 풀이'를 작성하세요.
출력은 다음 키를 가진 JSON 이어야 합니다: dayMasterTitle, personality, yearOutlook, keywords, strength, caution, actionTip, teaserHook.

- 말투: 방울동자의 맑고 친근한 해요체. 독자가 "어, 진짜 내 얘기 같네!" 하고 느낄 만큼 구체적으로.
- 전체 분량: 800~1,200자.
- 금지: 과장, 공포 유발, 확정적 예언, '용신'·'신살'·'합충' 단정, 굿·부적 언급.
- 항목별 분량:
  · dayMasterTitle: 일간을 비유한 짧은 별명 (4~30자)
  · personality: '타고난 성격 & 기질' — 일간의 기운, 가장 많고 적은 오행, 일지 본기 십성을 근거로 2~3문단(문단 사이는 \\n\\n). 250~350자.
  · yearOutlook: '2027 정미년 핵심 분위기' — 2027 세운의 천간·지지 십성과 내 사주의 관계, 올해의 큰 흐름. 200~300자.
  · keywords: 2027년을 관통하는 핵심 키워드 3개 (각 2~12자, '#' 없이)
  · strength: '강점' — 타고난 기질과 강한 오행에서 나오는 구체적인 강점. 120~180자.
  · caution: '조심할 함정' — 넘치는 기운과 부족한 기운에서 생기는 함정, 올해 특히 조심할 습관. 120~180자.
  · actionTip: '오늘의 한 줄 조언' — 바로 실천할 수 있는 구체적인 행동 1~2문장. 40~90자.
  · teaserHook: 유료 리포트(12개월 월별 흐름·재물/직업 타이밍·대운)가 궁금해지는 1문장.
- 데이터:
일간: ${dayStemText(saju)}${saju.pillars.day.branch} (일지 본기 십성 ${day.branchTenGod})
사주 원국:
${pillarsText}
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
  Omit<PreviewContent, "keywords"> & { keywords: string }
> = {
  ko: {
    dayMasterTitle: "일간을 비유한 짧은 별명 (4~30자)",
    personality:
      "타고난 성격 & 기질. 일간·오행 분포·일지 십성을 근거로 2~3문단(문단 사이 \\n\\n), 250~350자",
    yearOutlook:
      "2027 정미년 핵심 분위기. 세운 천간·지지 십성과 내 사주의 관계, 올해의 큰 흐름 200~300자",
    keywords: "2027년을 관통하는 핵심 키워드 정확히 3개 (각 2~12자)",
    strength: "강점. 타고난 기질과 강한 오행에서 나오는 구체적 강점 120~180자",
    caution: "조심할 함정. 넘치거나 부족한 오행, 올해 조심할 습관 120~180자",
    actionTip: "오늘의 한 줄 조언. 바로 해 볼 수 있는 구체적 행동 1~2문장 40~90자",
    teaserHook: "유료 리포트로 이어지는 1문장",
  },
  en: {
    dayMasterTitle: "A short nickname for the Day Master (2-6 words)",
    personality:
      "Innate personality & temperament in 2-3 paragraphs separated by \\n\\n, 550-800 characters",
    yearOutlook:
      "Core mood of the 2027 Fire Goat year — how the annual ten gods relate to this chart, 400-650 characters",
    keywords: "Exactly 3 short keywords for 2027 (no '#')",
    strength: "A concrete strength from the innate temperament and strongest element, 200-350 characters",
    caution: "A trap to watch from excess or neglected elements this year, 200-350 characters",
    actionTip: "One or two concrete actions for today, 70-160 characters",
    teaserHook: "One sentence that opens curiosity about the paid report",
  },
  ja: {
    dayMasterTitle: "日干をたとえた短い呼び名（10〜20文字）",
    personality:
      "生まれ持った性格と気質。日干・五行・日支十神を根拠に2〜3段落（\\n\\n区切り）、250〜350字",
    yearOutlook: "2027 丁未年の核心ムード。歳運と四柱の関係、今年の大きな流れ 200〜300字",
    keywords: "2027年を貫くキーワードちょうど3つ（#なし）",
    strength: "強み。生まれ持った気質と強い五行から出る具体的な強み 120〜180字",
    caution: "気をつけたい落とし穴。強く出すぎる気・不足する気、今年の注意点 120〜180字",
    actionTip: "今日のひとことアドバイス。すぐ実践できる行動1〜2文",
    teaserHook: "有料レポートへの興味を開く1文",
  },
};

/** Gemini 빠른 모델(getPreviewModel) 호출 → JSON.parse → zod 검증. 실패 시 짧게 쉬고 1회 재시도 후 null. */
async function tryGenerateAiPreview(
  saju: SajuResult,
  locale: Locale
): Promise<PreviewContent | null> {
  if (!isAiConfigured()) return null;

  const prompt = buildPreviewPrompt(saju, locale);
  const descriptions = PREVIEW_SCHEMA_DESCRIPTIONS[locale];
  const schema = PREVIEW_CONTENT_SCHEMAS[locale];

  for (let attempt = 1; attempt <= 2; attempt++) {
    if (attempt > 1) {
      await sleep(PREVIEW_RETRY_DELAY_MS);
    }
    try {
      const response = await getGenAI().models.generateContent({
        // 무료 맛보기는 빠른 응답이 우선 — 기본 gemini-3.5-flash-lite, GEMINI_PREVIEW_MODEL로 교체 가능
        model: getPreviewModel(),
        contents: prompt,
        config: {
          maxOutputTokens: locale === "ko" ? 2200 : locale === "en" ? 3000 : 2400,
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
              personality: {
                type: Type.STRING,
                description: descriptions.personality,
              },
              yearOutlook: {
                type: Type.STRING,
                description: descriptions.yearOutlook,
              },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: descriptions.keywords,
              },
              strength: {
                type: Type.STRING,
                description: descriptions.strength,
              },
              caution: {
                type: Type.STRING,
                description: descriptions.caution,
              },
              actionTip: {
                type: Type.STRING,
                description: descriptions.actionTip,
              },
              teaserHook: {
                type: Type.STRING,
                description: descriptions.teaserHook,
              },
            },
            propertyOrdering: [
              "dayMasterTitle",
              "personality",
              "yearOutlook",
              "keywords",
              "strength",
              "caution",
              "actionTip",
              "teaserHook",
            ],
            required: [
              "dayMasterTitle",
              "personality",
              "yearOutlook",
              "keywords",
              "strength",
              "caution",
              "actionTip",
              "teaserHook",
            ],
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
    // 캐시 키 v5: v4 이전의 "2~3줄 짧은 요약" 캐시가 섞이지 않도록 버전을 올린다(v3.6).
    // (v5 키는 locale + 정규화 입력 + 구조화 풀이 스키마 버전을 함께 반영)
    const cacheKey =
      `bangul:preview:cache:v5:${locale}:` +
      crypto.createHash("sha256").update(JSON.stringify(normalizedInput)).digest("hex");

    // 3. Redis 24시간 캐시 조회 (AI 요약이 성공했던 결과만 캐시)
    if (redis) {
      try {
        const cached = await redis.get<Record<string, unknown>>(cacheKey);
        // 구형(summary) 캐시가 섞여 들어온 경우는 새 풀이를 다시 만든다.
        const cachedPreview = cached && typeof cached === "object" ? cached.preview : null;
        if (cached && cachedPreview && "personality" in (cachedPreview as object)) {
          return NextResponse.json(cached);
        }
      } catch (cacheErr) {
        console.error("[Preview] Redis cache read error:", cacheErr);
      }
    }

    // 4. 만세력 엔진 v2 계산 (SajuInputError 발생 시 catch에서 400 처리)
    const saju = calculateManseryeok(normalizedInput);

    // 5. 무료 사주 풀이 — AI 키가 없거나 실패하면 규칙 기반 4개 카드 폴백
    const aiPreview = await tryGenerateAiPreview(saju, locale);
    const preview: PreviewContent = aiPreview ?? buildFallbackPreview(saju, locale);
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
      birthRegion: saju.inputNormalized.birthRegion ?? null,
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
