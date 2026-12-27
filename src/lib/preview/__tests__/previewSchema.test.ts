import { describe, expect, it } from "vitest";
import { calculateManseryeok, type SajuInput } from "@/lib/saju/manseryeok";
import { withSajuPolicy } from "@/lib/saju/policy";
import {
  PREVIEW_CONTENT_SCHEMAS,
  PREVIEW_TARGET_CHARS,
  countPreviewChars,
  isLegacyPreview,
  isPreviewContent,
  type PreviewContent,
} from "@/lib/preview/schema";
import { buildFallbackPreview, ganjiForLocale } from "@/lib/preview/fallback";
import type { Locale } from "@/lib/i18n/config";

/** ko 목표 분량을 채우는 샘플 AI 풀이 */
function validKo(): PreviewContent {
  const sentence =
    "타고난 기운을 살리면 일이 자연스럽게 풀리고 주변의 신뢰도 함께 따라와요. 무리하지 않고 꾸준히 쌓아 가는 태도가 가장 큰 무기예요.";
  return {
    dayMasterTitle: "갑자 일간 · 큰 나무의 기운",
    personality: `일간은 갑(甲)으로 곧고 당당하게 뻗는 나무의 기운을 타고났어요. ${sentence}\n\n오행 분포는 토가 넉넉하고 수가 적어요. ${sentence} ${sentence} ${sentence}`,
    yearOutlook: `2027 정미년은 천간에 편재, 지지에 정재가 들어오는 해예요. ${sentence} ${sentence} ${sentence}`,
    keywords: ["새로운 기회", "계획적 소비", "내실"],
    strength: `타고난 목 기운과 토 기운이 힘을 합쳐 목표를 밀고 나가는 추진력이 강점이에요. ${sentence} ${sentence}`,
    caution: `다만 토 기운이 넘칠 때는 고집이 세져 변화를 늦게 받아들일 수 있어요. ${sentence} ${sentence}`,
    actionTip: "아침에 10분 산책하고 새로운 것 하나를 배워 보세요. 잠들기 전 잘한 일 세 가지를 적어 보세요.",
    teaserHook: "2027년의 12개월 월별 흐름과 재물 타이밍은 유료 리포트에서 이어집니다.",
  };
}

/** 실제 만세력 엔진으로 다양한 일간·오행·세운 조합을 만든다 */
function sampleSajuResults() {
  const inputs: SajuInput[] = [
    // 10일 연속 출생 → 일간 10종(갑~계)을 고루 포함
    ...Array.from({ length: 10 }, (_, i) => ({
      gender: "F" as const,
      calendarType: "SOLAR" as const,
      year: 1990,
      month: 5,
      day: 1 + i,
      hour: 10,
      minute: 0,
    })),
    // 서머타임 기간(시각 있음)
    { gender: "M", calendarType: "SOLAR", year: 1988, month: 7, day: 15, hour: 14, minute: 0 },
    // 시각 모름(6글자)
    { gender: "F", calendarType: "SOLAR", year: 1976, month: 2, day: 18, isTimeUnknown: true },
    // 음력·윤달 아님
    { gender: "M", calendarType: "LUNAR", year: 1965, month: 12, day: 8, hour: 3, minute: 0 },
    { gender: "F", calendarType: "SOLAR", year: 2001, month: 11, day: 23, hour: 21, minute: 0 },
    // 절기 경계 부근
    { gender: "M", calendarType: "SOLAR", year: 1975, month: 2, day: 4, hour: 6, minute: 0 },
  ];
  return inputs.map((input) => calculateManseryeok(withSajuPolicy(input)));
}

const LOCALES: Locale[] = ["ko", "en", "ja"];

describe("PREVIEW_CONTENT_SCHEMAS — v3.6 무료 풀이 스키마", () => {
  it("한국어 4개 카드 풀이(키워드 3개 포함)가 스키마를 통과한다", () => {
    const parsed = PREVIEW_CONTENT_SCHEMAS.ko.safeParse(validKo());
    expect(parsed.success).toBe(true);
  });

  it("너무 짧은 요약(구형 2~3줄)은 거부한다", () => {
    const short = {
      ...validKo(),
      personality: "갑자 일간이에요.",
      yearOutlook: "좋은 한 해예요.",
      strength: "강해요.",
      caution: "조심하세요.",
      actionTip: "힘내세요.",
    };
    const parsed = PREVIEW_CONTENT_SCHEMAS.ko.safeParse(short);
    expect(parsed.success).toBe(false);
  });

  it("키워드가 3개가 아니면 거부한다", () => {
    const two = { ...validKo(), keywords: ["하나", "둘"] };
    const four = { ...validKo(), keywords: ["하나", "둘", "셋", "넷"] };
    expect(PREVIEW_CONTENT_SCHEMAS.ko.safeParse(two).success).toBe(false);
    expect(PREVIEW_CONTENT_SCHEMAS.ko.safeParse(four).success).toBe(false);
  });

  it("en 스키마는 한국어 문장을 통과시키지 않을 만큼의 길이를 요구한다", () => {
    const en: PreviewContent = {
      dayMasterTitle: "甲子 Day Master · Wood energy",
      personality: "You were born with the energy of a tall tree reaching straight up. ".repeat(10),
      yearOutlook: "2027 brings the Indirect Wealth ten god to the heavenly stem and the Direct Wealth ten god to the earthly branch. ".repeat(4),
      keywords: ["Fresh chance", "Wider stage", "Mindful spending"],
      strength: "Your drive to set a goal and see it through is your real strength. ".repeat(4),
      caution: "Ambition can outrun your strength and leave you exhausted. ".repeat(4),
      actionTip: "Take a 10-minute morning walk and learn one new thing today.",
      teaserHook: "The month-by-month flow of 2027 continues in the paid report.",
    };
    expect(PREVIEW_CONTENT_SCHEMAS.en.safeParse(en).success).toBe(true);
    // ko 스키마에 en 문자열을 넣으면 길이 상한/하한에서 걸린다
    const tooLongForKo = PREVIEW_CONTENT_SCHEMAS.ko.safeParse(en);
    expect(tooLongForKo.success).toBe(false);
  });
});

describe("isPreviewContent / isLegacyPreview / countPreviewChars", () => {
  it("v3.6 구조화 풀이와 구형 summary 를 구분한다", () => {
    const legacy = { dayMasterTitle: "갑", summary: "짧은 요약", teaserHook: "티저" };
    expect(isPreviewContent(validKo())).toBe(true);
    expect(isPreviewContent(legacy)).toBe(false);
    expect(isLegacyPreview(legacy)).toBe(true);
    expect(isLegacyPreview(validKo())).toBe(false);
  });

  it("문자 수는 공백을 제외해 센다", () => {
    const content = validKo();
    const expected = [
      content.dayMasterTitle,
      content.personality,
      content.yearOutlook,
      ...content.keywords,
      content.strength,
      content.caution,
      content.actionTip,
      content.teaserHook,
    ]
      .join("")
      .replace(/\s+/g, "").length;
    expect(countPreviewChars(content)).toBe(expected);
    expect(countPreviewChars(content)).toBeGreaterThanOrEqual(PREVIEW_TARGET_CHARS.ko.min);
    expect(countPreviewChars(content)).toBeLessThanOrEqual(PREVIEW_TARGET_CHARS.ko.max);
  });
});

describe("buildFallbackPreview — 규칙 기반 4개 카드 폴백 (ko/en/ja)", () => {
  const results = sampleSajuResults();

  it("일간 10종을 고루 포함한다", () => {
    const stems = new Set(results.map((r) => r.pillars.day.stem));
    expect(stems.size).toBe(10);
  });

  for (const locale of LOCALES) {
    it(`${locale}: 모든 샘플에서 스키마를 통과하고 키워드 3개·목표 분량을 채운다`, () => {
      const schema = PREVIEW_CONTENT_SCHEMAS[locale];
      const { min, max } = PREVIEW_TARGET_CHARS[locale];
      for (const saju of results) {
        const content = buildFallbackPreview(saju, locale);
        const parsed = schema.safeParse(content);
        if (!parsed.success) {
          throw new Error(
            `${locale} fallback failed for day=${saju.pillars.day.stem}: ${JSON.stringify(
              parsed.error.issues
            )}`
          );
        }
        expect(content.keywords).toHaveLength(3);
        const chars = countPreviewChars(content);
        expect(chars, `${locale} ${saju.pillars.day.stem} chars=${chars}`).toBeGreaterThanOrEqual(min);
        expect(chars, `${locale} ${saju.pillars.day.stem} chars=${chars}`).toBeLessThanOrEqual(max);
      }
    });
  }

  it("ko 폴백은 성격 카드가 2개 이상 문단이고 250~350자다", () => {
    for (const saju of results) {
      const { personality, yearOutlook, strength, caution, actionTip } =
        buildFallbackPreview(saju, "ko");
      const pLen = personality.replace(/\s/g, "").length;
      expect(pLen).toBeGreaterThanOrEqual(250);
      expect(pLen).toBeLessThanOrEqual(350);
      expect(personality.split("\n\n").length).toBeGreaterThanOrEqual(2);
      expect(yearOutlook.length).toBeGreaterThanOrEqual(200);
      expect(yearOutlook.length).toBeLessThanOrEqual(300);
      expect(strength.length).toBeGreaterThanOrEqual(120);
      expect(strength.length).toBeLessThanOrEqual(180);
      expect(caution.length).toBeGreaterThanOrEqual(120);
      expect(caution.length).toBeLessThanOrEqual(180);
      expect(actionTip.length).toBeGreaterThan(20);
      expect(actionTip.length).toBeLessThanOrEqual(220);
    }
  });

  it("en 폴백에는 한글이 섞이지 않는다", () => {
    for (const saju of results) {
      const c = buildFallbackPreview(saju, "en");
      const all = [c.dayMasterTitle, c.personality, c.yearOutlook, c.strength, c.caution, c.actionTip, c.teaserHook, ...c.keywords].join(" ");
      expect(/[가-힣]/.test(all)).toBe(false);
    }
  });

  it("만세력 사실을 반영한다 — 일간·오행 개수·2027 세운 십성이 문구에 드러난다", () => {
    const saju = results[4];
    const ko = buildFallbackPreview(saju, "ko");
    expect(ko.personality).toContain(saju.pillars.day.stemHanja);
    expect(ko.yearOutlook).toContain(saju.targetYearFortune.stemTenGod);
    expect(ko.yearOutlook).toContain(saju.targetYearFortune.branchTenGod);
    expect(ko.yearOutlook).toContain("2027");
    expect(ko.teaserHook).toContain(ganjiForLocale(saju.targetYearFortune.ganji, "ko"));
  });

  it("같은 입력에는 같은 결과(결정론적)를 돌려준다", () => {
    const a = buildFallbackPreview(results[0], "ko");
    const b = buildFallbackPreview(results[0], "ko");
    expect(a).toEqual(b);
  });

  it("시각 모름(6글자) 안내가 성격 카드에 들어간다", () => {
    const noHour = results.find((r) => r.pillars.hour === null)!;
    expect(buildFallbackPreview(noHour, "ko").personality).toContain("6글자");
    expect(buildFallbackPreview(noHour, "en").personality).toContain("six characters");
    expect(buildFallbackPreview(noHour, "ja").personality).toContain("6文字");
  });
});
