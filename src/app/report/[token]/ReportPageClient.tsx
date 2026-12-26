"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import VideoLoadingOverlay from "@/components/VideoLoadingOverlay";
import { BIZ_INFO, actualOrUndefined } from "@/lib/config/bizInfo";
import type { GeneratedReport } from "@/lib/ai/schemas";

interface ReportApiResponse {
  status:
    | "GENERATING"
    | "COMPLETED"
    | "FAILED"
    | "CANCELLED"
    | "REFUND_PENDING"
    | "EXPIRED";
  message?: string;
  paymentId?: string;
  product?: { code: string; title: string };
  report?: GeneratedReport;
  completedAt?: string;
}

const TAG_STYLE: Record<string, string> = {
  BEST: "bg-emerald-500/20 text-emerald-300",
  CAUTION: "bg-rose-500/20 text-rose-300",
  NORMAL: "bg-slate-700/70 text-slate-300",
};

const TAG_KO: Record<string, string> = {
  BEST: "최고의 달",
  CAUTION: "주의할 달",
  NORMAL: "무난",
};

export default function ReportPageClient({ token }: { token: string }) {
  const searchParams = useSearchParams();
  const isFreshPurchase = searchParams.get("fresh") === "1";

  const [data, setData] = useState<ReportApiResponse | null>(null);
  const [showVideo, setShowVideo] = useState(isFreshPurchase);
  const [retrying, setRetrying] = useState(false);
  const [copied, setCopied] = useState<"none" | "link" | "order">("none");
  const notFoundCountRef = useRef(0);

  const supportEmail = actualOrUndefined(BIZ_INFO.supportEmail);
  const landlinePhone = actualOrUndefined(BIZ_INFO.landlinePhone);

  const fetchReport = useCallback(async () => {
    try {
      const res = await fetch(`/api/reports/${token}`, { cache: "no-store" });

      if (res.status === 503) {
        const json = await res.json();
        setData({ status: "FAILED", message: json.error });
        setShowVideo(false);
        return true;
      }
      if (res.status === 403) {
        const json = await res.json();
        setData({ status: "CANCELLED", message: json.message || json.error });
        setShowVideo(false);
        return true;
      }
      if (res.status === 409) {
        const json = await res.json();
        setData({
          status: json.status === "REFUND_PENDING" ? "REFUND_PENDING" : "FAILED",
          message: json.message || json.error,
        });
        setShowVideo(false);
        return true;
      }
      if (res.status === 410) {
        const json = await res.json();
        setData({ status: "EXPIRED", message: json.message });
        setShowVideo(false);
        return true;
      }
      if (res.status === 404) {
        notFoundCountRef.current += 1;
        if (notFoundCountRef.current < 3 && isFreshPurchase) {
          return false;
        }
        setData({
          status: "FAILED",
          message: "조회 링크를 찾을 수 없습니다. 주문번호를 다시 확인해 주세요.",
        });
        setShowVideo(false);
        return true;
      }

      const json = (await res.json()) as ReportApiResponse;
      setData(json);

      if (json.status === "GENERATING") {
        setShowVideo(true);
        return false;
      }
      if (
        json.status === "FAILED" ||
        json.status === "REFUND_PENDING" ||
        json.status === "CANCELLED"
      ) {
        setShowVideo(false);
        return true;
      }
      return true;
    } catch {
      return false;
    }
  }, [token, isFreshPurchase]);

  useEffect(() => {
    let timerId: number | null = null;
    let active = true;
    const poll = async () => {
      const stop = await fetchReport();
      if (!stop && active) {
        timerId = window.setTimeout(poll, 2000);
      }
    };
    poll();
    return () => {
      active = false;
      if (timerId) window.clearTimeout(timerId);
    };
  }, [fetchReport]);

  const handleRetry = async () => {
    setRetrying(true);
    try {
      const res = await fetch(`/api/reports/${token}`, { method: "POST" });
      if (res.status === 409) {
        setShowVideo(true);
        setData({ status: "GENERATING" });
        return;
      }
      if (!res.ok) {
        await fetchReport();
        return;
      }
      setShowVideo(true);
      setData({ status: "GENERATING" });
      const loop = async () => {
        const stop = await fetchReport();
        if (!stop) window.setTimeout(loop, 2000);
      };
      window.setTimeout(loop, 2000);
    } finally {
      setRetrying(false);
    }
  };

  const handleCopy = async (kind: "link" | "order") => {
    const text =
      kind === "link"
        ? `${window.location.origin}/report/${token}`
        : (data?.paymentId ?? "");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied("none"), 2000);
    } catch {
      window.prompt("아래 내용을 복사해 보관해 주세요.", text);
    }
  };

  if (showVideo) {
    return (
      <VideoLoadingOverlay
        durationSec={10}
        isReportReady={data?.status === "COMPLETED"}
        onComplete={() => setShowVideo(false)}
      />
    );
  }

  if (data?.status === "REFUND_PENDING") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-950 px-6 text-center text-white">
        <p className="mb-2 text-lg font-bold text-amber-400">환불 처리를 확인 중이에요</p>
        <p className="text-sm leading-6 text-slate-300">{data.message}</p>
        <p className="mt-4 text-xs text-slate-400">
          고객센터: {landlinePhone ?? "준비 중"} / {supportEmail ?? "준비 중"}
        </p>
      </main>
    );
  }

  if (data?.status === "CANCELLED" || data?.status === "EXPIRED") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-950 px-6 text-center text-white">
        <p className="mb-2 text-lg font-bold text-amber-400">
          {data.status === "EXPIRED" ? "열람 기간이 만료되었어요" : "취소된 주문이에요"}
        </p>
        <p className="text-sm text-slate-300">{data.message}</p>
      </main>
    );
  }

  if (data?.status === "FAILED") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-950 px-6 text-center text-white">
        <p className="mb-2 text-lg font-bold text-amber-400">잠시 풀이가 지연되었어요</p>
        <p className="mb-6 text-sm text-slate-300">{data.message}</p>
        <button
          type="button"
          onClick={handleRetry}
          disabled={retrying}
          className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950"
        >
          {retrying ? "재요청 중..." : "다시 시도하기"}
        </button>
      </main>
    );
  }

  if (!data || data.status !== "COMPLETED" || !data.report) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center bg-slate-950 text-slate-300">
        풀이를 불러오는 중이에요...
      </main>
    );
  }

  const { report, product } = data;

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-slate-950 px-5 pb-16 pt-6 text-slate-100">
      {/* AI 기본법(2026-01-22 시행) 고지 — 결과 화면 상단 필수 노출 */}
      <p className="mb-4 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 text-center text-[11px] text-slate-300">
        {BIZ_INFO.aiNotice} (참고용 운세 콘텐츠)
      </p>

      <header className="mb-6 rounded-3xl border border-amber-500/30 bg-slate-900 p-6">
        <span className="inline-block rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
          {product?.title}
        </span>
        <h1 className="mt-3 text-xl font-bold leading-snug text-white">
          {report.summaryHeadline}
        </h1>
        <div className="mt-4 flex flex-wrap gap-2">
          {report.keywords.map((kw) => (
            <span
              key={kw}
              className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-amber-200"
            >
              #{kw}
            </span>
          ))}
        </div>
      </header>

      {/* 궁합 종합 점수 */}
      {report.compatibilityMeta && (
        <section className="mb-5 rounded-2xl border border-rose-400/25 bg-slate-900/90 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-rose-200">
              {report.compatibilityMeta.relationshipType}
            </p>
            <p className="text-2xl font-black text-amber-300">
              {report.compatibilityMeta.totalScore}
              <span className="text-xs font-medium text-slate-400"> / 100</span>
            </p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {(
              [
                ["소통(겉궁합)", report.compatibilityMeta.chemistryScores.communication],
                ["감정 온도", report.compatibilityMeta.chemistryScores.emotion],
                ["가치관", report.compatibilityMeta.chemistryScores.values],
                ["오래가는 힘", report.compatibilityMeta.chemistryScores.longevity],
              ] as const
            ).map(([label, score]) => (
              <div key={label} className="rounded-xl bg-slate-950/70 p-2.5">
                <p className="text-slate-400">{label}</p>
                <p className="mt-0.5 font-bold text-white">{score}점</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2027 신년운 월별 흐름 */}
      {report.newYearMeta && (
        <section className="mb-5 rounded-2xl border border-amber-500/25 bg-slate-900/90 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-amber-200">
              2027 정미년 · {report.newYearMeta.yearTheme}
            </p>
            <p className="text-2xl font-black text-amber-300">
              {report.newYearMeta.yearScore}
              <span className="text-xs font-medium text-slate-400"> / 100</span>
            </p>
          </div>
          <ul className="mt-4 space-y-2">
            {report.newYearMeta.monthlyFortunes.map((m) => (
              <li key={m.month} className="rounded-xl bg-slate-950/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{m.month}월</span>
                  <span className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        TAG_STYLE[m.tag] ?? TAG_STYLE.NORMAL
                      }`}
                    >
                      {TAG_KO[m.tag] ?? m.tag}
                    </span>
                    <span className="text-xs font-semibold text-amber-200">{m.score}점</span>
                  </span>
                </div>
                <p className="mt-1.5 text-[12px] leading-5 text-slate-300">{m.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 재물운 3개년 흐름 */}
      {report.wealthMeta && (
        <section className="mb-5 rounded-2xl border border-emerald-400/25 bg-slate-900/90 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-emerald-200">{report.wealthMeta.wealthType}</p>
            <p className="text-2xl font-black text-amber-300">
              {report.wealthMeta.wealthScore}
              <span className="text-xs font-medium text-slate-400"> / 100</span>
            </p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            {report.wealthMeta.threeYearTrend.map((t) => (
              <div key={t.year} className="rounded-xl bg-slate-950/70 p-3">
                <p className="text-slate-400">{t.year}년</p>
                <p className="mt-1 text-lg font-bold text-amber-200">{t.score}</p>
                <p className="mt-0.5 text-[11px] text-slate-300">{t.keyword}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-5">
        {report.sections.map((sec, idx) => (
          <article
            key={sec.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
          >
            <p className="text-xs font-bold text-amber-400">PART 0{idx + 1}</p>
            <h2 className="mt-1 text-lg font-bold text-white">{sec.title}</h2>
            <p className="mt-2 rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-sm font-medium text-amber-200">
              {sec.highlight}
            </p>
            <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-200">
              {sec.content}
            </p>
            <div className="mt-4 border-t border-slate-800 pt-3 text-xs text-emerald-300">
              <span className="font-bold">방울동자 실천 팁:</span> {sec.actionTip}
            </div>
          </article>
        ))}
      </section>

      {/* 개운 가이드 */}
      <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <h3 className="text-base font-bold text-amber-300">나만의 개운 가이드</h3>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-slate-800/70 p-3">
            <dt className="text-xs text-slate-400">행운의 색</dt>
            <dd className="mt-1 font-semibold">{report.luckyGuide.color}</dd>
          </div>
          <div className="rounded-xl bg-slate-800/70 p-3">
            <dt className="text-xs text-slate-400">도움되는 방위</dt>
            <dd className="mt-1 font-semibold">{report.luckyGuide.direction}</dd>
          </div>
          <div className="rounded-xl bg-slate-800/70 p-3">
            <dt className="text-xs text-slate-400">행운의 숫자</dt>
            <dd className="mt-1 font-semibold">{report.luckyGuide.number}</dd>
          </div>
          <div className="rounded-xl bg-slate-800/70 p-3">
            <dt className="text-xs text-slate-400">추천 습관</dt>
            <dd className="mt-1 font-semibold">{report.luckyGuide.habit}</dd>
          </div>
        </dl>
      </section>

      {/* 주문번호 · 다시보기 링크 · 마무리 인사 */}
      <footer className="mt-6 space-y-4 rounded-2xl bg-slate-900/70 p-5 text-center">
        <p className="text-sm leading-6 text-slate-300">{report.closingMessage}</p>

        {data.paymentId && (
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-[11px] text-slate-400">주문번호 (다시보기 조회용)</p>
            <p className="mt-1 break-all font-mono text-xs text-amber-200">{data.paymentId}</p>
            <button
              type="button"
              onClick={() => handleCopy("order")}
              className="mt-2 rounded-lg bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-amber-200"
            >
              {copied === "order" ? "복사했어요!" : "주문번호 복사"}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => handleCopy("link")}
          className="w-full rounded-xl bg-slate-800 py-3.5 text-sm font-bold text-amber-300"
        >
          {copied === "link" ? "복사했어요! (90일 보관)" : "다시보기 링크 복사하기 (90일간 보관)"}
        </button>

        <p className="text-[11px] leading-5 text-slate-500">
          열람 기간(90일)이 지나면 리포트와 입력 정보는 자동으로 파기됩니다.
          <br />
          {BIZ_INFO.aiNotice} 의료·법률·투자 판단을 대신하지 않습니다.
        </p>
      </footer>
    </main>
  );
}
