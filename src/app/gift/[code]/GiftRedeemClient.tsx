"use client";

// src/app/gift/[code]/GiftRedeemClient.tsx — v3.20 사주 선물 수령 페이지
// 상태별 화면: READY(유효) / USED(이미 사용) / EXPIRED(만료) / REFUNDED(환불) / NOT_FOUND(없음)
// READY 에서는 기존 BirthInputForm 을 그대로 재사용해 숫자 8자리 생년월일(v3.17),
// 출생지 경도 보정(v3.10), 서머타임 배지(v3.1)가 모두 적용된다.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import BirthInputForm from "@/components/BirthInputForm";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { getCatalogProduct, getProductText } from "@/lib/config/products";
import type { SajuInput } from "@/lib/saju/manseryeok";
import {
  formatGiftExpiry,
  isValidGiftCode,
  normalizeGiftCode,
} from "@/lib/gift/giftCode";

type GiftPhase =
  | "LOADING"
  | "READY"
  | "USED"
  | "EXPIRED"
  | "REFUNDED"
  | "NOT_FOUND"
  | "ERROR";

interface GiftApiResponse {
  status?: "READY" | "USED" | "EXPIRED" | "REFUNDED" | "NOT_FOUND";
  code?: string;
  productCode?: string;
  productTitle?: string;
  senderName?: string | null;
  giftMessage?: string | null;
  expiresAt?: string;
  usedAt?: string | null;
  alreadyUsed?: boolean;
  error?: string;
}

interface RedeemApiResponse {
  ok?: boolean;
  status?: string;
  reportToken?: string;
  reportUrl?: string;
  error?: string;
  messages?: string[];
}

const PRIMARY_LINK_CLASS =
  "inline-flex items-center justify-center rounded-2xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-400 active:scale-[0.99]";
const SECONDARY_LINK_CLASS =
  "inline-flex items-center justify-center rounded-2xl bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-700 active:scale-[0.99]";

function StatusCard({
  emoji,
  title,
  desc,
  children,
}: {
  emoji: string;
  title: string;
  desc?: string;
  children?: ReactNode;
}) {
  return (
    <section className="gift-print rounded-3xl border border-amber-500/30 bg-slate-900/80 p-6 text-center sm:p-8">
      <div aria-hidden="true" className="text-4xl">
        {emoji}
      </div>
      <h1 className="mt-3 font-serif-ko text-xl font-black leading-snug tracking-tight text-white sm:text-2xl">
        {title}
      </h1>
      {desc && (
        <p className="mx-auto mt-2.5 max-w-md whitespace-pre-line text-xs leading-6 text-slate-300 sm:text-sm">
          {desc}
        </p>
      )}
      {children && (
        <div className="mt-5 flex flex-col justify-center gap-2 print:hidden sm:flex-row">
          {children}
        </div>
      )}
    </section>
  );
}

export default function GiftRedeemClient({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const { locale, t, format } = useI18n();
  const normalizedCode = useMemo(() => normalizeGiftCode(initialCode), [initialCode]);

  const [phase, setPhase] = useState<GiftPhase>("LOADING");
  const [gift, setGift] = useState<GiftApiResponse | null>(null);
  const [loadErrorKind, setLoadErrorKind] = useState<"loadFailed" | "network" | null>(
    null
  );
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<{
    kind: "server" | "network";
    message?: string;
  } | null>(null);

  const loadGift = useCallback(async () => {
    setPhase("LOADING");
    setLoadErrorKind(null);
    setRedeemError(null);

    if (!isValidGiftCode(normalizedCode)) {
      setPhase("NOT_FOUND");
      return;
    }

    try {
      const res = await fetch(`/api/gifts/${encodeURIComponent(normalizedCode)}`, {
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as GiftApiResponse | null;

      if (res.status === 404 || data?.status === "NOT_FOUND") {
        setPhase("NOT_FOUND");
        return;
      }
      if (!res.ok || !data?.status) {
        setLoadErrorKind("loadFailed");
        setPhase("ERROR");
        return;
      }

      setGift(data);
      setPhase(data.status);
    } catch {
      setLoadErrorKind("network");
      setPhase("ERROR");
    }
  }, [normalizedCode]);

  useEffect(() => {
    void loadGift();
  }, [loadGift]);

  const handleRedeem = useCallback(
    async (payload: SajuInput | { me: SajuInput; partner: SajuInput }) => {
      if (redeeming) return;
      setRedeemError(null);
      setRedeeming(true);

      try {
        const res = await fetch(
          `/api/gifts/${encodeURIComponent(normalizedCode)}/redeem`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sajuInput: payload, locale }),
          }
        );
        const data = (await res.json().catch(() => null)) as RedeemApiResponse | null;

        if (res.ok && data?.reportToken) {
          // 결과 페이지에서 로딩 영상(fresh=1)과 폴링이 이어서 진행된다.
          router.push(data.reportUrl || `/report/${data.reportToken}?fresh=1`);
          return;
        }

        if (res.status === 409 && data?.status === "USED") {
          setPhase("USED");
          setRedeeming(false);
          return;
        }
        if (res.status === 410) {
          setPhase(data?.status === "REFUNDED" ? "REFUNDED" : "EXPIRED");
          setRedeeming(false);
          return;
        }
        if (res.status === 404) {
          setPhase("NOT_FOUND");
          setRedeeming(false);
          return;
        }

        setRedeemError({
          kind: "server",
          message: data?.messages?.[0] || data?.error,
        });
        setRedeeming(false);
      } catch {
        setRedeemError({ kind: "network" });
        setRedeeming(false);
      }
    },
    [locale, normalizedCode, redeeming, router]
  );

  const catalogProduct = gift?.productCode ? getCatalogProduct(gift.productCode) : undefined;
  const productTitle = catalogProduct
    ? getProductText(catalogProduct, locale).title
    : (gift?.productTitle ?? "");
  const productSubtitle = catalogProduct
    ? getProductText(catalogProduct, locale).subtitle
    : "";
  const isCompatibility = gift?.productCode === "COMPATIBILITY";
  const senderName = gift?.senderName?.trim() ?? "";
  const giftMessage = gift?.giftMessage?.trim() ?? "";
  const expiresText = gift?.expiresAt ? formatGiftExpiry(gift.expiresAt) : "";

  const homeLink = (
    <Link href="/" className={PRIMARY_LINK_CLASS}>
      {t.gift.homeButton}
    </Link>
  );
  const lookupLink = (
    <Link href="/lookup" className={SECONDARY_LINK_CLASS}>
      {t.gift.lookupButton}
    </Link>
  );

  const renderBody = () => {
    switch (phase) {
      case "LOADING":
        return (
          <StatusCard
            emoji="🎁"
            title={t.gift.loading}
          />
        );

      case "ERROR":
        return (
          <StatusCard
            emoji="⚠️"
            title={t.gift.errors.loadFailed}
            desc={
              loadErrorKind === "network"
                ? t.gift.errors.network
                : undefined
            }
          >
            <button type="button" onClick={() => void loadGift()} className={PRIMARY_LINK_CLASS}>
              {t.gift.errors.retry}
            </button>
            {homeLink}
          </StatusCard>
        );

      case "NOT_FOUND":
        return (
          <StatusCard emoji="🔍" title={t.gift.notFound.title} desc={t.gift.notFound.desc}>
            {homeLink}
          </StatusCard>
        );

      case "USED":
        return (
          <StatusCard emoji="✅" title={t.gift.used.title} desc={t.gift.used.desc}>
            {lookupLink}
            {homeLink}
          </StatusCard>
        );

      case "EXPIRED":
        return (
          <StatusCard emoji="⏳" title={t.gift.expired.title} desc={t.gift.expired.desc}>
            {homeLink}
          </StatusCard>
        );

      case "REFUNDED":
        return (
          <StatusCard emoji="↩️" title={t.gift.refunded.title} desc={t.gift.refunded.desc}>
            {homeLink}
          </StatusCard>
        );

      case "READY":
        if (!gift) return null;
        return (
          <div className="space-y-4">
            <section className="gift-print rounded-3xl border border-amber-500/35 bg-gradient-to-b from-amber-500/15 to-slate-900/90 p-5 text-center sm:p-6">
              <span className="inline-block rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
                🎁 {t.gift.badge}
              </span>
              <h1 className="mt-3 font-serif-ko text-2xl font-black leading-snug tracking-tight text-white sm:text-[30px]">
                {senderName
                  ? format(t.gift.redeem.readyTitleWithSender, { name: senderName })
                  : t.gift.redeem.readyTitleAnonymous}
              </h1>
              <p className="mx-auto mt-2.5 max-w-lg text-xs leading-6 text-slate-300 sm:text-sm">
                {t.gift.redeem.readyDesc}
              </p>

              {/* 받으실 선물 정보 */}
              <div className="mt-4 rounded-2xl border border-slate-700/80 bg-slate-950/70 p-4 text-left">
                <p className="text-[11px] font-semibold text-amber-300">
                  {t.gift.productLabel}
                </p>
                <p className="mt-1 text-base font-bold leading-snug text-white">
                  {productTitle}
                </p>
                {productSubtitle && (
                  <p className="mt-0.5 text-xs text-slate-400">{productSubtitle}</p>
                )}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                  <span>{t.gift.expiresLabel}</span>
                  <span className="font-semibold text-amber-200">
                    {format(t.gift.expiresValue, { date: expiresText })}
                  </span>
                </div>
              </div>

              {/* 보낸 분의 메시지 */}
              {giftMessage && (
                <figure className="mt-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.08] px-4 py-3 text-left">
                  <figcaption className="text-[11px] font-semibold text-amber-300">
                    {t.gift.senderMessageLabel}
                  </figcaption>
                  <blockquote className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-amber-50">
                    “{giftMessage}”
                  </blockquote>
                </figure>
              )}
            </section>

            {/* 생년월일시 입력 — 기존 BirthInputForm 재사용(v3.17 생년월일·v3.10 출생지·v3.1 서머타임) */}
            <section
              className={`rounded-3xl border border-slate-800 bg-slate-900/70 p-4 transition sm:p-5 print:hidden ${
                redeeming ? "pointer-events-none opacity-60" : ""
              }`}
              aria-busy={redeeming}
            >
              <BirthInputForm
                isCompatibility={isCompatibility}
                onSubmit={handleRedeem}
                submitLabel={
                  isCompatibility
                    ? t.gift.redeem.submitCompatibility
                    : t.gift.redeem.submitSingle
                }
              />
            </section>

            {redeeming && (
              <p
                role="status"
                className="animate-pulse rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center text-xs font-semibold text-amber-200 print:hidden"
              >
                {t.gift.redeem.preparing}
              </p>
            )}

            {redeemError && (
              <p
                role="alert"
                className="gift-print rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-center text-xs font-medium text-rose-200"
              >
                {redeemError.kind === "network"
                  ? t.gift.errors.network
                  : locale === "ko" && redeemError.message
                    ? redeemError.message
                    : t.gift.errors.redeemFailed}
              </p>
            )}

            <p className="gift-print px-1 text-[11px] leading-5 text-slate-400">
              {t.gift.redeem.readyNote}
            </p>
          </div>
        );
    }
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-4 pb-12 pt-7">
        {renderBody()}
      </main>
      <SiteFooter />
    </>
  );
}
