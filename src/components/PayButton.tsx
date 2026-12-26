"use client";

import { useState } from "react";
import Link from "next/link";
import * as PortOne from "@portone/browser-sdk/v2";
import { useRouter } from "next/navigation";
import type { SajuInput } from "@/lib/saju/manseryeok";
import type { ProductCode } from "@/lib/saju/validation";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatPrice } from "@/lib/i18n/saju-terms";

type PayMethodChoice = "CARD" | "EASY_PAY";

const CARD_CHANNEL_KEY = process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY_CARD;
const EASY_PAY_CHANNEL_KEY = process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY_EASY_PAY;

interface PayButtonProps {
  productCode: ProductCode;
  buttonLabel: string;
  regularPrice: number;
  salePrice: number;
  promoEndDate?: string; // 오픈 특가 종료일
  sajuInput: SajuInput | { me: SajuInput; partner?: SajuInput };
}

export default function PayButton({
  productCode,
  buttonLabel,
  regularPrice,
  salePrice,
  promoEndDate,
  sajuInput,
}: PayButtonProps) {
  const router = useRouter();
  const { locale, t, format } = useI18n();
  const [payMethod, setPayMethod] = useState<PayMethodChoice>("CARD");
  const [payerBirthYear, setPayerBirthYear] = useState<string>("");
  const [agreeAge14, setAgreeAge14] = useState(false);
  const [agreeRefund, setAgreeRefund] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showTestBox, setShowTestBox] = useState(false);
  const [testKey, setTestKey] = useState("");
  const [testLoading, setTestLoading] = useState(false);

  const currentKstYear = new Date(Date.now() + 9 * 3600_000).getUTCFullYear();
  const parsedBirthYear = Number(payerBirthYear);
  const isAgeValid =
    payerBirthYear.length === 4 &&
    Number.isInteger(parsedBirthYear) &&
    parsedBirthYear >= 1900 &&
    currentKstYear - parsedBirthYear >= 14;

  const hasDiscount = regularPrice > salePrice;
  const discountPct = hasDiscount
    ? Math.round(((regularPrice - salePrice) / regularPrice) * 100)
    : 0;

  const canSubmit = agreeAge14 && agreeRefund && isAgeValid && !isLoading;

  const handlePayment = async () => {
    setErrorMsg(null);
    if (!isAgeValid) {
      setErrorMsg(t.pay.errors.age);
      return;
    }
    if (!agreeAge14 || !agreeRefund) {
      setErrorMsg(t.pay.errors.agree);
      return;
    }

    const channelKey =
      payMethod === "EASY_PAY" ? EASY_PAY_CHANNEL_KEY : CARD_CHANNEL_KEY;
    if (!channelKey) {
      setErrorMsg(t.pay.errors.channelMissing);
      return;
    }
    if (!process.env.NEXT_PUBLIC_PORTONE_STORE_ID) {
      setErrorMsg(t.pay.errors.notReady);
      return;
    }

    setIsLoading(true);
    try {
      // 1. 서버에 사전 주문서(READY) 생성 요청 (동의 시각 및 연령 서버 재검증, 선택 언어 포함)
      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productCode,
          sajuInput,
          locale,
          agreeRefund: true,
          agreeAge14: true,
          payerBirthYear: parsedBirthYear,
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(
          locale === "ko" && orderData.error ? orderData.error : t.pay.errors.orderFailed
        );
      }

      // 2. 포트원 V2 결제창 호출
      const redirectUrl = `${window.location.origin}/payment/complete`;
      const response = await PortOne.requestPayment({
        storeId: process.env.NEXT_PUBLIC_PORTONE_STORE_ID,
        channelKey,
        paymentId: orderData.paymentId,
        orderName: orderData.orderName,
        totalAmount: orderData.totalAmount,
        currency: "CURRENCY_KRW",
        payMethod: payMethod === "EASY_PAY" ? "EASY_PAY" : "CARD",
        productType: "PRODUCT_TYPE_DIGITAL",
        redirectUrl,
      });

      if (!response) return; // 모바일 리다이렉트 진행 중

      if (response.code !== undefined) {
        setErrorMsg(response.message || t.pay.errors.cancelled);
        setIsLoading(false);
        return;
      }

      router.push(
        `/payment/complete?paymentId=${encodeURIComponent(orderData.paymentId)}`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t.pay.errors.requestFailed
      );
      setIsLoading(false);
    }
  };

  const handleTestBypass = async () => {
    setErrorMsg(null);
    const trimmed = testKey.trim();
    if (!trimmed) {
      setErrorMsg(
        locale === "en"
          ? "Please enter the test passcode."
          : locale === "ja"
            ? "テスト用パスコードを入力してください。"
            : "테스트 비밀코드를 입력해 주세요."
      );
      return;
    }
    setTestLoading(true);
    try {
      const res = await fetch("/api/orders/test-bypass", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productCode,
          sajuInput,
          locale,
          payerBirthYear: isAgeValid ? parsedBirthYear : 1990,
          testKey: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "테스트 실행에 실패했습니다.");
      }
      router.push(data.reportUrl || `/report/${encodeURIComponent(data.accessToken)}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "테스트 실행에 실패했습니다.");
      setTestLoading(false);
    }
  };

  return (
    <div className="w-full space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-4">
      {/* 가격 및 특가 기간 명시 */}
      <div className="flex items-end justify-between border-b border-slate-800 pb-3">
        <div>
          {hasDiscount && (
            <p className="text-xs text-slate-400">
              <span className="line-through">
                {format(t.pay.regularPrice, { price: formatPrice(regularPrice, locale) })}
              </span>{" "}
              <span className="font-semibold text-amber-400">
                {format(t.pay.discountRate, { pct: discountPct })}
              </span>
              {promoEndDate ? format(t.pay.promoUntil, { date: promoEndDate }) : ""}
            </p>
          )}
          <p className="text-xl font-bold text-white">
            {formatPrice(salePrice, locale)}
          </p>
        </div>
        <span className="text-[11px] text-slate-400">{t.pay.perOrderNote}</span>
      </div>

      {/* 결제 수단 선택 (EASY_PAY 채널 키가 설정된 경우에만 노출) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setPayMethod("CARD")}
          className={`rounded-xl py-2.5 text-xs font-semibold transition ${
            payMethod === "CARD"
              ? "bg-slate-700 text-amber-300 ring-1 ring-amber-400/60"
              : "bg-slate-800 text-slate-400"
          }`}
        >
          {t.pay.card}
        </button>
        {EASY_PAY_CHANNEL_KEY && (
          <button
            type="button"
            onClick={() => setPayMethod("EASY_PAY")}
            className={`rounded-xl py-2.5 text-xs font-semibold transition ${
              payMethod === "EASY_PAY"
                ? "bg-slate-700 text-amber-300 ring-1 ring-amber-400/60"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            {t.pay.easyPay}
          </button>
        )}
      </div>

      {/* 결제자 연령 확인 */}
      <div className="space-y-1.5">
        <label
          htmlFor="payerBirthYear"
          className="block text-xs font-semibold text-slate-300"
        >
          {t.pay.payerBirthYearLabel}
        </label>
        <select
          id="payerBirthYear"
          value={payerBirthYear}
          onChange={(e) => setPayerBirthYear(e.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
        >
          <option value="">{t.pay.payerBirthYearPlaceholder}</option>
          {Array.from({ length: 90 }, (_, i) => currentKstYear - i).map((yr) => (
            <option key={yr} value={yr}>
              {format(t.pay.birthYearOption, { year: yr })}
            </option>
          ))}
        </select>
        {payerBirthYear && !isAgeValid && (
          <p className="text-[11px] text-rose-400">{t.pay.under14Notice}</p>
        )}
      </div>

      {/* 필수 동의 체크박스 2종 */}
      <div className="space-y-2.5 rounded-xl bg-slate-950/70 p-3 text-xs leading-5 text-slate-300">
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={agreeAge14}
            onChange={(e) => setAgreeAge14(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-amber-500"
          />
          <span>{t.pay.agreeAge14}</span>
        </label>

        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={agreeRefund}
            onChange={(e) => setAgreeRefund(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-amber-500"
          />
          <span>
            {t.pay.agreeRefundPrefix}
            <Link href="/terms" className="underline text-amber-200">
              {t.pay.agreeTerms}
            </Link>
            {" · "}
            <Link href="/refund" className="underline text-amber-200">
              {t.pay.agreeRefund}
            </Link>
            {" · "}
            <Link href="/privacy" className="underline text-amber-200 font-semibold">
              {t.pay.agreePrivacy}
            </Link>
            {t.pay.agreeRefundSuffix}
          </span>
        </label>
      </div>

      {/* AI 생성 콘텐츠 고지 */}
      <p className="text-center text-[11px] text-slate-400">{t.pay.aiNotice}</p>

      <button
        type="button"
        onClick={handlePayment}
        disabled={!canSubmit}
        className="w-full rounded-2xl bg-amber-500 px-5 py-4 text-base font-bold text-slate-950 shadow-lg transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isLoading ? t.pay.submitting : buttonLabel}
      </button>

      {errorMsg && (
        <p className="text-center text-xs font-medium text-rose-400">{errorMsg}</p>
      )}

      {/* 관리자 결제 건너뛰기 테스트 (환경변수 ADMIN_TEST_BYPASS_KEY 미설정 시 서버가 404 차단) */}
      <div className="border-t border-slate-800/80 pt-3 text-center">
        <button
          type="button"
          onClick={() => setShowTestBox((prev) => !prev)}
          className="text-[11px] text-slate-500 underline underline-offset-2 hover:text-slate-300"
        >
          {locale === "en"
            ? "Admin Test (Skip Payment)"
            : locale === "ja"
              ? "管理者テスト（決済スキップ）"
              : "관리자 테스트 (결제 건너뛰기)"}
        </button>

        {showTestBox && (
          <div className="mt-2.5 flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 sm:flex-row">
            <input
              type="password"
              value={testKey}
              onChange={(e) => setTestKey(e.target.value)}
              placeholder={
                locale === "en"
                  ? "Test passcode"
                  : locale === "ja"
                    ? "テストコード"
                    : "비밀코드 입력"
              }
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleTestBypass}
              disabled={testLoading}
              className="shrink-0 rounded-lg border border-amber-400/50 bg-amber-400/15 px-3 py-2 text-xs font-semibold text-amber-200 disabled:opacity-40"
            >
              {testLoading
                ? locale === "en"
                  ? "Creating..."
                  : locale === "ja"
                    ? "生成中..."
                    : "생성 중..."
                : locale === "en"
                  ? "Open Paid Report"
                  : locale === "ja"
                    ? "有料鑑定を見る"
                    : "바로 유료 풀이 보기"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
