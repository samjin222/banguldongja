// src/lib/report/shareCard.ts
// v3.5 「단톡방 공유용 한 장 요약 카드」 — 순수 계산(buildShareCardModel) + 순수 Canvas 2D 드로잉(drawShareCard).
// 외부 이미지·라이브러리 0개: 브라우저가 가진 <canvas> 2D API 만으로 1080×1080 PNG 를 클라이언트에서 바로 만든다.
//
// 개인정보 보호: 공유 카드에는 이름·생년월일시·주문번호(paymentId)를 절대 넣지 않는다.
// buildShareCardModel 이 아래 허용된 필드(일주 간지, 점수, 최고/주의 달, 키워드 최대 3개, 브랜드 문구)만
// 골라 담으므로, 혹시 리포트 객체에 다른 값이 섞여 있어도 카드로 흘러갈 길이 없다.
import type { GeneratedReport } from "@/lib/ai/schemas";
import type { SajuChartData } from "@/lib/saju/chart";
import type { Locale } from "@/lib/i18n/config";
import { buildMonthlyChartModel } from "./monthlyChart";

export const SHARE_CARD_SIZE = 1080;

/** 화면 언어별로 바뀌는 카드 문구(호출부가 i18n 메시지에서 넘긴다) */
export interface ShareCardLabels {
  brand: string;
  tagline: string;
  watermark: string;
  dayPillar: string;
  scoreNewYear: string;
  scoreCompatibility: string;
  scoreWealth: string;
  bestMonth: string;
  cautionMonth: string;
}

/** 공유 카드가 읽을 수 있는 리포트 필드 (개인 식별 정보 없음 — AI 생성 요약만) */
export type ShareCardReportSource = Pick<GeneratedReport, "keywords"> &
  Partial<Pick<GeneratedReport, "newYearMeta" | "compatibilityMeta" | "wealthMeta">>;

/** 카드에 그릴 값 전부 — 이 필드 외에는 아무것도 그리지 않는다. */
export interface ShareCardModel {
  brand: string;
  tagline: string;
  watermark: string;
  /** 일주 한자 (예: 庚子). 원국이 없으면 null */
  dayHanja: string | null;
  /** 일주 한글/라벨 (ko "경자 일주", en/ja 는 "Day pillar"/"日柱") */
  daySub: string | null;
  /** 대표 점수 (2027 총점 → 궁합 점수 → 재물 점수 순). 없으면 null */
  score: number | null;
  scoreLabel: string | null;
  bestLabel: string;
  /** 최고의 달 (예: "2월 · 7월"). 없으면 null */
  bestValue: string | null;
  cautionLabel: string;
  /** 주의할 달 (예: "5월 · 11월"). 없으면 null */
  cautionValue: string | null;
  /** 핵심 키워드 최대 3개 ('#' 없이 저장, 그릴 때 붙인다) */
  keywords: string[];
}

function clampInt(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function buildShareCardModel(args: {
  report: ShareCardReportSource;
  chart: SajuChartData | null;
  locale: Locale;
  labels: ShareCardLabels;
  monthLabel: (month: number) => string;
}): ShareCardModel {
  const { report, chart, locale, labels, monthLabel } = args;

  const day = chart?.pillars?.day ?? null;
  const dayHanja = day ? `${day.stemHanja}${day.branchHanja}` : null;
  const daySub = day
    ? locale === "ko"
      ? `${day.stem}${day.branch} ${labels.dayPillar}`
      : labels.dayPillar
    : null;

  let score: number | null = null;
  let scoreLabel: string | null = null;
  if (report.newYearMeta) {
    score = clampInt(report.newYearMeta.yearScore);
    scoreLabel = labels.scoreNewYear;
  } else if (report.compatibilityMeta) {
    score = clampInt(report.compatibilityMeta.totalScore);
    scoreLabel = labels.scoreCompatibility;
  } else if (report.wealthMeta) {
    score = clampInt(report.wealthMeta.wealthScore);
    scoreLabel = labels.scoreWealth;
  }

  const monthModel = report.newYearMeta
    ? buildMonthlyChartModel(report.newYearMeta.monthlyFortunes)
    : null;
  const bestValue =
    monthModel && monthModel.bestMonths.length > 0
      ? monthModel.bestMonths.map(monthLabel).join(" · ")
      : null;
  const cautionValue =
    monthModel && monthModel.cautionMonths.length > 0
      ? monthModel.cautionMonths.map(monthLabel).join(" · ")
      : null;

  const keywords = (Array.isArray(report.keywords) ? report.keywords : [])
    .map((kw) => (typeof kw === "string" ? kw.trim().replace(/^#+/, "") : ""))
    .filter((kw) => kw.length > 0)
    .slice(0, 3);

  return {
    brand: labels.brand,
    tagline: labels.tagline,
    watermark: labels.watermark,
    dayHanja,
    daySub,
    score,
    scoreLabel,
    bestLabel: labels.bestMonth,
    bestValue,
    cautionLabel: labels.cautionMonth,
    cautionValue,
    keywords,
  };
}

// ─────────────────────────────────────────────
// Canvas 2D 드로잉 (1080×1080 좌표계 고정, size 로 비례 축소)
// ─────────────────────────────────────────────
const SANS =
  '"Pretendard Variable", Pretendard, "Noto Sans KR", "Noto Sans CJK KR", "Apple SD Gothic Neo", "Malgun Gothic", "Segoe UI", sans-serif';
const SERIF =
  '"Noto Serif KR", "Noto Serif CJK KR", "Nanum Myeongjo", "Apple SD Gothic Neo", Georgia, serif';

const GOLD = "#e8c168";
const GOLD_LIGHT = "#f6df9f";
const INK = "#f8fafc";
const SUB = "#cbd5e1";
const MUTED = "#94a3b8";

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

/** 글자가 maxWidth 를 넘지 않도록 폰트 크기를 줄여 설정한다(최소 minPx). */
function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  family: string,
  startPx: number,
  maxWidth: number,
  minPx: number
): number {
  let px = startPx;
  while (px > minPx) {
    ctx.font = `${weight} ${px}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    px -= 2;
  }
  ctx.font = `${weight} ${px}px ${family}`;
  return px;
}

/**
 * 공유 카드(1080×1080)를 ctx 에 그린다.
 * 네이비·골드 방울동자 감성: 브랜드 로고 → 일주 한자/한글 → 점수 링 → 최고/주의 달 → 키워드 → 워터마크.
 */
export function drawShareCard(
  ctx: CanvasRenderingContext2D,
  model: ShareCardModel,
  size: number = SHARE_CARD_SIZE
): void {
  ctx.save();
  const k = size / 1080;
  if (k !== 1) ctx.scale(k, k);

  const W = 1080;
  const cx = W / 2;

  // 1) 배경: 네이비 그라데이션 + 골드/블루 글로우
  const bg = ctx.createLinearGradient(0, 0, W, W);
  bg.addColorStop(0, "#0b1020");
  bg.addColorStop(0.55, "#111a30");
  bg.addColorStop(1, "#16213c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, W);

  const glow = ctx.createRadialGradient(cx, -60, 0, cx, -60, 760);
  glow.addColorStop(0, "rgba(232, 193, 104, 0.26)");
  glow.addColorStop(1, "rgba(232, 193, 104, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, W);

  const glow2 = ctx.createRadialGradient(W, 560, 0, W, 560, 640);
  glow2.addColorStop(0, "rgba(74, 143, 232, 0.16)");
  glow2.addColorStop(1, "rgba(74, 143, 232, 0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, W);

  // 2) 골드 프레임(이중 라인)
  ctx.strokeStyle = "rgba(232, 193, 104, 0.6)";
  ctx.lineWidth = 3;
  roundRectPath(ctx, 34, 34, W - 68, W - 68, 48);
  ctx.stroke();
  ctx.strokeStyle = "rgba(232, 193, 104, 0.16)";
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, 52, 52, W - 104, W - 104, 36);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  // 3) 브랜드 로고 + 태그라인
  ctx.fillStyle = GOLD;
  fitFontSize(ctx, model.brand, 700, SERIF, 58, 760, 34);
  ctx.fillText(model.brand, cx, 132);

  ctx.font = `600 24px ${SANS}`;
  ctx.fillStyle = "#a8b8d0";
  ctx.fillText(model.tagline, cx, 174);

  // 골드 디바이더 + 다이아몬드 장식
  ctx.strokeStyle = "rgba(232, 193, 104, 0.42)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 150, 202);
  ctx.lineTo(cx - 20, 202);
  ctx.moveTo(cx + 20, 202);
  ctx.lineTo(cx + 150, 202);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(cx, 192);
  ctx.lineTo(cx + 10, 202);
  ctx.lineTo(cx, 212);
  ctx.lineTo(cx - 10, 202);
  ctx.closePath();
  ctx.fill();

  // 4) 사주 일주 (한자 + 한글/라벨)
  let y = 250;
  if (model.dayHanja) {
    const chars = Array.from(model.dayHanja);
    ctx.font = `700 152px ${SERIF}`;
    ctx.fillStyle = GOLD_LIGHT;
    if (chars.length === 2) {
      ctx.fillText(chars[0], cx - 92, 376);
      ctx.fillText(chars[1], cx + 92, 376);
    } else {
      ctx.fillText(model.dayHanja, cx, 376);
    }
    if (model.daySub) {
      ctx.font = `600 38px ${SANS}`;
      ctx.fillStyle = SUB;
      ctx.fillText(model.daySub, cx, 436);
    }
    y = 470;
  }

  // 5) 대표 점수 링
  if (model.score !== null) {
    if (model.scoreLabel) {
      ctx.font = `600 28px ${SANS}`;
      ctx.fillStyle = SUB;
      ctx.fillText(model.scoreLabel, cx, y + 26);
    }
    const ringCy = y + 154;
    const r = 104;
    ctx.lineWidth = 16;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
    ctx.beginPath();
    ctx.arc(cx, ringCy, r, 0, Math.PI * 2);
    ctx.stroke();

    const pct = Math.max(0, Math.min(100, model.score)) / 100;
    if (pct > 0) {
      ctx.strokeStyle = GOLD;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, ringCy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
      ctx.lineCap = "butt";
    }

    ctx.fillStyle = GOLD_LIGHT;
    fitFontSize(ctx, String(model.score), 800, SANS, 112, 164, 60);
    ctx.fillText(String(model.score), cx, ringCy + 24);
    ctx.font = `500 28px ${SANS}`;
    ctx.fillStyle = MUTED;
    ctx.fillText("/ 100", cx, ringCy + 62);
    y = ringCy + r + 26;
  }

  // 6) 최고의 달 · 주의할 달 박스
  const boxes: Array<{ kind: "BEST" | "CAUTION"; label: string; value: string }> = [];
  if (model.bestValue) boxes.push({ kind: "BEST", label: model.bestLabel, value: model.bestValue });
  if (model.cautionValue) boxes.push({ kind: "CAUTION", label: model.cautionLabel, value: model.cautionValue });
  if (boxes.length > 0) {
    const boxTop = y + 10;
    const boxH = 112;
    const gap = 24;
    const sideMargin = boxes.length === 1 ? 230 : 110;
    const boxW = (W - sideMargin * 2 - gap * (boxes.length - 1)) / boxes.length;
    boxes.forEach((box, i) => {
      const x = sideMargin + i * (boxW + gap);
      const isBest = box.kind === "BEST";
      ctx.fillStyle = "rgba(22, 33, 60, 0.92)";
      roundRectPath(ctx, x, boxTop, boxW, boxH, 24);
      ctx.fill();
      ctx.strokeStyle = isBest ? "rgba(16, 185, 129, 0.7)" : "rgba(249, 115, 22, 0.7)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = `600 24px ${SANS}`;
      ctx.fillStyle = isBest ? "#6ee7b7" : "#fdba74";
      ctx.fillText(box.label, x + 30, boxTop + 42);

      ctx.fillStyle = INK;
      fitFontSize(ctx, box.value, 700, SANS, 42, boxW - 60, 24);
      ctx.fillText(box.value, x + 30, boxTop + 90);
      ctx.textAlign = "center";
    });
    y = boxTop + boxH;
  }

  // 7) 핵심 키워드 3개 (골드 칩)
  const chips = model.keywords.slice(0, 3).map((kw) => (kw.startsWith("#") ? kw : `#${kw}`));
  if (chips.length > 0) {
    const CHIP_H = 62;
    const contentBottom = 978;
    const chipTop = Math.min(contentBottom - CHIP_H, Math.round((y + contentBottom) / 2 - CHIP_H / 2));

    let fontPx = 34;
    let padX = 28;
    const gap = 16;
    const measureAll = () => {
      ctx.font = `600 ${fontPx}px ${SANS}`;
      return chips.map((chip) => ctx.measureText(chip).width);
    };
    let widths = measureAll();
    let total =
      widths.reduce((a, b) => a + b, 0) + padX * 2 * chips.length + gap * (chips.length - 1);
    const maxW = W - 150;
    while (total > maxW && fontPx > 22) {
      fontPx -= 2;
      padX = Math.max(16, padX - 1);
      widths = measureAll();
      total = widths.reduce((a, b) => a + b, 0) + padX * 2 * chips.length + gap * (chips.length - 1);
    }

    let x = cx - total / 2;
    chips.forEach((chip, i) => {
      const cw = widths[i] + padX * 2;
      ctx.fillStyle = "rgba(232, 193, 104, 0.13)";
      roundRectPath(ctx, x, chipTop, cw, CHIP_H, CHIP_H / 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(232, 193, 104, 0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = `600 ${fontPx}px ${SANS}`;
      ctx.fillStyle = GOLD_LIGHT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(chip, x + cw / 2, chipTop + CHIP_H / 2 + 1);
      ctx.textBaseline = "alphabetic";
      x += cw + gap;
    });
  }

  // 8) 워터마크
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `500 26px ${SANS}`;
  ctx.fillStyle = MUTED;
  ctx.fillText(model.watermark, cx, 1016);

  ctx.restore();
}
