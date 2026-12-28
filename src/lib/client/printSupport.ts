/**
 * 실행 중인 브라우저 환경에 따라 'PDF 저장 / 인쇄' 동작 방식을 고르는 헬퍼.
 * - in_app: 카카오톡·네이버·인스타그램·페이스북·라인·다음·밴드·안드로이드 WebView 등 인앱 브라우저
 *   (대부분 window.print()를 조용히 무시해 아무 반응이 없으므로 안내 모달 + 링크 복사 제공)
 * - mobile_browser: 일반 모바일 브라우저(Chrome, Safari, Samsung Internet 등)
 * - desktop: PC/태블릿 데스크톱 브라우저
 */
export type PrintEnvironment = "in_app" | "mobile_browser" | "desktop";

const IN_APP_RE =
  /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|Line\/|DaumApps|Band\/|Whale\/.*Mobile.*wv|Twitter|Threads|Everytime|;\s*wv\)/i;

const MOBILE_RE = /Android|iPhone|iPad|iPod|Mobile/i;

export function detectPrintEnvironment(userAgent?: string | null): PrintEnvironment {
  const ua = (userAgent ?? "").trim();
  if (!ua) return "desktop";
  if (IN_APP_RE.test(ua)) return "in_app";
  if (MOBILE_RE.test(ua)) return "mobile_browser";
  return "desktop";
}

export function isPrintFunctionAvailable(
  win: { print?: unknown } | undefined
): boolean {
  return Boolean(win && typeof win.print === "function");
}
