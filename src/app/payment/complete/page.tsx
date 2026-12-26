"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function PaymentCompleteInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const paymentId = searchParams.get("paymentId");

  useEffect(() => {
    const code = searchParams.get("code");
    const message = searchParams.get("message");

    // 모바일 PG 결제창에서 사용자가 취소하거나 오류가 발생한 경우
    if (code) {
      setErrorMsg(message || "결제가 취소되었거나 완료되지 않았습니다.");
      return;
    }

    if (!paymentId) {
      setErrorMsg("결제 식별 정보(paymentId)가 누락되었습니다.");
      return;
    }

    let cancelled = false;

    async function verify() {
      try {
        const res = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentId }),
        });
        const data = await res.json();

        if (cancelled) return;

        if (!res.ok || !data.ok) {
          setErrorMsg(data.message || data.error || "결제 확인에 실패했습니다.");
          return;
        }

        // 결제 확정 즉시 리포트 페이지로 이동 (10초 방울동자 로딩 영상 자동 시작)
        router.replace(`/report/${data.accessToken}?fresh=1`);
      } catch {
        if (!cancelled) {
          setErrorMsg("네트워크 연결이 불안정합니다. 잠시 후 다시 시도해 주세요.");
        }
      }
    }

    verify();
    return () => {
      cancelled = true;
    };
  }, [router, searchParams, paymentId]);

  if (errorMsg) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-950 px-6 text-center text-slate-100">
        <p className="mb-2 text-lg font-bold text-rose-400">결제를 확인하지 못했어요</p>
        <p className="mb-4 text-sm text-slate-300">{errorMsg}</p>
        {paymentId && (
          <p className="mb-6 break-all rounded-xl bg-slate-900 px-3 py-2 text-[11px] text-slate-400">
            주문번호: <span className="text-slate-200">{paymentId}</span>
            <br />
            결제가 완료되었다면 이 주문번호로 “내 풀이”에서 다시 조회할 수 있어요.
          </p>
        )}
        <div className="flex w-full flex-col gap-2">
          <button
            type="button"
            onClick={() => router.replace("/lookup")}
            className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950"
          >
            주문번호로 내 풀이 조회하기
          </button>
          <button
            type="button"
            onClick={() => router.replace("/")}
            className="rounded-xl bg-slate-800 px-6 py-3 text-sm font-semibold text-white"
          >
            방울동자 홈으로 돌아가기
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-950 px-6 text-center text-slate-100">
      <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
      <p className="text-base font-semibold">결제를 안전하게 확인하고 있어요...</p>
      <p className="mt-1 text-xs text-slate-400">화면을 닫지 말고 잠시만 기다려 주세요.</p>
      {paymentId && (
        <p className="mt-4 break-all text-[11px] text-slate-500">주문번호: {paymentId}</p>
      )}
    </main>
  );
}

export default function PaymentCompletePage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-slate-950" />}>
      <PaymentCompleteInner />
    </Suspense>
  );
}
