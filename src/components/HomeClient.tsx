"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import BirthInputForm from "@/components/BirthInputForm";
import PayButton from "@/components/PayButton";
import ReviewsSection from "@/components/ReviewsSection";
import VideoLoadingOverlay from "@/components/VideoLoadingOverlay";
import { BIZ_INFO, actualOrUndefined } from "@/lib/config/bizInfo";
import {
  BUNDLE_PRODUCTS,
  SINGLE_PRODUCTS,
  getProductText,
  type CatalogProduct,
  type CatalogProductCode,
} from "@/lib/config/products";
import type { FiveElement, Pillar, SajuInput } from "@/lib/saju/manseryeok";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  ELEMENT_LABELS,
  formatDstPeriodShort,
  formatPrice,
  translateTenGod,
} from "@/lib/i18n/saju-terms";
import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";

interface PreviewResponse {
  engineVersion: string;
  pillars: {
    year: Pillar;
    month: Pillar;
    day: Pillar;
    hour: Pillar | null;
  };
  fiveElements: Record<FiveElement, number>;
  targetYearFortune: {
    year: number;
    ganji: string;
    stemTenGod: string;
    branchTenGod: string;
  };
  boundary: { yearBoundaryUncertain: boolean; monthBoundaryUncertain: boolean };
  warnings: string[];
  /** 서머타임 자동 보정 메타 */
  dstApplied?: boolean;
  dstOffsetMinutes?: number;
  dstPeriodLabel?: string | null;
  dstPeriod?: { year: number; startDate: string; endDate: string } | null;
  dstInPeriod?: boolean;
  dstBoundary?: boolean;
  preview: { dayMasterTitle: string; summary: string; teaserHook: string };
  previewSource?: "AI" | "RULE";
}

const ELEMENT_KEYS: { key: FiveElement; bar: string; text: string }[] = [
  { key: "wood", bar: "bg-emerald-400", text: "text-emerald-300" },
  { key: "fire", bar: "bg-rose-400", text: "text-rose-300" },
  { key: "earth", bar: "bg-amber-400", text: "text-amber-300" },
  { key: "metal", bar: "bg-slate-300", text: "text-slate-200" },
  { key: "water", bar: "bg-sky-400", text: "text-sky-300" },
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function describeInput(input: SajuInput, t: Messages): string {
  const cal =
    input.calendarType === "LUNAR"
      ? input.isLeapMonth
        ? t.home.order.calendarLunarLeap
        : t.home.order.calendarLunar
      : t.home.order.calendarSolar;
  const when = `${cal} ${input.year}.${pad2(input.month)}.${pad2(input.day)}`;
  const who = input.gender === "F" ? t.home.order.genderFemale : t.home.order.genderMale;
  const time = input.isTimeUnknown
    ? t.home.order.timeUnknown
    : `${pad2(input.hour ?? 0)}:${pad2(input.minute ?? 0)}`;
  return `${when} · ${who} · ${time}`;
}

function scrollToId(id: string) {
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 30);
}

function PillarCard({
  label,
  pillar,
  t,
  locale,
}: {
  label: string;
  pillar: Pillar | null;
  t: Messages;
  locale: Locale;
}) {
  if (!pillar) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-2 text-center">
        <p className="text-[11px] text-slate-400">{label}</p>
        <p className="mt-2 font-serif-ko text-lg font-bold text-slate-500">
          {t.home.preview.hourUnknownHanja}
        </p>
        <p className="mt-1 text-[10px] leading-4 text-slate-500">
          {t.home.preview.hourUnknownShort}
        </p>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2 text-center">
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className="mt-1 font-serif-ko text-2xl font-bold text-amber-200">
        {pillar.stemHanja}
        {pillar.branchHanja}
      </p>
      <p className="text-[11px] text-slate-300">
        {pillar.stem}
        {pillar.branch}
      </p>
      <p className="mt-1 text-[10px] leading-4 text-slate-400">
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
}: {
  data: Record<FiveElement, number>;
  t: Messages;
  locale: Locale;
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
          <div key={el.key} className="flex items-center gap-2 text-xs">
            <span className={`w-20 shrink-0 font-medium sm:w-24 ${el.text}`}>
              {labels[el.key]}
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full rounded-full ${el.bar}`} style={{ width: `${width}%` }} />
            </div>
            <span className="w-10 shrink-0 text-right text-slate-300">
              {t.home.preview.elementCount.replace("{count}", String(value))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function ProductCard({
  product,
  onSelect,
  highlighted,
  hasPreviewInput,
}: {
  product: CatalogProduct;
  onSelect: (code: CatalogProductCode) => void;
  highlighted?: boolean;
  hasPreviewInput: boolean;
}) {
  const { locale, t, format } = useI18n();
  const text = getProductText(product, locale);
  const discountPct = Math.round(
    ((product.regularPrice - product.salePrice) / product.regularPrice) * 100
  );
  const canUsePreview = hasPreviewInput && !product.needsPartner;

  return (
    <article
      className={`flex flex-col rounded-2xl border p-4 ${
        highlighted
          ? "border-amber-400/50 bg-gradient-to-b from-amber-500/10 to-slate-900/90"
          : "border-slate-800 bg-slate-900/80"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
          {text.badge}
        </span>
        <span className="text-[11px] text-slate-400">
          {format(t.home.products.discount, { pct: discountPct })}
        </span>
      </div>

      <h3 className="mt-2.5 text-base font-bold leading-snug text-white">{text.title}</h3>
      <p className="mt-1 text-xs text-slate-400">{text.subtitle}</p>

      <div className="mt-3 flex items-end gap-2">
        <span className="text-[11px] text-slate-500 line-through">
          {formatPrice(product.regularPrice, locale)}
        </span>
        <span className="text-xl font-bold text-amber-200">
          {formatPrice(product.salePrice, locale)}
        </span>
      </div>

      <ul className="mt-3 flex-1 space-y-1 text-[11px] leading-5 text-slate-300">
        {text.toc.map((item) => (
          <li key={item} className="flex gap-1.5">
            <span className="text-amber-400/80">·</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => onSelect(product.code)}
        className={`mt-4 w-full rounded-xl py-3 text-sm font-bold transition active:scale-[0.99] ${
          highlighted
            ? "bg-amber-500 text-slate-950"
            : "bg-slate-800 text-amber-200 hover:bg-slate-700"
        }`}
      >
        {canUsePreview ? t.home.products.payWithPreview : t.home.products.choose}
      </button>
    </article>
  );
}

export default function HomeClient() {
  const { locale, t, format } = useI18n();
  const lastPreviewLocaleRef = useRef<Locale>(locale);

  // ── 무료 맛보기 상태 ───────────────────────────────
  const [previewInput, setPreviewInput] = useState<SajuInput | null>(null);
  const [previewResult, setPreviewResult] = useState<PreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [showPreviewVideo, setShowPreviewVideo] = useState(false);
  const [previewApiReady, setPreviewApiReady] = useState(false);
  const pendingPreviewResultRef = useRef<PreviewResponse | null>(null);
  const pendingPreviewErrorRef = useRef<string | null>(null);

  // ── 상품 선택 · 주문 상태 ──────────────────────────
  const [selectedCode, setSelectedCode] = useState<CatalogProductCode | null>(null);
  const [orderSaju, setOrderSaju] = useState<
    SajuInput | { me: SajuInput; partner: SajuInput } | null
  >(null);
  const [useTypedInput, setUseTypedInput] = useState(false);

  const selectedProduct = selectedCode
    ? [...SINGLE_PRODUCTS, ...BUNDLE_PRODUCTS].find((p) => p.code === selectedCode)
    : undefined;
  const selectedText = selectedProduct ? getProductText(selectedProduct, locale) : undefined;

  const requestPreview = useCallback(
    async (
      input: SajuInput,
      targetLocale: Locale,
      messages: Messages,
      shouldScroll = true,
      withVideo = false
    ) => {
      setPreviewLoading(true);
      setPreviewError(null);
      if (withVideo) {
        pendingPreviewResultRef.current = null;
        pendingPreviewErrorRef.current = null;
        setPreviewApiReady(false);
        setShowPreviewVideo(true);
      }
      try {
        const res = await fetch("/api/saju/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...input, locale: targetLocale }),
        });
        const data = await res.json();
        if (!res.ok) {
          const msg =
            targetLocale === "ko" && data.error ? data.error : messages.home.preview.errorFetch;
          if (withVideo) {
            pendingPreviewErrorRef.current = msg;
          } else {
            setPreviewError(msg);
          }
          return;
        }
        const parsed = data as PreviewResponse;
        lastPreviewLocaleRef.current = targetLocale;
        if (withVideo) {
          pendingPreviewResultRef.current = parsed;
        } else {
          setPreviewResult(parsed);
          if (shouldScroll) scrollToId("preview-result");
        }
      } catch {
        if (withVideo) {
          pendingPreviewErrorRef.current = messages.home.preview.errorNetwork;
        } else {
          setPreviewError(messages.home.preview.errorNetwork);
        }
      } finally {
        setPreviewLoading(false);
        if (withVideo) {
          setPreviewApiReady(true);
        }
      }
    },
    []
  );

  const handlePreviewVideoComplete = useCallback(() => {
    setShowPreviewVideo(false);
    if (pendingPreviewErrorRef.current) {
      setPreviewError(pendingPreviewErrorRef.current);
      pendingPreviewErrorRef.current = null;
      return;
    }
    if (pendingPreviewResultRef.current) {
      setPreviewResult(pendingPreviewResultRef.current);
      pendingPreviewResultRef.current = null;
      scrollToId("preview-result");
    }
  }, []);

  const handlePreviewSubmit = useCallback(
    async (payload: SajuInput | { me: SajuInput; partner: SajuInput }) => {
      const input: SajuInput = "me" in payload ? payload.me : payload;
      setPreviewInput(input);
      setPreviewResult(null);
      await requestPreview(input, locale, t, true, true);
    },
    [locale, t, requestPreview]
  );

  // 언어를 바꾸면 이미 보고 있던 무료 요약도 새 언어로 다시 불러온다(화면 스크롤은 유지).
  useEffect(() => {
    if (!previewInput) return;
    if (lastPreviewLocaleRef.current === locale) return;
    lastPreviewLocaleRef.current = locale;
    void requestPreview(previewInput, locale, t, false);
  }, [locale, previewInput, requestPreview, t]);

  const openOrder = useCallback((code: CatalogProductCode) => {
    setSelectedCode(code);
    setOrderSaju(null);
    setUseTypedInput(false);
    scrollToId("order");
  }, []);

  const closeOrder = useCallback(() => {
    setSelectedCode(null);
    setOrderSaju(null);
    setUseTypedInput(false);
  }, []);

  const effectiveOrderSaju: SajuInput | { me: SajuInput; partner: SajuInput } | null =
    selectedProduct && !selectedProduct.needsPartner && !useTypedInput && previewInput
      ? previewInput
      : orderSaju;

  const usingPreviewSaju = Boolean(
    selectedProduct && !selectedProduct.needsPartner && !useTypedInput && previewInput
  );

  const promoEndDate = actualOrUndefined(BIZ_INFO.promoEndDate);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-10">
      {showPreviewVideo && (
        <VideoLoadingOverlay
          durationSec={10}
          isReportReady={previewApiReady}
          onComplete={handlePreviewVideoComplete}
        />
      )}
      {/* ─────────────── 히어로 ─────────────── */}
      <section className="relative mt-4 overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-b from-[#111a30] to-[#0b1020] px-5 pb-7 pt-8 text-center">
        <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-56 w-56 rounded-full bg-amber-400/20 blur-3xl" />
        <span className="relative inline-block rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
          {t.home.hero.badge}
        </span>

        {/* 방울동자 캐릭터 대표 이미지 — 16:9 와이드, 둥근 테두리 + 은은한 골드 글로우 */}
        <div className="relative mx-auto mt-5 w-full max-w-[340px] sm:max-w-[460px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-[2.5rem] bg-amber-400/25 blur-3xl"
          />
          <div className="relative overflow-hidden rounded-[1.75rem] border border-amber-300/45 bg-slate-950/70 p-1.5 shadow-[0_0_44px_rgba(232,193,104,0.28)] ring-1 ring-amber-200/20">
            <Image
              src="/images/bangul-hero.png"
              alt={t.home.hero.imageAlt}
              width={1280}
              height={720}
              priority
              sizes="(max-width: 640px) 340px, 460px"
              className="aspect-video w-full rounded-[1.35rem] object-cover"
            />
          </div>
        </div>

        <h1 className="relative mt-5 font-serif-ko text-[26px] font-black leading-[1.38] tracking-tight text-white sm:text-4xl">
          {t.home.hero.titleBefore}
          <br />
          <span className="text-amber-300">{t.home.hero.titleAccent}</span>{" "}
          {t.home.hero.titleAfter}
          <br />
          {t.home.hero.titleLast}
        </h1>
        <p className="relative mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-300">
          {t.home.hero.desc}
        </p>
        <div className="relative mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <a
            href="#preview"
            className="rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-[0_8px_24px_rgba(232,193,104,0.25)] transition active:scale-[0.98]"
          >
            {t.home.hero.ctaPreview}
          </a>
          <a
            href="#products"
            className="rounded-2xl border border-slate-700 bg-slate-900/80 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-amber-400/50"
          >
            {t.home.hero.ctaProducts}
          </a>
        </div>
        <div className="relative mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
          <span>{t.home.hero.trust1}</span>
          <span>{t.home.hero.trust2}</span>
          <span>{t.home.hero.trust3}</span>
          <span className="text-amber-200/80">{t.home.hero.trust4}</span>
        </div>
      </section>

      {/* ─────────────── 1. 무료 맛보기 ─────────────── */}
      <section id="preview" className="scroll-mt-24 pt-10">
        <div className="mb-3">
          <h2 className="font-serif-ko text-lg font-bold text-white">
            {t.home.preview.heading}
          </h2>
          <p className="mt-1 text-xs text-slate-400">{t.home.preview.desc}</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          {previewLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
              <p className="text-sm text-slate-300">{t.home.preview.loading}</p>
            </div>
          ) : (
            <BirthInputForm
              isCompatibility={false}
              onSubmit={handlePreviewSubmit}
              submitLabel={t.home.preview.submit}
            />
          )}

          {previewError && (
            <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-center text-xs font-medium text-rose-300">
              {previewError}
            </p>
          )}
        </div>

        {previewResult && (
          <div id="preview-result" className="mt-4 scroll-mt-24 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-amber-200">
                  {t.home.preview.resultTitle}
                </h3>
                <span className="text-[10px] text-slate-500">
                  {previewResult.engineVersion}
                </span>
              </div>

              {/* 서머타임 해당 출생자: 눈에 띄는 강조 배지 */}
              {previewResult.dstApplied && previewResult.dstPeriod && (
                <div className="mb-4 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-transparent px-4 py-3">
                  <p className="text-sm font-bold leading-5 text-amber-200">
                    {t.home.preview.dstBadgeTitle}
                  </p>
                  <p className="mt-1 text-[11px] leading-5 text-amber-100/85">
                    {t.home.preview.dstBadgeBody}{" "}
                    <span className="font-semibold text-amber-200/90">
                      {formatDstPeriodShort(previewResult.dstPeriod, locale)}
                    </span>
                  </p>
                </div>
              )}
              <div className="grid grid-cols-4 gap-2">
                <PillarCard
                  label={t.home.preview.pillarYear}
                  pillar={previewResult.pillars.year}
                  t={t}
                  locale={locale}
                />
                <PillarCard
                  label={t.home.preview.pillarMonth}
                  pillar={previewResult.pillars.month}
                  t={t}
                  locale={locale}
                />
                <PillarCard
                  label={t.home.preview.pillarDay}
                  pillar={previewResult.pillars.day}
                  t={t}
                  locale={locale}
                />
                <PillarCard
                  label={t.home.preview.pillarHour}
                  pillar={previewResult.pillars.hour}
                  t={t}
                  locale={locale}
                />
              </div>

              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold text-slate-300">
                  {t.home.preview.elementDist}
                </p>
                <FiveElementsBars
                  data={previewResult.fiveElements}
                  t={t}
                  locale={locale}
                />
              </div>

              <div className="mt-5 rounded-xl bg-slate-950/70 px-3.5 py-3 text-xs leading-5 text-slate-300">
                <p>
                  <span className="font-semibold text-amber-200">
                    {format(t.home.preview.yearFortune, {
                      year: previewResult.targetYearFortune.year,
                      ganji: previewResult.targetYearFortune.ganji,
                      stem: translateTenGod(previewResult.targetYearFortune.stemTenGod, locale),
                      branch: translateTenGod(
                        previewResult.targetYearFortune.branchTenGod,
                        locale
                      ),
                    })}
                  </span>
                </p>
                {previewResult.pillars.hour === null && (
                  <p className="mt-1 text-slate-400">{t.home.preview.timeUnknownNote}</p>
                )}
                {(previewResult.boundary.yearBoundaryUncertain ||
                  previewResult.boundary.monthBoundaryUncertain) && (
                  <p className="mt-1 text-amber-200/90">{t.home.preview.boundaryNote}</p>
                )}
                {!previewResult.dstApplied &&
                  previewResult.dstInPeriod &&
                  previewResult.pillars.hour === null && (
                    <p className="mt-1 text-amber-200/85">
                      {t.home.preview.dstDateOnlyNote}
                    </p>
                  )}
                {locale === "ko" && previewResult.warnings.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-[11px] text-slate-400">
                    {previewResult.warnings.map((w) => (
                      <li key={w}>* {w}</li>
                    ))}
                  </ul>
                )}
                {/* 계산 기준 한 줄 신뢰 표시 (모든 출생자 공통) */}
                <p className="mt-2 flex items-start gap-1 border-t border-slate-800/80 pt-2 text-[10px] leading-4 text-slate-500">
                  <span aria-hidden="true" className="text-amber-400/70">
                    ✓
                  </span>
                  <span>{t.home.preview.basisLine}</span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-slate-900 p-5">
              <p className="text-[11px] font-semibold text-amber-300">
                {format(t.home.preview.freeBadge, {
                  source:
                    previewResult.previewSource === "AI"
                      ? t.home.preview.sourceAi
                      : t.home.preview.sourceRule,
                })}
              </p>
              <h3 className="mt-1 text-lg font-bold text-white">
                {previewResult.preview.dayMasterTitle}
              </h3>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-200">
                {previewResult.preview.summary}
              </p>
              <p className="mt-3 rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-xs leading-5 text-amber-200">
                {previewResult.preview.teaserHook}
              </p>
              <p className="mt-3 text-[11px] text-slate-400">
                {format(t.home.preview.guidance, { aiNotice: t.common.aiNotice })}
              </p>
              <a
                href="#products"
                className="mt-4 block w-full rounded-2xl bg-amber-500 py-3.5 text-center text-sm font-bold text-slate-950"
              >
                {t.home.preview.ctaPaid}
              </a>
            </div>
          </div>
        )}
      </section>

      {/* ─────────────── 2. 상품 ─────────────── */}
      <section id="products" className="scroll-mt-24 pt-12">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-serif-ko text-lg font-bold text-white">
              {t.home.products.heading}
            </h2>
            <p className="mt-1 text-xs text-slate-400">{t.home.products.desc}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SINGLE_PRODUCTS.map((product) => (
            <ProductCard
              key={product.code}
              product={product}
              onSelect={openOrder}
              highlighted={product.code === "NEW_YEAR_2027"}
              hasPreviewInput={Boolean(previewInput)}
            />
          ))}
        </div>

        <div className="mb-3 mt-10 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-serif-ko text-lg font-bold text-white">
              {t.home.products.bundleHeading}
            </h2>
            <p className="mt-1 text-xs text-slate-400">{t.home.products.bundleDesc}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {BUNDLE_PRODUCTS.map((product) => (
            <ProductCard
              key={product.code}
              product={product}
              onSelect={openOrder}
              highlighted
              hasPreviewInput={Boolean(previewInput)}
            />
          ))}
        </div>

        <p className="mt-3 text-[11px] leading-5 text-slate-500">
          {format(t.home.products.promoNote, {
            date: promoEndDate ?? t.home.products.promoUntilNotice,
          })}
        </p>
      </section>

      {/* ─────────────── 3. 주문(생년월일 입력 → 결제) ─────────────── */}
      <section id="order" className="scroll-mt-24 pt-12">
        {selectedProduct && selectedText ? (
          <div className="space-y-4 rounded-3xl border border-amber-500/30 bg-slate-900/80 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-amber-300">
                  {t.home.order.selected}
                </p>
                <h3 className="mt-1 text-lg font-bold text-white">{selectedText.title}</h3>
                <p className="mt-1 text-xs text-slate-400">{selectedText.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={closeOrder}
                className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300"
              >
                {t.home.order.close}
              </button>
            </div>

            {effectiveOrderSaju ? (
              <div className="space-y-3">
                {usingPreviewSaju && previewInput && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                    <p className="font-semibold text-amber-200">
                      {t.home.order.usingPreviewTitle}
                    </p>
                    <p className="mt-1">{describeInput(previewInput, t)}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setUseTypedInput(true);
                        setOrderSaju(null);
                      }}
                      className="mt-2 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300"
                    >
                      {t.home.order.reenterOther}
                    </button>
                  </div>
                )}

                {selectedProduct.needsPartner &&
                  orderSaju &&
                  "partner" in orderSaju &&
                  "me" in orderSaju && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs leading-5 text-slate-300">
                      <p>
                        <span className="font-semibold text-amber-200">
                          {t.home.order.self}
                        </span>{" "}
                        {describeInput(orderSaju.me, t)}
                      </p>
                      <p>
                        <span className="font-semibold text-amber-200">
                          {t.home.order.partner}
                        </span>{" "}
                        {describeInput(orderSaju.partner, t)}
                      </p>
                    </div>
                  )}

                {!selectedProduct.needsPartner &&
                  orderSaju &&
                  "me" in orderSaju &&
                  !usingPreviewSaju && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                      <p>
                        <span className="font-semibold text-amber-200">
                          {t.home.order.enteredSaju}
                        </span>{" "}
                        {describeInput(orderSaju.me, t)}
                      </p>
                      <button
                        type="button"
                        onClick={() => setOrderSaju(null)}
                        className="mt-2 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300"
                      >
                        {t.home.order.reenter}
                      </button>
                    </div>
                  )}

                <PayButton
                  productCode={selectedProduct.code}
                  buttonLabel={format(t.home.order.payButtonLabel, {
                    shortTitle: selectedText.shortTitle,
                  })}
                  regularPrice={selectedProduct.regularPrice}
                  salePrice={selectedProduct.salePrice}
                  promoEndDate={promoEndDate}
                  sajuInput={effectiveOrderSaju}
                />
              </div>
            ) : (
              <div className="space-y-3">
                {!selectedProduct.needsPartner && previewInput && useTypedInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setUseTypedInput(false);
                      setOrderSaju(null);
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2.5 text-left text-xs text-slate-300"
                  >
                    <span className="block font-semibold text-amber-200">
                      {t.home.order.usePreviewAgain}
                    </span>
                    <span className="mt-0.5 block">{describeInput(previewInput, t)}</span>
                  </button>
                )}

                {selectedProduct.needsPartner && (
                  <p className="rounded-xl bg-slate-950/70 px-3.5 py-3 text-xs leading-5 text-slate-300">
                    {t.home.order.compatibilityNote}
                  </p>
                )}

                <BirthInputForm
                  isCompatibility={selectedProduct.needsPartner}
                  onSubmit={(payload) => setOrderSaju(payload)}
                  submitLabel={
                    selectedProduct.needsPartner
                      ? t.home.order.submitCompatibility
                      : t.home.order.submitSingle
                  }
                />
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 px-5 py-6 text-center text-xs text-slate-400">
            {t.home.order.empty}
          </div>
        )}
      </section>

      {/* ─────────────── 4. 후기 ─────────────── */}
      <section className="pt-12">
        <ReviewsSection />
      </section>

      {/* ─────────────── 5. 안내 ─────────────── */}
      <section className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs leading-5 text-slate-300">
          <p className="font-bold text-amber-200">{t.home.info.accurateTitle}</p>
          <p className="mt-1">{t.home.info.accurateBody}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs leading-5 text-slate-300">
          <p className="font-bold text-amber-200">{t.home.info.accessTitle}</p>
          <p className="mt-1">{t.home.info.accessBody}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs leading-5 text-slate-300">
          <p className="font-bold text-amber-200">{t.home.info.refundTitle}</p>
          <p className="mt-1">
            {t.home.info.refundBefore}
            <Link href="/refund" className="text-amber-200 underline underline-offset-2">
              {t.home.info.refundLink}
            </Link>
            {t.home.info.refundAfter}
          </p>
        </div>
      </section>
    </main>
  );
}
