"use client";

// src/components/MonthlyScoreChart.tsx
// v3.5 「12개월 운세 한눈에 보기」 — newYearMeta.monthlyFortunes(1~12월 점수·태그)를
// 외부 차트 라이브러리 없이 순수 SVG 막대 12개 + 평균 점선으로 그리는 미니 그래프.
// - BEST(최고의 달) 민트/에메랄드 #10b981 · CAUTION(주의할 달) 코랄/오렌지 #f97316 · NORMAL 슬레이트 #64748b
// - 화면은 다크 네이비 그대로, 인쇄/PDF 는 globals.css @media print 의 .print-mchart-* 라이트 팔레트로
//   흰 배경 + #e2e8f0 테두리 + print-color-adjust: exact + break-inside: avoid.
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMonth } from "@/lib/i18n/saju-terms";
import {
  buildMonthlyChartModel,
  type MonthlyFortunePoint,
  type MonthlyTag,
} from "@/lib/report/monthlyChart";

const VIEW_W = 360;
const VIEW_H = 200;
const PAD_X = 6;
const BASE_Y = 170;
const MAX_BAR_H = 112;
const MONTH_LABEL_Y = 188;

const BAR_CLASS: Record<MonthlyTag, string> = {
  BEST: "print-mchart-bar print-mchart-bar-best",
  NORMAL: "print-mchart-bar print-mchart-bar-normal",
  CAUTION: "print-mchart-bar print-mchart-bar-caution",
};

const DOT_CLASS: Record<MonthlyTag, string> = {
  BEST: "print-mchart-dot print-mchart-dot-best bg-emerald-500",
  NORMAL: "print-mchart-dot print-mchart-dot-normal bg-slate-400",
  CAUTION: "print-mchart-dot print-mchart-dot-caution bg-orange-500",
};

const LEGEND_ORDER: MonthlyTag[] = ["BEST", "NORMAL", "CAUTION"];

export interface MonthlyScoreChartProps {
  /** newYearMeta.monthlyFortunes — 1~12월 점수·태그 배열 */
  monthlyFortunes: readonly MonthlyFortunePoint[];
  className?: string;
}

export default function MonthlyScoreChart({ monthlyFortunes, className = "" }: MonthlyScoreChartProps) {
  const { t, format, locale } = useI18n();
  const model = buildMonthlyChartModel(monthlyFortunes);
  if (!model) return null;

  const slot = (VIEW_W - PAD_X * 2) / 12;
  const barW = Math.min(18, Math.round(slot - 9));
  const avgY = BASE_Y - (model.average / 100) * MAX_BAR_H;

  return (
    <div
      className={`print-monthly-chart rounded-xl border border-slate-800 bg-slate-950/60 p-3 ${className}`}
      data-testid="monthly-score-chart"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="print-mchart-title text-[11px] font-bold text-amber-200">
          {t.report.monthlyChart.title}
        </p>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] leading-4 text-slate-300">
          {LEGEND_ORDER.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1">
              <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${DOT_CLASS[tag]}`} />
              <span className="print-mchart-legend-text">{t.report.monthlyChart.legend[tag]}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1">
            <span
              aria-hidden="true"
              className="print-mchart-avg-dash inline-block w-3 border-t border-dashed border-amber-300"
            />
            <span className="print-mchart-legend-avg text-amber-200">
              {format(t.report.monthlyChart.avg, { score: model.average })}
            </span>
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="block h-auto w-full"
        role="img"
        aria-label={t.report.monthlyChart.title}
      >
        {/* 가로 기준선 (0 · 50 · 100) */}
        {[0, 50, 100].map((v) => {
          const yy = BASE_Y - (v / 100) * MAX_BAR_H;
          return (
            <line
              key={v}
              x1={PAD_X}
              x2={VIEW_W - PAD_X}
              y1={yy}
              y2={yy}
              className="print-mchart-grid"
              strokeWidth={v === 0 ? 1 : 0.8}
              strokeDasharray={v === 0 ? undefined : "2 3"}
            />
          );
        })}

        {/* 12개월 막대 */}
        {model.points.map((p, i) => {
          const h = Math.max(2, (p.score / 100) * MAX_BAR_H);
          const x = PAD_X + i * slot + (slot - barW) / 2;
          const yy = BASE_Y - h;
          return (
            <rect
              key={`bar-${p.month}`}
              x={x}
              y={yy}
              width={barW}
              height={h}
              rx={3}
              className={BAR_CLASS[p.tag]}
              data-month={p.month}
              data-tag={p.tag}
            />
          );
        })}

        {/* 평균 점선 */}
        <line
          x1={PAD_X}
          x2={VIEW_W - PAD_X}
          y1={avgY}
          y2={avgY}
          className="print-mchart-avg"
          strokeWidth={1.4}
          strokeDasharray="4 3"
        />

        {/* 막대 위 점수 · 아래 월 라벨 */}
        {model.points.map((p, i) => {
          const h = Math.max(2, (p.score / 100) * MAX_BAR_H);
          const x = PAD_X + i * slot + (slot - barW) / 2;
          const yy = BASE_Y - h;
          return (
            <g key={`label-${p.month}`}>
              <text
                x={x + barW / 2}
                y={yy - 4}
                textAnchor="middle"
                fontSize={10}
                fontWeight={700}
                className="print-mchart-score"
              >
                {p.score}
              </text>
              <text
                x={x + barW / 2}
                y={MONTH_LABEL_Y}
                textAnchor="middle"
                fontSize={9}
                fontWeight={500}
                className="print-mchart-month"
              >
                {formatMonth(p.month, locale)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
