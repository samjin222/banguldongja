// src/lib/ai/schemas.ts
import { Type, type Schema } from "@google/genai";
import { z } from "zod";
import type { ProductCode } from "@/lib/saju/validation";
import type { Locale } from "@/lib/i18n/config";
import { EXPECTED_SECTION_IDS, type ReportPartSpec } from "./prompts";

/**
 * 언어별 섹션 본문 글자 수 기준 (프리미엄 분량 — 2~3만 원대 상품).
 * - 프롬프트에서는 한국어 1,000~1,600자(영어 300~450단어, 일본어 900~1,400자)를 목표로 지시한다.
 * - Zod 검증 실패로 불필요한 자동 환불이 일어나지 않도록 하한·상한은 여유 있게(ko 500~3,000 등) 둔다.
 */
const SECTION_LENGTH: Record<
  Locale,
  { min: number; max: number; description: string }
> = {
  ko: {
    min: 500,
    max: 3000,
    description:
      "공백 포함 1,000~1,600자 분량 (최소 500자 이상, 최대 3,000자 이하 — 3~4단락 이상, 빈 줄로 단락 구분)",
  },
  en: {
    min: 800,
    max: 8000,
    description:
      "About 300-450 English words (roughly 1,800-2,700 characters incl. spaces; hard limits 800-8,000 characters), 3-4+ paragraphs separated by blank lines",
  },
  ja: {
    min: 450,
    max: 3200,
    description:
      "日本語900〜1,400字程度（450字以上3,200字以下 — 3〜4段落以上、空行で段落区切り）",
  },
};

function makeSectionZod(locale: Locale) {
  const { min, max } = SECTION_LENGTH[locale];
  return z.object({
    id: z.string().min(1),
    title: z.string().min(2),
    highlight: z.string().min(6),
    content: z
      .string()
      .min(min, `각 섹션 본문은 최소 ${min}자 이상이어야 합니다.`)
      .max(max, `각 섹션 본문은 ${max}자를 초과할 수 없습니다.`),
    actionTip: z.string().min(6),
  });
}

const LuckyGuideZod = z.object({
  color: z.string().min(1),
  direction: z.string().min(1),
  number: z.string().min(1),
  habit: z.string().min(2),
});

const CompatibilityMetaZod = z.object({
  totalScore: z.number().int().min(0).max(100),
  relationshipType: z.string().min(2),
  chemistryScores: z.object({
    communication: z.number().int().min(0).max(100),
    emotion: z.number().int().min(0).max(100),
    values: z.number().int().min(0).max(100),
    longevity: z.number().int().min(0).max(100),
  }),
});

const NewYearMetaZod = z
  .object({
    yearScore: z.number().int().min(0).max(100),
    yearTheme: z.string().min(2),
    monthlyFortunes: z
      .array(
        z.object({
          month: z.number().int().min(1).max(12),
          score: z.number().int().min(0).max(100),
          tag: z.enum(["BEST", "CAUTION", "NORMAL"]),
          summary: z.string().min(10),
        })
      )
      .length(12),
  })
  .superRefine((meta, ctx) => {
    const months = meta.monthlyFortunes.map((m) => m.month);
    const uniqueMonths = new Set(months);
    if (uniqueMonths.size !== 12 || months.some((m, i) => m !== i + 1)) {
      ctx.addIssue({
        code: "custom",
        path: ["monthlyFortunes"],
        message: "monthlyFortunes는 양력 1~12월이 순서대로 1개씩 정확히 포함되어야 합니다.",
      });
    }
    const bestCount = meta.monthlyFortunes.filter((m) => m.tag === "BEST").length;
    const cautionCount = meta.monthlyFortunes.filter((m) => m.tag === "CAUTION").length;
    if (bestCount !== 2 || cautionCount !== 2) {
      ctx.addIssue({
        code: "custom",
        path: ["monthlyFortunes"],
        message: `tag 배분 오류: BEST는 2개(${bestCount}), CAUTION은 2개(${cautionCount})여야 합니다.`,
      });
    }
  });

const WealthMetaZod = z
  .object({
    wealthScore: z.number().int().min(0).max(100),
    wealthType: z.string().min(2),
    threeYearTrend: z
      .array(
        z.object({
          year: z.number().int(),
          score: z.number().int().min(0).max(100),
          keyword: z.string().min(1),
        })
      )
      .length(3),
  })
  .superRefine((meta, ctx) => {
    const years = meta.threeYearTrend.map((t) => t.year);
    if (years[0] !== 2027 || years[1] !== 2028 || years[2] !== 2029) {
      ctx.addIssue({
        code: "custom",
        path: ["threeYearTrend"],
        message: "threeYearTrend의 year는 [2027, 2028, 2029] 순서여야 합니다.",
      });
    }
  });

function withSectionOrderCheck<T extends z.ZodTypeAny>(
  schema: T,
  productCode: ProductCode
) {
  const expected = EXPECTED_SECTION_IDS[productCode];
  return schema.superRefine((data, ctx) => {
    const sections = (data as { sections?: Array<{ id: string }> }).sections ?? [];
    const actual = sections.map((s) => s.id);
    if (
      actual.length !== expected.length ||
      expected.some((id, idx) => actual[idx] !== id)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["sections"],
        message: `sections id/순서 불일치. 기대: [${expected.join(", ")}], 실제: [${actual.join(", ")}]`,
      });
    }
  });
}

function makeBaseZod(expectedCount: number, locale: Locale) {
  return z.object({
    summaryHeadline: z.string().min(4),
    keywords: z.array(z.string().min(1)).min(3).max(5),
    sections: z.array(makeSectionZod(locale)).length(expectedCount),
    luckyGuide: LuckyGuideZod,
    closingMessage: z.string().min(10),
  });
}

/** 언어별 검증 스키마 묶음(섹션 글자 수 기준만 다르고 나머지 규칙은 동일) */
export function buildProductReportZodMap(locale: Locale = "ko") {
  return {
    SAJU_LIFETIME: withSectionOrderCheck(makeBaseZod(6, locale), "SAJU_LIFETIME"),
    COMPATIBILITY: withSectionOrderCheck(
      makeBaseZod(5, locale).extend({ compatibilityMeta: CompatibilityMetaZod }),
      "COMPATIBILITY"
    ),
    NEW_YEAR_2027: withSectionOrderCheck(
      makeBaseZod(5, locale).extend({ newYearMeta: NewYearMetaZod }),
      "NEW_YEAR_2027"
    ),
    WEALTH: withSectionOrderCheck(
      makeBaseZod(5, locale).extend({ wealthMeta: WealthMetaZod }),
      "WEALTH"
    ),
    BUNDLE_NY_WEALTH: withSectionOrderCheck(
      makeBaseZod(7, locale).extend({
        newYearMeta: NewYearMetaZod,
        wealthMeta: WealthMetaZod,
      }),
      "BUNDLE_NY_WEALTH"
    ),
    BUNDLE_ALL: withSectionOrderCheck(
      makeBaseZod(8, locale).extend({
        newYearMeta: NewYearMetaZod,
        wealthMeta: WealthMetaZod,
      }),
      "BUNDLE_ALL"
    ),
  };
}

/** 하위 호환용(한국어 기준) */
export const ProductReportZodMap = buildProductReportZodMap("ko");

export function getProductReportZod(productCode: ProductCode, locale: Locale = "ko") {
  return buildProductReportZodMap(locale)[productCode];
}

export type GeneratedReport = z.infer<typeof ProductReportZodMap.SAJU_LIFETIME> & {
  compatibilityMeta?: z.infer<typeof CompatibilityMetaZod>;
  newYearMeta?: z.infer<typeof NewYearMetaZod>;
  wealthMeta?: z.infer<typeof WealthMetaZod>;
};

// Gemini Structured Output Schema 빌더 (minItems/maxItems는 SDK int64 직렬화 규칙에 맞춰 문자열 표기)
function buildSectionItemSchema(locale: Locale): Schema {
  return {
    type: Type.OBJECT,
    properties: {
      id: { type: Type.STRING },
      title: { type: Type.STRING },
      highlight: { type: Type.STRING },
      content: {
        type: Type.STRING,
        description: SECTION_LENGTH[locale].description,
      },
      actionTip: { type: Type.STRING },
    },
    propertyOrdering: ["id", "title", "highlight", "content", "actionTip"],
    required: ["id", "title", "highlight", "content", "actionTip"],
  };
}

const LUCKY_GUIDE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    color: { type: Type.STRING },
    direction: { type: Type.STRING },
    number: { type: Type.STRING },
    habit: { type: Type.STRING },
  },
  propertyOrdering: ["color", "direction", "number", "habit"],
  required: ["color", "direction", "number", "habit"],
};

function buildBaseProperties(sectionCount: number, locale: Locale): Record<string, Schema> {
  return {
    summaryHeadline: { type: Type.STRING },
    keywords: {
      type: Type.ARRAY,
      minItems: "3",
      maxItems: "5",
      items: { type: Type.STRING },
    },
    sections: {
      type: Type.ARRAY,
      minItems: String(sectionCount),
      maxItems: String(sectionCount),
      items: buildSectionItemSchema(locale),
    },
    luckyGuide: LUCKY_GUIDE_SCHEMA,
    closingMessage: { type: Type.STRING },
  };
}

const COMPATIBILITY_META_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    totalScore: { type: Type.INTEGER },
    relationshipType: { type: Type.STRING },
    chemistryScores: {
      type: Type.OBJECT,
      properties: {
        communication: { type: Type.INTEGER },
        emotion: { type: Type.INTEGER },
        values: { type: Type.INTEGER },
        longevity: { type: Type.INTEGER },
      },
      propertyOrdering: ["communication", "emotion", "values", "longevity"],
      required: ["communication", "emotion", "values", "longevity"],
    },
  },
  propertyOrdering: ["totalScore", "relationshipType", "chemistryScores"],
  required: ["totalScore", "relationshipType", "chemistryScores"],
};

const NEW_YEAR_META_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    yearScore: { type: Type.INTEGER },
    yearTheme: { type: Type.STRING },
    monthlyFortunes: {
      type: Type.ARRAY,
      minItems: "12",
      maxItems: "12",
      items: {
        type: Type.OBJECT,
        properties: {
          month: { type: Type.INTEGER },
          score: { type: Type.INTEGER },
          tag: { type: Type.STRING, enum: ["BEST", "CAUTION", "NORMAL"] },
          summary: { type: Type.STRING },
        },
        propertyOrdering: ["month", "score", "tag", "summary"],
        required: ["month", "score", "tag", "summary"],
      },
    },
  },
  propertyOrdering: ["yearScore", "yearTheme", "monthlyFortunes"],
  required: ["yearScore", "yearTheme", "monthlyFortunes"],
};

const WEALTH_META_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    wealthScore: { type: Type.INTEGER },
    wealthType: { type: Type.STRING },
    threeYearTrend: {
      type: Type.ARRAY,
      minItems: "3",
      maxItems: "3",
      items: {
        type: Type.OBJECT,
        properties: {
          year: { type: Type.INTEGER },
          score: { type: Type.INTEGER },
          keyword: { type: Type.STRING },
        },
        propertyOrdering: ["year", "score", "keyword"],
        required: ["year", "score", "keyword"],
      },
    },
  },
  propertyOrdering: ["wealthScore", "wealthType", "threeYearTrend"],
  required: ["wealthScore", "wealthType", "threeYearTrend"],
};

const BASE_REQUIRED = [
  "summaryHeadline",
  "keywords",
  "sections",
  "luckyGuide",
  "closingMessage",
];

/**
 * 파트별 Zod 검증 스키마(병렬 생성용).
 * 이 파트가 맡은 섹션 개수·id 순서와, 함께 출력해야 하는 필드의 존재·형식을 확인한다.
 * 합친 최종 결과는 getProductReportZod로 한 번 더 전체 검증한다.
 */
function makePartZod(part: ReportPartSpec, locale: Locale): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    sections: z.array(makeSectionZod(locale)).length(part.sectionIds.length),
  };
  if (part.includeHeadline) {
    shape.summaryHeadline = z.string().min(4);
    shape.keywords = z.array(z.string().min(1)).min(3).max(5);
    shape.luckyGuide = LuckyGuideZod;
    shape.closingMessage = z.string().min(10);
  }
  if (part.includeCompatibilityMeta) shape.compatibilityMeta = CompatibilityMetaZod;
  if (part.includeNewYearMeta) shape.newYearMeta = NewYearMetaZod;
  if (part.includeWealthMeta) shape.wealthMeta = WealthMetaZod;

  return z.object(shape).superRefine((data, ctx) => {
    const sections = (data as { sections?: Array<{ id: string }> }).sections ?? [];
    const actual = sections.map((s) => s.id);
    if (
      actual.length !== part.sectionIds.length ||
      part.sectionIds.some((id, idx) => actual[idx] !== id)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["sections"],
        message: `파트 ${part.key} sections id/순서 불일치. 기대: [${part.sectionIds.join(", ")}], 실제: [${actual.join(", ")}]`,
      });
    }
  });
}

export function getReportPartZod(part: ReportPartSpec, locale: Locale = "ko") {
  return makePartZod(part, locale);
}

/** 파트별 Gemini Structured Output 스키마 — 이 파트가 맡은 섹션·필드만 포함한다. */
export function getGeminiPartSchema(part: ReportPartSpec, locale: Locale = "ko"): Schema {
  const sectionCount = part.sectionIds.length;
  const properties: Record<string, Schema> = {
    sections: {
      type: Type.ARRAY,
      minItems: String(sectionCount),
      maxItems: String(sectionCount),
      description: `이 파트에서 순서대로 작성할 목차 id: ${part.sectionIds.join(", ")}`,
      items: buildSectionItemSchema(locale),
    },
  };
  const ordering: string[] = ["sections"];

  if (part.includeHeadline) {
    properties.summaryHeadline = { type: Type.STRING };
    properties.keywords = {
      type: Type.ARRAY,
      minItems: "3",
      maxItems: "5",
      items: { type: Type.STRING },
    };
    properties.luckyGuide = LUCKY_GUIDE_SCHEMA;
    properties.closingMessage = { type: Type.STRING };
    ordering.push("summaryHeadline", "keywords", "luckyGuide", "closingMessage");
  }
  if (part.includeCompatibilityMeta) {
    properties.compatibilityMeta = COMPATIBILITY_META_SCHEMA;
    ordering.push("compatibilityMeta");
  }
  if (part.includeNewYearMeta) {
    properties.newYearMeta = NEW_YEAR_META_SCHEMA;
    ordering.push("newYearMeta");
  }
  if (part.includeWealthMeta) {
    properties.wealthMeta = WEALTH_META_SCHEMA;
    ordering.push("wealthMeta");
  }

  return {
    type: Type.OBJECT,
    properties,
    propertyOrdering: ordering,
    required: ordering,
  };
}

export function getGeminiResponseSchema(
  productCode: ProductCode,
  locale: Locale = "ko"
): Schema {
  const sectionCount = EXPECTED_SECTION_IDS[productCode].length;
  const baseProps = buildBaseProperties(sectionCount, locale);

  switch (productCode) {
    case "SAJU_LIFETIME":
      return {
        type: Type.OBJECT,
        properties: baseProps,
        propertyOrdering: BASE_REQUIRED,
        required: BASE_REQUIRED,
      };
    case "COMPATIBILITY":
      return {
        type: Type.OBJECT,
        properties: { ...baseProps, compatibilityMeta: COMPATIBILITY_META_SCHEMA },
        propertyOrdering: [...BASE_REQUIRED, "compatibilityMeta"],
        required: [...BASE_REQUIRED, "compatibilityMeta"],
      };
    case "NEW_YEAR_2027":
      return {
        type: Type.OBJECT,
        properties: { ...baseProps, newYearMeta: NEW_YEAR_META_SCHEMA },
        propertyOrdering: [...BASE_REQUIRED, "newYearMeta"],
        required: [...BASE_REQUIRED, "newYearMeta"],
      };
    case "WEALTH":
      return {
        type: Type.OBJECT,
        properties: { ...baseProps, wealthMeta: WEALTH_META_SCHEMA },
        propertyOrdering: [...BASE_REQUIRED, "wealthMeta"],
        required: [...BASE_REQUIRED, "wealthMeta"],
      };
    case "BUNDLE_NY_WEALTH":
    case "BUNDLE_ALL":
      return {
        type: Type.OBJECT,
        properties: {
          ...baseProps,
          newYearMeta: NEW_YEAR_META_SCHEMA,
          wealthMeta: WEALTH_META_SCHEMA,
        },
        propertyOrdering: [...BASE_REQUIRED, "newYearMeta", "wealthMeta"],
        required: [...BASE_REQUIRED, "newYearMeta", "wealthMeta"],
      };
  }
}
