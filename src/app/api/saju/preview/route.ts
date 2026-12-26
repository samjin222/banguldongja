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
import { getGenAI, isAiConfigured } from "@/lib/ai/gemini";
import { checkRateLimit, getClientIp, getRedisClient } from "@/lib/http/rateLimit";

export const maxDuration = 30;

const PreviewOutputZodSchema = z.object({
  dayMasterTitle: z.string().min(4).max(60),
  summary: z.string().min(60).max(500),
  teaserHook: z.string().min(10).max(160),
});

type PreviewOutput = z.infer<typeof PreviewOutputZodSchema>;

const ELEMENT_KO: Record<FiveElement, string> = {
  wood: "목(木)",
  fire: "화(火)",
  earth: "토(土)",
  metal: "금(金)",
  water: "수(水)",
};

const ELEMENT_TRAIT: Record<FiveElement, string> = {
  wood: "새로운 것을 기획하고 곧게 뻗어 나가는 성장의 기운",
  fire: "주변을 밝히고 감정을 솔직하게 표현하는 열정의 기운",
  earth: "중심을 잡고 묵묵히 기반을 다지는 신뢰의 기운",
  metal: "기준이 분명하고 맺고 끊음이 깔끔한 결단의 기운",
  water: "깊이 생각하고 유연하게 흐르는 지혜의 기운",
};

/** AI 키가 없거나 AI 호출이 실패했을 때 쓰는 규칙 기반 무료 요약 (결정론적) */
function buildFallbackPreview(saju: SajuResult): PreviewOutput {
  const day = saju.pillars.day;
  const dayEl = day.stemElement;
  const entries = Object.entries(saju.fiveElements) as [FiveElement, number][];
  const sortedDesc = [...entries].sort((a, b) => b[1] - a[1]);
  const sortedAsc = [...entries].sort((a, b) => a[1] - b[1]);
  const strongest = sortedDesc[0];
  const weakest = sortedAsc[0];
  const hourNote =
    saju.pillars.hour === null
      ? "태어난 시각을 제외한 6글자를 기준으로 보면"
      : "사주 8글자를 기준으로 보면";

  const dayMasterTitle = `${day.stem}${day.branch} 일간 · ${ELEMENT_KO[dayEl]}의 기운`;
  const summary = `${hourNote} 타고난 일간은 ${day.stem}(${ELEMENT_KO[dayEl]})이고, 일지 ${day.branch}의 본기 십성은 ${day.branchTenGod}이에요. ${ELEMENT_TRAIT[dayEl]}을 타고났어요. 오행 분포는 ${ELEMENT_KO[strongest[0]]} ${strongest[1]}개로 가장 넉넉하고 ${ELEMENT_KO[weakest[0]]} ${weakest[1]}개로 가장 적어요. 남는 기운은 덜어내고 부족한 기운은 생활 습관으로 채워 주면 균형이 좋아져요.`;
  const teaserHook = `${saju.targetYearFortune.year}년 ${saju.targetYearFortune.ganji}년은 천간 ${saju.targetYearFortune.stemTenGod}·지지 ${saju.targetYearFortune.branchTenGod}의 흐름이에요. 유료 풀이에서 월별 흐름과 10년 대운을 확인해 보세요.`;

  return { dayMasterTitle, summary, teaserHook };
}

function buildPreviewPrompt(saju: SajuResult): string {
  return `
아래 만세력 데이터만을 사실로 삼아 무료 맛보기 요약을 작성하세요.
- 말투: 방울동자의 맑고 친근한 해요체
- 금지: 과장, 공포 유발, 확정적 예언, '용신'·'신살'·'합충' 단정, 굿·부적 언급
- 데이터:
일간: ${saju.pillars.day.stem}${saju.pillars.day.branch}(${saju.pillars.day.stemHanja}${saju.pillars.day.branchHanja})
일지 본기 십성: ${saju.pillars.day.branchTenGod}
오행 분포: 목(${saju.fiveElements.wood}) 화(${saju.fiveElements.fire}) 토(${saju.fiveElements.earth}) 금(${saju.fiveElements.metal}) 수(${saju.fiveElements.water})
2027 세운: ${saju.targetYearFortune.ganji} (천간 ${saju.targetYearFortune.stemTenGod} / 지지 ${saju.targetYearFortune.branchTenGod})
시주 미상 여부: ${saju.inputNormalized.isTimeUnknown}
절기 경계 불확실: 연주(${saju.boundary.yearBoundaryUncertain}), 월주(${saju.boundary.monthBoundaryUncertain})
${saju.boundary.yearBoundaryUncertain || saju.boundary.monthBoundaryUncertain ? "- 절기 경계일 출생이므로 월주(또는 연주)가 달라질 수 있음을 1문장으로 짧게 안내하세요." : ""}
${saju.inputNormalized.isTimeUnknown ? "- 태어난 시간을 제외한 6글자 기준 해석임을 자연스럽게 덧붙이세요." : ""}
`.trim();
}

/** Gemini 2.5 Flash 호출 → JSON.parse → zod 검증. 실패 시 1회 재시도 후 null. */
async function tryGenerateAiPreview(saju: SajuResult): Promise<PreviewOutput | null> {
  if (!isAiConfigured()) return null;

  const prompt = buildPreviewPrompt(saju);

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await getGenAI().models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          maxOutputTokens: 800,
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
                description: "일간을 비유한 짧은 별명 (4~30자)",
              },
              summary: {
                type: Type.STRING,
                description: "타고난 기질과 오행 균형 핵심 요약 3~4문장 (120~260자)",
              },
              teaserHook: {
                type: Type.STRING,
                description: "2027년 흐름이나 재물·인연에 대한 궁금증을 여는 1문장",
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
      const validated = PreviewOutputZodSchema.safeParse(rawParsed);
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

    const parsed = SajuInputZodSchema.safeParse(body);
    if (!parsed.success) {
      const messages = extractValidationMessages(parsed.error) ?? [
        "입력 형식이 올바르지 않습니다.",
      ];
      return NextResponse.json({ error: messages[0], messages }, { status: 400 });
    }

    const normalizedInput = withSajuPolicy(parsed.data);
    const redis = getRedisClient();
    const cacheKey =
      "bangul:preview:cache:v2:" +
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
    const aiPreview = await tryGenerateAiPreview(saju);
    const preview = aiPreview ?? buildFallbackPreview(saju);
    const previewSource: "AI" | "RULE" = aiPreview ? "AI" : "RULE";

    const resultPayload = {
      engineVersion: saju.engineVersion,
      pillars: saju.pillars,
      fiveElements: saju.fiveElements,
      targetYearFortune: saju.targetYearFortune,
      boundary: saju.boundary,
      warnings: saju.warnings,
      preview,
      previewSource,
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
