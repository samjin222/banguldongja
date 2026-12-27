// src/lib/saju/validation.ts (Zod v4 기준)
import { z } from "zod";
import { SajuInputError } from "./manseryeok";

export const PRODUCT_CODES = [
  "SAJU_LIFETIME",
  "COMPATIBILITY",
  "NEW_YEAR_2027",
  "WEALTH",
  "BUNDLE_NY_WEALTH",
  "BUNDLE_ALL",
] as const;

export const ProductCodeSchema = z.enum(PRODUCT_CODES);
export type ProductCode = z.infer<typeof ProductCodeSchema>;

/** 화면·풀이 언어 (기본 한국어) */
export const LocaleZodSchema = z.enum(["ko", "en", "ja"], {
  error: "locale은 ko, en, ja 중 하나여야 해요.",
});

export const SingleProductCodeSchema = z.enum([
  "SAJU_LIFETIME",
  "NEW_YEAR_2027",
  "WEALTH",
  "BUNDLE_NY_WEALTH",
  "BUNDLE_ALL",
]);

/**
 * 서머타임 자동 보정은 별도 입력 필드 없이 입력된 생년월일·시각만으로 판별한다(koreaDst.ts).
 * - 시각을 아는 경우(hasKnownBirthTime=true)에만 −60분 보정을 계산에 반영한다.
 * - '태어난 시 모름'(hour=null, isTimeUnknown=true)은 날짜 기준 해당 여부만 안내한다.
 */
export function hasKnownBirthTime(input: {
  isTimeUnknown?: boolean | null;
  hour?: number | null;
}): boolean {
  return !input.isTimeUnknown && input.hour !== null && input.hour !== undefined;
}

export const SajuInputZodSchema = z
  .object({
    gender: z.enum(["M", "F"], { error: "성별(gender)은 M 또는 F여야 해요." }),
    calendarType: z
      .enum(["SOLAR", "LUNAR"], { error: "calendarType은 SOLAR 또는 LUNAR여야 해요." })
      .default("SOLAR"),
    year: z.number().int().min(1900).max(2100),
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
    isLeapMonth: z.boolean().optional().default(false),
    hour: z.number().int().min(0).max(23).nullable().optional(),
    minute: z.number().int().min(0).max(59).nullable().optional(),
    isTimeUnknown: z.boolean().optional().default(false),
    /** 출생지 지역 코드(v3.10 — 지역 경도로 진태양시 보정). 생략하면 서울(−32분) 기준 */
    birthRegion: z.string().max(20).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.calendarType === "SOLAR") {
      const maxDay = new Date(Date.UTC(val.year, val.month, 0)).getUTCDate();
      if (val.day > maxDay) {
        ctx.addIssue({
          code: "custom",
          path: ["day"],
          message: "존재하지 않는 양력 날짜예요.",
        });
      }
    }
    if (val.calendarType === "LUNAR" && (val.year < 1000 || val.year > 2050)) {
      ctx.addIssue({
        code: "custom",
        path: ["year"],
        message: "음력 변환은 1000~2050년만 지원해요.",
      });
    }
    if (!val.isTimeUnknown && (val.hour === null || val.hour === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["hour"],
        message: "태어난 시각을 입력하거나 '태어난 시 모름'을 선택해 주세요.",
      });
    }
  });

export const CompatibilityInputZodSchema = z.object({
  me: SajuInputZodSchema,
  partner: SajuInputZodSchema,
});

const OrderBaseFields = {
  locale: LocaleZodSchema.optional(),
  agreeRefund: z.literal(true, {
    error: "디지털 콘텐츠 청약철회(환불) 제한 안내에 동의해야 주문할 수 있어요.",
  }),
  agreeAge14: z.literal(true, {
    error: "만 14세 이상 이용 확인에 동의해야 주문할 수 있어요.",
  }),
  payerBirthYear: z
    .number()
    .int()
    .min(1900, "출생연도를 올바르게 선택해 주세요.")
    .max(new Date().getFullYear(), "출생연도를 올바르게 선택해 주세요.")
    .refine(
      (yr) => {
        const kstYear = new Date(Date.now() + 9 * 3600_000).getUTCFullYear();
        return kstYear - yr >= 14;
      },
      { message: "만 14세 미만은 유료 결제를 이용할 수 없어요." }
    ),
};

export const CreateOrderRequestSchema = z.discriminatedUnion("productCode", [
  z.object({
    productCode: z.literal("COMPATIBILITY"),
    sajuInput: CompatibilityInputZodSchema,
    ...OrderBaseFields,
  }),
  z.object({
    productCode: SingleProductCodeSchema,
    sajuInput: SajuInputZodSchema,
    ...OrderBaseFields,
  }),
]);

export type CreateOrderRequest = z.infer<typeof CreateOrderRequestSchema>;

export function extractValidationMessages(err: unknown): string[] | null {
  if (err instanceof z.ZodError) {
    return err.issues.map((issue) => {
      const path = issue.path.length ? `[${issue.path.join(".")}] ` : "";
      return `${path}${issue.message}`;
    });
  }
  if (err instanceof SajuInputError) {
    return err.messages;
  }
  return null;
}
