"use client";

import { useState } from "react";
import Link from "next/link";
import * as PortOne from "@portone/browser-sdk/v2";
import { useRouter } from "next/navigation";
import type { SajuInput } from "@/lib/saju/manseryeok";
import type { ProductCode } from "@/lib/saju/validation";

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
  const [payMethod, setPayMethod] = useState<PayMethodChoice>("CARD");
  const [payerBirthYear, setPayerBirthYear] = useState<string>("");
  const [agreeAge14, setAgreeAge14] = useState(false);
  const [agreeRefund, setAgreeRefund] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
      setErrorMsg("만 14세 이상 결제자 본인의 출생연도를 확인해 주세요.");
      return;
    }
    if (!agreeAge14 || !agreeRefund) {
      setErrorMsg("필수 동의 항목을 모두 체크해 주세요.");
      return;
    }

    const channelKey =
      payMethod === "EASY_PAY" ? EASY_PAY_CHANNEL_KEY : CARD_CHANNEL_KEY;
    if (!channelKey) {
      setErrorMsg("선택하신 결제 수단이 아직 연결되지 않았습니다.");
      return;
    }
    if (!process.env.NEXT_PUBLIC_PORTONE_STORE_ID) {
      setErrorMsg("결제 준비 중이에요. 잠시 후 다시 시도해 주세요.");
      return;
    }

    setIsLoading(true);
    try {
      // 1. 서버에 사전 주문서(READY) 생성 요청 (동의 시각 및 연령 서버 재검증)
      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productCode,
          sajuInput,
          agreeRefund: true,
          agreeAge14: true,
          payerBirthYear: parsedBirthYear,
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || "주문 생성에 실패했습니다.");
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
        setErrorMsg(response.message || "결제가 취소되었습니다.");
        setIsLoading(false);
        return;
      }

      router.push(
        `/payment/complete?paymentId=${encodeURIComponent(orderData.paymentId)}`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "결제 요청 중 오류가 발생했습니다."
      );
      setIsLoading(false);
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
                정가 {regularPrice.toLocaleString()}원
              </span>{" "}
              <span className="font-semibold text-amber-400">
                {discountPct}% 오픈 특가
              </span>
              {promoEndDate ? ` (~${promoEndDate})` : ""}
            </p>
          )}
          <p className="text-xl font-bold text-white">
            {salePrice.toLocaleString()}원
          </p>
        </div>
        <span className="text-[11px] text-slate-400">건별 1회 결제 · 90일 열람</span>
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
          신용·체크카드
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
            간편결제
          </button>
        )}
      </div>

      {/* 결제자 연령 확인 */}
      <div className="space-y-1.5">
        <label
          htmlFor="payerBirthYear"
          className="block text-xs font-semibold text-slate-300"
        >
          결제자 본인 출생연도 (만 14세 이상 확인)
        </label>
        <select
          id="payerBirthYear"
          value={payerBirthYear}
          onChange={(e) => setPayerBirthYear(e.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
        >
          <option value="">출생연도를 선택해 주세요</option>
          {Array.from({ length: 90 }, (_, i) => currentKstYear - i).map((yr) => (
            <option key={yr} value={yr}>
              {yr}년생
            </option>
          ))}
        </select>
        {payerBirthYear && !isAgeValid && (
          <p className="text-[11px] text-rose-400">
            만 14세 미만은 본 서비스를 결제할 수 없습니다.
          </p>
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
          <span>
            <strong className="text-amber-300">[필수]</strong> 본인은 만 14세 이상이며,
            만 19세 미만 미성년자 결제 시 법정대리인 동의를 받았음을 확인합니다.
          </span>
        </label>

        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={agreeRefund}
            onChange={(e) => setAgreeRefund(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-amber-500"
          />
          <span>
            <strong className="text-amber-300">[필수]</strong> 전자상거래법상 디지털
            콘텐츠 청약철회 제한 안내(리포트 생성·열람 개시 후 단순 변심 환불 제한) 및{" "}
            <Link href="/terms" className="underline text-amber-200">
              이용약관
            </Link>
            ·
            <Link href="/refund" className="underline text-amber-200">
              환불 규정
            </Link>
            ·
            <Link href="/privacy" className="underline text-amber-200 font-semibold">
              개인정보처리방침
            </Link>
            을 확인하고 동의합니다.
          </span>
        </label>
      </div>

      {/* AI 생성 콘텐츠 고지 */}
      <p className="text-center text-[11px] text-slate-400">
        본 풀이는 AI가 생성한 참고용 운세 콘텐츠입니다. (열람 기간 90일 후 자동 파기)
      </p>

      <button
        type="button"
        onClick={handlePayment}
        disabled={!canSubmit}
        className="w-full rounded-2xl bg-amber-500 px-5 py-4 text-base font-bold text-slate-950 shadow-lg transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {isLoading ? "결제창을 여는 중이에요..." : buttonLabel}
      </button>

      {errorMsg && (
        <p className="text-center text-xs font-medium text-rose-400">{errorMsg}</p>
      )}
    </div>
  );
}
