"use client";

// v3.6 /preview — 무료 사주 페이지
// 생년월일 입력(BirthInputForm) → 10초 로딩 연출 → 사주 원국 카드 + 4개 카드 무료 풀이 + 유료 잠금 티저
// 입력한 생년월일은 localStorage 에 저장해 /products 결제 화면에서 그대로 불러올 수 있게 한다.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BirthInputForm from "@/components/BirthInputForm";
import VideoLoadingOverlay from "@/components/VideoLoadingOverlay";
import SajuChartCard from "@/components/SajuChartCard";
import PreviewReading from "@/components/PreviewReading";
import PaidTeaserCard from "@/components/PaidTeaserCard";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/messages";
import type { FiveElement, Pillar, SajuInput } from "@/lib/saju/manseryeok";
import {
  clearSajuInput,
  loadSajuInput,
  saveSajuInput,
  toPersonFormDraft,
} from "@/lib/client/sajuStorage";
import { describeSajuInput } from "@/lib/client/describeSajuInput";

interface PreviewResponse {
  engineVersion: string;
  pillars: {
    year: Pillar;
    month: Pillar;
    day: Pillar;
    hour: Pillar | null;
  };
  fiveElements: Record<FiveElement, number>;
  targetYearFortune: {
    year: number;
    ganji: string;
    stemTenGod: string;
    branchTenGod: string;
  };
  boundary: { yearBoundaryUncertain: boolean; monthBoundaryUncertain: boolean };
  warnings: string[];
  /** 서머타임 자동 보정 메타 */
  dstApplied?: boolean;
  dstOffsetMinutes?: number;
  dstPeriodLabel?: string | null;
  dstPeriod?: { year: number; startDate: string; endDate: string } | null;
  dstInPeriod?: boolean;
  dstBoundary?: boolean;
  /** v3.10 출생지별 진태양시 보정 메타 */
  solarCorrectionMinutes?: number;
  birthRegion?: string | null;
  /** v3.6 구조화 풀이(성격·2027 흐름·강점/함정·실천 팁) 또는 구형(dayMasterTitle/summary/teaserHook) */
  preview: unknown;
  previewSource?: "AI" | "RULE";
}

function scrollToId(id: string) {
  window.setTimeout(() => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 30);
}

export default function PreviewClient() {
  const { locale, t, format } = useI18n();
  const lastPreviewLocaleRef = useRef<Locale>(locale);

  const [hydrated, setHydrated] = useState(false);
  const [storedInput, setStoredInput] = useState<SajuInput | null>(null);

  const [previewInput, setPreviewInput] = useState<SajuInput | null>(null);
  const [previewResult, setPreviewResult] = useState<PreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [showPreviewVideo, setShowPreviewVideo] = useState(false);
  const [previewApiReady, setPreviewApiReady] = useState(false);
  const pendingPreviewResultRef = useRef<PreviewResponse | null>(null);
  const pendingPreviewErrorRef = useRef<string | null>(null);

  // 저장된 생년월일 불러오기(마운트 후) — 서버 렌더와 하이드레이션 불일치를 피한다.
  useEffect(() => {
    setStoredInput(loadSajuInput());
    setHydrated(true);
  }, []);

  const requestPreview = useCallback(
    async (
      input: SajuInput,
      targetLocale: Locale,
      messages: Messages,
      shouldScroll = true,
      withVideo = false
    ) => {
      setPreviewLoading(true);
      setPreviewError(null);
      // 요청을 시작한 시점의 언어를 먼저 기록한다 — 응답을 기다리는 동안 previewInput 상태가 바뀌어
      // 언어 재조회 effect 가 같은 요청을 중복으로 보내는 것(로딩 영상 중 결과 조기 노출)을 막는다.
      lastPreviewLocaleRef.current = targetLocale;
      if (withVideo) {
        pendingPreviewResultRef.current = null;
        pendingPreviewErrorRef.current = null;
        setPreviewApiReady(false);
        setShowPreviewVideo(true);
      }
      try {
        const res = await fetch("/api/saju/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...input, locale: targetLocale }),
        });
        const data = await res.json();
        if (!res.ok) {
          const msg =
            targetLocale === "ko" && data.error ? data.error : messages.home.preview.errorFetch;
          if (withVideo) {
            pendingPreviewErrorRef.current = msg;
          } else {
            setPreviewError(msg);
          }
          return;
        }
        const parsed = data as PreviewResponse;
        lastPreviewLocaleRef.current = targetLocale;
        if (withVideo) {
          pendingPreviewResultRef.current = parsed;
        } else {
          setPreviewResult(parsed);
          if (shouldScroll) scrollToId("preview-result");
        }
      } catch {
        if (withVideo) {
          pendingPreviewErrorRef.current = messages.home.preview.errorNetwork;
        } else {
          setPreviewError(messages.home.preview.errorNetwork);
        }
      } finally {
        setPreviewLoading(false);
        if (withVideo) {
          setPreviewApiReady(true);
        }
      }
    },
    []
  );

  const handlePreviewVideoComplete = useCallback(() => {
    setShowPreviewVideo(false);
    if (pendingPreviewErrorRef.current) {
      setPreviewError(pendingPreviewErrorRef.current);
      pendingPreviewErrorRef.current = null;
      return;
    }
    if (pendingPreviewResultRef.current) {
      setPreviewResult(pendingPreviewResultRef.current);
      pendingPreviewResultRef.current = null;
      scrollToId("preview-result");
    }
  }, []);

  const handlePreviewSubmit = useCallback(
    async (payload: SajuInput | { me: SajuInput; partner: SajuInput }) => {
      const input: SajuInput = "me" in payload ? payload.me : payload;
      setPreviewInput(input);
      saveSajuInput(input);
      setStoredInput(input);
      setPreviewResult(null);
      await requestPreview(input, locale, t, true, true);
    },
    [locale, t, requestPreview]
  );

  const handleUseSaved = useCallback(async () => {
    if (!storedInput) return;
    setPreviewInput(storedInput);
    setPreviewResult(null);
    await requestPreview(storedInput, locale, t, true, true);
  }, [storedInput, locale, t, requestPreview]);

  const handleClearSaved = useCallback(() => {
    clearSajuInput();
    setStoredInput(null);
  }, []);

  // 언어를 바꾸면 이미 보고 있던 무료 풀이도 새 언어로 다시 불러온다(화면 스크롤은 유지).
  // 단, 로딩 영상이 떠 있는 동안에는 결과가 먼저 노출되지 않도록 기다린다.
  useEffect(() => {
    if (!previewInput || previewLoading || showPreviewVideo) return;
    if (lastPreviewLocaleRef.current === locale) return;
    lastPreviewLocaleRef.current = locale;
    void requestPreview(previewInput, locale, t, false);
  }, [locale, previewInput, previewLoading, showPreviewVideo, requestPreview, t]);

  const initialMe = useMemo(
    () => (storedInput ? toPersonFormDraft(storedInput) : undefined),
    [storedInput]
  );

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-12 pt-7">
      {showPreviewVideo && (
        <VideoLoadingOverlay
          durationSec={10}
          isReportReady={previewApiReady}
          onComplete={handlePreviewVideoComplete}
        />
      )}

      {/* ─────────────── 페이지 머리말 ─────────────── */}
      <div className="text-center">
        <span className="inline-block rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
          {t.home.preview.pageBadge}
        </span>
        <h1 className="mt-3 font-serif-ko text-2xl font-black leading-snug tracking-tight text-white sm:text-[32px]">
          {t.home.preview.pageHeading}
        </h1>
        <p className="mx-auto mt-2.5 max-w-lg text-xs leading-6 text-slate-400 sm:text-sm">
          {t.home.preview.pageDesc}
        </p>
      </div>

      {/* ─────────────── 저장된 사주 정보 안내 ─────────────── */}
      {hydrated && storedInput && !previewLoading && !previewResult && (
        <div
          data-testid="saved-input-banner"
          className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-amber-200">{t.home.preview.savedHint}</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-400">
              {describeSajuInput(storedInput, t)}
              <br />
              {t.home.preview.savedForProducts}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={handleUseSaved}
              data-testid="saved-input-load"
              className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition active:scale-[0.98]"
            >
              {t.home.preview.savedLoad}
            </button>
            <button
              type="button"
              onClick={handleClearSaved}
              data-testid="saved-input-clear"
              className="rounded-xl bg-slate-800 px-3 py-2 text-xs text-slate-300"
            >
              {t.home.preview.savedClear}
            </button>
          </div>
        </div>
      )}

      {/* ─────────────── 생년월일 입력 ─────────────── */}
      <section className="mt-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          {previewLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
              <p className="text-sm text-slate-300">{t.home.preview.loading}</p>
            </div>
          ) : hydrated ? (
            <BirthInputForm
              isCompatibility={false}
              onSubmit={handlePreviewSubmit}
              submitLabel={t.home.preview.submit}
              initialMe={initialMe}
            />
          ) : (
            <div className="h-64 animate-pulse rounded-xl bg-slate-800/40" aria-hidden="true" />
          )}

          {previewError && (
            <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-center text-xs font-medium text-rose-300">
              {previewError}
            </p>
          )}
        </div>
      </section>

      {/* ─────────────── 무료 사주 결과 ─────────────── */}
      {previewResult && (
        <div id="preview-result" className="mt-5 scroll-mt-24 space-y-4">
          <SajuChartCard chart={previewResult} title={t.home.preview.resultTitle} />

          <section
            data-testid="free-reading"
            className="rounded-2xl border border-amber-500/30 bg-slate-900 p-4 sm:p-5"
          >
            <p className="text-[11px] font-semibold text-amber-300">
              {format(t.home.preview.freeBadge, {
                source:
                  previewResult.previewSource === "AI"
                    ? t.home.preview.sourceAi
                    : t.home.preview.sourceRule,
              })}
            </p>
            <p className="mt-0.5 font-serif-ko text-sm font-bold text-slate-300">
              {t.home.preview.readingHeading}
            </p>

            <div className="mt-3">
              <PreviewReading preview={previewResult.preview} />
            </div>

            <p className="mt-4 text-[11px] leading-5 text-slate-400">
              {format(t.home.preview.guidance, { aiNotice: t.common.aiNotice })}
            </p>
          </section>

          <PaidTeaserCard />
        </div>
      )}
    </main>
  );
}
