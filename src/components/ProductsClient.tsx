"use client";

// v3.6 /products — 유료 상품·가격표 페이지
// 단품 / 궁합 / 세트(BUNDLE_ALL 강조) 분류 + 생년월일 입력·결제(PayButton) 흐름.
// /preview 에서 입력한 생년월일은 localStorage 에서 자동으로 불러와 그대로 결제할 수 있다.
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import BirthInputForm from "@/components/BirthInputForm";
import PayButton from "@/components/PayButton";
import GiftTestIssueCard from "@/components/GiftTestIssueCard";
import { BIZ_INFO, actualOrUndefined } from "@/lib/config/bizInfo";
import {
  BUNDLE_PRODUCTS,
  SINGLE_PRODUCTS,
  getProductText,
  type CatalogProduct,
  type CatalogProductCode,
} from "@/lib/config/products";
import type { SajuInput } from "@/lib/saju/manseryeok";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatPrice } from "@/lib/i18n/saju-terms";
import { loadSajuInput, saveSajuInput } from "@/lib/client/sajuStorage";
import { describeSajuInput } from "@/lib/client/describeSajuInput";

/** 단품(궁합 제외) / 궁합 / 세트 분류 순서 */
const SINGLE_CODES: CatalogProductCode[] = ["SAJU_LIFETIME", "NEW_YEAR_2027", "WEALTH"];
const COMPAT_CODES: CatalogProductCode[] = ["COMPATIBILITY"];
const BUNDLE_CODES: CatalogProductCode[] = ["BUNDLE_NY_WEALTH", "BUNDLE_ALL"];

function orderByCode(codes: CatalogProductCode[], all: readonly CatalogProduct[]): CatalogProduct[] {
  return codes
    .map((code) => all.find((p) => p.code === code))
    .filter((p): p is CatalogProduct => Boolean(p));
}

function scrollToId(id: string) {
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 30);
}

function ProductCard({
  product,
  onSelect,
  highlighted,
  ribbon,
  hasPreviewInput,
  selected,
}: {
  product: CatalogProduct;
  onSelect: (code: CatalogProductCode) => void;
  highlighted?: boolean;
  ribbon?: string;
  hasPreviewInput: boolean;
  selected?: boolean;
}) {
  const { locale, t, format } = useI18n();
  const text = getProductText(product, locale);
  const discountPct = Math.round(
    ((product.regularPrice - product.salePrice) / product.regularPrice) * 100
  );
  const canUsePreview = hasPreviewInput && !product.needsPartner;

  return (
    <article
      data-testid={`product-card-${product.code}`}
      className={`relative flex flex-col rounded-2xl border p-4 ${
        highlighted
          ? "border-amber-400/60 bg-gradient-to-b from-amber-500/15 to-slate-900/90 shadow-[0_0_28px_rgba(232,193,104,0.12)]"
          : selected
            ? "border-amber-400/50 bg-slate-900"
            : "border-slate-800 bg-slate-900/80"
      }`}
    >
      {ribbon && (
        <span className="absolute -top-2.5 right-4 rounded-full bg-gradient-to-r from-amber-300 to-amber-400 px-2.5 py-0.5 text-[10px] font-black text-slate-950 shadow">
          ★ {ribbon}
        </span>
      )}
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
        data-testid={`product-select-${product.code}`}
        className={`mt-4 w-full rounded-xl py-3 text-sm font-bold transition active:scale-[0.99] ${
          highlighted
            ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
            : "bg-slate-800 text-amber-200 hover:bg-slate-700"
        }`}
      >
        {canUsePreview ? t.home.products.payWithPreview : t.home.products.choose}
      </button>
    </article>
  );
}

export default function ProductsClient() {
  const { locale, t, format } = useI18n();

  // /preview 에서 저장한 생년월일(마운트 후 불러온다)
  const [storedInput, setStoredInput] = useState<SajuInput | null>(null);
  useEffect(() => {
    setStoredInput(loadSajuInput());
  }, []);

  // 주문 상태
  const [selectedCode, setSelectedCode] = useState<CatalogProductCode | null>(null);
  const [orderSaju, setOrderSaju] = useState<
    SajuInput | { me: SajuInput; partner: SajuInput } | null
  >(null);
  const [useTypedInput, setUseTypedInput] = useState(false);

  const singleProducts = useMemo(() => orderByCode(SINGLE_CODES, SINGLE_PRODUCTS), []);
  const compatProducts = useMemo(() => orderByCode(COMPAT_CODES, SINGLE_PRODUCTS), []);
  const bundleProducts = useMemo(() => orderByCode(BUNDLE_CODES, BUNDLE_PRODUCTS), []);

  const selectedProduct = selectedCode
    ? [...SINGLE_PRODUCTS, ...BUNDLE_PRODUCTS].find((p) => p.code === selectedCode)
    : undefined;
  const selectedText = selectedProduct ? getProductText(selectedProduct, locale) : undefined;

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
    scrollToId("products-top");
  }, []);

  // 무료 사주에서 저장한 생년월일(단품 결제용)
  const previewInput = storedInput;

  const effectiveOrderSaju: SajuInput | { me: SajuInput; partner: SajuInput } | null =
    selectedProduct && !selectedProduct.needsPartner && !useTypedInput && previewInput
      ? previewInput
      : orderSaju;

  const usingPreviewSaju = Boolean(
    selectedProduct && !selectedProduct.needsPartner && !useTypedInput && previewInput
  );

  const promEndDate = actualOrUndefined(BIZ_INFO.promoEndDate);

  const handleOrderFormSubmit = useCallback(
    (payload: SajuInput | { me: SajuInput; partner: SajuInput }) => {
      setOrderSaju(payload);
      // 단품 주문에서 새로 입력한 생년월일도 저장해 두면 /preview 재방문 시 폼이 미리 채워진다.
      if (!selectedProduct?.needsPartner && !("me" in payload)) {
        saveSajuInput(payload);
        setStoredInput(payload);
      }
    },
    [selectedProduct]
  );

  return (
    <main id="products-top" className="mx-auto w-full max-w-3xl px-4 pb-12 pt-7">
      {/* ─────────────── 페이지 머리말 ─────────────── */}
      <div className="text-center">
        <span className="inline-block rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
          {t.nav.products}
        </span>
        <h1 className="mt-3 font-serif-ko text-2xl font-black leading-snug tracking-tight text-white sm:text-[32px]">
          {t.home.products.pageHeading}
        </h1>
        <p className="mx-auto mt-2.5 max-w-xl text-xs leading-6 text-slate-400 sm:text-sm">
          {t.home.products.pageDesc}
        </p>
      </div>

      {/* 저장된 무료 사주 정보 배너 */}
      {storedInput && (
        <div
          data-testid="products-stored-banner"
          className="mt-5 flex flex-col gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-amber-200">
              {t.home.products.storedTitle}
            </p>
            <p className="mt-1 text-[11px] leading-5 text-slate-300">
              {describeSajuInput(storedInput, t)}
            </p>
            <p className="mt-0.5 text-[11px] leading-5 text-slate-400">
              {t.home.products.storedBody}
            </p>
          </div>
          <Link
            href="/preview"
            className="shrink-0 rounded-xl border border-amber-400/40 bg-slate-900/70 px-3 py-2 text-center text-[11px] font-semibold text-amber-200 transition hover:bg-slate-800"
          >
            {t.home.products.storedPreviewLink}
          </Link>
        </div>
      )}

      {/* ─────────────── 1. 단품 풀이 ─────────────── */}
      <section aria-labelledby="products-single-heading" className="pt-10">
        <div className="mb-3">
          <h2
            id="products-single-heading"
            className="font-serif-ko text-lg font-bold text-white"
          >
            {t.home.products.singleHeading}
          </h2>
          <p className="mt-1 text-xs text-slate-400">{t.home.products.singleDesc}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {singleProducts.map((product) => (
            <ProductCard
              key={product.code}
              product={product}
              onSelect={openOrder}
              highlighted={product.code === "NEW_YEAR_2027"}
              hasPreviewInput={Boolean(storedInput)}
              selected={selectedCode === product.code}
            />
          ))}
        </div>
      </section>

      {/* ─────────────── 2. 궁합 풀이 ─────────────── */}
      <section id="compat" aria-labelledby="products-compat-heading" className="scroll-mt-24 pt-10">
        <div className="mb-3">
          <h2
            id="products-compat-heading"
            className="font-serif-ko text-lg font-bold text-white"
          >
            {t.home.products.compatHeading}
          </h2>
          <p className="mt-1 text-xs text-slate-400">{t.home.products.compatDesc}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-start">
          {compatProducts.map((product) => (
            <ProductCard
              key={product.code}
              product={product}
              onSelect={openOrder}
              hasPreviewInput={Boolean(storedInput)}
              selected={selectedCode === product.code}
            />
          ))}
          <p className="rounded-2xl border border-slate-800 bg-slate-900/50 px-4 py-4 text-xs leading-6 text-slate-400">
            {t.home.order.compatibilityNote}
          </p>
        </div>
      </section>

      {/* ─────────────── 3. 세트 상품 (올인원 3종 강조) ─────────────── */}
      <section aria-labelledby="products-bundle-heading" className="pt-10">
        <div className="mb-3">
          <h2
            id="products-bundle-heading"
            className="font-serif-ko text-lg font-bold text-white"
          >
            {t.home.products.bundleHeading}
          </h2>
          <p className="mt-1 text-xs text-slate-400">{t.home.products.bundleDesc}</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {bundleProducts.map((product) => (
            <ProductCard
              key={product.code}
              product={product}
              onSelect={openOrder}
              highlighted={product.code === "BUNDLE_ALL"}
              ribbon={
                product.code === "BUNDLE_ALL" ? t.home.products.bundleHighlightBadge : undefined
              }
              hasPreviewInput={Boolean(storedInput)}
              selected={selectedCode === product.code}
            />
          ))}
        </div>

        <p className="mt-4 text-[11px] leading-5 text-slate-500">
          {format(t.home.products.promoNote, {
            date: promEndDate ?? t.home.products.promoUntilNotice,
          })}
        </p>
      </section>

      {/* ─────────────── 4. 주문(생년월일 입력 → 결제) ─────────────── */}
      <section id="order" aria-labelledby="products-order-heading" className="scroll-mt-24 pt-12">
        <div className="mb-3">
          <h2 id="products-order-heading" className="font-serif-ko text-lg font-bold text-white">
            {t.home.products.orderHeading}
          </h2>
          <p className="mt-1 text-xs text-slate-400">{t.home.products.orderDesc}</p>
        </div>

        {selectedProduct && selectedText ? (
          <div
            data-testid="order-panel"
            className="space-y-4 rounded-3xl border border-amber-500/30 bg-slate-900/80 p-5"
          >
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
                    <p className="mt-1">{describeSajuInput(previewInput, t)}</p>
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
                        <span className="font-semibold text-amber-200">{t.home.order.self}</span>{" "}
                        {describeSajuInput(orderSaju.me, t)}
                      </p>
                      <p>
                        <span className="font-semibold text-amber-200">
                          {t.home.order.partner}
                        </span>{" "}
                        {describeSajuInput(orderSaju.partner, t)}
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
                        {describeSajuInput(orderSaju.me, t)}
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
                  promoEndDate={promEndDate}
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
                    <span className="mt-0.5 block">{describeSajuInput(previewInput, t)}</span>
                  </button>
                )}

                {selectedProduct.needsPartner && (
                  <p className="rounded-xl bg-slate-950/70 px-3.5 py-3 text-xs leading-5 text-slate-300">
                    {t.home.order.compatibilityNote}
                  </p>
                )}

                <BirthInputForm
                  isCompatibility={selectedProduct.needsPartner}
                  onSubmit={handleOrderFormSubmit}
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
          <div
            data-testid="order-empty"
            className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 px-5 py-6 text-center text-xs text-slate-400"
          >
            {t.home.order.empty}
          </div>
        )}
      </section>

      {/* ─────────────── 5. 안내 ─────────────── */}
      <section className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-3">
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

      {/* ─────────────── 6. 사주 선물하기 (준비 중 · 관리자 테스트 발급) ─────────────── */}
      <GiftTestIssueCard />
    </main>
  );
}
