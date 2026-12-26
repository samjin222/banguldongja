"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface LookupSuccess {
  paymentId: string;
  productTitle: string;
  productCode: string;
  amount: number;
  paidAt: string | null;
  isPartialCancelled?: boolean;
  reportStatus: string;
  expiresAt: string | null;
  reportUrl: string;
}

const REPORT_STATUS_KO: Record<string, string> = {
  GENERATING: "풀이 생성 중",
  COMPLETED: "풀이 완료",
  FAILED: "생성 지연(다시 시도 필요)",
};

function formatDate(iso: string | null): string {
  if (!iso) return "-";
  try {
    return new Date(iso).toLocaleString("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function LookupForm() {
  const router = useRouter();
  const [paymentId, setPaymentId] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<LookupSuccess | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);

    const trimmed = paymentId.trim();
    if (!trimmed) {
      setErrorMsg("주문번호를 입력해 주세요.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/reports/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || data.message || "주문을 찾지 못했어요.");
        return;
      }
      setResult(data as LookupSuccess);
    } catch {
      setErrorMsg("네트워크 연결이 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
      >
        <label htmlFor="paymentId" className="block text-sm font-semibold text-amber-200">
          주문번호로 내 풀이 다시보기
        </label>
        <p className="text-xs leading-5 text-slate-400">
          결제 완료 화면과 풀이 결과 아래에 표시되는 주문번호(<code className="text-amber-200">bangul_…</code>
          )를 입력해 주세요. 결제일로부터 90일 동안 다시 볼 수 있어요.
        </p>
        <input
          id="paymentId"
          type="text"
          inputMode="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="bangul_0000000000000_ab12cd34ef56"
          value={paymentId}
          onChange={(e) => setPaymentId(e.target.value)}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-3 text-sm text-white placeholder:text-slate-600"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-2xl bg-amber-500 py-3.5 text-sm font-bold text-slate-950 disabled:opacity-50"
        >
          {isLoading ? "조회 중이에요..." : "내 풀이 찾기"}
        </button>
        {errorMsg && (
          <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-center text-xs font-medium text-rose-300">
            {errorMsg}
          </p>
        )}
      </form>

      {result && (
        <section className="space-y-3 rounded-2xl border border-amber-500/30 bg-slate-900 p-5">
          <p className="text-xs font-semibold text-amber-300">결제 내역을 찾았어요</p>
          <p className="text-base font-bold text-white">{result.productTitle}</p>
          <dl className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-slate-950/70 p-2.5">
              <dt className="text-slate-400">결제 금액</dt>
              <dd className="mt-0.5 font-semibold text-white">
                {result.amount.toLocaleString()}원
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-2.5">
              <dt className="text-slate-400">결제 일시</dt>
              <dd className="mt-0.5 font-semibold text-white">{formatDate(result.paidAt)}</dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-2.5">
              <dt className="text-slate-400">풀이 상태</dt>
              <dd className="mt-0.5 font-semibold text-white">
                {REPORT_STATUS_KO[result.reportStatus] ?? result.reportStatus}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-950/70 p-2.5">
              <dt className="text-slate-400">열람 만료</dt>
              <dd className="mt-0.5 font-semibold text-white">{formatDate(result.expiresAt)}</dd>
            </div>
          </dl>
          <p className="break-all text-[11px] text-slate-400">
            주문번호: <span className="text-slate-200">{result.paymentId}</span>
          </p>
          <button
            type="button"
            onClick={() => router.push(result.reportUrl)}
            className="w-full rounded-2xl bg-amber-500 py-3.5 text-sm font-bold text-slate-950"
          >
            내 풀이 열기
          </button>
        </section>
      )}

      <p className="text-center text-xs text-slate-400">
        주문번호를 잃어버리셨나요?{" "}
        <Link href="/" className="text-amber-200 underline underline-offset-2">
          홈으로 돌아가기
        </Link>
      </p>
    </div>
  );
}
