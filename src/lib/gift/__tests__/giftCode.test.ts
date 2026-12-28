import { describe, expect, it } from "vitest";
import {
  DEFAULT_GIFT_EXPIRY_DAYS,
  GIFT_CODE_ALPHABET,
  GIFT_CODE_LENGTH,
  GIFT_CODE_PATTERN,
  GIFT_CODE_PREFIX,
  GIFT_MESSAGE_MAX_LENGTH,
  GIFT_SENDER_NAME_MAX_LENGTH,
  buildGiftPath,
  buildGiftShareMessage,
  buildGiftUrl,
  computeGiftExpiry,
  formatGiftExpiry,
  generateGiftCode,
  isValidGiftCode,
  normalizeGiftCode,
  sanitizeGiftMessage,
  sanitizeGiftSenderName,
} from "@/lib/gift/giftCode";

describe("선물 코드 알파벳·형식 상수", () => {
  it("혼동하기 쉬운 0/O/1/I 를 뺀 32글자 대문자+숫자다", () => {
    expect(GIFT_CODE_ALPHABET).toHaveLength(32);
    expect(GIFT_CODE_ALPHABET).toMatch(/^[A-Z0-9]+$/);
    for (const ch of ["0", "O", "1", "I"]) {
      expect(GIFT_CODE_ALPHABET).not.toContain(ch);
    }
    expect(new Set(GIFT_CODE_ALPHABET).size).toBe(32);
  });

  it("코드 형식은 BG + 6글자, 총 8자리다", () => {
    expect(GIFT_CODE_PREFIX).toBe("BG");
    expect(GIFT_CODE_LENGTH).toBe(8);
    expect(GIFT_CODE_PATTERN.test("BG7K2P9Q")).toBe(true);
  });
});

describe("generateGiftCode — 8자리 선물 코드 생성", () => {
  it("BG 접두사 + 8자리 형식이고 혼동 문자(0/O/1/I)가 절대 나오지 않는다", () => {
    for (let i = 0; i < 2000; i++) {
      const code = generateGiftCode();
      expect(code).toHaveLength(8);
      expect(code.startsWith("BG")).toBe(true);
      expect(GIFT_CODE_PATTERN.test(code)).toBe(true);
      expect(isValidGiftCode(code)).toBe(true);
      expect(code).not.toMatch(/[0O1I]/);
    }
  });

  it("2000번 생성에서 사실상 전부 서로 다른 코드다", () => {
    const codes = new Set(Array.from({ length: 2000 }, () => generateGiftCode()));
    expect(codes.size).toBeGreaterThan(1995);
  });

  it("주입한 난수 바이트로 결과가 결정된다(모두 0바이트 → 알파벳 첫 글자 '2' 6개)", () => {
    const fixed = generateGiftCode((n) => new Uint8Array(n).fill(0));
    expect(fixed).toBe("BG222222");
    const fixedLast = generateGiftCode((n) => new Uint8Array(n).fill(255));
    // 255 % 32 = 31 → 알파벳 마지막 글자 'Z'
    expect(fixedLast).toBe("BGZZZZZZ");
  });
});

describe("normalizeGiftCode / isValidGiftCode", () => {
  it("소문자·앞뒤 공백·중간 공백/하이픈을 정리해 대문자로 만든다", () => {
    expect(normalizeGiftCode("  bg7k2p9q ")).toBe("BG7K2P9Q");
    expect(normalizeGiftCode("BG7K-2P9Q")).toBe("BG7K2P9Q");
    expect(normalizeGiftCode("bg7k 2p9q")).toBe("BG7K2P9Q");
    expect(normalizeGiftCode(null)).toBe("");
    expect(normalizeGiftCode(123)).toBe("");
  });

  it("유효한 코드만 통과시키고 혼동 문자·길이·접두사 오류는 거부한다", () => {
    expect(isValidGiftCode("BG7K2P9Q")).toBe(true);
    expect(isValidGiftCode(" bg7k2p9q ")).toBe(true);
    expect(isValidGiftCode("BG7K2P9")).toBe(false); // 7자리
    expect(isValidGiftCode("BG7K2P9Q8")).toBe(false); // 9자리
    expect(isValidGiftCode("AG7K2P9Q")).toBe(false); // 접두사 불일치
    expect(isValidGiftCode("BG0K2P9Q")).toBe(false); // 0
    expect(isValidGiftCode("BGO K2P9Q")).toBe(false); // O
    expect(isValidGiftCode("BG1K2P9Q")).toBe(false); // 1
    expect(isValidGiftCode("BGIK2P9Q")).toBe(false); // I
    expect(isValidGiftCode("")).toBe(false);
  });
});

describe("computeGiftExpiry / formatGiftExpiry", () => {
  it("기본 90일 뒤 시각을 ISO 문자열로 돌려준다", () => {
    const now = new Date("2026-12-28T00:00:00.000Z");
    const iso = computeGiftExpiry(now);
    expect(DEFAULT_GIFT_EXPIRY_DAYS).toBe(90);
    expect(iso).toBe("2027-03-28T00:00:00.000Z");
    expect(computeGiftExpiry(now, 7)).toBe("2027-01-04T00:00:00.000Z");
  });

  it("만료 시각을 한국 시간(UTC+9) 기준 YYYY.MM.DD 로 표기한다", () => {
    expect(formatGiftExpiry("2027-03-28T00:00:00.000Z")).toBe("2027.03.28");
    // UTC 15:30 = KST 다음 날 00:30
    expect(formatGiftExpiry("2027-03-28T15:30:00.000Z")).toBe("2027.03.29");
    expect(formatGiftExpiry(null)).toBe("");
    expect(formatGiftExpiry("not-a-date")).toBe("");
  });
});

describe("sanitizeGiftSenderName / sanitizeGiftMessage", () => {
  it("보낸 사람 이름은 공백 정리 후 최대 20자, 비면 null", () => {
    expect(sanitizeGiftSenderName("  현이  ")).toBe("현이");
    expect(sanitizeGiftSenderName("현\u0000이\n입니다")).toBe("현 이 입니다");
    expect(sanitizeGiftSenderName("   ")).toBeNull();
    expect(sanitizeGiftSenderName(null)).toBeNull();
    expect(sanitizeGiftSenderName(42)).toBeNull();
    const long = "가".repeat(50);
    expect(sanitizeGiftSenderName(long)).toHaveLength(GIFT_SENDER_NAME_MAX_LENGTH);
  });

  it("선물 메시지는 줄바꿈을 정리하고 최대 200자로 자른다", () => {
    expect(sanitizeGiftMessage("생일 축하해!\r\n좋은 한 해 보내길 🎉")).toBe(
      "생일 축하해!\n좋은 한 해 보내길 🎉"
    );
    expect(sanitizeGiftMessage("a\n\n\n\n\nb")).toBe("a\n\nb");
    expect(sanitizeGiftMessage("   ")).toBeNull();
    expect(sanitizeGiftMessage(undefined)).toBeNull();
    const long = "나".repeat(300);
    expect(sanitizeGiftMessage(long)).toHaveLength(GIFT_MESSAGE_MAX_LENGTH);
  });
});

describe("buildGiftPath / buildGiftUrl", () => {
  it("경로는 소문자 코드도 대문자로 정규화해 /gift/[code] 로 만든다", () => {
    expect(buildGiftPath("bg7k2p9q")).toBe("/gift/BG7K2P9Q");
  });

  it("origin 끝의 슬래시를 정리하고 선물 URL 을 만든다", () => {
    expect(buildGiftUrl("https://banguldongja.vercel.app/", "BG7K2P9Q")).toBe(
      "https://banguldongja.vercel.app/gift/BG7K2P9Q"
    );
    expect(buildGiftUrl("http://localhost:3000", "BG7K2P9Q")).toBe(
      "http://localhost:3000/gift/BG7K2P9Q"
    );
  });
});

describe("buildGiftShareMessage — 카카오톡 복사용 문구 (ko/en/ja)", () => {
  const base = {
    giftUrl: "https://banguldongja.vercel.app/gift/BG7K2P9Q",
    productTitle: "방울동자 2027 정미년 신년 종합 대운",
    senderName: "현이",
    giftMessage: "생일 축하해!",
    expiresAt: "2027-03-28T00:00:00.000Z",
  };

  it("한국어: 보낸 사람·상품명·메시지·링크·만료일·1회 사용 안내가 모두 들어간다", () => {
    const text = buildGiftShareMessage(base, "ko");
    expect(text).toContain("현이님이 보내신 사주 풀이 선물이에요! 🎁");
    expect(text).toContain("📜 방울동자 2027 정미년 신년 종합 대운");
    expect(text).toContain('💌 "생일 축하해!"');
    expect(text).toContain("https://banguldongja.vercel.app/gift/BG7K2P9Q");
    expect(text).toContain("2027.03.28까지 · 1회 사용");
    expect(text).toContain("생년월일시를 입력");
  });

  it("한국어: 보낸 사람·메시지·만료일이 없으면 해당 줄을 생략한다", () => {
    const text = buildGiftShareMessage(
      { giftUrl: base.giftUrl, productTitle: base.productTitle },
      "ko"
    );
    expect(text).toContain("사주 풀이 선물이 도착했어요! 🎁");
    expect(text).not.toContain("💌");
    expect(text).not.toContain("⏳");
    expect(text).not.toContain("님이 보내신");
    expect(text).toContain(base.giftUrl);
  });

  it("영어 문구", () => {
    const text = buildGiftShareMessage(base, "en");
    expect(text).toContain("현이 sent you a saju reading gift! 🎁");
    expect(text).toContain("Valid until 2027.03.28 · single use");
    expect(text).toContain('💌 "생일 축하해!"');
    expect(text).toContain(base.giftUrl);
    const anonymous = buildGiftShareMessage(
      { giftUrl: base.giftUrl, productTitle: "Lifetime Saju Chart" },
      "en"
    );
    expect(anonymous).toContain("A saju reading gift has arrived for you! 🎁");
  });

  it("일본어 문구", () => {
    const text = buildGiftShareMessage(base, "ja");
    expect(text).toContain("현이さんからの四柱推命プレゼントです！🎁");
    expect(text).toContain("💌「생일 축하해!」");
    expect(text).toContain("⏳ 有効期限：2027.03.28まで・1回限り");
    expect(text).toContain(base.giftUrl);
    const anonymous = buildGiftShareMessage(
      { giftUrl: base.giftUrl, productTitle: "本格・一生四柱推命" },
      "ja"
    );
    expect(anonymous).toContain("四柱推命のプレゼントが届きました！🎁");
  });

  it("보낸 사람 이름·메시지의 제어문자와 과도한 길이를 정리해서 넣는다", () => {
    const text = buildGiftShareMessage(
      {
        giftUrl: base.giftUrl,
        productTitle: "상품",
        senderName: " 현\u0000이 ",
        giftMessage: "메시지".repeat(100),
      },
      "ko"
    );
    expect(text).toContain("현 이님이 보내신");
    expect(text).not.toContain("\u0000");
    expect(text.length).toBeLessThan(500);
  });
});
