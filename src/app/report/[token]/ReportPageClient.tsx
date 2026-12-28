"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import VideoLoadingOverlay from "@/components/VideoLoadingOverlay";
import SajuChartCard from "@/components/SajuChartCard";
import MonthlyScoreChart from "@/components/MonthlyScoreChart";
import ShareSummaryCard from "@/components/ShareSummaryCard";
import { BIZ_INFO, actualOrUndefined } from "@/lib/config/bizInfo";
import { getLocalizedProductTitle } from "@/lib/config/products";
import type { SajuResult } from "@/lib/saju/manseryeok";
import { extractReportSajuCharts, type SajuChartData } from "@/lib/saju/chart";
import { detectPrintEnvironment, isPrintFunctionAvailable } from "@/lib/client/printSupport";
import { getKoreaDstInfo } from "@/lib/saju/koreaDst";
import type { GeneratedReport } from "@/lib/ai/schemas";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatDstPeriodShort, formatMonth, type DstPeriodDisplay } from "@/lib/i18n/saju-terms";

interface ReportApiResponse {
  status:
    | "GENERATING"
    | "COMPLETED"
    | "FAILED"
    | "CANCELLED"
    | "REFUND_PENDING"
    | "EXPIRED";
  message?: string;
  /** 화면 언어로 클라이언트가 직접 만든 안내 문구(404 등) */
  clientDetail?: string;
  paymentId?: string;
  product?: { code: string; title: string };
  /** 엔진 계산 결과(단품: SajuResult, 궁합: { me, partner }) */
  saju?: SajuResult | { me: SajuResult; partner?: SajuResult } | null;
  /** 구버전 리포트(saju_json 에 원국 데이터가 없을 때) 서버가 orders.saju_input 으로 다시 계산한
   *  사주 원국 카드용 데이터 — 4기둥·오행 분포·세운·엔진 버전·서머타임 메타만(개인 식별 정보 없음) */
  sajuPreview?: { me: SajuChartData; partner?: SajuChartData } | null;
  report?: GeneratedReport;
  completedAt?: string;
}

/** 리포트 상단 서머타임 배지용 — 서버 응답에 메타가 없으면(v3.0 이전 저장분) 저장된 표준시 정보로 다시 판별 */
function resolveDstPeriod(saju: SajuResult | null): DstPeriodDisplay | null {
  if (!saju) return null;
  if (typeof saju.dstApplied === "boolean") {
    return saju.dstApplied && saju.dstPeriod ? saju.dstPeriod : null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(saju.inputNormalized?.solarDate ?? "");
  if (!match) return null;
  const [hh, mm] = (saju.inputNormalized?.birthTimeClock ?? "12:00").split(":").map(Number);
  const info = getKoreaDstInfo(
    "SOLAR",
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    hh,
    mm,
    Boolean(saju.inputNormalized?.isTimeUnknown)
  );
  return info.applied && info.period ? info.period : null;
}

// 화면(다크 테마)용 Tailwind 클래스 + 인쇄 전용 라이트 팔레트 클래스(globals.css @media print)
const TAG_STYLE: Record<string, string> = {
  BEST: "bg-emerald-500/20 text-emerald-300 print-badge print-badge-best",
  CAUTION: "bg-rose-500/20 text-rose-300 print-badge print-badge-caution",
  NORMAL: "bg-slate-700/70 text-slate-300 print-badge print-badge-normal",
};

/** 숫자 천 단위 구분 (화면 언어 기준) */
function formatCharCount(n: number, locale: string): string {
  const tag = locale === "ko" ? "ko-KR" : locale === "ja" ? "ja-JP" : "en-US";
  return Math.max(0, Math.round(n)).toLocaleString(tag);
}

/** 예상 읽기 시간(분) — 한국어·일본어는 분당 약 800자, 영어는 분당 200단어 기준 */
function estimateReadingMinutes(text: string, locale: string): number {
  if (locale === "en") {
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200));
  }
  return Math.max(1, Math.ceil(text.length / 800));
}

/**
 * 본문(PART content)을 빈 줄 기준 문단으로 나눈다.
 * 화면에서는 기존과 같은 문단 간격으로 보이고, 인쇄에서는 문단이 쪽 경계에서
 * 잘리지 않고 통째로 다음 쪽으로 넘어가 여백 아래에서 새 줄로 시작하게 한다.
 */
function splitContentParagraphs(text: string): string[] {
  const parts = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [text];
}

export default function ReportPageClient({ token }: { token: string }) {
  const searchParams = useSearchParams();
  const isFreshPurchase = searchParams.get("fresh") === "1";
  const { locale, t, format } = useI18n();

  const [data, setData] = useState<ReportApiResponse | null>(null);
  const [showVideo, setShowVideo] = useState(isFreshPurchase);
  const [retrying, setRetrying] = useState(false);
  const [copied, setCopied] = useState<"none" | "link" | "order">("none");
  const [printGuideOpen, setPrintGuideOpen] = useState(false);
  const [printHintVisible, setPrintHintVisible] = useState(false);
  const [guideLinkCopied, setGuideLinkCopied] = useState(false);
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
          clientDetail: t.report.notFound,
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
  }, [token, isFreshPurchase, t]);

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
      window.prompt(t.report.copyPrompt, text);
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
        <p className="mb-2 text-lg font-bold text-amber-400">
          {t.report.refundPendingTitle}
        </p>
        <p className="text-sm leading-6 text-slate-300">
          {locale === "ko" && data.message ? data.message : t.report.refundPendingBody}
        </p>
        <p className="mt-4 text-xs text-slate-400">
          {format(t.report.support, {
            phone: landlinePhone ?? t.report.pending,
            email: supportEmail ?? t.report.pending,
          })}
        </p>
      </main>
    );
  }

  if (data?.status === "CANCELLED" || data?.status === "EXPIRED") {
    const isExpired = data.status === "EXPIRED";
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-950 px-6 text-center text-white">
        <p className="mb-2 text-lg font-bold text-amber-400">
          {isExpired ? t.report.expiredTitle : t.report.cancelledTitle}
        </p>
        <p className="text-sm text-slate-300">
          {locale === "ko" && data.message
            ? data.message
            : isExpired
              ? t.report.expiredBody
              : t.report.cancelledBody}
        </p>
      </main>
    );
  }

  if (data?.status === "FAILED") {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-950 px-6 text-center text-white">
        <p className="mb-2 text-lg font-bold text-amber-400">{t.report.failedTitle}</p>
        <p className="mb-6 text-sm text-slate-300">
          {data.clientDetail ??
            (locale === "ko" && data.message ? data.message : t.report.failedBody)}
        </p>
        <button
          type="button"
          onClick={handleRetry}
          disabled={retrying}
          className="rounded-xl bg-amber-500 px-6 py-3 text-sm font-bold text-slate-950"
        >
          {retrying ? t.report.retrying : t.report.retry}
        </button>
      </main>
    );
  }

  if (!data || data.status !== "COMPLETED" || !data.report) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center bg-slate-950 text-slate-300">
        {t.report.loading}
      </main>
    );
  }

  const { report, product } = data;
  const productTitle = product
    ? getLocalizedProductTitle(product.code, locale, product.title)
    : "";

  // 서머타임 자동 보정 배지 (본인 / 궁합 상대방)
  const rawSaju = data.saju ?? null;
  const meSaju: SajuResult | null = rawSaju
    ? "me" in rawSaju
      ? rawSaju.me
      : rawSaju
    : null;
  const partnerSaju: SajuResult | null =
    rawSaju && "me" in rawSaju ? (rawSaju.partner ?? null) : null;
  const meDstPeriod = resolveDstPeriod(meSaju);
  const partnerDstPeriod = resolveDstPeriod(partnerSaju);

  // 사주 원국(만세력) 카드 데이터 — 최신 리포트는 saju(saju_json)에 그대로 들어 있고,
  // 구버전 리포트만 서버가 다시 계산한 sajuPreview 로 대체한다. 원국이 없으면 카드만 조용히 생략.
  const chartsFromSaju = extractReportSajuCharts(data.saju);
  const chartsFromPreview = extractReportSajuCharts(data.sajuPreview);
  const meChart = chartsFromSaju.me ?? chartsFromPreview.me;
  const partnerChart = chartsFromSaju.partner ?? chartsFromPreview.partner;

  // 프리미엄 분량 체감용 — 전체 글자 수와 예상 읽기 시간
  const totalChars = report.sections.reduce(
    (sum, sec) => sum + sec.content.length + sec.actionTip.length,
    0
  );
  const fullText = report.sections
    .map((sec) => `${sec.content} ${sec.actionTip}`)
    .join(" ");
  const readingMinutes = estimateReadingMinutes(fullText, locale);
  const printGuideText =
    locale === "en"
      ? {
          title: "Open in your browser to save PDF",
          body: "In-app browsers (KakaoTalk, Naver, Instagram, etc.) block the print/PDF dialog. Tap the menu (⋮) and choose \"Open in Chrome/Safari\", or copy the link below.",
          copy: "Copy this report link",
          copied: "Link copied!",
          tryPrint: "Try print anyway",
          close: "Close",
          mobileHint: "In the print screen, choose \"Save as PDF\".",
        }
      : locale === "ja"
        ? {
            title: "ブラウザで開くとPDF保存できます",
            body: "アプリ内ブラウザ（カカオトーク・NAVER・Instagram等）では印刷/PDF画面が開かないことがあります。メニュー（⋮）から「Chrome / Safariで開く」を選ぶか、下のリンクをコピーしてください。",
            copy: "このレポートのリンクをコピー",
            copied: "コピーしました！",
            tryPrint: "このまま印刷を試す",
            close: "閉じる",
            mobileHint: "印刷画面で「PDFとして保存」を選んでください。",
          }
        : {
            title: "다른 브라우저로 여시면 PDF 저장이 돼요",
            body: "카톡·네이버·앱 안 브라우저에서는 인쇄/PDF 창이 막혀 반응이 없을 수 있어요. 오른쪽 위/아래 ⋮ 메뉴에서 '다른 브라우저(Chrome·Safari)로 열기'를 누르시거나, 아래 링크를 복사해 열어 주세요.",
            copy: "이 리포트 링크 복사하기",
            copied: "링크가 복사됐어요!",
            tryPrint: "그래도 인쇄 창 열기",
            close: "닫기",
            mobileHint: "인쇄 창이 열리면 'PDF로 저장'을 선택해 주세요.",
          };

  const handlePrint = () => {
    const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
    const env = detectPrintEnvironment(ua);
    const canPrint = isPrintFunctionAvailable(typeof window !== "undefined" ? window : undefined);
    if (env === "in_app" || !canPrint) {
      setGuideLinkCopied(false);
      setPrintGuideOpen(true);
      return;
    }
    if (env === "mobile_browser") {
      setPrintHintVisible(true);
      window.setTimeout(() => setPrintHintVisible(false), 6000);
    }
    window.print();
  };

  const handleCopyGuideLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setGuideLinkCopied(true);
      window.setTimeout(() => setGuideLinkCopied(false), 2500);
    } catch {
      // 클립보드 권한이 막힌 경우 사용자가 직접 복사할 수 있도록 주소창 안내만 유지
    }
  };

  return (
    <main className="print-sheet mx-auto min-h-dvh max-w-md bg-slate-950 px-5 pb-16 pt-6 text-slate-100">
      {/* AI 기본법(2026-01-22 시행) 고지 — 결과 화면 상단 필수 노출 */}
      <p className="print-notice mb-3 rounded-xl border border-slate-700/80 bg-slate-900 px-3 py-2 text-center text-[11px] text-slate-300">
        {t.common.aiNotice} {t.report.aiNoticeSuffix}
      </p>

      {/* 상단 처음으로 돌아가기 · PDF 저장/인쇄 버튼 (인쇄 시 숨김) */}
      <div className="print-hide mb-4 flex flex-wrap items-center justify-end gap-2">
        <Link
          href="/"
          className="print:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-600/80 bg-slate-800/80 px-4 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700/80 active:scale-[0.98]"
        >
          {t.report.backToHome}
        </Link>
        <ShareSummaryCard report={report} chart={meChart} />
        <button
          type="button"
          onClick={handlePrint}
          className="whitespace-nowrap rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.98]"
        >
          {t.report.pdfSave}
        </button>
      </div>

      {/* 모바일 일반 브라우저용 PDF 저장 한 줄 안내 (인쇄 시 숨김) */}
      {printHintVisible && (
        <div
          role="status"
          data-testid="print-mobile-hint"
          className="print-hide mb-4 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2.5 text-center text-xs font-medium text-amber-100"
        >
          {printGuideText.mobileHint}
        </div>
      )}

      {/* 인앱 브라우저용 안내 모달 (인쇄 시 숨김) */}
      {printGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="print-inapp-guide"
          className="print-hide fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-5 backdrop-blur-sm"
          onClick={() => setPrintGuideOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-slate-900 p-5 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-amber-200">{printGuideText.title}</h3>
            <p className="mt-2 text-xs leading-5 text-slate-300">{printGuideText.body}</p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={handleCopyGuideLink}
                className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
              >
                {guideLinkCopied ? printGuideText.copied : printGuideText.copy}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrintGuideOpen(false);
                  window.print();
                }}
                className="w-full rounded-xl border border-slate-600/80 bg-slate-800/80 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700/80"
              >
                {printGuideText.tryPrint}
              </button>
              <button
                type="button"
                onClick={() => setPrintGuideOpen(false)}
                className="w-full rounded-xl py-2 text-xs text-slate-400 transition hover:text-slate-200"
              >
                {printGuideText.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 서머타임 해당 출생자: 리포트 상단 강조 배지 */}
      {(meDstPeriod || partnerDstPeriod) && (
        <div className="print-dst print-keep mb-4 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-amber-400/10 to-transparent px-4 py-3.5">
          {meDstPeriod && (
            <>
              <p className="print-dst-title text-sm font-bold leading-5 text-amber-200">
                {t.report.dstBadgeTitle}
              </p>
              <p className="print-dst-body mt-1 text-[11px] leading-5 text-amber-100/85">
                {t.report.dstBadgeBody}{" "}
                <span className="print-dst-date font-semibold text-amber-200/90">
                  {formatDstPeriodShort(meDstPeriod, locale)}
                </span>
              </p>
            </>
          )}
          {partnerDstPeriod && (
            <p
              className={`print-dst-partner text-xs font-semibold leading-5 text-amber-200 ${
                meDstPeriod ? "mt-2 border-t border-amber-400/20 pt-2" : ""
              }`}
            >
              {t.report.dstPartnerPrefix}
              {t.report.dstBadgeTitle} · {formatDstPeriodShort(partnerDstPeriod, locale)}
            </p>
          )}
        </div>
      )}

      <header className="mb-6 rounded-3xl border border-amber-500/30 bg-slate-900 p-6">
        <span className="print-chip-product inline-block rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
          {productTitle}
        </span>
        <h1 className="print-headline mt-3 text-xl font-bold leading-snug text-white">
          {report.summaryHeadline}
        </h1>
        <div className="mt-4 flex flex-wrap gap-2">
          {report.keywords.map((kw) => (
            <span
              key={kw}
              className="print-chip-hash rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-amber-200"
            >
              #{kw}
            </span>
          ))}
        </div>
        <p className="print-chip-stat mt-4 inline-block rounded-lg bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-400">
          {format(t.report.statsLine, {
            chars: formatCharCount(totalChars, locale),
            minutes: readingMinutes,
          })}
        </p>
        {/* 사주 계산 기준 한 줄 신뢰 표시 (모든 출생자 공통) — 원국 카드가 있으면 카드 하단에 같은 문구가 있어 중복을 피한다 */}
        {!meChart && (
          <p className="print-basis mt-2 flex items-start gap-1 text-[10px] leading-4 text-slate-500">
            <span aria-hidden="true" className="print-basis-check text-amber-400/70">
              ✓
            </span>
            <span>{format(t.report.basisLine, { correction: t.report.basisLineFallback })}</span>
          </p>
        )}
      </header>

      {/* 사주 원국 (만세력) 카드 — 리포트 헤더 바로 아래, 궁합 점수·12개월 흐름·PART 01 앞.
          서머타임 배지는 상단 배지와 중복되지 않게 카드 안에는 넣지 않는다. */}
      {meChart && (
        <SajuChartCard
          chart={meChart}
          title={t.home.preview.resultTitle}
          showDstBadge={false}
          className="mb-5"
        />
      )}

      {/* 궁합 상품이고 상대방 원국도 있으면 아래에 작게 */}
      {partnerChart && (
        <SajuChartCard
          chart={partnerChart}
          title={t.report.partnerChartTitle}
          showDstBadge={false}
          compact
          className="mb-5"
        />
      )}

      {/* 궁합 종합 점수 */}
      {report.compatibilityMeta && (
        <section className="print-keep mb-5 rounded-2xl border border-rose-400/25 bg-slate-900/90 p-5">
          <div className="flex items-center justify-between">
            <p className="print-rose-title text-sm font-bold text-rose-200">
              {report.compatibilityMeta.relationshipType}
            </p>
            <p className="print-score text-2xl font-black text-amber-300">
              {report.compatibilityMeta.totalScore}
              <span className="print-score-unit text-xs font-medium text-slate-400"> / 100</span>
            </p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {(
              [
                [t.report.compatCommunication, report.compatibilityMeta.chemistryScores.communication],
                [t.report.compatEmotion, report.compatibilityMeta.chemistryScores.emotion],
                [t.report.compatValues, report.compatibilityMeta.chemistryScores.values],
                [t.report.compatLongevity, report.compatibilityMeta.chemistryScores.longevity],
              ] as const
            ).map(([label, score]) => (
              <div key={label} className="print-soft-card rounded-xl bg-slate-950/70 p-2.5">
                <p className="print-label text-slate-400">{label}</p>
                <p className="print-value mt-0.5 font-bold text-white">
                  {format(t.report.scoreUnit, { score })}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2027 신년운 월별 흐름 */}
      {report.newYearMeta && (
        <section className="print-flow-card mb-5 rounded-2xl border border-amber-500/25 bg-slate-900/90 p-5">
          <div className="print-keep-next flex items-center justify-between">
            <p className="print-amber-title text-sm font-bold text-amber-200">
              {format(t.report.newYearTitle, { theme: report.newYearMeta.yearTheme })}
            </p>
            <p className="print-score text-2xl font-black text-amber-300">
              {report.newYearMeta.yearScore}
              <span className="print-score-unit text-xs font-medium text-slate-400"> / 100</span>
            </p>
          </div>
          {/* v3.5: 12개월 카드 리스트 바로 위 — 순수 SVG 미니 그래프(막대 12개 + 평균 점선) */}
          <MonthlyScoreChart monthlyFortunes={report.newYearMeta.monthlyFortunes} className="mb-4 mt-4" />
          <ul className="mt-4 space-y-2">
            {report.newYearMeta.monthlyFortunes.map((m) => (
              <li key={m.month} className="print-month rounded-xl bg-slate-950/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="print-value text-xs font-bold text-white">
                    {formatMonth(m.month, locale)}
                  </span>
                  <span className="flex items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        TAG_STYLE[m.tag] ?? TAG_STYLE.NORMAL
                      }`}
                    >
                      {t.report.tags[m.tag] ?? m.tag}
                    </span>
                    <span className="print-score text-xs font-semibold text-amber-200">
                      {format(t.report.scoreUnit, { score: m.score })}
                    </span>
                  </span>
                </div>
                <p className="print-body mt-1.5 text-[12px] leading-5 text-slate-300">{m.summary}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 재물운 3개년 흐름 */}
      {report.wealthMeta && (
        <section className="print-keep mb-5 rounded-2xl border border-emerald-400/25 bg-slate-900/90 p-5">
          <div className="flex items-center justify-between">
            <p className="print-emerald-title text-sm font-bold text-emerald-200">
              {report.wealthMeta.wealthType}
            </p>
            <p className="print-score text-2xl font-black text-amber-300">
              {report.wealthMeta.wealthScore}
              <span className="print-score-unit text-xs font-medium text-slate-400"> / 100</span>
            </p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            {report.wealthMeta.threeYearTrend.map((tr) => (
              <div key={tr.year} className="print-soft-card rounded-xl bg-slate-950/70 p-3">
                <p className="print-label text-slate-400">{format(t.report.yearLabel, { year: tr.year })}</p>
                <p className="print-score mt-1 text-lg font-bold text-amber-200">{tr.score}</p>
                <p className="print-body mt-0.5 text-[11px] text-slate-300">{tr.keyword}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-5">
        {report.sections.map((sec, idx) => {
          // 인쇄 시 문단 단위로 쪽을 넘기기 위해 빈 줄 기준으로 나눈다.
          // 첫 문단은 PART 머리말과 한 덩어리(print-part-top)로 묶어 머리말만 쪽 끝에 남지 않게 한다.
          const [firstParagraph, ...restParagraphs] = splitContentParagraphs(sec.content);
          return (
            <article
              key={sec.id}
              className="print-flow-card rounded-2xl border border-slate-800 bg-slate-900/90 p-5"
            >
              <div className="print-part-top">
                <p className="text-xs font-bold text-amber-400 print-accent">
                  PART 0{idx + 1}
                </p>
                <h2 className="print-headline mt-1 text-lg font-bold text-white">{sec.title}</h2>
                <p className="print-highlight mt-2 rounded-xl bg-amber-500/10 px-3.5 py-2.5 text-sm font-medium text-amber-200">
                  {sec.highlight}
                </p>
                {firstParagraph && (
                  <p className="print-content print-para mt-4 whitespace-pre-line text-sm leading-7 text-slate-200">
                    {firstParagraph}
                  </p>
                )}
              </div>
              {restParagraphs.length > 0 && (
                <div className="print-content print-para-group mt-7 space-y-7 text-sm leading-7 text-slate-200">
                  {restParagraphs.map((para, pIdx) => (
                    <p key={pIdx} className="print-para whitespace-pre-line">
                      {para}
                    </p>
                  ))}
                </div>
              )}
              <div className="print-tip mt-4 border-t border-slate-800 pt-3 text-xs text-emerald-300">
                <span className="font-bold">{t.report.actionTipLabel}</span> {sec.actionTip}
              </div>
            </article>
          );
        })}
      </section>

      {/* 개운 가이드 */}
      <section className="print-keep mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <h3 className="print-amber-title text-base font-bold text-amber-300">{t.report.luckyHeading}</h3>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div className="print-soft-card rounded-xl bg-slate-800/70 p-3">
            <dt className="print-label text-xs text-slate-400">{t.report.luckyColor}</dt>
            <dd className="print-value mt-1 font-semibold">{report.luckyGuide.color}</dd>
          </div>
          <div className="print-soft-card rounded-xl bg-slate-800/70 p-3">
            <dt className="print-label text-xs text-slate-400">{t.report.luckyDirection}</dt>
            <dd className="print-value mt-1 font-semibold">{report.luckyGuide.direction}</dd>
          </div>
          <div className="print-soft-card rounded-xl bg-slate-800/70 p-3">
            <dt className="print-label text-xs text-slate-400">{t.report.luckyNumber}</dt>
            <dd className="print-value mt-1 font-semibold">{report.luckyGuide.number}</dd>
          </div>
          <div className="print-soft-card rounded-xl bg-slate-800/70 p-3">
            <dt className="print-label text-xs text-slate-400">{t.report.luckyHabit}</dt>
            <dd className="print-value mt-1 font-semibold">{report.luckyGuide.habit}</dd>
          </div>
        </dl>
      </section>

      {/* v3.5: 하단 「다른 사람 사주도 궁금하신가요?」 추가 보기 CTA (인쇄/PDF에서는 숨김) */}
      <section
        className="print-hide mt-6 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 via-slate-900 to-slate-900 p-5"
        data-testid="report-next-step-cta"
      >
        <p className="print-amber-title text-sm font-bold text-amber-200">{t.report.nextStep.title}</p>
        <p className="print-body mt-1.5 text-xs leading-5 text-slate-300">{t.report.nextStep.body}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link
            href="/products"
            data-testid="cta-compat"
            className="rounded-xl bg-amber-500 px-3 py-3 text-center text-xs font-bold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
          >
            {t.report.nextStep.compat}
          </Link>
          <Link
            href="/preview"
            data-testid="cta-family"
            className="rounded-xl border border-amber-400/40 bg-slate-800/80 px-3 py-3 text-center text-xs font-bold text-amber-200 transition hover:bg-slate-700/80 active:scale-[0.98]"
          >
            {t.report.nextStep.family}
          </Link>
        </div>
      </section>

      {/* 하단 처음으로 돌아가기 · PDF 저장/인쇄 버튼 (인쇄 시 숨김) */}
      <div className="print-hide mt-6 flex flex-col gap-2">
        <Link
          href="/"
          className="print:hidden block w-full rounded-xl border border-slate-600/80 bg-slate-800/80 py-3.5 text-center text-sm font-bold text-slate-200 transition hover:bg-slate-700/80 active:scale-[0.98]"
        >
          {t.report.backToHome}
        </Link>
        <button
          type="button"
          onClick={handlePrint}
          className="w-full rounded-xl border border-amber-400/40 bg-amber-500/15 py-3.5 text-sm font-bold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.98]"
        >
          {t.report.pdfSave}
        </button>
      </div>

      {/* 주문번호 · 다시보기 링크 · 마무리 인사 */}
      <footer className="mt-6 space-y-4 rounded-2xl bg-slate-900/70 p-5 text-center">
        <p className="print-body text-sm leading-6 text-slate-300">{report.closingMessage}</p>

        {data.paymentId && (
          <div className="print-order-box rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <p className="print-label text-[11px] text-slate-400">{t.report.orderNoLabel}</p>
            <p className="print-order-id mt-1 break-all font-mono text-xs text-amber-200">{data.paymentId}</p>
            <button
              type="button"
              onClick={() => handleCopy("order")}
              className="print-hide mt-2 rounded-lg bg-slate-800 px-3 py-1.5 text-[11px] font-semibold text-amber-200"
            >
              {copied === "order" ? t.report.copiedOrder : t.report.copyOrder}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => handleCopy("link")}
          className="print-hide w-full rounded-xl bg-slate-800 py-3.5 text-sm font-bold text-amber-300"
        >
          {copied === "link" ? t.report.copiedLink : t.report.copyLink}
        </button>

        <p className="print-footnote text-[11px] leading-5 text-slate-500">
          {t.report.footerNote}
          <br />
          {t.common.aiNotice} {t.report.footerDisclaimer}
        </p>
      </footer>
    </main>
  );
}
