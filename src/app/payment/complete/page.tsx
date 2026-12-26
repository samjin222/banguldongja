"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n/I18nProvider";

type PaymentErrorKind = "cancelled" | "missing" | "verify" | "network";

interface PaymentError {
  kind: PaymentErrorKind;
  serverMessage?: string;
}

function PaymentCompleteInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, t } = useI18n();
  const [error, setError] = useState<PaymentError | null>(null);

  const paymentId = searchParams.get("paymentId");

  useEffect(() => {
    const code = searchParams.get("code");
    const message = searchParams.get("message");

    // 모바일 PG 결제창에서 사용자가 취소하거나 오류가 발생한 경우
    if (code) {
      setError({ kind: "cancelled", serverMessage: message || undefined });
      return;
    }

    if (!paymentId) {
      setError({ kind: "missing" });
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
          setError({
            kind: "verify",
            serverMessage: data.message || data.error || undefined,
          });
          return;
        }

        // 결제 확정 즉시 리포트 페이지로 이동 (10초 방울동자 로딩 영상 자동 시작)
        router.replace(`/report/${data.accessToken}?fresh=1`);
      } catch {
        if (!cancelled) {
          setError({ kind: "network" });
        }
      }
    }

    verify();
    return () => {
      cancelled = true;
    };
  }, [router, searchParams, paymentId]);

  if (error) {
    const defaultMessage =
      error.kind === "cancelled"
        ? t.paymentComplete.errorCancelled
        : error.kind === "missing"
          ? t.paymentComplete.errorMissing
          : error.kind === "verify"
            ? t.paymentComplete.errorVerify
            : t.paymentComplete.errorNetwork;
    const errorMsg =
      locale === "ko" && error.serverMessage ? error.serverMessage : defaultMessage;

    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-950 px-6 text-center text-slate-100">
        <p className="mb-2 text-lg font-bold text-rose-400">
          {t.paymentComplete.failedTitle}
        </p>
        <p className="mb-4 text-sm text-slate-300">{errorMsg}</p>
        {paymentId && (
          <p className="mb-6 break-all rounded-xl bg-slate-900 px-3 py-2 text-[11px] text-slate-400">
            {t.paymentComplete.orderNo}{" "}
            <span className="text-slate-200">{paymentId}</span>
            <br />
            {t.paymentComplete.orderNoHint}
          </p>
        )}
        <div className="flex w-full flex-col gap-2">
          <button
            type="button"
            onClick={() => router.replace("/lookup")}
            className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950"
          >
            {t.paymentComplete.lookupButton}
          </button>
          <button
            type="button"
            onClick={() => router.replace("/")}
            className="rounded-xl bg-slate-800 px-6 py-3 text-sm font-semibold text-white"
          >
            {t.common.homeButton}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-950 px-6 text-center text-slate-100">
      <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
      <p className="text-base font-semibold">{t.paymentComplete.verifying}</p>
      <p className="mt-1 text-xs text-slate-400">{t.paymentComplete.verifyingSub}</p>
      {paymentId && (
        <p className="mt-4 break-all text-[11px] text-slate-500">
          {t.paymentComplete.orderNo} {paymentId}
        </p>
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
