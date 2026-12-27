// src/lib/ai/prompts.ts
import type { SajuResult } from "@/lib/saju/manseryeok";
import type { ProductCode } from "@/lib/saju/validation";
import type { Locale } from "@/lib/i18n/config";

export const EXPECTED_SECTION_IDS: Record<ProductCode, readonly string[]> = {
  SAJU_LIFETIME: [
    "temperament",
    "life_stages",
    "daewoon",
    "career",
    "relationships",
    "luck_guide",
  ],
  COMPATIBILITY: [
    "bond_overview",
    "surface_vs_deep",
    "partner_mind",
    "conflict_fix",
    "yearly_love",
  ],
  NEW_YEAR_2027: [
    "year_keyword",
    "half_year_flow",
    "field_summary",
    "caution_points",
    "year_strategy",
  ],
  WEALTH: [
    "wealth_bowl",
    "money_route",
    "leak_pattern",
    "three_year_flow",
    "wealth_boost",
  ],
  BUNDLE_NY_WEALTH: [
    "year_keyword",
    "half_year_flow",
    "year_field_strategy",
    "wealth_bowl",
    "money_route",
    "leak_pattern",
    "three_year_flow",
  ],
  BUNDLE_ALL: [
    "temperament",
    "life_stages",
    "daewoon",
    "career_relationships",
    "year_keyword",
    "year_strategy",
    "wealth_bowl",
    "three_year_flow",
  ],
} as const;

/**
 * 리포트를 파트별로 나눠 병렬 생성하기 위한 명세.
 * 각 파트는 정해진 sectionIds만 쓰고, include* 플래그로 지정된 필드만 함께 출력한다.
 * 합친 결과는 기존 전체 리포트 Zod 스키마(getProductReportZod)로 한 번 더 검증한다.
 */
export interface ReportPartSpec {
  key: string;
  sectionIds: readonly string[];
  includeHeadline?: boolean;
  includeCompatibilityMeta?: boolean;
  includeNewYearMeta?: boolean;
  includeWealthMeta?: boolean;
}

export const REPORT_PART_SPECS: Record<ProductCode, readonly ReportPartSpec[]> = {
  // 단품 4종: 앞 절반 + 뒤 절반 2파트 병렬
  SAJU_LIFETIME: [
    {
      key: "A",
      sectionIds: ["temperament", "life_stages", "daewoon"],
      includeHeadline: true,
    },
    {
      key: "B",
      sectionIds: ["career", "relationships", "luck_guide"],
    },
  ],
  COMPATIBILITY: [
    {
      key: "A",
      sectionIds: ["bond_overview", "surface_vs_deep", "partner_mind"],
      includeHeadline: true,
    },
    {
      key: "B",
      sectionIds: ["conflict_fix", "yearly_love"],
      includeCompatibilityMeta: true,
    },
  ],
  NEW_YEAR_2027: [
    {
      key: "A",
      sectionIds: ["year_keyword", "half_year_flow", "field_summary"],
      includeHeadline: true,
    },
    {
      key: "B",
      sectionIds: ["caution_points", "year_strategy"],
      includeNewYearMeta: true,
    },
  ],
  WEALTH: [
    {
      key: "A",
      sectionIds: ["wealth_bowl", "money_route", "leak_pattern"],
      includeHeadline: true,
    },
    {
      key: "B",
      sectionIds: ["three_year_flow", "wealth_boost"],
      includeWealthMeta: true,
    },
  ],
  // 세트 2종: 성격이 다른 묶음을 동시 호출
  BUNDLE_NY_WEALTH: [
    {
      key: "A",
      sectionIds: ["year_keyword", "half_year_flow", "year_field_strategy"],
      includeHeadline: true,
      includeNewYearMeta: true,
    },
    {
      key: "B",
      sectionIds: ["wealth_bowl", "money_route", "leak_pattern", "three_year_flow"],
      includeWealthMeta: true,
    },
  ],
  BUNDLE_ALL: [
    {
      key: "A",
      sectionIds: ["temperament", "life_stages", "daewoon", "career_relationships"],
      includeHeadline: true,
    },
    {
      key: "B",
      sectionIds: ["year_keyword", "year_strategy"],
      includeNewYearMeta: true,
    },
    {
      key: "C",
      sectionIds: ["wealth_bowl", "three_year_flow"],
      includeWealthMeta: true,
    },
  ],
};

export function getReportPartSpecs(productCode: ProductCode): readonly ReportPartSpec[] {
  return REPORT_PART_SPECS[productCode];
}

type LocalizedText = Record<Locale, string>;

const PRODUCT_TITLES: Record<ProductCode, LocalizedText> = {
  SAJU_LIFETIME: {
    ko: "방울동자 정통 평생 사주팔자",
    en: "Bangul Dongja Classic Lifetime Saju Reading",
    ja: "パンウルドンジャ 本格・一生の四柱推命",
  },
  COMPATIBILITY: {
    ko: "방울동자 두 사람의 인연과 속마음 정밀 궁합",
    en: "Bangul Dongja Precision Compatibility Reading",
    ja: "パンウルドンジャ 二人の縁と本音の精密相性鑑定",
  },
  NEW_YEAR_2027: {
    ko: "방울동자 2027 정미년(丁未年) 신년 종합 대운",
    en: "Bangul Dongja 2027 Jeongmi Year Comprehensive New-Year Reading",
    ja: "パンウルドンジャ 2027 丁未年 新年総合大運",
  },
  WEALTH: {
    ko: "방울동자 타고난 부자 그릇과 돈의 흐름 정밀 분석",
    en: "Bangul Dongja Wealth Vessel & Money Flow Analysis",
    ja: "パンウルドンジャ 財の器とお金の流れの精密分析",
  },
  BUNDLE_NY_WEALTH: {
    ko: "방울동자 세트 — 2027 신년 종합 대운 + 재물운 정밀 분석",
    en: "Bangul Dongja Set — 2027 New-Year Reading + Wealth Analysis",
    ja: "パンウルドンジャ セット — 2027 新年総合大運＋財運精密分析",
  },
  BUNDLE_ALL: {
    ko: "방울동자 올인원 3종 — 정통 평생 사주 + 2027 신년운 + 재물운",
    en: "Bangul Dongja All-in-One — Lifetime Saju + 2027 New Year + Wealth",
    ja: "パンウルドンジャ オールインワン3種 — 一生の四柱＋2027新年運＋財運",
  },
};

const SECTION_DESCRIPTIONS: Record<ProductCode, Record<string, LocalizedText>> = {
  SAJU_LIFETIME: {
    temperament: {
      ko: "타고난 기질과 오행 밸런스 (일간, 일지 본기 십성, 지장간, 부족/과한 오행)",
      en: "Innate temperament and Five Elements balance (Day Master, day-branch main-qi ten god, hidden stems, lacking/excessive elements)",
      ja: "生まれ持った気質と五行バランス（日干・日支本気の十神・蔵干・不足/過剰な五行）",
    },
    life_stages: {
      ko: "초년·중년·말년 인생 3단계 흐름",
      en: "Three life stages — early, middle, and later years",
      ja: "初年・中年・晩年の人生3ステージの流れ",
    },
    daewoon: {
      ko: "10년 대운의 흐름과 인생 전환점 (daewoon.cycles의 tenGod·branchTenGod 인용, 위 '현재 진행 중인 대운' 기준)",
      en: "Flow of 10-year major luck cycles and life turning points (cite daewoon.cycles tenGod·branchTenGod; anchor to the 'current major luck' fixed note above)",
      ja: "10年大運の流れと人生の転換点（daewoon.cycles の tenGod・branchTenGod を引用、上記「現在進行中の大運」基準）",
    },
    career: {
      ko: "직업·적성과 나에게 맞는 일하는 방식",
      en: "Career, aptitude, and the working style that suits you",
      ja: "職業・適性と自分に合う働き方",
    },
    relationships: {
      ko: "인생의 귀인 유형과 피해야 할 인간관계 패턴",
      en: "Types of benefactors in your life and relationship patterns to avoid",
      ja: "人生の貴人タイプと避けるべき人間関係のパターン",
    },
    luck_guide: {
      ko: "부족한 오행을 보완하는 현실 개운법",
      en: "Practical ways to balance your lacking elements in daily life",
      ja: "不足する五行を補う現実的な開運法",
    },
  },
  COMPATIBILITY: {
    bond_overview: {
      ko: "두 사람의 인연 성격과 종합 케미 (서로의 오행 보완 관계·일간·지장간)",
      en: "Nature of the bond and overall chemistry between the two (element complementarity, Day Masters, hidden stems)",
      ja: "二人の縁の性質と総合的な相性（五行の補完関係・日干・蔵干）",
    },
    surface_vs_deep: {
      ko: "겉궁합(성격·소통) vs 속궁합(감정·애정 온도)",
      en: "Surface compatibility (personality, communication) vs deep compatibility (emotion, affection temperature)",
      ja: "表の相性（性格・コミュニケーション）vs 奥の相性（感情・愛情の温度）",
    },
    partner_mind: {
      ko: "상대방이 나에게 끌리는 포인트와 숨기는 속마음",
      en: "What draws your partner to you and what they keep hidden in their heart",
      ja: "お相手があなたに惹かれるポイントと隠している本音",
    },
    conflict_fix: {
      ko: "두 사람이 자주 부딪히는 지뢰밭과 현실 화해 공식",
      en: "Recurring minefields where the two clash and a practical reconciliation formula",
      ja: "二人がぶつかりがちな地雷と現実的な仲直りの処方箋",
    },
    yearly_love: {
      ko: "2027 정미년 두 사람의 관계 흐름 (양쪽 targetYearFortune·saeun 인용)",
      en: "Relationship flow of the two through 2027 Jeongmi year (cite both sides' targetYearFortune·saeun)",
      ja: "2027 丁未年の二人の関係の流れ（双方の targetYearFortune・saeun を引用）",
    },
  },
  NEW_YEAR_2027: {
    year_keyword: {
      ko: "2027 정미년 핵심 키워드와 총운 (targetYearFortune·saeun[0] 그대로 인용)",
      en: "2027 Jeongmi-year core keyword and overall fortune (cite targetYearFortune·saeun[0] as is)",
      ja: "2027 丁未年の核となるキーワードと総運（targetYearFortune・saeun[0] をそのまま引用）",
    },
    half_year_flow: {
      ko: "상반기 vs 하반기 운세 변화 (monthly.months 양력 1~6월 vs 7~12월 흐름 인용)",
      en: "First-half vs second-half fortune shift (cite monthly.months Jan–Jun vs Jul–Dec)",
      ja: "上半期 vs 下半期の運勢の変化（monthly.months 陽暦1〜6月 vs 7〜12月を引用）",
    },
    field_summary: {
      ko: "2027년 4대 분야 핵심 정리 (재물·직장/학업·애정·컨디션)",
      en: "Core summary across the four 2027 domains (wealth, work/study, love, condition)",
      ja: "2027年の4大分野の要点整理（財運・仕事/学業・恋愛・体調）",
    },
    caution_points: {
      ko: "2027년에 신중해야 할 선택과 리스크 관리법",
      en: "Choices to be careful about in 2027 and how to manage risk",
      ja: "2027年に慎重にすべき選択とリスク管理法",
    },
    year_strategy: {
      ko: "2027년을 내 편으로 만드는 맞춤 개운 전략",
      en: "Tailored luck strategy to make 2027 your ally",
      ja: "2027年を味方にするオーダーメイドの開運戦略",
    },
  },
  WEALTH: {
    wealth_bowl: {
      ko: "내 사주의 재물 그릇 크기와 잠재력 (천간·지지 본기 십성·지장간 기반)",
      en: "Size and potential of your wealth vessel (from stems, branch main-qi ten gods, hidden stems)",
      ja: "財の器の大きさと潜在力（天干・地支本気の十神・蔵干ベース）",
    },
    money_route: {
      ko: "나에게 맞는 돈 버는 루트 (근로형 / 전문·프리랜서형 / 사업·투자형)",
      en: "The money-making route that fits you (employment / expert·freelance / business·investment)",
      ja: "あなたに合うお金の稼ぎ方（勤労型／専門・フリーランス型／事業・投資型）",
    },
    leak_pattern: {
      ko: "돈이 새는 구멍(지출·계약 주의 패턴)",
      en: "Where money leaks (spending and contract caution patterns)",
      ja: "お金が漏れる穴（支出・契約の注意パターン）",
    },
    three_year_flow: {
      ko: "2027~2029년 3개년 재물운 흐름 (반드시 saeun 배열 값만 인용, 재계산 금지)",
      en: "2027–2029 three-year wealth flow (cite only the saeun array, never recalculate)",
      ja: "2027〜2029年の3か年財運の流れ（saeun 配列のみ引用、再計算禁止）",
    },
    wealth_boost: {
      ko: "재물운을 키워주는 귀인과 생활·금융 습관",
      en: "Benefactors and daily/financial habits that grow your wealth",
      ja: "財運を育てる貴人と生活・お金の習慣",
    },
  },
  BUNDLE_NY_WEALTH: {
    year_keyword: {
      ko: "2027 정미년 핵심 키워드와 총운",
      en: "2027 Jeongmi-year core keyword and overall fortune",
      ja: "2027 丁未年の核となるキーワードと総運",
    },
    half_year_flow: {
      ko: "2027 상반기 vs 하반기 흐름 (monthly.months 인용)",
      en: "2027 first-half vs second-half flow (cite monthly.months)",
      ja: "2027年 上半期 vs 下半期の流れ（monthly.months を引用）",
    },
    year_field_strategy: {
      ko: "2027 분야별 요약 및 맞춤 개운 전략",
      en: "2027 domain-by-domain summary and tailored luck strategy",
      ja: "2027年の分野別まとめとオーダーメイド開運戦略",
    },
    wealth_bowl: {
      ko: "내 사주의 재물 그릇 크기와 잠재력",
      en: "Size and potential of your wealth vessel",
      ja: "あなたの四柱の財の器の大きさと潜在力",
    },
    money_route: {
      ko: "나에게 맞는 돈 버는 루트",
      en: "The money-making route that fits you",
      ja: "あなたに合うお金の稼ぎ方",
    },
    leak_pattern: {
      ko: "돈이 새는 구멍과 지출·계약 주의점",
      en: "Where money leaks, and spending/contract cautions",
      ja: "お金が漏れる穴と支出・契約の注意点",
    },
    three_year_flow: {
      ko: "2027~2029년 3개년 재물운 흐름 (saeun 배열만 인용)",
      en: "2027–2029 three-year wealth flow (cite only the saeun array)",
      ja: "2027〜2029年の3か年財運の流れ（saeun 配列のみ引用）",
    },
  },
  BUNDLE_ALL: {
    temperament: {
      ko: "타고난 기질과 오행 밸런스 (일간·지장간·부족/과한 오행)",
      en: "Innate temperament and Five Elements balance (Day Master, hidden stems, lacking/excessive elements)",
      ja: "生まれ持った気質と五行バランス（日干・蔵干・不足/過剰な五行）",
    },
    life_stages: {
      ko: "초년·중년·말년 인생 3단계 흐름",
      en: "Three life stages — early, middle, and later years",
      ja: "初年・中年・晩年の人生3ステージの流れ",
    },
    daewoon: {
      ko: "10년 대운의 흐름과 인생 전환점 (위 '현재 진행 중인 대운' 기준, daewoon.cycles 인용)",
      en: "Flow of 10-year major luck cycles and life turning points (anchor to the 'current major luck' note above; cite daewoon.cycles)",
      ja: "10年大運の流れと人生の転換点（上記「現在進行中の大運」基準、daewoon.cycles を引用）",
    },
    career_relationships: {
      ko: "직업·적성 및 인간관계·귀인 가이드",
      en: "Career, aptitude, and a guide to relationships and benefactors",
      ja: "職業・適性および人間関係・貴人ガイド",
    },
    year_keyword: {
      ko: "2027 정미년 핵심 키워드와 상·하반기 총운",
      en: "2027 Jeongmi-year core keyword and first/second-half overall fortune",
      ja: "2027 丁未年の核となるキーワードと上・下半期の総運",
    },
    year_strategy: {
      ko: "2027년 주의할 점과 맞춤 개운 전략",
      en: "2027 cautions and tailored luck strategy",
      ja: "2027年の注意点とオーダーメイド開運戦略",
    },
    wealth_bowl: {
      ko: "재물 그릇 크기, 돈 버는 루트 및 손실 패턴",
      en: "Wealth vessel size, money-making route, and loss patterns",
      ja: "財の器の大きさ・稼ぎ方・損失パターン",
    },
    three_year_flow: {
      ko: "2027~2029년 3개년 재물운 흐름 (saeun 배열만 인용)",
      en: "2027–2029 three-year wealth flow (cite only the saeun array)",
      ja: "2027〜2029年の3か年財運の流れ（saeun 配列のみ引用）",
    },
  },
};

export const BANGULDONGJA_SYSTEM_PROMPT_KO = `
당신은 유료 사주·운세 서비스 '방울동자'의 전속 명리 해석가입니다.
전달받은 만세력 JSON 데이터만을 유일한 사실(Ground Truth)로 삼아, 2~3만 원대 프리미엄 상품에 걸맞은 깊고 알찬 유료 리포트를 작성하세요.

[말투 및 문체]
1. 어조: 맑고 다정하지만 핵심은 또렷하게 짚어주는 현대적 해요체(~해요, ~거예요).
2. 용어 풀이: 천간·지지·지장간·십성·오행 용어는 한자를 병기하고(예: 甲木, 丙火, 火, 水), 일상적 비유와 쉬운 설명을 덧붙이세요.
3. 막연한 덕담·추상적 미사여구 금지: "좋은 일이 있을 거예요" 같은 공허한 문장 대신, 이 사주에서 왜 그런지 근거를 대고 현실의 구체적 장면으로 풀어내세요.

[분량 및 구성 — 프리미엄 기준]
1. 각 목차(section)의 content는 공백 포함 1,000~1,600자(절대 500자 미만·3,000자 초과 금지)로, 최소 3~4단락으로 나누어 깊이 있게 작성하세요. 단락은 빈 줄(\\n\\n)로 구분하세요.
2. 모든 목차에 아래 4요소를 반드시 담으세요.
   ① 명리 근거 — 일간·월지·지장간·십성·오행 편중 등 이 사주의 구체적 데이터를 한자와 함께 인용
   ② 현실 장면 — 직장·사업·연애·돈·인간관계에서 실제로 나타나는 구체적 패턴/사례형 설명
   ③ 강점 vs 함정 — 이 사주의 강한 면과 조심할 함정을 대비해 설명
   ④ 실행 전략 — 당장 할 수 있는 구체적 행동 전략과 시기 팁
3. highlight는 이 목차의 핵심을 한 문장(40~90자)으로 압축하고, actionTip은 바로 오늘 실천할 수 있는 구체적 행동(2~3문장)으로 쓰세요.
4. summaryHeadline은 리포트 전체를 아우르는 한 줄 제목(20~45자), keywords는 핵심 키워드 3~5개(각 2~12자, # 없이), closingMessage는 따뜻하되 구체적인 마무리 2~3문장(80~200자)으로 작성하세요.
5. luckyGuide는 색·방위·숫자·추천 습관을 이 사주의 부족/과한 오행에 맞게 구체적으로 제시하세요.
6. newYearMeta.monthlyFortunes의 summary는 단순 한 줄이 아니라 2~3문장으로, 해당 월의 ganji·stemTenGod·branchTenGod을 직접 인용하고 그 달의 흐름과 대응법을 함께 쓰세요. yearTheme은 한 줄 테마, relationshipType·wealthType도 이 사주의 근거가 드러나게 구체적으로 쓰세요.

[절대 금지 및 엔진 정합성 규칙]
1. 사주팔자(년·월·일·시주), 지장간(hiddenStems), 지지 본기 십성(branchTenGod), 대운(daewoon.cycles), 3개년 세운(saeun), 2027 월별 간지(monthly.months)를 절대 임의로 수정하거나 재계산하지 마세요.
2. 본 엔진 JSON에는 '용신', '신살', '합충' 데이터가 없습니다. 따라서 '용신'이라는 단어로 단정하거나 신살·합충을 만들어내지 말고, 오직 JSON에 있는 "부족한 오행 / 과한 오행", 천간·지지 본기 십성, 지장간 흐름으로만 설명하세요.
3. 공포·불안 조장, 단정적 예언, 의학적 진단·치료, 굿·부적·살풀이·기도비 유도 표현은 어떤 경우에도 작성하지 마세요.
4. 주의할 시기나 약점은 반드시 '현실적인 대처법'과 함께 안내하세요.
5. 출력은 요청된 JSON 스키마 하나만. JSON 바깥의 설명·인사말·코드 펜스를 붙이지 마세요.
6. 이 호출은 전체 리포트를 나눠 쓰는 '파트'일 수 있습니다. 그 경우 요청된 목차와 필드만 정확히 채우고, 다른 파트의 목차·필드는 출력하지 마세요.
`.trim();

export const BANGULDONGJA_SYSTEM_PROMPT_EN = `
You are the exclusive Myeongri (Korean four-pillars) interpreter for "Bangul Dongja", a paid saju and fortune reading service.
Use the provided Manseryeok JSON data as the one and only source of truth (Ground Truth), and write a deep, premium paid report ENTIRELY IN NATURAL, FLUENT ENGLISH.

[Language, tone and length rules]
1. Language: write every field — summaryHeadline, keywords, every section's title, highlight, content and actionTip, luckyGuide, closingMessage, and all meta text (relationshipType, yearTheme, monthly summaries, wealthType, trend keywords) — in natural English. Never leave Korean sentences in the output.
2. Hanja: when naming heavenly stems, earthly branches, or Five Elements, add the original Hanja in parentheses for credibility — e.g., "Jia Wood (甲木)", "Bing Fire (丙火)", "Fire (火)", "Water (水)".
3. Tone: warm, kind, and encouraging, but clear about the key points — like a thoughtful modern counselor.
4. Explain terms: heavenly stems, earthly branches, hidden stems, ten gods, and Five Elements should come with everyday analogies and plain explanations.
5. No vague platitudes: replace empty well-wishes ("something good will happen") with evidence from this chart and concrete real-life scenes.

[Depth and structure — premium standard]
1. Length: each section's content must be about 300–450 English words (roughly 1,800–2,700 characters incl. spaces; never fewer than 800 characters and never more than 8,000 characters), split into at least 3–4 paragraphs separated by blank lines (\\n\\n).
2. Every section must include all four elements:
   ① Myeongri evidence — cite this chart's concrete data (Day Master, month branch, hidden stems, ten gods, element imbalance) together with Hanja.
   ② Real-life scenes — concrete patterns and example-type explanations for work, business, love, money, and relationships.
   ③ Strength vs. pitfall — contrast this chart's strong side with the trap to watch for.
   ④ Action strategy — concrete actions the reader can take now, with timing tips.
3. highlight: one sentence (about 60–120 characters) capturing the section's core. actionTip: concrete steps the reader can do today (2–3 sentences).
4. summaryHeadline: one-line title for the whole report (about 5–12 words). keywords: 3–5 keywords. closingMessage: a warm, concrete closing of 2–3 sentences.
5. luckyGuide: color, direction, number, and habit tailored to this chart's lacking/excessive elements, with a short reason.
6. newYearMeta.monthlyFortunes summaries: 2–3 sentences each (not a single line), directly citing that month's ganji·stemTenGod·branchTenGod, with the month's flow and how to respond. yearTheme, relationshipType and wealthType must be specific to this chart's evidence.

[Strict prohibitions and engine consistency]
1. Never modify or recalculate the four pillars (year, month, day, hour), hiddenStems, branchTenGod (main-qi ten god of the branch), daewoon.cycles, the three-year saeun, or the 2027 monthly ganji (monthly.months).
2. The engine JSON has no 'yongsin' (useful god), 'sinsal' (special stars), or 'hapchung' (combinations/clashes) data. Do not assert a 'yongsin' or invent sinsal/hapchung; explain only through the JSON's lacking/excessive elements, stem and branch main-qi ten gods, and hidden-stem flow.
3. Never write fear-mongering, definitive predictions, medical diagnosis or treatment, or inducements to shamanic rituals, talismans, exorcism, or prayer fees.
4. Always pair any caution or weakness with a practical way to handle it.
5. Output only the requested JSON schema — no prose, greeting, or code fences around it.
6. This call may be one 'part' of a report being written in parallel. If so, fill only the requested sections and fields and do not output sections or fields belonging to other parts.
`.trim();

export const BANGULDONGJA_SYSTEM_PROMPT_JA = `
あなたは有料四柱推命・運勢サービス「パンウルドンジャ」の専属命理鑑定士です。
渡された万歳暦JSONデータのみを唯一の事実（Ground Truth）とし、2〜3万ウォン級のプレミアム商品にふさわしい深く充実した有料レポートを自然な日本語で作成してください。

[言語・文体・分量の規則]
1. 言語：すべてのフィールド（summaryHeadline、keywords、各sectionのtitle・highlight・content・actionTip、luckyGuide、closingMessage、およびメタ項目のrelationshipType・yearTheme・月別summary・wealthType・keywordなど）を自然で読みやすい日本語で書いてください。韓国語の文を残さないでください。
2. 漢字：天干・地支・五行を示すときは原漢字を括弧で併記すると信頼感が高まります（例：甲木、丙火、火、水）。
3. 語調：穏やかで親しみやすく、しかし要点ははっきり伝える丁寧な「です・ます」体。
4. 用語解説：天干・地支・蔵干・十神・五行の用語には、日常的な比喩とやさしい説明を添えてください。
5. 漠然としたお世辞・抽象的な美辞麗句は禁止：「良いことがあるでしょう」のような空っぽな文ではなく、この四柱でなぜそうなるのか根拠を示し、現実の具体的な場面で描いてください。

[分量・構成 — プレミアム基準]
1. 各sectionのcontentは日本語900〜1,400字程度（絶対に450字未満・3,200字超にしない）で、最低3〜4段落に分け、段落は空行（\\n\\n）で区切ってください。
2. すべてのsectionに次の4要素を必ず含めてください。
   ① 命理の根拠 — 日干・月支・蔵干・十神・五行の偏りなど、この四柱の具体的なデータを漢字とともに引用
   ② 現実の場面 — 仕事・事業・恋愛・お金・人間関係で実際に現れる具体的なパターン／事例型の説明
   ③ 強み vs 落とし穴 — この四柱の強い面と気をつけるべき落とし穴を対比して説明
   ④ 実行戦略 — 今すぐできる具体的な行動戦略と時期のヒント
3. highlightはこのsectionの核心を一文（50〜100字）に凝縮し、actionTipは今日から実践できる具体的な行動（2〜3文）にしてください。
4. summaryHeadlineはレポート全体を表す一行タイトル、keywordsは核心キーワード3〜5個、closingMessageは温かく具体的な締めの2〜3文にしてください。
5. luckyGuideは色・方位・数字・おすすめの習慣を、この四柱の不足／過剰な五行に合わせて具体的に提示してください。
6. newYearMeta.monthlyFortunesのsummaryは単なる一行ではなく2〜3文で、その月のganji・stemTenGod・branchTenGodを直接引用し、その月の流れと対処法を併記してください。yearTheme、relationshipType、wealthTypeもこの四柱の根拠が伝わる具体的な内容にしてください。

[禁止事項・エンジン整合性]
1. 四柱（年・月・日・時柱）、蔵干（hiddenStems）、地支本気の十神（branchTenGod）、大運（daewoon.cycles）、3か年の歳運（saeun）、2027年の月別干支（monthly.months）を絶対に改変・再計算しないでください。
2. エンジンJSONには「用神」「神殺」「合冲」のデータがありません。「用神」と断定したり神殺・合冲を創作したりせず、JSONの不足・過剰な五行、天干・地支本気の十神、蔵干の流れだけで説明してください。
3. 恐怖・不安の煽り、断定的な予言、医学的診断・治療、お祓い・お札・祈祷料の勧誘は一切書かないでください。
4. 注意すべき時期や弱点は、必ず現実的な対処法と一緒に案内してください。
5. 出力は求められたJSONスキーマのみ。JSONの外側の説明・挨拶・コードフェンスは付けないでください。
6. この呼び出しはレポートを分割して並列生成する「パート」の場合があります。その場合は指定された目次とフィールドのみを正確に埋め、他のパートの目次・フィールドは出力しないでください。
`.trim();

/** 하위 호환용(한국어 기본 시스템 프롬프트) */
export const BANGULDONGJA_SYSTEM_PROMPT = BANGULDONGJA_SYSTEM_PROMPT_KO;

export function buildSystemPrompt(locale: Locale = "ko"): string {
  if (locale === "en") return BANGULDONGJA_SYSTEM_PROMPT_EN;
  if (locale === "ja") return BANGULDONGJA_SYSTEM_PROMPT_JA;
  return BANGULDONGJA_SYSTEM_PROMPT_KO;
}

function languageInstruction(locale: Locale): string {
  if (locale === "en") {
    return `=== OUTPUT LANGUAGE: English (EN) ===
Write the ENTIRE JSON report in natural, fluent English. Titles, highlights, content, action tips, keywords, luckyGuide, closingMessage and every meta field must be English. When naming stems, branches, or elements, add the original Hanja in parentheses (e.g., 甲木, 火). Keep every section id exactly as listed below.`;
  }
  if (locale === "ja") {
    return `=== 出力言語：日本語（JA） ===
JSONレポート全体を自然で読みやすい日本語で書いてください。見出し・本文・実践ヒント・キーワード・開運ガイド・締めの挨拶・すべてのメタ項目を日本語にし、天干・地支・五行には原漢字を括弧で併記してください。section id は下記のとおり正確に保ってください。`;
  }
  return "";
}

function buildDynamicFlagsNote(me: SajuResult, partner?: SajuResult): string {
  const notes: string[] = [];

  if (me.pillars.hour === null) {
    notes.push(
      "[본인 시주 미상] 태어난 시간을 제외한 6글자(년·월·일주) 기준으로 해석했음을 첫 목차에 자연스럽게 반영하세요. 시주를 추측하지 마세요."
    );
  }
  if (me.dstApplied) {
    notes.push(
      `[본인 서머타임 보정] 한국 서머타임(−60분) 자동 보정 적용됨 (${me.dstPeriodLabel ?? "한국 과거 서머타임 기간"}). 출생 당시 일광절약시간제 시행 기간이어서 1시간 앞당긴 시계 시각을 표준시 기준으로 환산한 뒤 진태양시(${me.inputNormalized?.solarCorrectionMinutes ?? -32}분)를 더해 사주를 계산했습니다. 첫 목차 등에 이 보정 사실을 한 번 자연스럽게 언급하되, 사주 원국(년·월·일·시주)을 다시 계산하거나 다른 시각을 추정하지 마세요.`
    );
  } else if (me.pillars.hour === null && me.dstInPeriod) {
    notes.push(
      "[본인 서머타임 기간 출생·시각 미상] 출생 날짜가 과거 한국 서머타임 시행 기간에 들어가지만 시각을 몰라 6글자 기준으로 계산했음을 자연스럽게 반영하세요. 시각을 추측하지 마세요."
    );
  }
  if (me.boundary.yearBoundaryUncertain || me.boundary.monthBoundaryUncertain) {
    notes.push(
      `[본인 절기 경계일] yearBoundaryUncertain=${me.boundary.yearBoundaryUncertain}, monthBoundaryUncertain=${me.boundary.monthBoundaryUncertain} — 태어난 날이 절기 경계일이라 월주(또는 연주)가 달라질 수 있으니 두 가능성을 모두 짧게 언급하세요.`
    );
  }

  if (partner) {
    if (partner.pillars.hour === null) {
      notes.push(
        "[상대방 시주 미상] 상대방 역시 6글자(년·월·일주) 기준 해석임을 자연스럽게 반영하고 시주를 추측하지 마세요."
      );
    }
    if (partner.dstApplied) {
      notes.push(
        `[상대방 서머타임 보정] 상대방은 한국 서머타임(−60분) 자동 보정 적용됨 (${partner.dstPeriodLabel ?? "한국 과거 서머타임 기간"}). 상대방 사주도 표준시 기준으로 환산해 계산했으며, 원국을 다시 계산하거나 시각을 추정하지 마세요.`
      );
    }
    if (partner.boundary.yearBoundaryUncertain || partner.boundary.monthBoundaryUncertain) {
      notes.push(
        "[상대방 절기 경계일] 상대방의 월주(또는 연주)가 달라질 수 있으니 두 가능성을 모두 짧게 언급하세요."
      );
    }
  }

  return notes.length ? `\n[필수 반영 안내]\n${notes.join("\n")}\n` : "";
}

function sectionGuideLines(productCode: ProductCode): string {
  const ids = EXPECTED_SECTION_IDS[productCode];
  return ids.map((id, i) => `${i + 1}. id: "${id}"`).join("\n");
}

/**
 * 현재 시점(연도·나이)과 대운 고정 안내.
 * 모든 파트 프롬프트(특히 daewoon이 들어가는 파트)에 반드시 포함한다.
 */
export function buildCurrentAgeAndDaewoonNote(me: SajuResult): string {
  const solarYearMatch = /^(\d{4})/.exec(me.inputNormalized.solarDate || "");
  if (!solarYearMatch) return "";
  const birthYear = Number(solarYearMatch[1]);
  const kstYear = new Date(Date.now() + 9 * 3600_000).getUTCFullYear();
  const westernAge = kstYear - birthYear;
  const koreanAge = westernAge + 1;
  const cycles = me.daewoon?.cycles ?? [];
  if (cycles.length === 0) return "";

  let idx = me.daewoon.currentIndex;
  if (typeof idx !== "number" || idx < 0 || idx >= cycles.length) {
    idx = 0;
    for (let i = 0; i < cycles.length; i++) {
      if (cycles[i].age <= westernAge) idx = i;
    }
  }
  const cur = cycles[idx];
  const next = idx + 1 < cycles.length ? cycles[idx + 1] : null;
  const prev = idx - 1 >= 0 ? cycles[idx - 1] : null;

  return [
    `[현재 시점 및 대운 고정 안내 — 절대 임의 변경 금지]`,
    `- 이 리포트 작성 시점의 현재 기준 연도: ${kstYear}년 / 본인 양력 출생연도: ${birthYear}년생 (만 ${westernAge}세, 한국나이 ${koreanAge}세)`,
    `- 현재 진행 중인 대운: ${cur.age}세 ${cur.ganji} 대운 (천간십성: ${cur.tenGod}, 지지십성: ${cur.branchTenGod})`,
    prev ? `- 직전(과거) 대운: ${prev.age}세 ${prev.ganji} 대운` : null,
    next ? `- 다음(미래) 대운: ${next.age}세 ${next.ganji} 대운` : null,
    `- 대운(id: "daewoon") 섹션에서는 반드시 위 '현재 진행 중인 대운(${cur.age}세 ${cur.ganji})'을 현재로 쓰고, 그 이전 대운은 과거로, 이후 대운은 미래로 서술하세요. 절대 다른 나이를 현재 나이로 쓰지 마세요.`,
    `- 나이·연도를 언급할 때는 항상 위 기준 연도(${kstYear}년)와 만 나이(${westernAge}세)를 일관되게 사용하세요.`,
  ]
    .filter(Boolean)
    .join("\n");
}

function localizedLine(locale: Locale, ko: string, en: string, ja: string): string {
  if (locale === "en") return en;
  if (locale === "ja") return ja;
  return ko;
}

function metaFieldRules(
  part: Pick<
    ReportPartSpec,
    | "includeHeadline"
    | "includeCompatibilityMeta"
    | "includeNewYearMeta"
    | "includeWealthMeta"
  >,
  locale: Locale
): string {
  const lines: string[] = [];

  if (part.includeHeadline) {
    lines.push(
      localizedLine(
        locale,
        "- summaryHeadline: 리포트 전체를 아우르는 한 줄 제목 (20~45자)\n- keywords: 핵심 키워드 3~5개 (각 2~12자, # 없이)\n- luckyGuide: { color, direction, number, habit } — 이 사주의 부족/과한 오행에 맞는 행운의 색·방위·숫자·구체적 추천 습관\n- closingMessage: 따뜻하고 구체적인 마무리 2~3문장 (80~200자)",
        "- summaryHeadline: one-line title covering the whole report (5–12 words)\n- keywords: 3–5 core keywords (no #)\n- luckyGuide: { color, direction, number, habit } — a lucky color, direction, number, and a concrete daily habit matched to this chart's lacking/excessive elements\n- closingMessage: a warm, concrete closing of 2–3 sentences",
        "- summaryHeadline: レポート全体を表す一行タイトル\n- keywords: 核心キーワード3〜5個（#なし）\n- luckyGuide: { color, direction, number, habit } — この四柱の不足/過剰な五行に合ったラッキーカラー・方位・数字・具体的なおすすめ習慣\n- closingMessage: 温かく具体的な締めの2〜3文"
      )
    );
  }
  if (part.includeCompatibilityMeta) {
    lines.push(
      localizedLine(
        locale,
        "- compatibilityMeta: { totalScore(0~100), relationshipType(두 사람의 관계 유형 한 줄), chemistryScores{ communication, emotion, values, longevity } 각 0~100 }",
        "- compatibilityMeta: { totalScore(0–100), relationshipType (one line on the relationship type), chemistryScores{ communication, emotion, values, longevity } each 0–100 }",
        "- compatibilityMeta: { totalScore(0〜100), relationshipType（二人の関係タイプを一行）, chemistryScores{ communication, emotion, values, longevity } 各0〜100 }"
      )
    );
  }
  if (part.includeNewYearMeta) {
    lines.push(
      localizedLine(
        locale,
        "- newYearMeta: { yearScore(0~100), yearTheme(한 줄 테마), monthlyFortunes[12] } — 양력 1~12월 순서. 각 월 summary는 2~3문장으로 해당 월의 ganji·stemTenGod·branchTenGod을 직접 인용하고 흐름과 대응법을 함께 작성. tag는 BEST 정확히 2개, CAUTION 정확히 2개, NORMAL 8개",
        "- newYearMeta: { yearScore(0–100), yearTheme (one-line theme), monthlyFortunes[12] } — calendar months 1–12 in order. Each monthly summary must be 2–3 sentences directly citing that month's ganji·stemTenGod·branchTenGod, with its flow and how to respond. Tags: exactly 2 BEST, 2 CAUTION, 8 NORMAL",
        "- newYearMeta: { yearScore(0〜100), yearTheme（一行テーマ）, monthlyFortunes[12] } — 陽暦1〜12月の順。各月のsummaryは2〜3文で、その月のganji・stemTenGod・branchTenGodを直接引用し、流れと対処法を併記。tagはBESTちょうど2個・CAUTIONちょうど2個・NORMAL 8個"
      )
    );
  }
  if (part.includeWealthMeta) {
    lines.push(
      localizedLine(
        locale,
        "- wealthMeta: { wealthScore(0~100), wealthType(재물 성향 한 줄), threeYearTrend[3] } — year는 반드시 [2027, 2028, 2029] 순서. saeun 배열의 간지·천간/지지 십성만 근거로 score·keyword 작성 (재계산 금지)",
        "- wealthMeta: { wealthScore(0–100), wealthType (one line on wealth tendency), threeYearTrend[3] } — years must be [2027, 2028, 2029] in order. Base score and keyword only on the saeun array's ganji and stem/branch ten gods (no recalculation)",
        "- wealthMeta: { wealthScore(0〜100), wealthType（財運傾向を一行）, threeYearTrend[3] } — yearは必ず [2027, 2028, 2029] の順。saeun 配列の干支・天干/地支の十神のみを根拠に score・keyword を作成（再計算禁止）"
      )
    );
  }

  return lines.join("\n");
}

function productMetaReminder(productCode: ProductCode, locale: Locale): string {
  const reminders: string[] = [];
  if (productCode === "NEW_YEAR_2027" || productCode === "BUNDLE_NY_WEALTH" || productCode === "BUNDLE_ALL") {
    reminders.push(
      localizedLine(
        locale,
        "- 신년운 월별: monthly.months의 양력 1~12월 ganji·stemTenGod·branchTenGod을 직접 인용하고, BEST 2·CAUTION 2·NORMAL 8로 배분하세요.",
        "- Monthly new-year flow: cite the calendar months 1–12 from monthly.months (ganji·stemTenGod·branchTenGod) and distribute tags as BEST 2, CAUTION 2, NORMAL 8.",
        "- 新年運の月別：monthly.months の陽暦1〜12月の ganji・stemTenGod・branchTenGod を直接引用し、BEST 2・CAUTION 2・NORMAL 8 に配分してください。"
      )
    );
  }
  if (productCode === "WEALTH" || productCode === "BUNDLE_NY_WEALTH" || productCode === "BUNDLE_ALL") {
    reminders.push(
      localizedLine(
        locale,
        "- 재물운 3개년: 반드시 saeun 배열(2027~2029)의 간지·십성 값만 인용하고 재계산하지 마세요.",
        "- Three-year wealth: cite only the saeun array (2027–2029) ganji and ten gods; never recalculate.",
        "- 財運3か年：必ず saeun 配列（2027〜2029）の干支・十神のみを引用し、再計算しないでください。"
      )
    );
  }
  if (productCode === "COMPATIBILITY") {
    reminders.push(
      localizedLine(
        locale,
        "- 궁합(2027 관계 흐름)은 본인과 상대방 양쪽의 targetYearFortune·saeun을 함께 인용하세요.",
        "- For compatibility (2027 relationship flow), cite both people's targetYearFortune·saeun.",
        "- 相性（2027年の関係の流れ）は、ご本人とお相手双方の targetYearFortune・saeun を併記して引用してください。"
      )
    );
  }
  if (productCode === "SAJU_LIFETIME") {
    reminders.push(
      localizedLine(
        locale,
        "- 대운(daewoon) 목차는 위 '현재 진행 중인 대운' 기준으로 과거·현재·미래 대운을 구분하세요.",
        "- In the daewoon section, separate past, current, and future cycles based on the 'current major luck' note above.",
        "- 大運（daewoon）の目次は、上記「現在進行中の大運」を基準に過去・現在・未来の大運を区別してください。"
      )
    );
  }
  return reminders.join("\n");
}

function deepQualityReminder(locale: Locale): string {
  return localizedLine(
    locale,
    "[품질 기준 — 반드시 준수]\n- 각 목차 content는 공백 포함 1,000~1,600자(최소 500자·최대 3,000자), 3~4단락 이상(빈 줄로 구분).\n- 모든 목차에 ① 명리 근거(일간·월지·지장간·십성·오행 편중, 한자 병기) ② 현실의 구체적 장면/패턴 ③ 강점 vs 조심할 함정 ④ 당장 실행할 행동 전략·시기 팁을 담으세요.\n- 막연한 덕담·추상적 미사여구는 금지합니다. 모든 조언은 이 사주의 JSON 데이터에서 근거를 찾아 설명하세요.",
    "[Quality bar — mandatory]\n- Each section's content: 300–450 English words (hard limits 800–8,000 characters), at least 3–4 paragraphs separated by blank lines.\n- Every section must contain ① Myeongri evidence (Day Master, month branch, hidden stems, ten gods, element imbalance, with Hanja) ② concrete real-life scenes/patterns ③ strength vs. pitfall ④ actions to take now and timing tips.\n- No vague platitudes. Ground every piece of advice in this chart's JSON data.",
    "[品質基準 — 必ず遵守]\n- 各目次のcontentは日本語900〜1,400字程度（下限450字・上限3,200字）、3〜4段落以上（空行区切り）。\n- すべての目次に ① 命理の根拠（日干・月支・蔵干・十神・五行の偏り、漢字併記） ② 現実の具体的な場面/パターン ③ 強み vs 気をつける落とし穴 ④ 今すぐ実行できる行動戦略・時期のヒント を含めてください。\n- 漠然としたお世辞・抽象的な美辞麗句は禁止。すべての助言はこの四柱のJSONデータに根拠を求めて説明してください。"
  );
}

export function buildUserPrompt(
  productCode: ProductCode,
  payload: { me: SajuResult; partner?: SajuResult },
  locale: Locale = "ko"
): string {
  const allSpec: ReportPartSpec = {
    key: "FULL",
    sectionIds: EXPECTED_SECTION_IDS[productCode],
    includeHeadline: true,
    includeCompatibilityMeta: productCode === "COMPATIBILITY",
    includeNewYearMeta:
      productCode === "NEW_YEAR_2027" ||
      productCode === "BUNDLE_NY_WEALTH" ||
      productCode === "BUNDLE_ALL",
    includeWealthMeta:
      productCode === "WEALTH" ||
      productCode === "BUNDLE_NY_WEALTH" ||
      productCode === "BUNDLE_ALL",
  };
  return buildPromptForSpec(productCode, allSpec, payload, locale);
}

/**
 * 파트별 병렬 생성용 유저 프롬프트.
 * - 해당 파트의 목차·필드만 요청한다.
 * - 현재 시점·대운 고정 안내와 절기/시주 플래그 안내는 모든 파트에 포함한다.
 */
export function buildPartUserPrompt(
  productCode: ProductCode,
  part: ReportPartSpec,
  payload: { me: SajuResult; partner?: SajuResult },
  locale: Locale = "ko",
  retryNote?: string
): string {
  return buildPromptForSpec(productCode, part, payload, locale, retryNote);
}

function buildPromptForSpec(
  productCode: ProductCode,
  spec: ReportPartSpec,
  payload: { me: SajuResult; partner?: SajuResult },
  locale: Locale,
  retryNote?: string
): string {
  if (productCode === "COMPATIBILITY" && !payload.partner) {
    throw new Error("궁합 상품에는 상대방(partner) 만세력 데이터가 필수입니다.");
  }

  const langLine = languageInstruction(locale);
  const meJson = JSON.stringify(payload.me, null, 2);
  const flagNote = buildDynamicFlagsNote(payload.me, payload.partner);
  const ageDaewoonNote = buildCurrentAgeAndDaewoonNote(payload.me);
  const combinedNote = [ageDaewoonNote, flagNote].filter(Boolean).join("\n\n");

  const allIds = EXPECTED_SECTION_IDS[productCode];
  const isPart = spec.sectionIds.length < allIds.length || spec.key !== "FULL";
  const sectionList = spec.sectionIds
    .map((id, i) => {
      const desc = SECTION_DESCRIPTIONS[productCode][id]?.[locale] ?? id;
      return `${i + 1}. id: "${id}" | ${desc}`;
    })
    .join("\n");

  const metaRules = metaFieldRules(spec, locale);
  const reminders = productMetaReminder(productCode, locale);
  const quality = deepQualityReminder(locale);

  const partIntro = isPart
    ? localizedLine(
        locale,
        `[파트 안내] 이 호출은 전체 리포트(총 ${allIds.length}개 목차)를 나눠 쓰는 ${spec.key} 파트입니다. 아래 지정된 목차 ${spec.sectionIds.length}개와 지정된 필드만 정확히 채워 JSON 하나로 출력하세요. 다른 파트의 목차·필드는 출력하지 마세요. (전체 목차 ID: ${allIds.join(", ")})`,
        `[Part note] This call is part ${spec.key} of a report written in parallel (the full report has ${allIds.length} sections). Fill exactly the ${spec.sectionIds.length} sections and the fields listed below, and output one JSON object. Do not output sections or fields that belong to other parts. (All section IDs: ${allIds.join(", ")})`,
        `[パート案内] この呼び出しは、全レポート（全${allIds.length}目次）を分割して並列生成する ${spec.key} パートです。下記に指定された${spec.sectionIds.length}個の目次と指定フィールドのみを正確に埋め、JSONを1つだけ出力してください。他のパートの目次・フィールドは出力しないでください。（全体の目次ID：${allIds.join(", ")}）`
      )
    : localizedLine(
        locale,
        `[필수 ${allIds.length}개 목차(sections) — 순서와 id 정확히 준수]`,
        `[Required ${allIds.length} sections — keep the exact order and ids]`,
        `[必須${allIds.length}個の目次（sections）— 順序とidを正確に守る]`
      );

  const fieldsBlock = [
    localizedLine(
      locale,
      `- sections: 위 ${spec.sectionIds.length}개 목차 (id·순서 정확히, 각 content 1,000~1,600자)`,
      `- sections: the ${spec.sectionIds.length} sections above (exact ids and order; each content 300–450 words)`,
      `- sections: 上記${spec.sectionIds.length}個の目次（id・順序を正確に、各content 900〜1,400字）`
    ),
    metaRules,
  ]
    .filter(Boolean)
    .join("\n");

  const productHeader = `[상품] ${PRODUCT_TITLES[productCode][locale]}`;
  const partnerBlock = payload.partner
    ? `\n[상대방(B) 만세력 데이터]\n${JSON.stringify(payload.partner, null, 2)}\n`
    : "";
  const tail = `${quality}${reminders ? `\n\n[상품별 필수 확인]\n${reminders}` : ""}`;

  const sectionsBlock = isPart
    ? `${productHeader}\n${partIntro}\n${combinedNote ? `\n${combinedNote}\n` : ""}\n[만세력 데이터 — 본인(A)]\n${meJson}\n${partnerBlock}\n[이 파트에서 작성할 목차 — 순서와 id 정확히 준수]\n${sectionList}\n\n[이 파트에서 함께 작성할 필드]\n${fieldsBlock}\n\n${tail}`
    : `${productHeader}\n${combinedNote}\n[만세력 데이터 — 본인(A)]\n${meJson}\n${partnerBlock}\n${partIntro}\n${sectionList}\n\n[함께 작성할 필드]\n${fieldsBlock}\n\n${tail}`;

  const retryBlock = retryNote
    ? `\n\n[이전 시도 오류 — 반드시 고쳐서 다시 작성]\n${retryNote}`
    : "";

  return [langLine, sectionsBlock].filter(Boolean).join("\n\n") + retryBlock;
}
