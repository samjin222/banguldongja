"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import BirthInputForm from "@/components/BirthInputForm";
import PayButton from "@/components/PayButton";
import ReviewsSection from "@/components/ReviewsSection";
import { BIZ_INFO, actualOrUndefined } from "@/lib/config/bizInfo";
import {
  BUNDLE_PRODUCTS,
  SINGLE_PRODUCTS,
  type CatalogProduct,
  type CatalogProductCode,
} from "@/lib/config/products";
import type { FiveElement, Pillar, SajuInput } from "@/lib/saju/manseryeok";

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
  preview: { dayMasterTitle: string; summary: string; teaserHook: string };
  previewSource?: "AI" | "RULE";
}

const ELEMENTS: { key: FiveElement; label: string; bar: string; text: string }[] = [
  { key: "wood", label: "목(木)", bar: "bg-emerald-400", text: "text-emerald-300" },
  { key: "fire", label: "화(火)", bar: "bg-rose-400", text: "text-rose-300" },
  { key: "earth", label: "토(土)", bar: "bg-amber-400", text: "text-amber-300" },
  { key: "metal", label: "금(金)", bar: "bg-slate-300", text: "text-slate-200" },
  { key: "water", label: "수(水)", bar: "bg-sky-400", text: "text-sky-300" },
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function describeInput(input: SajuInput): string {
  const cal =
    input.calendarType === "LUNAR"
      ? `음력${input.isLeapMonth ? "(윤달)" : ""}`
      : "양력";
  const when = `${cal} ${input.year}.${pad2(input.month)}.${pad2(input.day)}`;
  const who = input.gender === "F" ? "여성" : "남성";
  const time = input.isTimeUnknown
    ? "시각 모름(6글자 기준)"
    : `${pad2(input.hour ?? 0)}:${pad2(input.minute ?? 0)}`;
  return `${when} · ${who} · ${time}`;
}

function scrollToId(id: string) {
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 30);
}

function PillarCard({ label, pillar }: { label: string; pillar: Pillar | null }) {
  if (!pillar) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-2 text-center">
        <p className="text-[11px] text-slate-400">{label}</p>
        <p className="mt-2 font-serif-ko text-lg font-bold text-slate-500">時</p>
        <p className="mt-1 text-[10px] leading-4 text-slate-500">시각 모름</p>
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
        {pillar.tenGod} / {pillar.branchTenGod}
      </p>
    </div>
  );
}

function FiveElementsBars({ data }: { data: Record<FiveElement, number> }) {
  const total = ELEMENTS.reduce((sum, el) => sum + (data[el.key] ?? 0), 0);
  return (
    <div className="space-y-1.5">
      {ELEMENTS.map((el) => {
        const value = data[el.key] ?? 0;
        const pct = total > 0 ? Math.round((value / total) * 100) : 0;
        const width = value > 0 ? Math.max(6, pct) : 0;
        return (
          <div key={el.key} className="flex items-center gap-2 text-xs">
            <span className={`w-12 shrink-0 font-medium ${el.text}`}>{el.label}</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full rounded-full ${el.bar}`} style={{ width: `${width}%` }} />
            </div>
            <span className="w-8 shrink-0 text-right text-slate-300">{value}개</span>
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
          {product.badge}
        </span>
        <span className="text-[11px] text-slate-400">{discountPct}% 할인</span>
      </div>

      <h3 className="mt-2.5 text-base font-bold leading-snug text-white">{product.title}</h3>
      <p className="mt-1 text-xs text-slate-400">{product.subtitle}</p>

      <div className="mt-3 flex items-end gap-2">
        <span className="text-[11px] text-slate-500 line-through">
          {product.regularPrice.toLocaleString()}원
        </span>
        <span className="text-xl font-bold text-amber-200">
          {product.salePrice.toLocaleString()}원
        </span>
      </div>

      <ul className="mt-3 flex-1 space-y-1 text-[11px] leading-5 text-slate-300">
        {product.toc.map((item) => (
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
        {canUsePreview ? "이 사주로 결제하기" : "이 풀이 선택하기"}
      </button>
    </article>
  );
}

export default function HomeClient() {
  // ── 무료 맛보기 상태 ───────────────────────────────
  const [previewInput, setPreviewInput] = useState<SajuInput | null>(null);
  const [previewResult, setPreviewResult] = useState<PreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // ── 상품 선택 · 주문 상태 ──────────────────────────
  const [selectedCode, setSelectedCode] = useState<CatalogProductCode | null>(null);
  const [orderSaju, setOrderSaju] = useState<
    SajuInput | { me: SajuInput; partner: SajuInput } | null
  >(null);
  const [useTypedInput, setUseTypedInput] = useState(false);

  const selectedProduct = selectedCode
    ? [...SINGLE_PRODUCTS, ...BUNDLE_PRODUCTS].find((p) => p.code === selectedCode)
    : undefined;

  const handlePreviewSubmit = useCallback(
    async (payload: SajuInput | { me: SajuInput; partner: SajuInput }) => {
      const input: SajuInput = "me" in payload ? payload.me : payload;
      setPreviewInput(input);
      setPreviewLoading(true);
      setPreviewError(null);
      setPreviewResult(null);

      try {
        const res = await fetch("/api/saju/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await res.json();
        if (!res.ok) {
          setPreviewError(data.error || "무료 요약을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
          return;
        }
        setPreviewResult(data as PreviewResponse);
        scrollToId("preview-result");
      } catch {
        setPreviewError("네트워크 연결이 불안정해요. 잠시 후 다시 시도해 주세요.");
      } finally {
        setPreviewLoading(false);
      }
    },
    []
  );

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
      {/* ─────────────── 히어로 ─────────────── */}
      <section className="relative mt-4 overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-b from-[#111a30] to-[#0b1020] px-5 pb-7 pt-8 text-center">
        <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-56 w-56 rounded-full bg-amber-400/20 blur-3xl" />
        <span className="relative inline-block rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
          2027 정미년 · 정통 명리 자동 풀이
        </span>
        <h1 className="relative mt-4 font-serif-ko text-[26px] font-black leading-[1.38] tracking-tight text-white sm:text-4xl">
          2027 정미년,
          <br />
          <span className="text-amber-300">방울 소리</span>가 일러주는
          <br />
          나의 운명
        </h1>
        <p className="relative mx-auto mt-4 max-w-md text-sm leading-relaxed text-slate-300">
          생년월일시 한 번 입력으로 타고난 오행과 사주팔자·궁합·신년운·재물운을 정갈하게
          풀어드립니다. 무료 오행 요약을 먼저 확인하고, 필요한 풀이만 건별로 결제하세요.
        </p>
        <div className="relative mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <a
            href="#preview"
            className="rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-[0_8px_24px_rgba(232,193,104,0.25)] transition active:scale-[0.98]"
          >
            무료로 내 사주·오행 확인하기
          </a>
          <a
            href="#products"
            className="rounded-2xl border border-slate-700 bg-slate-900/80 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-amber-400/50"
          >
            운세 상품 보기
          </a>
        </div>
        <div className="relative mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
          <span>✓ 건별 즉시결제</span>
          <span>✓ 결제 후 90일 다시보기</span>
          <span>✓ 회원가입 불필요</span>
        </div>
      </section>

      {/* ─────────────── 1. 무료 맛보기 ─────────────── */}
      <section id="preview" className="scroll-mt-20 pt-10">
        <div className="mb-3">
          <h2 className="font-serif-ko text-lg font-bold text-white">
            무료로 내 사주·오행 먼저 보기
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            만세력 엔진으로 사주팔자와 오행 분포를 정확히 계산해 드려요. 결제 없이 핵심 요약까지
            확인하실 수 있습니다.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          {previewLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
              <p className="text-sm text-slate-300">사주 원국과 오행 균형을 계산하고 있어요...</p>
            </div>
          ) : (
            <BirthInputForm
              isCompatibility={false}
              onSubmit={handlePreviewSubmit}
              submitLabel="무료로 사주·오행 보기"
            />
          )}

          {previewError && (
            <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-center text-xs font-medium text-rose-300">
              {previewError}
            </p>
          )}
        </div>

        {previewResult && (
          <div id="preview-result" className="mt-4 scroll-mt-20 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-amber-200">나의 사주 원국 (만세력)</h3>
                <span className="text-[10px] text-slate-500">
                  {previewResult.engineVersion}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <PillarCard label="년주" pillar={previewResult.pillars.year} />
                <PillarCard label="월주" pillar={previewResult.pillars.month} />
                <PillarCard label="일주" pillar={previewResult.pillars.day} />
                <PillarCard label="시주" pillar={previewResult.pillars.hour} />
              </div>

              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold text-slate-300">오행 분포</p>
                <FiveElementsBars data={previewResult.fiveElements} />
              </div>

              <div className="mt-5 rounded-xl bg-slate-950/70 px-3.5 py-3 text-xs leading-5 text-slate-300">
                <p>
                  <span className="font-semibold text-amber-200">
                    {previewResult.targetYearFortune.year}년{" "}
                    {previewResult.targetYearFortune.ganji}
                  </span>{" "}
                  세운: 천간 {previewResult.targetYearFortune.stemTenGod} · 지지{" "}
                  {previewResult.targetYearFortune.branchTenGod}
                </p>
                {previewResult.pillars.hour === null && (
                  <p className="mt-1 text-slate-400">
                    * 태어난 시각을 몰라 년·월·일 6글자 기준으로 계산했어요.
                  </p>
                )}
                {(previewResult.boundary.yearBoundaryUncertain ||
                  previewResult.boundary.monthBoundaryUncertain) && (
                  <p className="mt-1 text-amber-200/90">
                    * 태어난 날이 절기 경계일 수 있어 연주·월주가 달라질 수 있어요. 유료 풀이에서
                    두 가능성을 함께 안내해 드립니다.
                  </p>
                )}
                {previewResult.warnings.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-[11px] text-slate-400">
                    {previewResult.warnings.map((w) => (
                      <li key={w}>* {w}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-slate-900 p-5">
              <p className="text-[11px] font-semibold text-amber-300">
                무료 맛보기 · {previewResult.previewSource === "AI" ? "AI 요약" : "기본 요약"}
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
                {BIZ_INFO.aiNotice} 무료 요약은 참고용이며, 자세한 풀이는 유료 리포트에서 확인하실
                수 있어요.
              </p>
              <a
                href="#products"
                className="mt-4 block w-full rounded-2xl bg-amber-500 py-3.5 text-center text-sm font-bold text-slate-950"
              >
                이 사주로 유료 풀이 보기 (상품 고르기)
              </a>
            </div>
          </div>
        )}
      </section>

      {/* ─────────────── 2. 상품 ─────────────── */}
      <section id="products" className="scroll-mt-20 pt-12">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-serif-ko text-lg font-bold text-white">방울동자 핵심 풀이</h2>
            <p className="mt-1 text-xs text-slate-400">
              무료 오행 요약 확인 후 원할 때만 열어보세요 · 건별 1회 결제 · 90일 열람
            </p>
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
            <h2 className="font-serif-ko text-lg font-bold text-white">함께 보면 유리한 세트</h2>
            <p className="mt-1 text-xs text-slate-400">단품 2~3개보다 최대 50% 절약</p>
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
          표시 가격은 오픈 특가(부가세 포함)입니다. 특가 기간은 {promoEndDate ?? "별도 공지 시까지"}
          이며, 결제 금액은 주문 시점의 판매 가격으로 확정됩니다.
        </p>
      </section>

      {/* ─────────────── 3. 주문(생년월일 입력 → 결제) ─────────────── */}
      <section id="order" className="scroll-mt-20 pt-12">
        {selectedProduct ? (
          <div className="space-y-4 rounded-3xl border border-amber-500/30 bg-slate-900/80 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-amber-300">선택한 풀이</p>
                <h3 className="mt-1 text-lg font-bold text-white">{selectedProduct.title}</h3>
                <p className="mt-1 text-xs text-slate-400">{selectedProduct.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={closeOrder}
                className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300"
              >
                닫기
              </button>
            </div>

            {effectiveOrderSaju ? (
              <div className="space-y-3">
                {usingPreviewSaju && previewInput && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                    <p className="font-semibold text-amber-200">무료로 확인한 사주 정보로 결제합니다</p>
                    <p className="mt-1">{describeInput(previewInput)}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setUseTypedInput(true);
                        setOrderSaju(null);
                      }}
                      className="mt-2 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300"
                    >
                      다른 생년월일로 입력하기
                    </button>
                  </div>
                )}

                {selectedProduct.needsPartner &&
                  orderSaju &&
                  "partner" in orderSaju &&
                  "me" in orderSaju && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs leading-5 text-slate-300">
                      <p>
                        <span className="font-semibold text-amber-200">본인</span>{" "}
                        {describeInput(orderSaju.me)}
                      </p>
                      <p>
                        <span className="font-semibold text-amber-200">상대방</span>{" "}
                        {describeInput(orderSaju.partner)}
                      </p>
                    </div>
                  )}

                {!selectedProduct.needsPartner &&
                  orderSaju &&
                  "me" in orderSaju &&
                  !usingPreviewSaju && (
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                      <p>
                        <span className="font-semibold text-amber-200">입력한 사주</span>{" "}
                        {describeInput(orderSaju.me)}
                      </p>
                      <button
                        type="button"
                        onClick={() => setOrderSaju(null)}
                        className="mt-2 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300"
                      >
                        다시 입력하기
                      </button>
                    </div>
                  )}

                <PayButton
                  productCode={selectedProduct.code}
                  buttonLabel={`${selectedProduct.shortTitle} 결제하고 풀이 보기`}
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
                      무료로 확인한 사주 정보로 결제하기
                    </span>
                    <span className="mt-0.5 block">{describeInput(previewInput)}</span>
                  </button>
                )}

                {selectedProduct.needsPartner && (
                  <p className="rounded-xl bg-slate-950/70 px-3.5 py-3 text-xs leading-5 text-slate-300">
                    궁합 풀이는 본인과 상대방 두 사람의 생년월일·시각이 모두 필요해요. 상대방의
                    음력·윤달·태어난 시각도 함께 입력해 주세요.
                  </p>
                )}

                <BirthInputForm
                  isCompatibility={selectedProduct.needsPartner}
                  onSubmit={(payload) => setOrderSaju(payload)}
                  submitLabel={
                    selectedProduct.needsPartner
                      ? "두 사람 만세력 확인하고 결제 단계로"
                      : "이 생년월일로 결제 단계로"
                  }
                />
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 px-5 py-6 text-center text-xs text-slate-400">
            위에서 풀이를 선택하면 생년월일 입력과 결제 단계가 여기에 나타나요.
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
          <p className="font-bold text-amber-200">정확한 만세력</p>
          <p className="mt-1">
            입춘·24절기 절입 시각과 진태양시(-32분), 과거 표준시·서머타임을 자동 보정해 사주 원국을
            계산합니다.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs leading-5 text-slate-300">
          <p className="font-bold text-amber-200">결제 후 90일 열람</p>
          <p className="mt-1">
            결제하면 주문번호와 전용 조회 링크로 90일 동안 다시 볼 수 있어요. 90일이 지나면 개인정보
            보호를 위해 자동 파기됩니다.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs leading-5 text-slate-300">
          <p className="font-bold text-amber-200">안심 환불 안내</p>
          <p className="mt-1">
            풀이 생성이 끝내 실패하면 전액 자동 환불해 드려요. 자세한 기준은{" "}
            <Link href="/refund" className="text-amber-200 underline underline-offset-2">
              환불 규정
            </Link>
            을 확인해 주세요.
          </p>
        </div>
      </section>
    </main>
  );
}
