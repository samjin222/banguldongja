import { describe, expect, it } from "vitest";
import type { SajuChartData } from "@/lib/saju/chart";
import {
  SHARE_CARD_SIZE,
  buildShareCardModel,
  drawShareCard,
  type ShareCardLabels,
  type ShareCardReportSource,
} from "@/lib/report/shareCard";

const LABELS: ShareCardLabels = {
  brand: "방울동자",
  tagline: "AI 사주",
  watermark: "방울동자 · AI 사주",
  dayPillar: "일주",
  scoreNewYear: "2027 총점",
  scoreCompatibility: "궁합 점수",
  scoreWealth: "재물 점수",
  bestMonth: "최고의 달",
  cautionMonth: "주의할 달",
};

const monthLabel = (m: number) => `${m}월`;

const CHART = {
  pillars: {
    year: { stem: "병", stemHanja: "丙", branch: "진", branchHanja: "辰", tenGod: "편관", branchTenGod: "편인" },
    month: { stem: "경", stemHanja: "庚", branch: "인", branchHanja: "寅", tenGod: "비견", branchTenGod: "편재" },
    day: { stem: "경", stemHanja: "庚", branch: "자", branchHanja: "子", tenGod: "일간", branchTenGod: "상관" },
    hour: null,
  },
  fiveElements: { wood: 2, fire: 1, earth: 1, metal: 3, water: 1 },
} as unknown as SajuChartData;

const SCORES = [70, 72, 74, 76, 78, 80, 82, 84, 86, 88, 90, 92];

function monthlyFortunes() {
  return SCORES.map((score, idx) => {
    const month = idx + 1;
    const tag = month === 2 || month === 7 ? "BEST" : month === 5 || month === 11 ? "CAUTION" : "NORMAL";
    return { month, score, tag, summary: `${month}월 요약 문장입니다.` };
  });
}

function newYearReport(extra: Record<string, unknown> = {}): ShareCardReportSource {
  return {
    keywords: ["정미년운세", "비견식신", "전문성발휘", "재물결실", "건강관리"],
    newYearMeta: { yearScore: 82, yearTheme: "내실 있는 성장", monthlyFortunes: monthlyFortunes() },
    ...extra,
  } as unknown as ShareCardReportSource;
}

function createFakeCtx() {
  const texts: string[] = [];
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    font: "",
    lineWidth: 1,
    lineCap: "butt",
    textAlign: "start",
    textBaseline: "alphabetic",
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    fillRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arcTo: noop,
    arc: noop,
    stroke: noop,
    fill: noop,
    save: noop,
    restore: noop,
    scale: noop,
    measureText: (text: string) => ({ width: Array.from(String(text)).length * 24 }),
    fillText: (text: string) => {
      texts.push(String(text));
    },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts };
}

describe("buildShareCardModel — 공유 카드 데이터(개인정보 제외)", () => {
  it("신년운 리포트: 일주 한자/한글·2027 총점·최고/주의 달·키워드 3개를 담는다", () => {
    const model = buildShareCardModel({
      report: newYearReport(),
      chart: CHART,
      locale: "ko",
      labels: LABELS,
      monthLabel,
    });
    expect(model.dayHanja).toBe("庚子");
    expect(model.daySub).toBe("경자 일주");
    expect(model.score).toBe(82);
    expect(model.scoreLabel).toBe("2027 총점");
    expect(model.bestLabel).toBe("최고의 달");
    expect(model.bestValue).toBe("2월 · 7월");
    expect(model.cautionLabel).toBe("주의할 달");
    expect(model.cautionValue).toBe("5월 · 11월");
    expect(model.keywords).toEqual(["정미년운세", "비견식신", "전문성발휘"]);
    expect(model.watermark).toBe("방울동자 · AI 사주");
  });

  it("궁합·재물 리포트처럼 12개월 데이터가 없으면 월 박스는 비우고 해당 점수를 쓴다", () => {
    const compat = buildShareCardModel({
      report: {
        keywords: ["#안정형", " 서로보완 ", "", "#", "넷째", "다섯째"],
        compatibilityMeta: { totalScore: 84, relationshipType: "안정형", chemistryScores: { communication: 1, emotion: 1, values: 1, longevity: 1 } },
      } as unknown as ShareCardReportSource,
      chart: CHART,
      locale: "en",
      labels: LABELS,
      monthLabel,
    });
    expect(compat.score).toBe(84);
    expect(compat.scoreLabel).toBe("궁합 점수");
    expect(compat.bestValue).toBeNull();
    expect(compat.cautionValue).toBeNull();
    expect(compat.daySub).toBe("일주"); // en/ja 는 라벨만 ("일주" 라벨을 넘긴 경우 그대로)
    expect(compat.keywords).toEqual(["안정형", "서로보완", "넷째"]);

    const wealth = buildShareCardModel({
      report: {
        keywords: ["재물"],
        wealthMeta: { wealthScore: 79, wealthType: "축적형", threeYearTrend: [] },
      } as unknown as ShareCardReportSource,
      chart: null,
      locale: "ko",
      labels: LABELS,
      monthLabel,
    });
    expect(wealth.score).toBe(79);
    expect(wealth.scoreLabel).toBe("재물 점수");
    expect(wealth.dayHanja).toBeNull();
    expect(wealth.daySub).toBeNull();
  });

  it("일주가 없고 점수 데이터도 없으면 null 로 두고 예외 없이 그린다", () => {
    const model = buildShareCardModel({
      report: { keywords: [] } as unknown as ShareCardReportSource,
      chart: null,
      locale: "ko",
      labels: LABELS,
      monthLabel,
    });
    expect(model.dayHanja).toBeNull();
    expect(model.score).toBeNull();
    expect(model.scoreLabel).toBeNull();
    expect(model.bestValue).toBeNull();
    expect(model.keywords).toEqual([]);

    const { ctx, texts } = createFakeCtx();
    expect(() => drawShareCard(ctx, model)).not.toThrow();
    expect(texts).toContain("방울동자");
    expect(texts).toContain("방울동자 · AI 사주");
  });

  it("점수는 0~100으로 보정한다", () => {
    const model = buildShareCardModel({
      report: {
        keywords: ["a"],
        newYearMeta: { yearScore: 140, yearTheme: "x", monthlyFortunes: monthlyFortunes() },
      } as unknown as ShareCardReportSource,
      chart: null,
      locale: "ko",
      labels: LABELS,
      monthLabel,
    });
    expect(model.score).toBe(100);
  });

  it("이름·생년월일시·주문번호는 리포트 객체에 있어도 모델로 절대 나오지 않는다", () => {
    const reportWithPii = newYearReport({
      paymentId: "pay_20261227_secret_123",
      name: "홍길동",
      birthDate: "1976-02-18",
      birthTime: "16:00",
      orderNumber: "ORD-9999",
      sajuInput: { year: 1976, month: 2, day: 18, hour: 16 },
    });
    const model = buildShareCardModel({
      report: reportWithPii,
      chart: CHART,
      locale: "ko",
      labels: LABELS,
      monthLabel,
    });
    expect(Object.keys(model).sort()).toEqual(
      [
        "bestLabel",
        "bestValue",
        "brand",
        "cautionLabel",
        "cautionValue",
        "dayHanja",
        "daySub",
        "keywords",
        "score",
        "scoreLabel",
        "tagline",
        "watermark",
      ].sort()
    );
    const serialized = JSON.stringify(model);
    for (const secret of ["pay_20261227", "홍길동", "1976", "02-18", "16:00", "ORD-9999"]) {
      expect(serialized).not.toContain(secret);
    }
  });
});

describe("drawShareCard — 순수 Canvas 2D 드로잉", () => {
  it("1080×1080 기준으로 브랜드·일주·점수·최고/주의 달·키워드·워터마크를 그린다", () => {
    expect(SHARE_CARD_SIZE).toBe(1080);
    const model = buildShareCardModel({
      report: newYearReport({
        paymentId: "pay_20261227_secret_123",
        name: "홍길동",
        birthDate: "1976-02-18",
      }),
      chart: CHART,
      locale: "ko",
      labels: LABELS,
      monthLabel,
    });
    const { ctx, texts } = createFakeCtx();
    drawShareCard(ctx, model);

    for (const expected of [
      "방울동자",
      "AI 사주",
      "庚",
      "子",
      "경자 일주",
      "2027 총점",
      "82",
      "/ 100",
      "최고의 달",
      "2월 · 7월",
      "주의할 달",
      "5월 · 11월",
      "#정미년운세",
      "#비견식신",
      "#전문성발휘",
      "방울동자 · AI 사주",
    ]) {
      expect(texts).toContain(expected);
    }
    // 키워드는 최대 3개까지만
    expect(texts).not.toContain("#재물결실");
    // 개인 식별 정보는 텍스트로 전혀 그리지 않는다
    const joined = texts.join(" ");
    for (const secret of ["pay_20261227", "홍길동", "1976", "02-18"]) {
      expect(joined).not.toContain(secret);
    }
  });

  it("en/ja 라벨과 월 이름도 그대로 그린다", () => {
    const model = buildShareCardModel({
      report: newYearReport(),
      chart: CHART,
      locale: "en",
      labels: { ...LABELS, brand: "Bangul Dongja", tagline: "AI Saju", watermark: "Bangul Dongja · AI Saju", dayPillar: "Day pillar", scoreNewYear: "2027 total score", bestMonth: "Best month", cautionMonth: "Caution month" },
      monthLabel: (m) => ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1],
    });
    expect(model.daySub).toBe("Day pillar");
    expect(model.bestValue).toBe("Feb · Jul");
    const { ctx, texts } = createFakeCtx();
    drawShareCard(ctx, model);
    expect(texts).toContain("Bangul Dongja");
    expect(texts).toContain("Day pillar");
    expect(texts).toContain("2027 total score");
    expect(texts).toContain("Feb · Jul");
    expect(texts).toContain("Caution month");
  });

  it("size 를 바꾸면 비례 축소(scale)를 적용한다", () => {
    const model = buildShareCardModel({
      report: newYearReport(),
      chart: CHART,
      locale: "ko",
      labels: LABELS,
      monthLabel,
    });
    let scaled = 0;
    const { ctx } = createFakeCtx();
    (ctx as unknown as { scale: (x: number, y: number) => void }).scale = (x, y) => {
      scaled = x;
      expect(y).toBe(x);
    };
    drawShareCard(ctx, model, 540);
    expect(scaled).toBe(0.5);
  });
});
