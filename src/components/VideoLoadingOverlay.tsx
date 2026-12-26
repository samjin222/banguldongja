"use client";

import { useEffect, useRef, useState } from "react";

interface VideoLoadingOverlayProps {
  durationSec?: number; // 기본 10초
  isReportReady: boolean; // 서버 리포트 생성 완료 여부
  onComplete: () => void; // 10초 경과 AND 서버 완료 시 호출
}

const LOADING_MESSAGES = [
  "방울 소리에 맞춰 사주 원국의 기운을 열고 있어요...",
  "절기 경계와 오행의 균형을 꼼꼼히 살피고 있어요...",
  "대운과 2027 정미년의 흐름을 교차 분석하는 중이에요...",
  "곧 당신만의 맞춤 풀이가 완성돼요. 잠시만 기다려 주세요!",
];

const VIDEO_URL = process.env.NEXT_PUBLIC_LOADING_VIDEO_URL;
const POSTER_URL = process.env.NEXT_PUBLIC_LOADING_POSTER_URL;

export default function VideoLoadingOverlay({
  durationSec = 10,
  isReportReady,
  onComplete,
}: VideoLoadingOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const totalMs = durationSec * 1000;
  const isTimerDone = elapsedMs >= totalMs;
  const hasVideo = Boolean(VIDEO_URL);

  // 1. 10초 타이머 진행 (100ms 단위 부드러운 게이지 업데이트)
  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const diff = Date.now() - startedAt;
      setElapsedMs(Math.min(diff, totalMs));
      if (diff >= totalMs) {
        window.clearInterval(timer);
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [totalMs]);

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

  const progressPct = Math.min(100, Math.round((elapsedMs / totalMs) * 100));
  const msgIdx = Math.min(
    LOADING_MESSAGES.length - 1,
    Math.floor((elapsedMs / totalMs) * LOADING_MESSAGES.length)
  );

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
    <div className="fixed inset-0 z-50 mx-auto flex max-w-md flex-col bg-slate-950 text-white">
      {/* 9:16 세로형 방울동자 동영상 영역 */}
      <div className="relative flex-1 overflow-hidden">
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
            className="h-full w-full object-cover"
          />
        ) : (
          /* 영상이 아직 없을 때: 네이비·골드 배경 + 흔들리는 방울 애니메이션 */
          <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_30%,rgba(232,193,104,0.28),transparent_58%)]">
            <div className="animate-bell flex h-28 w-28 items-center justify-center rounded-[2rem] border border-amber-300/60 bg-amber-400/10 font-serif-ko text-6xl font-black text-amber-200 shadow-[0_0_60px_rgba(232,193,104,0.35)]">
              命
            </div>
            <p className="mt-6 text-xs tracking-[0.3em] text-amber-200/70">BANGUL DONGJA</p>
          </div>
        )}

        {/* 상단 그라데이션 & 소리 켜기/끄기 버튼 */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent p-4">
          <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-amber-300 backdrop-blur">
            방울동자 정밀 풀이 중
          </span>
          {hasVideo && (
            <button
              type="button"
              onClick={toggleSound}
              className="rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white backdrop-blur"
            >
              {isMuted ? "🔇 소리 켜기" : "🔊 소리 끄기"}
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
              ▶ 방울동자 영상 재생하기
            </span>
          </button>
        )}

        {/* 하단 분석 문구 & 진행률 바 */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/90 to-transparent px-6 pb-8 pt-16">
          <p className="mb-3 text-center text-sm font-medium text-amber-100">
            {isTimerDone && !isReportReady
              ? "마지막 문장을 정성껏 정리하고 있어요. 곧 열립니다..."
              : LOADING_MESSAGES[msgIdx]}
          </p>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <p className="mt-2 text-center text-xs text-slate-400">
            {progressPct}% 완료
          </p>
        </div>
      </div>
    </div>
  );
}
