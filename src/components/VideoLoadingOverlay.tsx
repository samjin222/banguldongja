"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";

interface VideoLoadingOverlayProps {
  durationSec?: number; // 기본 10초
  isReportReady: boolean; // 서버 리포트 생성 완료 여부
  onComplete: () => void; // 10초 경과 AND 서버 완료 시 호출
}

// 환경변수가 있으면 우선 사용하고, 없으면 사이트에 포함된 기본 파일을 쓴다.
const VIDEO_URL =
  process.env.NEXT_PUBLIC_LOADING_VIDEO_URL || "/videos/bangul-loading.mp4";
const POSTER_URL =
  process.env.NEXT_PUBLIC_LOADING_POSTER_URL || "/images/bangul-loading-poster.png";

export default function VideoLoadingOverlay({
  durationSec = 10,
  isReportReady,
  onComplete,
}: VideoLoadingOverlayProps) {
  const { t, format } = useI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const totalMs = durationSec * 1000;
  const isTimerDone = elapsedMs >= totalMs;
  const hasVideo = Boolean(VIDEO_URL) && !videoFailed;

  // 1. 10초 연출 이후에도 리포트가 생성 중이면 타이머를 멈추지 않고 경과 시간을 계속 잰다.
  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 100);

    return () => window.clearInterval(timer);
  }, []);

  // 2. Safari 저전력 모드 등으로 자동재생이 막혔을 때 폴백 버튼 노출
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    const playPromise = v.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => setAutoplayBlocked(true));
    }
  }, [hasVideo]);

  // 3. 핵심 게이트: 10초 연출 완료 AND 서버 AI 리포트 생성 완료 시에만 화면 전환
  useEffect(() => {
    if (isTimerDone && isReportReady) {
      onComplete();
    }
  }, [isTimerDone, isReportReady, onComplete]);

  // 완료 전에는 절대 100%로 멈추지 않고, 0~75%(10초) -> 이후 99%까지 부드럽게 점근한다.
  const progressPct = isTimerDone && isReportReady
    ? 100
    : elapsedMs < totalMs
      ? Math.round((elapsedMs / totalMs) * 75)
      : Math.min(
          99,
          Math.round(75 + 24 * (1 - Math.exp(-(elapsedMs - totalMs) / 18_000)))
        );
  const messages = t.loading.messages;
  const elapsedSec = Math.floor(elapsedMs / 1000);
  // 3.5초마다 문구를 끝없이 부드럽게 순환한다.
  const msgIdx = Math.floor(elapsedMs / 3_500) % messages.length;
  const isWaitingExtra = isTimerDone && !isReportReady;

  const toggleSound = () => {
    if (!videoRef.current) return;
    const nextMuted = !isMuted;
    videoRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      videoRef.current.play().catch(() => {});
    }
  };

  const handleManualPlay = () => {
    if (!videoRef.current) return;
    videoRef.current
      .play()
      .then(() => setAutoplayBlocked(false))
      .catch(() => {});
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white">
      {/* 방울동자 동영상 영역 (16:9 와이드 영상이 잘리지 않도록 중앙 배치 + 은은한 배경) */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-slate-950">
        {POSTER_URL && (
          <img
            src={POSTER_URL}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl"
          />
        )}
        {hasVideo ? (
          <video
            ref={videoRef}
            src={VIDEO_URL}
            poster={POSTER_URL || undefined}
            playsInline
            autoPlay
            muted={isMuted}
            loop
            preload="auto"
            aria-label={t.loading.videoAria}
            onError={() => setVideoFailed(true)}
            className="relative max-h-[75vh] w-full max-w-3xl object-contain shadow-[0_0_60px_rgba(232,193,104,0.2)] sm:rounded-2xl"
          />
        ) : (
          /* 영상 파일을 불러오지 못했을 때: 포스터 이미지 + 흔들리는 방울 폴백 */
          <div className="relative flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_30%,rgba(232,193,104,0.28),transparent_58%)]">
            {POSTER_URL && (
              <img
                src={POSTER_URL}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-70"
              />
            )}
            <div className="animate-bell relative flex h-28 w-28 items-center justify-center rounded-[2rem] border border-amber-300/60 bg-amber-400/10 font-serif-ko text-6xl font-black text-amber-200 shadow-[0_0_60px_rgba(232,193,104,0.35)]">
              命
            </div>
            <p className="relative mt-6 text-xs tracking-[0.3em] text-amber-200/80">
              {t.loading.brand}
            </p>
          </div>
        )}

        {/* 상단 그라데이션 & 소리 켜기/끄기 버튼 */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent p-4">
          <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-amber-300 backdrop-blur">
            {t.loading.topChip}
          </span>
          {hasVideo && (
            <button
              type="button"
              onClick={toggleSound}
              className="rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white backdrop-blur"
            >
              {isMuted ? t.loading.soundOn : t.loading.soundOff}
            </button>
          )}
        </div>

        {/* 아이폰 저전력 모드 자동재생 차단 시 수동 재생 오버레이 */}
        {hasVideo && autoplayBlocked && (
          <button
            type="button"
            onClick={handleManualPlay}
            className="absolute inset-0 flex items-center justify-center bg-black/40"
          >
            <span className="rounded-full bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg">
              {t.loading.playButton}
            </span>
          </button>
        )}

        {/* 하단 분석 문구 & 진행률 바 */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/90 to-transparent px-6 pb-8 pt-16">
          <div className="mb-3 flex items-center justify-center gap-2.5">
            {!isReportReady && (
              <span
                aria-hidden="true"
                className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-amber-300/30 border-t-amber-300"
              />
            )}
            <p className="text-center text-sm font-medium text-amber-100">
              {messages[msgIdx]}
            </p>
          </div>

          <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-200 to-orange-500 transition-all duration-300 ${
                isWaitingExtra ? "animate-pulse" : ""
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <p className="mt-2 text-center text-xs text-slate-400">
            {isWaitingExtra
              ? `${format(t.loading.progress, { pct: progressPct })} · ${format(t.loading.elapsedHint, { sec: elapsedSec })}`
              : format(t.loading.progress, { pct: progressPct })}
          </p>
          {isWaitingExtra && (
            <p className="mt-1 text-center text-[11px] text-amber-200/70">
              {t.loading.waitNote}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
