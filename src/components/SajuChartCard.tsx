"use client";

// src/components/SajuChartCard.tsx
// 「나의 사주 원국 (만세력)」 카드 — 무료 사주(PreviewClient)와 유료 리포트(ReportPageClient)가
// 같은 컴포넌트를 그대로 쓴다. 화면은 다크 네이비 그대로, 인쇄/PDF 는 globals.css 의
// .print-saju-* 라이트 팔레트로 흰 카드 + 진한 글자 + 5색 오행 막대(print-color-adjust: exact).
import Link from "next/link";
import type { FiveElement } from "@/lib/saju/manseryeok";
import type { ChartPillar, SajuChartData } from "@/lib/saju/chart";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import { ELEMENT_LABELS, formatDstPeriodShort, translateTenGod } from "@/lib/i18n/saju-terms";
import { formatSolarCorrection } from "@/lib/saju/policy";

const ELEMENT_KEYS: {
  key: FiveElement;
  /** 화면용 막대 색 (Tailwind) */
  bar: string;
  /** 화면용 라벨 색 (Tailwind) */
  text: string;
  /** 인쇄용 5색 막대 (globals.css @media print) */
  printBar: string;
  /** 인쇄용 라벨 색 (같은 계열의 진한 글자) */
  printText: string;
}[] = [
  { key: "wood", bar: "bg-emerald-400", text: "text-emerald-300", printBar: "print-saju-bar-wood", printText: "print-saju-el-wood" },
  { key: "fire", bar: "bg-rose-400", text: "text-rose-300", printBar: "print-saju-bar-fire", printText: "print-saju-el-fire" },
  { key: "earth", bar: "bg-amber-400", text: "text-amber-300", printBar: "print-saju-bar-earth", printText: "print-saju-el-earth" },
  { key: "metal", bar: "bg-slate-300", text: "text-slate-200", printBar: "print-saju-bar-metal", printText: "print-saju-el-metal" },
  { key: "water", bar: "bg-sky-400", text: "text-sky-300", printBar: "print-saju-bar-water", printText: "print-saju-el-water" },
];

function PillarCard({
  label,
  pillar,
  t,
  locale,
  compact,
}: {
  label: string;
  pillar: ChartPillar | null;
  t: Messages;
  locale: Locale;
  compact?: boolean;
}) {
  if (!pillar) {
    return (
      <div
        className={`print-saju-pillar print-saju-pillar-empty rounded-xl border border-dashed border-slate-700 bg-slate-950/60 text-center ${
          compact ? "p-1.5" : "p-2"
        }`}
      >
        <p className={`text-slate-400 print-saju-pillar-label ${compact ? "text-[10px]" : "text-[11px]"}`}>
          {label}
        </p>
        <p
          className={`mt-2 font-serif-ko font-bold text-slate-500 print-saju-empty-hanja ${
            compact ? "text-base" : "text-lg"
          }`}
        >
          {t.home.preview.hourUnknownHanja}
        </p>
        <p className={`mt-1 leading-4 text-slate-500 print-saju-empty-note ${compact ? "text-[9px]" : "text-[10px]"}`}>
          {t.home.preview.hourUnknownShort}
        </p>
      </div>
    );
  }
  return (
    <div
      className={`print-saju-pillar rounded-xl border border-slate-800 bg-slate-950/70 text-center ${
        compact ? "p-1.5" : "p-2"
      }`}
    >
      <p className={`text-slate-400 print-saju-pillar-label ${compact ? "text-[10px]" : "text-[11px]"}`}>
        {label}
      </p>
      <p
        className={`mt-1 font-serif-ko font-bold text-amber-200 print-saju-hanja ${
          compact ? "text-xl" : "text-2xl"
        }`}
      >
        {pillar.stemHanja}
        {pillar.branchHanja}
      </p>
      <p className={`text-slate-300 print-saju-korean ${compact ? "text-[10px]" : "text-[11px]"}`}>
        {pillar.stem}
        {pillar.branch}
      </p>
      <p className={`mt-1 leading-4 text-slate-400 print-saju-tengod ${compact ? "text-[9px]" : "text-[10px]"}`}>
        {translateTenGod(pillar.tenGod, locale, true)} /{" "}
        {translateTenGod(pillar.branchTenGod, locale, true)}
      </p>
    </div>
  );
}

function FiveElementsBars({
  data,
  t,
  locale,
  compact,
}: {
  data: Record<FiveElement, number>;
  t: Messages;
  locale: Locale;
  compact?: boolean;
}) {
  const total = ELEMENT_KEYS.reduce((sum, el) => sum + (data[el.key] ?? 0), 0);
  const labels = ELEMENT_LABELS[locale];
  return (
    <div className="space-y-1.5">
      {ELEMENT_KEYS.map((el) => {
        const value = data[el.key] ?? 0;
        const pct = total > 0 ? Math.round((value / total) * 100) : 0;
        const width = value > 0 ? Math.max(6, pct) : 0;
        return (
          <div key={el.key} className={`flex items-center gap-2 ${compact ? "text-[11px]" : "text-xs"}`}>
            <span
              className={`w-20 shrink-0 font-medium sm:w-24 print-saju-el-label ${el.text} ${el.printText}`}
            >
              {labels[el.key]}
            </span>
            <div className="print-saju-track h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`print-saju-bar h-full rounded-full ${el.bar} ${el.printBar}`}
                style={{ width: `${width}%` }}
              />
            </div>
            <span className="w-10 shrink-0 text-right text-slate-300 print-saju-count">
              {t.home.preview.elementCount.replace("{count}", String(value))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export interface SajuChartCardProps {
  chart: SajuChartData;
  /** 카드 제목 (예: "나의 사주 원국 (만세력)", "상대방 사주 원국") */
  title: string;
  /** 상단 우측 만세력 엔진 버전 표시 (기본 true) */
  showEngineVersion?: boolean;
  /** 서머타임 강조 배지 표시 (기본 true — 리포트는 상단 배지가 있어 false 로 중복 방지) */
  showDstBadge?: boolean;
  /** 맨 아래 적용 기준 한 줄 표시 (기본 true) */
  showBasisLine?: boolean;
  /** 상대방 원국 등 아래에 작게 표시할 때 */
  compact?: boolean;
  /** 바깥 여백 등 추가 클래스 */
  className?: string;
}

export default function SajuChartCard({
  chart,
  title,
  showEngineVersion = true,
  showDstBadge = true,
  showBasisLine = true,
  compact = false,
  className = "",
}: SajuChartCardProps) {
  const { t, format, locale } = useI18n();
  const { pillars, fiveElements, targetYearFortune, boundary, warnings } = chart;
  const dstApplied = Boolean(chart.dstApplied);
  const dstPeriod = chart.dstPeriod ?? null;
  const hourUnknown = pillars.hour === null;
  // v3.10: 적용된 출생지별 진태양시 보정 표시 (예: "−24분 (부산)"). 값이 없는 옛 데이터는 서울 −32분.
  const basisCorrection = formatSolarCorrection(
    typeof chart.solarCorrectionMinutes === "number" ? chart.solarCorrectionMinutes : -32,
    chart.birthRegion,
    locale
  );

  return (
    <div
      className={`print-saju-card print-keep rounded-2xl border border-slate-800 bg-slate-900/90 ${
        compact ? "p-4" : "p-5"
      } ${className}`}
    >
      <div className={`flex items-center justify-between gap-2 ${compact ? "mb-2.5" : "mb-3"}`}>
        <h3 className={`font-bold text-amber-200 print-saju-title ${compact ? "text-xs" : "text-sm"}`}>
          {title}
        </h3>
        {showEngineVersion && chart.engineVersion && (
          <span className={`text-slate-500 print-saju-version ${compact ? "text-[9px]" : "text-[10px]"}`}>
            {chart.engineVersion}
          </span>
        )}
      </div>

      {/* 서머타임 해당 출생자: 눈에 띄는 강조 배지 (리포트는 상단 배지가 있어 숨김) */}
      {showDstBadge && dstApplied && dstPeriod && (
        <div className="print-dst print-keep mb-4 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-transparent px-4 py-3">
          <p className="print-dst-title text-sm font-bold leading-5 text-amber-200">
            {t.home.preview.dstBadgeTitle}
          </p>
          <p className="print-dst-body mt-1 text-[11px] leading-5 text-amber-100/85">
            {t.home.preview.dstBadgeBody}{" "}
            <span className="print-dst-date font-semibold text-amber-200/90">
              {formatDstPeriodShort(dstPeriod, locale)}
            </span>
          </p>
        </div>
      )}

      <div className={`grid grid-cols-4 ${compact ? "gap-1.5" : "gap-2"}`}>
        <PillarCard
          label={t.home.preview.pillarYear}
          pillar={pillars.year}
          t={t}
          locale={locale}
          compact={compact}
        />
        <PillarCard
          label={t.home.preview.pillarMonth}
          pillar={pillars.month}
          t={t}
          locale={locale}
          compact={compact}
        />
        <PillarCard
          label={t.home.preview.pillarDay}
          pillar={pillars.day}
          t={t}
          locale={locale}
          compact={compact}
        />
        <PillarCard
          label={t.home.preview.pillarHour}
          pillar={pillars.hour}
          t={t}
          locale={locale}
          compact={compact}
        />
      </div>

      <div className={compact ? "mt-4" : "mt-5"}>
        <p className={`mb-2 font-semibold text-slate-300 print-saju-section-label ${compact ? "text-[11px]" : "text-xs"}`}>
          {t.home.preview.elementDist}
        </p>
        <FiveElementsBars data={fiveElements} t={t} locale={locale} compact={compact} />
      </div>

      <div
        className={`print-saju-fortune rounded-xl bg-slate-950/70 leading-5 text-slate-300 ${
          compact ? "mt-4 px-3 py-2.5 text-[11px]" : "mt-5 px-3.5 py-3 text-xs"
        }`}
      >
        {targetYearFortune && (
          <p>
            <span className="print-saju-fortune-title font-semibold text-amber-200">
              {format(t.home.preview.yearFortune, {
                year: targetYearFortune.year,
                ganji: targetYearFortune.ganji,
                stem: translateTenGod(targetYearFortune.stemTenGod, locale),
                branch: translateTenGod(targetYearFortune.branchTenGod, locale),
              })}
            </span>
          </p>
        )}
        {hourUnknown && (
          <p className="print-saju-note mt-1 text-slate-400">{t.home.preview.timeUnknownNote}</p>
        )}
        {(boundary?.yearBoundaryUncertain || boundary?.monthBoundaryUncertain) && (
          <p className="print-saju-note mt-1 text-amber-200/90">{t.home.preview.boundaryNote}</p>
        )}
        {!dstApplied && chart.dstInPeriod && hourUnknown && (
          <p className="print-saju-note mt-1 text-amber-200/85">{t.home.preview.dstDateOnlyNote}</p>
        )}
        {locale === "ko" && warnings && warnings.length > 0 && (
          <ul className="print-saju-note mt-1 space-y-0.5 text-[11px] text-slate-400">
            {warnings.map((w) => (
              <li key={w}>* {w}</li>
            ))}
          </ul>
        )}
        {showBasisLine && (
          <p
            className={`flex items-start gap-1 border-t border-slate-800/80 pt-2 text-[10px] leading-4 text-slate-500 print-saju-basis-row ${
              targetYearFortune || hourUnknown || boundary?.yearBoundaryUncertain || boundary?.monthBoundaryUncertain
                ? "mt-2"
                : ""
            }`}
          >
            <span aria-hidden="true" className="text-amber-400/70 print-saju-basis-check">
              ✓
            </span>
            <span className="print-saju-basis">{format(t.home.preview.basisLine, { correction: basisCorrection })}</span>
          </p>
        )}
        {/* v3.10: 낯선 명리 용어 안내 — 한 페이지 용어 정리(/glossary)로 이동 (인쇄에서는 숨김) */}
        <Link
          href="/glossary"
          data-testid="glossary-link"
          className="print-hide mt-2 inline-flex items-center text-[11px] font-semibold text-amber-300/90 underline-offset-2 hover:text-amber-200 hover:underline"
        >
          {t.home.preview.glossaryLink}
        </Link>
      </div>
    </div>
  );
}
