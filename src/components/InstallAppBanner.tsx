"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "bangul_pwa_install_dismissed_v1";

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    nav.standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isWebkit = /WebKit/i.test(ua);
  const isOther = /CriOS|FxiOS|OPiOS|EdgiOS|KAKAOTALK|NAVER\(inapp|Instagram/i.test(ua);
  return isIos && isWebkit && !isOther;
}

export default function InstallAppBanner() {
  const { locale } = useI18n();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [iosModalOpen, setIosModalOpen] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 서비스 워커 등록 (HTTPS 또는 localhost 환경)
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // 등록 실패해도 일반 웹 이용에는 영향 없음
      });
    }

    if (isStandaloneMode()) return;

    try {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // storage 차단 시에도 배너는 조용히 동작
    }

    setDismissed(false);

    if (isIosSafari()) {
      setShowIosHint(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    setIosModalOpen(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === "accepted") {
        dismiss();
      }
      return;
    }
    if (showIosHint) {
      setIosModalOpen(true);
    }
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  const copy =
    locale === "en"
      ? {
          badge: "Add Banguldongja app to home screen",
          button: "Install",
          closeAria: "Close",
          iosTitle: "Add to iPhone Home Screen",
          iosBody: "Tap the Share button (↑) at the bottom of Safari, then choose \"Add to Home Screen\".",
          iosOk: "Got it",
        }
      : locale === "ja"
        ? {
            badge: "ホーム画面にアプリとして追加",
            button: "追加",
            closeAria: "閉じる",
            iosTitle: "iPhoneのホーム画面に追加",
            iosBody: "Safari下部の共有ボタン（↑）をタップし、「ホーム画面に追加」を選んでください。",
            iosOk: "わかりました",
          }
        : {
            badge: "방울동자를 앱처럼 홈 화면에 추가",
            button: "설치",
            closeAria: "닫기",
            iosTitle: "아이폰 홈 화면에 추가하는 법",
            iosBody: "Safari 아래쪽 공유 버튼(↑)을 누른 뒤 '홈 화면에 추가'를 선택하시면 앱 아이콘이 생겨요.",
            iosOk: "알겠어요",
          };

  return (
    <>
      <div
        data-testid="pwa-install-banner"
        className="print:hidden fixed bottom-3 left-1/2 z-40 flex w-[calc(100%-24px)] max-w-md -translate-x-1/2 items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-slate-900/95 px-3 py-2.5 shadow-xl backdrop-blur-md"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt="방울동자"
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-lg border border-amber-400/30 object-cover"
          />
          <p className="truncate text-xs font-semibold text-slate-100">{copy.badge}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleInstallClick}
            className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 active:scale-[0.98]"
          >
            {copy.button}
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label={copy.closeAria}
            className="rounded-lg px-2 py-1.5 text-xs text-slate-400 transition hover:text-slate-200"
          >
            ✕
          </button>
        </div>
      </div>

      {iosModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="print:hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-5 backdrop-blur-sm"
          onClick={() => setIosModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-slate-900 p-5 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-amber-200">{copy.iosTitle}</h3>
            <p className="mt-2 text-xs leading-5 text-slate-300">{copy.iosBody}</p>
            <button
              type="button"
              onClick={() => setIosModalOpen(false)}
              className="mt-4 w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
            >
              {copy.iosOk}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
