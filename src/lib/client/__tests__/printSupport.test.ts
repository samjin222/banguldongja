import { describe, expect, it } from "vitest";
import { detectPrintEnvironment } from "../printSupport";

describe("detectPrintEnvironment", () => {
  it("카카오톡·네이버·인스타그램·안드로이드 WebView는 in_app으로 판별한다", () => {
    expect(
      detectPrintEnvironment(
        "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 KAKAOTALK 10.6.0"
      )
    ).toBe("in_app");
    expect(
      detectPrintEnvironment(
        "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 NAVER(inapp; search; 2000; 12.10.2)"
      )
    ).toBe("in_app");
    expect(
      detectPrintEnvironment(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Instagram 320.0"
      )
    ).toBe("in_app");
    expect(
      detectPrintEnvironment(
        "Mozilla/5.0 (Linux; Android 14; SM-A546S Build/UP1A; wv) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36"
      )
    ).toBe("in_app");
  });

  it("일반 모바일 Chrome/Safari/삼성인터넷은 mobile_browser로 판별한다", () => {
    expect(
      detectPrintEnvironment(
        "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 Chrome/128.0.0.0 Mobile Safari/537.36"
      )
    ).toBe("mobile_browser");
    expect(
      detectPrintEnvironment(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1"
      )
    ).toBe("mobile_browser");
    expect(
      detectPrintEnvironment(
        "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36"
      )
    ).toBe("mobile_browser");
  });

  it("데스크톱 UA 또는 빈 값은 desktop으로 판별한다", () => {
    expect(
      detectPrintEnvironment(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36"
      )
    ).toBe("desktop");
    expect(detectPrintEnvironment("")).toBe("desktop");
    expect(detectPrintEnvironment(undefined)).toBe("desktop");
  });
});
