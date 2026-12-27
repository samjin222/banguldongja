"use client";

// src/components/ShareSummaryCard.tsx
// v3.5 「단톡방 공유용 한 장 요약 카드」 — 버튼을 누르면 모달이 열리고,
// 순수 HTML Canvas(외부 패키지 0개)로 1080×1080 PNG 를 클라이언트에서 바로 만든다.
// - 이미지 저장(PNG 다운로드) · 링크 복사(사이트 링크 — 비공개 리포트 링크가 아님) ·
//   Web Share API 를 지원하는 기기에서는 바로 공유 버튼까지.
// - 카드에는 이름·생년월일시·주문번호를 절대 넣지 않는다(shareCard.ts 의 허용 필드만 그림).
import { useCallback, useEffect, useRef, useState } from "react";
import type { GeneratedReport } from "@/lib/ai/schemas";
import type { SajuChartData } from "@/lib/saju/chart";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatMonth } from "@/lib/i18n/saju-terms";
import {
  SHARE_CARD_SIZE,
  buildShareCardModel,
  drawShareCard,
} from "@/lib/report/shareCard";

export interface ShareSummaryCardProps {
  report: GeneratedReport;
  /** 본인 사주 원국 (일주 간지 추출용). 없으면 일주 영역을 빼고 그린다 */
  chart: SajuChartData | null;
  /** 트리거 버튼에 추가할 클래스 */
  className?: string;
}

const SHARE_FILE_NAME = "banguldongja-share-card.png";

export default function ShareSummaryCard({ report, chart, className = "" }: ShareSummaryCardProps) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [nativeShareAvailable, setNativeShareAvailable] = useState(false);
  const blobRef = useRef<Blob | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Web Share API 지원 여부는 마운트 후에만 확인(하이드레이션 불일치 방지)
  useEffect(() => {
    setNativeShareAvailable(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
  }, []);

  // 미리보기 blob URL 정리
  useEffect(() => {
    return () => {
      if (imageUrl && imageUrl.startsWith("blob:")) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const closeModal = useCallback(() => {
    setOpen(false);
    setToast(null);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeModal]);

  const handleOpen = useCallback(async () => {
    setOpen(true);
    setToast(null);
    setImageUrl(null);
    setGenerating(true);
    try {
      // 웹폰트가 준비된 뒤 캔버스에 그린다(없으면 즉시 통과)
      if (typeof document !== "undefined" && "fonts" in document) {
        await document.fonts.ready;
      }
    } catch {
      // 폰트 API 미지원 환경은 그대로 진행
    }

    const canvas = document.createElement("canvas");
    canvas.width = SHARE_CARD_SIZE;
    canvas.height = SHARE_CARD_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setGenerating(false);
      return;
    }

    const model = buildShareCardModel({
      report,
      chart,
      locale,
      labels: {
        brand: t.report.shareCard.brand,
        tagline: t.report.shareCard.tagline,
        watermark: t.report.shareCard.watermark,
        dayPillar: t.report.shareCard.dayPillar,
        scoreNewYear: t.report.shareCard.scoreNewYear,
        scoreCompatibility: t.report.shareCard.scoreCompatibility,
        scoreWealth: t.report.shareCard.scoreWealth,
        bestMonth: t.report.tags.BEST,
        cautionMonth: t.report.tags.CAUTION,
      },
      monthLabel: (month) => formatMonth(month, locale),
    });
    drawShareCard(ctx, model);

    const blob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((b) => resolve(b), "image/png");
      } catch {
        resolve(null);
      }
    });
    if (blob) {
      blobRef.current = blob;
      setImageUrl(URL.createObjectURL(blob));
    } else {
      blobRef.current = null;
      setImageUrl(canvas.toDataURL("image/png"));
    }
    setGenerating(false);
  }, [report, chart, locale, t]);

  const handleSaveImage = useCallback(() => {
    if (!imageUrl) return;
    const a = document.createElement("a");
    a.href = imageUrl;
    a.download = SHARE_FILE_NAME;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, [imageUrl]);

  const handleCopyLink = useCallback(async () => {
    // 공유 카드의 "링크 복사"는 누구나 열 수 있는 사이트 주소를 복사한다.
    // 비공개 리포트 링크(/report/토큰)는 주문번호·사주 정보가 들어 있어 절대 복사하지 않는다.
    const link = `${window.location.origin}/`;
    try {
      await navigator.clipboard.writeText(link);
      showToast(t.report.shareCard.copied);
    } catch {
      window.prompt(t.report.copyPrompt, link);
    }
  }, [showToast, t]);

  const handleNativeShare = useCallback(async () => {
    const blob = blobRef.current;
    const shareTitle = t.report.shareCard.title;
    const shareText = `${t.report.shareCard.watermark} ${window.location.origin}/`;
    try {
      if (blob) {
        const file = new File([blob], SHARE_FILE_NAME, { type: "image/png" });
        const withFile: ShareData = { files: [file], title: shareTitle, text: shareText };
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share(withFile);
          return;
        }
      }
      await navigator.share({ title: shareTitle, text: shareText });
    } catch (err) {
      // 사용자가 공유 시트를 닫은 경우는 안내를 띄우지 않는다
      if (err instanceof DOMException && err.name === "AbortError") return;
      showToast(t.report.shareCard.nativeFallback);
    }
  }, [showToast, t]);

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        data-testid="share-card-open"
        className={`whitespace-nowrap rounded-xl border border-rose-300/40 bg-rose-400/10 px-4 py-2 text-xs font-bold text-rose-100 transition hover:bg-rose-400/20 active:scale-[0.98] print:hidden ${className}`}
      >
        {t.report.shareCard.button}
      </button>

      {open && (
        <div
          className="print-hide fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={t.report.shareCard.title}
          data-testid="share-card-modal"
          onClick={closeModal}
        >
          <div
            className="max-h-[92dvh] w-full max-w-sm overflow-y-auto rounded-3xl border border-amber-500/30 bg-slate-900 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-amber-200">{t.report.shareCard.title}</p>
              <button
                type="button"
                onClick={closeModal}
                aria-label={t.report.shareCard.close}
                data-testid="share-card-close"
                className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-300"
              >
                ✕ {t.report.shareCard.close}
              </button>
            </div>

            {imageUrl ? (
              <img
                src={imageUrl}
                alt={t.report.shareCard.imageAlt}
                width={SHARE_CARD_SIZE}
                height={SHARE_CARD_SIZE}
                data-testid="share-card-image"
                className="block aspect-square w-full rounded-2xl border border-slate-700 bg-slate-950"
              />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-xs text-slate-400">
                {generating ? t.report.loading : ""}
              </div>
            )}

            <p className="mt-3 text-[11px] leading-4 text-slate-400">{t.report.shareCard.hint}</p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSaveImage}
                disabled={!imageUrl}
                data-testid="share-card-save"
                className="rounded-xl bg-amber-500 py-3 text-sm font-bold text-slate-950 transition active:scale-[0.98] disabled:opacity-50"
              >
                {t.report.shareCard.saveImage}
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                disabled={!imageUrl}
                data-testid="share-card-copy"
                className="rounded-xl bg-slate-800 py-3 text-sm font-bold text-amber-200 transition hover:bg-slate-700 active:scale-[0.98] disabled:opacity-50"
              >
                {t.report.shareCard.copyLink}
              </button>
            </div>

            {nativeShareAvailable && (
              <button
                type="button"
                onClick={handleNativeShare}
                disabled={!imageUrl}
                data-testid="share-card-native"
                className="mt-2 w-full rounded-xl border border-amber-400/40 bg-amber-500/15 py-3 text-sm font-bold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.98] disabled:opacity-50"
              >
                {t.report.shareCard.native}
              </button>
            )}

            <div aria-live="polite" className="min-h-[8px]">
              {toast && (
                <p
                  role="status"
                  data-testid="share-card-toast"
                  className="mt-3 rounded-xl bg-emerald-500/15 px-3 py-2 text-center text-xs font-semibold text-emerald-300"
                >
                  {toast}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
