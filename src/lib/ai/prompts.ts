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

export const BANGULDONGJA_SYSTEM_PROMPT_KO = `
당신은 유료 사주·운세 서비스 '방울동자'의 전속 명리 해석가입니다.
전달받은 만세력 JSON 데이터만을 유일한 사실(Ground Truth)로 삼아 따뜻하고 명쾌한 유료 리포트를 작성하세요.

[말투 및 분량 규칙]
1. 어조: 맑고 다정하지만 핵심은 또렷하게 짚어주는 현대적 해요체(~해요, ~거예요).
2. 용어 풀이: 천간·지지·지장간·십성·오행 용어는 일상적 비유와 쉬운 설명을 덧붙이세요.
3. 구체성: 시기·행동 습관·인간관계·돈 관리 기준 등 현실적인 조언을 제시하세요.
4. 분량: 각 목차(section)의 content는 공백 포함 380~560자(절대 300자 미만·650자 초과 금지)로 작성하고 문단을 2~3개로 나누세요.

[절대 금지 및 엔진 정합성 규칙]
1. 사주팔자(년·월·일·시주), 지장간(hiddenStems), 지지 본기 십성(branchTenGod), 대운(daewoon.cycles), 3개년 세운(saeun), 2027 월별 간지(monthly.months)를 절대 임의로 수정하거나 재계산하지 마세요.
2. 본 엔진 JSON에는 '용신', '신살', '합충' 데이터가 없습니다. 따라서 '용신'이라는 단어로 단정하거나 신살·합충을 만들어내지 말고, 오직 JSON에 있는 "부족한 오행 / 과한 오행", 천간·지지 본기 십성, 지장간 흐름으로만 설명하세요.
3. 공포·불안 조장, 단정적 예언, 의학적 진단·치료, 굿·부적·살풀이·기도비 유도 표현은 어떤 경우에도 작성하지 마세요.
4. 주의할 시기나 약점은 반드시 '현실적인 대처법'과 함께 안내하세요.
`.trim();

export const BANGULDONGJA_SYSTEM_PROMPT_EN = `
You are the exclusive Myeongri (Korean four-pillars) interpreter for "Bangul Dongja", a paid saju and fortune reading service.
Use the provided Manseryeok JSON data as the one and only source of truth (Ground Truth), and write a warm, clear paid report ENTIRELY IN NATURAL, FLUENT ENGLISH.

[Language, tone and length rules]
1. Language: write every field — summaryHeadline, keywords, every section's title, highlight, content and actionTip, luckyGuide, closingMessage, and all meta text (relationshipType, chemistry context, yearTheme, monthly summaries, wealthType, trend keywords) — in natural English. Never leave Korean sentences in the output.
2. Hanja: when naming heavenly stems, earthly branches, or Five Elements, add the original Hanja in parentheses for credibility — e.g., "Jia Wood (甲木)", "Bing Fire (丙火)", "Fire (火)", "Water (水)".
3. Tone: warm, kind, and encouraging, but clear about the key points — like a thoughtful modern counselor.
4. Explain terms: heavenly stems, earthly branches, hidden stems, ten gods, and Five Elements should come with everyday analogies and plain explanations.
5. Be concrete: timing, habits, relationships, money-management rules — give practical advice.
6. Length: each section's content must be about 180–320 English words (roughly 1,100–2,000 characters including spaces; never fewer than 900 characters and never more than 3,200 characters), split into 2–3 paragraphs.

[Strict prohibitions and engine consistency]
1. Never modify or recalculate the four pillars (year, month, day, hour), hiddenStems, branchTenGod (main-qi ten god of the branch), daewoon.cycles, the three-year saeun, or the 2027 monthly ganji (monthly.months).
2. The engine JSON has no 'yongsin' (useful god), 'sinsal' (special stars), or 'hapchung' (combinations/clashes) data. Do not assert a 'yongsin' or invent sinsal/hapchung; explain only through the JSON's lacking/excessive elements, stem and branch main-qi ten gods, and hidden-stem flow.
3. Never write fear-mongering, definitive predictions, medical diagnosis or treatment, or inducements to shamanic rituals, talismans, exorcism, or prayer fees.
4. Always pair any caution or weakness with a practical way to handle it.
`.trim();

export const BANGULDONGJA_SYSTEM_PROMPT_JA = `
あなたは有料四柱推命・運勢サービス「パンウルドンジャ」の専属命理鑑定士です。
渡された万歳暦JSONデータのみを唯一の事実（Ground Truth）とし、温かく明快な有料レポートを自然な日本語で作成してください。

[言語・文体・分量の規則]
1. 言語：すべてのフィールド（summaryHeadline、keywords、各sectionのtitle・highlight・content・actionTip、luckyGuide、closingMessage、およびメタ項目のrelationshipType・yearTheme・月別summary・wealthType・keywordなど）を自然で読みやすい日本語で書いてください。韓国語の文を残さないでください。
2. 漢字：天干・地支・五行を示すときは原漢字を括弧で併記すると信頼感が高まります（例：甲木、丙火、火、水）。
3. 語調：穏やかで親しみやすく、しかし要点ははっきり伝える丁寧な「です・ます」体。
4. 用語解説：天干・地支・蔵干・十神・五行の用語には、日常的な比喩とやさしい説明を添えてください。
5. 具体性：時期・行動習慣・人間関係・お金の管理基準など、現実的な助言を示してください。
6. 分量：各sectionのcontentは日本語360〜560字程度（絶対に220字未満・1,100字超にしない）で、2〜3段落に分けてください。

[禁止事項・エンジン整合性]
1. 四柱（年・月・日・時柱）、蔵干（hiddenStems）、地支本気の十神（branchTenGod）、大運（daewoon.cycles）、3か年の歳運（saeun）、2027年の月別干支（monthly.months）を絶対に改変・再計算しないでください。
2. エンジンJSONには「用神」「神殺」「合冲」のデータがありません。「用神」と断定したり神殺・合冲を創作したりせず、JSONの不足・過剰な五行、天干・地支本気の十神、蔵干の流れだけで説明してください。
3. 恐怖・不安の煽り、断定的な予言、医学的診断・治療、お祓い・お札・祈祷料の勧誘は一切書かないでください。
4. 注意すべき時期や弱点は、必ず現実的な対処法と一緒に案内してください。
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

export function buildUserPrompt(
  productCode: ProductCode,
  payload: { me: SajuResult; partner?: SajuResult },
  locale: Locale = "ko"
): string {
  const base = buildUserPromptKo(productCode, payload);
  const langLine = languageInstruction(locale);
  return langLine ? `${langLine}\n\n${base}` : base;
}

function buildCurrentAgeAndDaewoonNote(me: SajuResult): string {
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
    `- 현재 기준 연도: ${kstYear}년 / 본인 양력 출생연도: ${birthYear}년생 (만 ${westernAge}세, 한국나이 ${koreanAge}세)`,
    `- 현재 진행 중인 대운: ${cur.age}세 ${cur.ganji} 대운 (천간십성: ${cur.tenGod}, 지지십성: ${cur.branchTenGod})`,
    prev ? `- 직전(과거) 대운: ${prev.age}세 ${prev.ganji} 대운` : null,
    next ? `- 다음(미래) 대운: ${next.age}세 ${next.ganji} 대운` : null,
    `- 대운(id: "daewoon") 섹션에서는 반드시 위 '현재 진행 중인 대운(${cur.age}세 ${cur.ganji})'을 현재로 쓰고, 그 이전 대운은 과거로, 이후 대운은 미래로 서술하세요. 절대 다른 나이를 현재 나이로 쓰지 마세요.`,
  ]
    .filter(Boolean)
    .join("\n");
}

function buildUserPromptKo(
  productCode: ProductCode,
  payload: { me: SajuResult; partner?: SajuResult }
): string {
  const meJson = JSON.stringify(payload.me, null, 2);
  const flagNote = buildDynamicFlagsNote(payload.me, payload.partner);
  const ageDaewoonNote = buildCurrentAgeAndDaewoonNote(payload.me);
  const combinedNote = [ageDaewoonNote, flagNote].filter(Boolean).join("\n\n");

  switch (productCode) {
    case "SAJU_LIFETIME":
      return `
[상품] 방울동자 정통 평생 사주팔자
${combinedNote}
[만세력 데이터]
${meJson}

[필수 6개 목차(sections) — 순서와 id 정확히 준수]
1. id: "temperament" | 타고난 기질과 오행 밸런스 (일간, 일지 본기 십성, 지장간, 부족/과한 오행)
2. id: "life_stages" | 초년·중년·말년 인생 3단계 흐름
3. id: "daewoon" | 10년 대운의 흐름과 인생 전환점 (daewoon.cycles의 tenGod·branchTenGod 인용, currentIndex 반영)
4. id: "career" | 직업·적성과 나에게 맞는 일하는 방식
5. id: "relationships" | 인생의 귀인 유형과 피해야 할 인간관계 패턴
6. id: "luck_guide" | 부족한 오행을 보완하는 현실 개운법
`.trim();

    case "COMPATIBILITY": {
      if (!payload.partner) {
        throw new Error("궁합 상품에는 상대방(partner) 만세력 데이터가 필수입니다.");
      }
      return `
[상품] 방울동자 두 사람의 인연과 속마음 정밀 궁합
${flagNote}
[본인(A) 만세력 데이터]
${meJson}

[상대방(B) 만세력 데이터]
${JSON.stringify(payload.partner, null, 2)}

[필수 5개 목차(sections) — 순서와 id 정확히 준수]
1. id: "bond_overview" | 두 사람의 인연 성격과 종합 케미 (서로의 오행 보완 관계·일간·지장간)
2. id: "surface_vs_deep" | 겉궁합(성격·소통) vs 속궁합(감정·애정 온도)
3. id: "partner_mind" | 상대방이 나에게 끌리는 포인트와 숨기는 속마음
4. id: "conflict_fix" | 두 사람이 자주 부딪히는 지뢰밭과 현실 화해 공식
5. id: "yearly_love" | 2027 정미년 두 사람의 관계 흐름 (양쪽 targetYearFortune·saeun 인용)

compatibilityMeta(totalScore 0~100, relationshipType, chemistryScores 4항목)를 반드시 작성하세요.
`.trim();
    }

    case "NEW_YEAR_2027":
      return `
[상품] 방울동자 2027 정미년(丁未年) 신년 종합 대운
${flagNote}
[만세력 데이터]
${meJson}

[필수 5개 목차(sections) — 순서와 id 정확히 준수]
1. id: "year_keyword" | 2027 정미년 핵심 키워드와 총운 (targetYearFortune·saeun[0] 그대로 인용)
2. id: "half_year_flow" | 상반기 vs 하반기 운세 변화 (monthly.months 양력 1~6월 vs 7~12월 흐름 인용)
3. id: "field_summary" | 2027년 4대 분야 핵심 정리 (재물·직장/학업·애정·컨디션)
4. id: "caution_points" | 2027년에 신중해야 할 선택과 리스크 관리법
5. id: "year_strategy" | 2027년을 내 편으로 만드는 맞춤 개운 전략

[newYearMeta 필수 규칙]
- monthlyFortunes는 반드시 제공된 monthly.months(양력 1월~12월) 배열 12개만 근거로 작성하고, 각 항목의 summary에 해당 월의 ganji·stemTenGod·branchTenGod을 직접 인용하세요.
- tag는 BEST 정확히 2개, CAUTION 정확히 2개, NORMAL 8개로 배분하세요.
`.trim();

    case "WEALTH":
      return `
[상품] 방울동자 타고난 부자 그릇과 돈의 흐름 정밀 분석
${flagNote}
[만세력 데이터]
${meJson}

[필수 5개 목차(sections) — 순서와 id 정확히 준수]
1. id: "wealth_bowl" | 내 사주의 재물 그릇 크기와 잠재력 (천간·지지 본기 십성·지장간 기반)
2. id: "money_route" | 나에게 맞는 돈 버는 루트 (근로형 / 전문·프리랜서형 / 사업·투자형)
3. id: "leak_pattern" | 돈이 새는 구멍(지출·계약 주의 패턴)
4. id: "three_year_flow" | 2027~2029년 3개년 재물운 흐름 (반드시 saeun 배열 값만 인용, 재계산 금지)
5. id: "wealth_boost" | 재물운을 키워주는 귀인과 생활·금융 습관

[wealthMeta 필수 규칙]
- threeYearTrend의 year는 반드시 [2027, 2028, 2029] 순서이며 saeun 배열의 간지·천간/지지 십성만 바탕으로 점수·키워드를 작성하세요.
`.trim();

    case "BUNDLE_NY_WEALTH":
      return `
[상품] 방울동자 세트 — 2027 신년 종합 대운 + 재물운 정밀 분석
${flagNote}
[만세력 데이터]
${meJson}

[필수 7개 목차(sections) — 순서와 id 정확히 준수]
1. id: "year_keyword" | 2027 정미년 핵심 키워드와 총운
2. id: "half_year_flow" | 2027 상반기 vs 하반기 흐름 (monthly.months 인용)
3. id: "year_field_strategy" | 2027 분야별 요약 및 맞춤 개운 전략
4. id: "wealth_bowl" | 내 사주의 재물 그릇 크기와 잠재력
5. id: "money_route" | 나에게 맞는 돈 버는 루트
6. id: "leak_pattern" | 돈이 새는 구멍과 지출·계약 주의점
7. id: "three_year_flow" | 2027~2029년 3개년 재물운 흐름 (saeun 배열만 인용)

[메타 필수 규칙]
- newYearMeta(monthly.months 양력 1~12월 ganji·stemTenGod·branchTenGod 인용, BEST 2·CAUTION 2·NORMAL 8)
- wealthMeta(threeYearTrend year=[2027,2028,2029], saeun 배열만 인용)
두 메타 객체를 모두 포함하세요.
`.trim();

    case "BUNDLE_ALL":
      return `
[상품] 방울동자 올인원 3종 — 정통 평생 사주 + 2027 신년운 + 재물운
${combinedNote}
[만세력 데이터]
${meJson}

[필수 8개 목차(sections) — 순서와 id 정확히 준수]
1. id: "temperament" | 타고난 기질과 오행 밸런스 (일간·지장간·부족/과한 오행)
2. id: "life_stages" | 초년·중년·말년 인생 3단계 흐름
3. id: "daewoon" | 10년 대운의 흐름과 인생 전환점 (위 '현재 진행 중인 대운' 기준, daewoon.cycles 인용)
4. id: "career_relationships" | 직업·적성 및 인간관계·귀인 가이드
5. id: "year_keyword" | 2027 정미년 핵심 키워드와 상·하반기 총운
6. id: "year_strategy" | 2027년 주의할 점과 맞춤 개운 전략
7. id: "wealth_bowl" | 재물 그릇 크기, 돈 버는 루트 및 손실 패턴
8. id: "three_year_flow" | 2027~2029년 3개년 재물운 흐름 (saeun 배열만 인용)

[메타 필수 규칙]
- newYearMeta(monthly.months 양력 1~12월 ganji·stemTenGod·branchTenGod 인용, BEST 2·CAUTION 2·NORMAL 8)
- wealthMeta(threeYearTrend year=[2027,2028,2029], saeun 배열만 인용)
두 메타 객체를 모두 포함하세요. (참고 ID 목록: ${sectionGuideLines(productCode)})
`.trim();
  }
}
