import { describe, expect, it } from "vitest";
import { Type } from "@google/genai";
import { calculateManseryeok } from "@/lib/saju/manseryeok";
import type { ProductCode } from "@/lib/saju/validation";
import {
  EXPECTED_SECTION_IDS,
  REPORT_PART_SPECS,
  buildCurrentAgeAndDaewoonNote,
  buildPartUserPrompt,
  buildUserPrompt,
  getReportPartSpecs,
} from "@/lib/ai/prompts";
import {
  getGeminiPartSchema,
  getGeminiResponseSchema,
  getProductReportZod,
  getReportPartZod,
} from "@/lib/ai/schemas";

const PRODUCTS = Object.keys(EXPECTED_SECTION_IDS) as ProductCode[];

function sampleMe() {
  return calculateManseryeok({
    gender: "F",
    calendarType: "SOLAR",
    year: 1976,
    month: 2,
    day: 18,
    hour: 16,
    minute: 0,
  });
}

function makeSection(id: string, len = 800) {
  return {
    id,
    title: "타고난 기질과 오행의 균형",
    highlight: "이 목차의 핵심을 한 문장으로 압축한 하이라이트입니다.",
    content: "가".repeat(len),
    actionTip: "오늘 바로 실천할 수 있는 구체적인 행동 두 가지를 적은 팁입니다.",
  };
}

const SAMPLE_HEADLINE = {
  summaryHeadline: "오행의 균형을 되찾으며 흐르는 사주",
  keywords: ["균형", "성장", "지혜"],
  luckyGuide: { color: "청록", direction: "동쪽", number: "3", habit: "아침 산책" },
  closingMessage: "당신만의 속도로, 균형을 잡아가길 바랍니다.",
};

function makeNewYearMeta() {
  return {
    yearScore: 72,
    yearTheme: "정비와 도약의 해",
    monthlyFortunes: Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      score: 60 + i,
      tag: i === 0 || i === 1 ? "BEST" : i === 2 || i === 3 ? "CAUTION" : "NORMAL",
      summary: "이 달의 간지와 십성을 인용한 2~3문장 요약입니다. 흐름과 대응법을 함께 적습니다.",
    })),
  };
}

function makeWealthMeta() {
  return {
    wealthScore: 68,
    wealthType: "꾸준히 쌓아가는 저축형",
    threeYearTrend: [
      { year: 2027, score: 70, keyword: "정비" },
      { year: 2028, score: 74, keyword: "확장" },
      { year: 2029, score: 65, keyword: "수확" },
    ],
  };
}

function makeCompatibilityMeta() {
  return {
    totalScore: 78,
    relationshipType: "서로를 보완하는 동반자형",
    chemistryScores: { communication: 80, emotion: 75, values: 76, longevity: 81 },
  };
}

describe("방울동자 프리미엄 리포트 파트 분할·스키마", () => {
  it("모든 상품의 파트가 전체 목차를 순서대로 정확히 한 번씩 덮는다", () => {
    for (const code of PRODUCTS) {
      const parts = getReportPartSpecs(code);
      expect(parts.length).toBeGreaterThanOrEqual(2);
      expect(parts.flatMap((p) => [...p.sectionIds])).toEqual([
        ...EXPECTED_SECTION_IDS[code],
      ]);
      expect(parts.filter((p) => p.includeHeadline)).toHaveLength(1);
      expect(parts.filter((p) => p.includeNewYearMeta)).toHaveLength(
        code === "NEW_YEAR_2027" ||
          code === "BUNDLE_NY_WEALTH" ||
          code === "BUNDLE_ALL"
          ? 1
          : 0
      );
      expect(parts.filter((p) => p.includeWealthMeta)).toHaveLength(
        code === "WEALTH" || code === "BUNDLE_NY_WEALTH" || code === "BUNDLE_ALL"
          ? 1
          : 0
      );
      expect(parts.filter((p) => p.includeCompatibilityMeta)).toHaveLength(
        code === "COMPATIBILITY" ? 1 : 0
      );
    }
  });

  it("파트·전체 Gemini 스키마가 정상 생성된다", () => {
    for (const code of PRODUCTS) {
      expect(getGeminiResponseSchema(code, "ko").type).toBe(Type.OBJECT);
      for (const part of REPORT_PART_SPECS[code]) {
        for (const locale of ["ko", "en", "ja"] as const) {
          const schema = getGeminiPartSchema(part, locale);
          expect(schema.type).toBe(Type.OBJECT);
          const props = schema.properties ?? {};
          expect(Object.keys(props)).toContain("sections");
          expect(props.sections?.minItems).toBe(String(part.sectionIds.length));
          expect(JSON.stringify(schema).length).toBeGreaterThan(100);
        }
      }
    }
  });

  it("모든 파트 프롬프트에 현재 연도·나이·대운 고정 안내가 들어간다", () => {
    const me = sampleMe();
    const payload = { me, partner: me };
    const note = buildCurrentAgeAndDaewoonNote(me);
    expect(note).toContain("현재 진행 중인 대운");
    expect(note).toContain("현재 기준 연도");

    for (const code of PRODUCTS) {
      for (const part of getReportPartSpecs(code)) {
        const prompt = buildPartUserPrompt(code, part, payload, "ko");
        expect(prompt).toContain("현재 진행 중인 대운");
        for (const id of part.sectionIds) {
          expect(prompt).toContain(`id: "${id}" |`);
        }
        const otherIds = EXPECTED_SECTION_IDS[code].filter(
          (id) => !part.sectionIds.includes(id)
        );
        for (const id of otherIds) {
          // 'id: "daewoon") 섹션에서는…' 같은 대운 고정 안내 문구는 제외하고, 목차 목록에만 없는지 확인
          expect(prompt).not.toContain(`id: "${id}" |`);
        }
        expect(prompt).toContain("1,000~1,600자");
      }
      // 전체 한 번에 생성하는 기존 프롬프트도 유지
      const full = buildUserPrompt(code, payload, "ko");
      for (const id of EXPECTED_SECTION_IDS[code]) {
        expect(full).toContain(`id: "${id}"`);
      }
    }
  });

  it("파트 Zod: 800자 섹션은 통과, 300자 섹션은 거부(새 하한 500자)", () => {
    const part = REPORT_PART_SPECS.SAJU_LIFETIME[0];
    const zod = getReportPartZod(part, "ko");

    const ok = zod.safeParse({
      ...SAMPLE_HEADLINE,
      sections: part.sectionIds.map((id) => makeSection(id, 800)),
    });
    expect(ok.success).toBe(true);

    const tooShort = zod.safeParse({
      ...SAMPLE_HEADLINE,
      sections: part.sectionIds.map((id) => makeSection(id, 300)),
    });
    expect(tooShort.success).toBe(false);
  });

  it("전체 리포트 Zod: 프리미엄 분량(1,000~1,600자) 통과, 3,000자 초과 거부", () => {
    const zod = getProductReportZod("SAJU_LIFETIME", "ko");
    const ok = zod.safeParse({
      ...SAMPLE_HEADLINE,
      sections: EXPECTED_SECTION_IDS.SAJU_LIFETIME.map((id) => makeSection(id, 1200)),
    });
    expect(ok.success).toBe(true);

    const tooLong = zod.safeParse({
      ...SAMPLE_HEADLINE,
      sections: EXPECTED_SECTION_IDS.SAJU_LIFETIME.map((id, i) =>
        makeSection(id, i === 0 ? 3001 : 1200)
      ),
    });
    expect(tooLong.success).toBe(false);
  });

  it("번들 상품 전체 Zod가 newYearMeta·wealthMeta를 검증한다", () => {
    const zod = getProductReportZod("BUNDLE_ALL", "ko");
    const ok = zod.safeParse({
      ...SAMPLE_HEADLINE,
      sections: EXPECTED_SECTION_IDS.BUNDLE_ALL.map((id) => makeSection(id, 900)),
      newYearMeta: makeNewYearMeta(),
      wealthMeta: makeWealthMeta(),
    });
    expect(ok.success).toBe(true);
  });

  it("궁합 전체 Zod가 compatibilityMeta를 검증한다", () => {
    const zod = getProductReportZod("COMPATIBILITY", "ko");
    const ok = zod.safeParse({
      ...SAMPLE_HEADLINE,
      sections: EXPECTED_SECTION_IDS.COMPATIBILITY.map((id) => makeSection(id, 900)),
      compatibilityMeta: makeCompatibilityMeta(),
    });
    expect(ok.success).toBe(true);
  });

  it("영어·일본어 글자 수 기준이 확대되었다(ko 500~3000, en 800~8000, ja 450~3200)", () => {
    const enZod = getProductReportZod("SAJU_LIFETIME", "en");
    const enOk = enZod.safeParse({
      ...SAMPLE_HEADLINE,
      sections: EXPECTED_SECTION_IDS.SAJU_LIFETIME.map((id) => makeSection(id, 1800)),
    });
    expect(enOk.success).toBe(true);

    const jaZod = getProductReportZod("SAJU_LIFETIME", "ja");
    const jaOk = jaZod.safeParse({
      ...SAMPLE_HEADLINE,
      sections: EXPECTED_SECTION_IDS.SAJU_LIFETIME.map((id) => makeSection(id, 900)),
    });
    expect(jaOk.success).toBe(true);
  });
});
