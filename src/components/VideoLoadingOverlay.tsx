"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import ChilseongBells from "@/components/ChilseongBells";
import {
  CHILSEONG_BELL_COUNT,
  FINALE_DURATION_MS,
  createDustParticles,
  getLitBellCount,
  getRitualStageStates,
  getTimeSlot,
  pickRandomBellIndex,
  selectLoadingDialogue,
  type TimeSlot,
} from "@/lib/loading/bangulLoading";
import {
  playBellArpeggio,
  playBellChime,
  unlockBellAudio,
} from "@/lib/loading/bellAudio";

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

// 탭 파동에서 흩어지는 작은 별/방울 입자 각도와 거리
const SPARKLE_ANGLES = [0, 60, 120, 180, 240, 300] as const;
const SPARKLE_DISTANCES = [30, 40, 34, 44, 32, 38] as const;

// 환영 차임(소리 켤 때) · 완료 피날레(칠성방울 7개) 아르페지오 음 순서
const WELCOME_CHIME_BELLS = [3, 4, 6] as const;
const FINALE_BELLS = [0, 1, 2, 3, 4, 5, 6] as const;

interface TapRipple {
  id: number;
  x: number;
  y: number;
}

interface BellShake {
  index: number;
  id: number;
}

type DialogueKind = "greeting" | "message" | "waiting" | "complete";

export default function VideoLoadingOverlay({
  durationSec = 10,
  isReportReady,
  onComplete,
}: VideoLoadingOverlayProps) {
  const { t, format } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [elapsedMs, setElapsedMs] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [ripples, setRipples] = useState<TapRipple[]>([]);
  const [tapCount, setTapCount] = useState(0);
  const [bellShake, setBellShake] = useState<BellShake | null>(null);
  const [timeSlot, setTimeSlot] = useState<TimeSlot | null>(null);

  // SSR/하이드레이션 불일치를 막기 위해 시드 고정으로 금빛 먼지 파티클을 만든다.
  const dustParticles = useMemo(() => createDustParticles(20), []);

  const totalMs = durationSec * 1000;
  const isTimerDone = elapsedMs >= totalMs;
  const hasVideo = Boolean(VIDEO_URL) && !videoFailed;
  const isWaitingExtra = isTimerDone && !isReportReady;
  const readyToComplete = isTimerDone && isReportReady;
  const finale = readyToComplete;

  const mutedRef = useRef(isMuted);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(false);
  const nextIdRef = useRef(1);
  const lastTappedRef = useRef(-1);
  const timersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    mutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // 기기 로컬 시각으로 새벽/아침/오후/밤 인사를 고른다(하이드레이션 뒤 한 번만).
  useEffect(() => {
    setTimeSlot(getTimeSlot(new Date()));
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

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

  // 3. 핵심 게이트: 10초 연출 완료 AND 서버 AI 리포트 생성 완료 시에만 화면 전환.
  //    전환 직전 약 320ms 동안 칠성방울 7개가 황금빛으로 공명하는 짧은 피날레를 보여준다.
  useEffect(() => {
    if (!readyToComplete || completedRef.current) return;
    completedRef.current = true;
    if (!mutedRef.current) {
      playBellArpeggio(FINALE_BELLS, { step: 0.045, volume: 0.09 });
    }
    const timer = window.setTimeout(() => {
      onCompleteRef.current();
    }, FINALE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [readyToComplete]);

  // 완료 전에는 절대 100%로 멈추지 않고, 0~75%(10초) -> 이후 99%까지 부드럽게 점근한다.
  const progressPct = readyToComplete
    ? 100
    : elapsedMs < totalMs
      ? Math.round((elapsedMs / totalMs) * 75)
      : Math.min(
          99,
          Math.round(75 + 24 * (1 - Math.exp(-(elapsedMs - totalMs) / 18_000)))
        );

  const elapsedSec = Math.floor(elapsedMs / 1000);
  const litCount = getLitBellCount(progressPct, readyToComplete);
  const ritualStates = getRitualStageStates(progressPct, readyToComplete);

  const greetingText = timeSlot
    ? t.loading.greetings[timeSlot]
    : t.loading.messages[0];
  const dialogue: { text: string; kind: DialogueKind; key: string } = finale
    ? { text: t.loading.completeLine, kind: "complete", key: "complete" }
    : selectLoadingDialogue({
        elapsedMs,
        greeting: greetingText,
        messages: t.loading.messages,
        waitingMessages: t.loading.waitingMessages,
        isWaitingExtra,
      });

  const ringBell = useCallback(
    (index: number) => {
      const bellIndex =
        ((Math.floor(index) % CHILSEONG_BELL_COUNT) + CHILSEONG_BELL_COUNT) %
        CHILSEONG_BELL_COUNT;
      lastTappedRef.current = bellIndex;
      const id = nextIdRef.current++;
      setBellShake({ index: bellIndex, id });
      setTapCount((count) => count + 1);
      if (!mutedRef.current) {
        playBellChime(bellIndex, { volume: 0.13 });
      }
      later(() => {
        setBellShake((prev) => (prev && prev.id === id ? null : prev));
      }, 680);
    },
    [later]
  );

  const handleTap = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target instanceof Element ? event.target : null;
    // 소리 켜기/끄기·수동 재생 버튼은 자체 동작만 한다.
    if (target?.closest("button")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    const rippleId = nextIdRef.current++;
    setRipples((prev) => [...prev.slice(-5), { id: rippleId, x, y }]);
    later(() => {
      setRipples((prev) => prev.filter((ripple) => ripple.id !== rippleId));
    }, 820);

    // 방울을 직접 누르면 그 방울이, 다른 곳을 누르면 랜덤 방울이 반응한다.
    const bellEl = target?.closest("[data-bell]");
    let bellIndex: number;
    if (bellEl) {
      const n = Number(bellEl.getAttribute("data-bell"));
      bellIndex =
        Number.isFinite(n) && n >= 1 && n <= CHILSEONG_BELL_COUNT ? n - 1 : 0;
    } else {
      bellIndex = pickRandomBellIndex(
        CHILSEONG_BELL_COUNT,
        Math.random,
        lastTappedRef.current
      );
    }
    ringBell(bellIndex);
  };

  const toggleSound = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    mutedRef.current = nextMuted;
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted) {
        videoRef.current.play().catch(() => {});
      }
    }
    if (!nextMuted) {
      // 소리를 켜는 순간 환영 차임 1회
      unlockBellAudio();
      playBellArpeggio(WELCOME_CHIME_BELLS, { step: 0.11, volume: 0.11 });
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
    <div
      ref={containerRef}
      data-testid="loading-overlay"
      onPointerDown={handleTap}
      className="fixed inset-0 z-50 select-none overflow-hidden bg-slate-950 text-white"
      style={{ touchAction: "manipulation" }}
    >
      {/* ── 배경: 포스터 블러 + 골드 글로우 + 금빛 먼지 파티클 ── */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {POSTER_URL && (
          <img
            src={POSTER_URL}
            alt=""
            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-2xl"
          />
        )}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(232,193,104,0.16),transparent_55%),radial-gradient(ellipse_at_50%_100%,rgba(74,63,180,0.18),transparent_60%)]" />
        {dustParticles.map((p) => (
          <span
            key={p.id}
            className="bl-dust"
            style={
              {
                left: `${p.left}%`,
                top: `${p.top}%`,
                width: `${p.size}px`,
                height: `${p.size}px`,
                "--bl-delay": `${p.delay}s`,
                "--bl-duration": `${p.duration}s`,
                "--bl-drift": `${p.drift}px`,
                "--bl-opacity": p.opacity,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* 완료 순간의 짧은 황금빛 공명 플래시 */}
      {finale && (
        <div
          aria-hidden="true"
          className="bl-finale-flash pointer-events-none absolute inset-0 z-20 bg-[radial-gradient(circle_at_50%_45%,rgba(255,236,170,0.38),transparent_62%)]"
        />
      )}

      <div className="relative z-10 flex h-full flex-col">
        {/* ── 상단: 칩 · 방울 카운터 · 소리 켜기/끄기 ── */}
        <header className="relative z-20 flex shrink-0 items-center justify-between gap-2 px-4 pb-1 pt-3 sm:px-6 sm:pt-4">
          <span className="truncate rounded-full bg-black/50 px-3 py-1 text-[11px] font-semibold text-amber-300 backdrop-blur sm:text-xs">
            {t.loading.topChip}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            {tapCount > 0 && (
              <span
                data-testid="bell-tap-count"
                className="rounded-full bg-amber-400/15 px-2.5 py-1 text-[10px] font-semibold text-amber-200 ring-1 ring-amber-300/30 backdrop-blur sm:text-[11px]"
              >
                🔔 {format(t.loading.bellTapCount, { count: tapCount })}
              </span>
            )}
            <button
              type="button"
              data-testid="sound-toggle"
              aria-pressed={!isMuted}
              onClick={toggleSound}
              className="rounded-full bg-black/60 px-3 py-1.5 text-[11px] font-medium text-white ring-1 ring-white/10 backdrop-blur transition active:scale-95 sm:text-xs"
            >
              {isMuted ? t.loading.soundOn : t.loading.soundOff}
            </button>
          </div>
        </header>

        {/* ── 중앙 무대: 영상 → 칠성방울 → 말풍선 → 4단계 도장 ── */}
        <main className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-1 sm:px-6">
          <div className="m-auto flex w-full flex-col items-center gap-2 sm:gap-2.5">
            {/* 방울동자 영상 (16:9 유지 + 흐림 배경) */}
            <div
              data-testid="loading-video-frame"
              className="relative aspect-video w-full shrink-0 overflow-hidden rounded-2xl border border-amber-300/15 bg-slate-950 shadow-[0_0_60px_rgba(232,193,104,0.18)]"
              style={{ maxWidth: "min(48rem, calc(42vh * 16 / 9))" }}
            >
              {POSTER_URL && (
                <img
                  src={POSTER_URL}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 blur-lg"
                />
              )}
              {hasVideo ? (
                <video
                  ref={videoRef}
                  data-testid="loading-video"
                  src={VIDEO_URL}
                  poster={POSTER_URL || undefined}
                  playsInline
                  autoPlay
                  muted={isMuted}
                  loop
                  preload="auto"
                  aria-label={t.loading.videoAria}
                  onError={() => setVideoFailed(true)}
                  className="absolute inset-0 h-full w-full object-contain"
                />
              ) : POSTER_URL ? (
                /* 영상 파일을 불러오지 못했을 때: 포스터를 온전히 보여주고 작은 방울 배지로 분위기 유지 */
                <div className="relative h-full w-full">
                  <img
                    src={POSTER_URL}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-slate-950/25" />
                  <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 backdrop-blur sm:bottom-3 sm:left-3">
                    <span className="animate-bell inline-flex h-5 w-5 items-center justify-center rounded-full border border-amber-300/60 bg-amber-400/15 font-serif-ko text-[11px] font-black text-amber-200">
                      命
                    </span>
                    <span className="text-[9px] tracking-[0.22em] text-amber-200/85 sm:text-[10px]">
                      {t.loading.brand}
                    </span>
                  </div>
                </div>
              ) : (
                /* 포스터도 없을 때: 골드 글로우 위 흔들리는 방울 폴백 */
                <div className="relative flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_30%,rgba(232,193,104,0.28),transparent_58%)]">
                  <div className="animate-bell relative flex h-16 w-16 items-center justify-center rounded-[1.25rem] border border-amber-300/60 bg-amber-400/10 font-serif-ko text-4xl font-black text-amber-200 shadow-[0_0_60px_rgba(232,193,104,0.35)] sm:h-24 sm:w-24 sm:text-6xl">
                    命
                  </div>
                  <p className="relative mt-2 text-[10px] tracking-[0.3em] text-amber-200/80 sm:mt-4 sm:text-xs">
                    {t.loading.brand}
                  </p>
                </div>
              )}

              {/* 아이폰 저전력 모드 자동재생 차단 시 수동 재생 오버레이 */}
              {hasVideo && autoplayBlocked && (
                <button
                  type="button"
                  onClick={handleManualPlay}
                  className="absolute inset-0 z-10 flex items-center justify-center bg-black/40"
                >
                  <span className="rounded-full bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg">
                    {t.loading.playButton}
                  </span>
                </button>
              )}
            </div>

            {/* 칠성방울 7개 (북두칠성 배치) */}
            <div className="w-full max-w-[420px] shrink-0 sm:max-w-[440px]">
              <ChilseongBells
                litCount={litCount}
                shakenIndex={bellShake ? bellShake.index : null}
                shakeId={bellShake ? bellShake.id : 0}
                finale={finale}
                ariaLabel={t.loading.bellsAria}
              />
            </div>

            {/* 방울동자 말풍선 */}
            <div className="relative w-full max-w-[420px] shrink-0 rounded-2xl border border-amber-300/30 bg-slate-900/85 px-4 pb-2 pt-3 shadow-[0_8px_30px_rgba(0,0,0,0.35)] backdrop-blur sm:max-w-[440px]">
              <span
                data-testid="loading-speaker"
                className="absolute -top-2.5 left-3 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-slate-950 shadow"
              >
                🔔 {t.loading.speaker}
              </span>
              <p
                key={dialogue.key}
                data-testid="loading-dialogue"
                data-dialogue-kind={dialogue.kind}
                aria-live="polite"
                className="bl-bubble-in flex min-h-[40px] items-center justify-center text-center text-[13px] font-medium leading-relaxed text-amber-50 sm:min-h-[44px] sm:text-sm"
              >
                {dialogue.text}
              </p>
            </div>

            {/* 4단계 의식 도장 */}
            <ol
              data-testid="ritual-stages"
              aria-label={t.loading.ritualAria}
              className="grid w-full max-w-[420px] shrink-0 grid-cols-4 gap-1.5 sm:max-w-[440px] sm:gap-2"
            >
              {t.loading.ritualSteps.map((label, index) => {
                const state = ritualStates[index] ?? "pending";
                return (
                  <li
                    key={label}
                    data-testid={`ritual-step-${index + 1}`}
                    data-state={state}
                    className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border px-1 py-1.5 text-center transition-all duration-300 sm:py-2 ${
                      state === "done"
                        ? "border-amber-300/60 bg-amber-400/15 text-amber-100"
                        : state === "active"
                          ? "bl-ritual-active border-amber-300/80 bg-amber-400/10 text-amber-50"
                          : "border-slate-700/70 bg-slate-900/50 text-slate-500"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                        state === "done"
                          ? "bg-amber-400 text-slate-950"
                          : state === "active"
                            ? "bg-amber-300/20 text-amber-200 ring-1 ring-amber-300/70"
                            : "bg-slate-800 text-slate-500"
                      }`}
                    >
                      {state === "done" ? "✓" : index + 1}
                    </span>
                    <span className="break-keep text-[10px] font-semibold leading-[1.25] sm:text-[11px]">
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </main>

        {/* ── 하단: 진행률 바 · 경과 시간 · 대기 안내 / 탭 힌트 ── */}
        <footer className="relative z-10 shrink-0 px-4 pb-4 pt-1 sm:px-6 sm:pb-5">
          <div className="mx-auto w-full max-w-2xl">
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-800/90 ring-1 ring-white/5">
              <div
                data-testid="loading-progress-fill"
                className={`h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-200 to-orange-500 transition-all duration-300 ${
                  isWaitingExtra ? "animate-pulse" : ""
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <p
              data-testid="loading-progress"
              className="mt-1.5 text-center text-[11px] text-slate-400 sm:text-xs"
            >
              {isWaitingExtra
                ? `${format(t.loading.progress, { pct: progressPct })} · ${format(t.loading.elapsedHint, { sec: elapsedSec })}`
                : format(t.loading.progress, { pct: progressPct })}
            </p>
            <p
              data-testid="loading-footnote"
              className={`mt-0.5 min-h-[15px] text-center text-[10px] sm:text-[11px] ${
                isWaitingExtra ? "text-amber-200/70" : "text-amber-200/50"
              }`}
            >
              {isWaitingExtra
                ? t.loading.waitNote
                : tapCount === 0
                  ? t.loading.tapHint
                  : null}
            </p>
          </div>
        </footer>
      </div>

      {/* ── 탭 파동(리플) + 흩어지는 별/방울 입자 ── */}
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
        {ripples.map((ripple) => (
          <span
            key={ripple.id}
            data-testid="tap-ripple"
            className="bl-ripple"
            style={{ left: `${ripple.x}px`, top: `${ripple.y}px` }}
          >
            <span className="bl-ripple-ring" />
            <span className="bl-ripple-ring bl-ripple-ring-2" />
            {SPARKLE_ANGLES.map((angle, index) => (
              <span
                key={angle}
                className="bl-spark"
                style={{
                  transform: `rotate(${angle}deg) translateY(-${SPARKLE_DISTANCES[index]}px)`,
                }}
              >
                <span
                  className="bl-spark-dot"
                  style={{ animationDelay: `${(index % 3) * 0.04}s` }}
                />
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}
