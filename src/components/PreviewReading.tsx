"use client";

// v3.6 무료 사주 풀이 — 4개 카드(성격·2027 흐름·강점/함정·실천 팁).
// · v3.6 구조화 풀이(isPreviewContent)면 카드 4개로, 구형 summary 면 기존 한 덩어리로 보여 준다.
import { isLegacyPreview, isPreviewContent } from "@/lib/preview/schema";
import { useI18n } from "@/lib/i18n/I18nProvider";

function CardHeader({
  icon,
  title,
  subtitle,
}: {
  icon: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/10 text-base"
      >
        {icon}
      </span>
      <div className="min-w-0">
        <h4 className="font-serif-ko text-[15px] font-bold leading-snug text-white">{title}</h4>
        {subtitle && <p className="mt-0.5 text-[11px] text-slate-400">{subtitle}</p>}
      </div>
    </header>
  );
}

export default function PreviewReading({ preview }: { preview: unknown }) {
  const { t } = useI18n();

  if (isPreviewContent(preview)) {
    return (
      <div className="space-y-4" data-testid="preview-reading">
        <h3 className="font-serif-ko text-xl font-black leading-snug text-amber-200">
          {preview.dayMasterTitle}
        </h3>

        {/* ① 타고난 성격 & 기질 */}
        <article
          data-testid="preview-card-personality"
          className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 sm:p-5"
        >
          <CardHeader
            icon="🌱"
            title={t.home.preview.cardPersonality}
            subtitle={t.home.preview.cardPersonalitySub}
          />
          <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-200">
            {preview.personality}
          </p>
        </article>

        {/* ② 2027 정미년 핵심 분위기 + 핵심 키워드 3개 */}
        <article
          data-testid="preview-card-year"
          className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 sm:p-5"
        >
          <CardHeader
            icon="🌅"
            title={t.home.preview.cardYearOutlook}
            subtitle={t.home.preview.cardYearOutlookSub}
          />
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400">
              {t.home.preview.keywordsLabel}
            </span>
            {preview.keywords.map((kw) => (
              <span
                key={kw}
                className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200"
              >
                # {kw}
              </span>
            ))}
          </div>
          <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-200">
            {preview.yearOutlook}
          </p>
        </article>

        {/* ③ 강점 vs 조심할 함정 */}
        <article
          data-testid="preview-card-strength-caution"
          className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 sm:p-5"
        >
          <CardHeader icon="⚖️" title={t.home.preview.cardStrengthCaution} />
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              data-testid="preview-strength"
              className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4"
            >
              <p className="text-xs font-bold text-emerald-300">
                <span aria-hidden="true">＋ </span>
                {t.home.preview.cardStrength}
              </p>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-7 text-slate-200">
                {preview.strength}
              </p>
            </div>
            <div
              data-testid="preview-caution"
              className="rounded-xl border border-rose-500/25 bg-rose-500/[0.07] p-4"
            >
              <p className="text-xs font-bold text-rose-300">
                <span aria-hidden="true">！ </span>
                {t.home.preview.cardCaution}
              </p>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-7 text-slate-200">
                {preview.caution}
              </p>
            </div>
          </div>
        </article>

        {/* ④ 오늘의 한 줄 조언 / 실천 팁 */}
        <article
          data-testid="preview-card-tip"
          className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-900 p-4 sm:p-5"
        >
          <CardHeader
            icon="💡"
            title={t.home.preview.cardActionTip}
            subtitle={t.home.preview.cardActionTipSub}
          />
          <p className="mt-3 text-sm font-medium leading-7 text-amber-50">{preview.actionTip}</p>
        </article>

        {preview.teaserHook && (
          <p
            data-testid="preview-teaser-hook"
            className="rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-xs leading-5 text-amber-200"
          >
            {preview.teaserHook}
          </p>
        )}
      </div>
    );
  }

  // v3.5 이하 캐시 등 구형 요약 — 카드가 비지 않도록 기존 모양 그대로 보여 준다.
  if (isLegacyPreview(preview)) {
    return (
      <div data-testid="preview-reading-legacy" className="space-y-3">
        <p className="text-[11px] text-slate-400">{t.home.preview.legacyNote}</p>
        <h3 className="font-serif-ko text-lg font-bold text-white">{preview.dayMasterTitle}</h3>
        <p className="whitespace-pre-line text-sm leading-7 text-slate-200">{preview.summary}</p>
        <p className="rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-xs leading-5 text-amber-200">
          {preview.teaserHook}
        </p>
      </div>
    );
  }

  return null;
}
