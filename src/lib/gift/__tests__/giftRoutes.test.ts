import { beforeEach, describe, expect, it, vi } from "vitest";

// ── 라우트 핸들러 단위 검증용 가짜 환경 (실제 DB·Next 요청 컨텍스트 없이 동작) ──
const h = vi.hoisted(() => {
  const state = {
    productsByCode: new Map<string, { code: string; title: string; is_active: boolean }>(),
    giftInsertCalls: [] as Record<string, unknown>[],
    giftInsertError: null as null | { code?: string; message?: string },
    giftRowByCode: new Map<string, Record<string, unknown>>(),
    rpcCalls: [] as Array<{ fn: string; params: Record<string, unknown> }>,
    rpcResult: null as unknown,
    rpcError: null as null | { code?: string; message?: string },
    afterTasks: [] as Array<() => unknown>,
    rateLimitSuccess: true,
  };

  const admin = {
    from(table: string) {
      const filters: Record<string, unknown> = {};
      const builder = {
        select: () => builder,
        eq: (col: string, val: unknown) => {
          filters[col] = val;
          return builder;
        },
        maybeSingle: async () => {
          if (table === "products") {
            const row = state.productsByCode.get(String(filters.code)) ?? null;
            const activeOk =
              filters.is_active === undefined || row?.is_active === filters.is_active;
            return { data: row && activeOk ? row : null, error: null };
          }
          if (table === "gift_codes") {
            return {
              data: state.giftRowByCode.get(String(filters.code)) ?? null,
              error: null,
            };
          }
          return { data: null, error: null };
        },
        insert: async (payload: Record<string, unknown>) => {
          if (table === "gift_codes") {
            state.giftInsertCalls.push(payload);
            if (state.giftInsertError) return { error: state.giftInsertError };
          }
          return { error: null };
        },
      };
      return builder;
    },
    rpc: async (fn: string, params: Record<string, unknown>) => {
      state.rpcCalls.push({ fn, params });
      return { data: state.rpcResult, error: state.rpcError };
    },
  };

  return { state, admin };
});

const gen = vi.hoisted(() => {
  const calls: string[] = [];
  return {
    calls,
    generateAndSaveReport: async (orderId: string) => {
      calls.push(orderId);
    },
  };
});

vi.mock("next/server", () => ({
  NextResponse: {
    json: (
      body: unknown,
      init?: { status?: number; headers?: Record<string, string> }
    ) =>
      new Response(JSON.stringify(body), {
        status: init?.status ?? 200,
        headers: {
          "content-type": "application/json",
          ...(init?.headers ?? {}),
        },
      }),
  },
  after: (task: () => unknown) => {
    h.state.afterTasks.push(task);
  },
}));

vi.mock("@/lib/supabase/admin", () => ({
  isSupabaseConfigured: () => true,
  SERVICE_UNAVAILABLE_MESSAGE: "서버 준비 중입니다.",
  supabaseAdmin: h.admin,
}));

vi.mock("@/lib/http/rateLimit", () => ({
  getClientIp: () => "127.0.0.1",
  checkRateLimit: async () => ({
    success: h.state.rateLimitSuccess,
    retryAfterSec: 1,
    backend: "memory" as const,
  }),
}));

vi.mock("@/lib/ai/generateReport", () => ({
  generateAndSaveReport: gen.generateAndSaveReport,
}));

import { POST as issuePOST } from "@/app/api/gifts/test-issue/route";
import { GET as giftGET } from "@/app/api/gifts/[code]/route";
import { POST as redeemPOST } from "@/app/api/gifts/[code]/redeem/route";

const TEST_KEY = "test-secret-key-123";
const CODE = "BG7K2P9Q";

const validSingle = {
  gender: "M",
  calendarType: "SOLAR",
  year: 1975,
  month: 10,
  day: 25,
  isLeapMonth: false,
  hour: 3,
  minute: 0,
  isTimeUnknown: false,
  birthRegion: "DAEJEON",
};

const validPartner = {
  gender: "F",
  calendarType: "SOLAR",
  year: 1978,
  month: 5,
  day: 15,
  isLeapMonth: false,
  hour: 12,
  minute: 0,
  isTimeUnknown: false,
  birthRegion: "SEOUL",
};

function jsonRequest(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function getRequest(url: string) {
  return new Request(url, { method: "GET" });
}

function ctx(code = CODE) {
  return { params: Promise.resolve({ code }) };
}

function futureIso(days = 30) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function pastIso(days = 1) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

beforeEach(() => {
  delete process.env.ADMIN_TEST_BYPASS_KEY;
  h.state.productsByCode.clear();
  for (const code of ["NEW_YEAR_2027", "SAJU_LIFETIME", "COMPATIBILITY"]) {
    h.state.productsByCode.set(code, {
      code,
      title: `DB ${code} 제목`,
      is_active: true,
    });
  }
  h.state.giftInsertCalls.length = 0;
  h.state.giftInsertError = null;
  h.state.giftRowByCode.clear();
  h.state.rpcCalls.length = 0;
  h.state.rpcResult = null;
  h.state.rpcError = null;
  h.state.afterTasks.length = 0;
  h.state.rateLimitSuccess = true;
  gen.calls.length = 0;
});

// ─────────────────────────────────────────────────────────────
describe("POST /api/gifts/test-issue — 관리자 테스트 선물권 발급", () => {
  it("ADMIN_TEST_BYPASS_KEY 가 없으면 항상 404 (운영 환경 완전 잠금)", async () => {
    const res = await issuePOST(
      jsonRequest("https://banguldongja.vercel.app/api/gifts/test-issue", {
        testKey: "anything",
        productCode: "NEW_YEAR_2027",
      })
    );
    expect(res.status).toBe(404);
    expect(h.state.giftInsertCalls).toHaveLength(0);
  });

  it("키가 틀리면 403 을 돌려주고 선물권을 발급하지 않는다", async () => {
    process.env.ADMIN_TEST_BYPASS_KEY = TEST_KEY;
    const res = await issuePOST(
      jsonRequest("https://banguldongja.vercel.app/api/gifts/test-issue", {
        testKey: "wrong-key",
        productCode: "NEW_YEAR_2027",
      })
    );
    expect(res.status).toBe(403);
    expect(h.state.giftInsertCalls).toHaveLength(0);
  });

  it("키가 맞으면 buyer_order_id: null 테스트 선물권을 발급하고 code·giftUrl·shareText 를 돌려준다", async () => {
    process.env.ADMIN_TEST_BYPASS_KEY = TEST_KEY;
    const res = await issuePOST(
      jsonRequest(
        "http://internal/api/gifts/test-issue",
        {
          testKey: TEST_KEY,
          productCode: "SAJU_LIFETIME",
          senderName: "  현이 ",
          giftMessage: "생일 축하해!",
          locale: "ko",
        },
        {
          "x-forwarded-host": "banguldongja.vercel.app",
          "x-forwarded-proto": "https",
        }
      )
    );
    expect(res.status).toBe(200);
    const json = await res.json();

    expect(json.ok).toBe(true);
    expect(json.code).toMatch(/^BG[2-9A-HJ-NP-Z]{6}$/);
    expect(json.giftUrl).toBe(`https://banguldongja.vercel.app/gift/${json.code}`);
    expect(json.shareText).toContain("현이님이 보내신 사주 풀이 선물이에요! 🎁");
    expect(json.shareText).toContain("생일 축하해!");
    expect(json.shareText).toContain(json.giftUrl);
    expect(json.productTitle).toContain("정통 평생 사주팔자");

    expect(h.state.giftInsertCalls).toHaveLength(1);
    const inserted = h.state.giftInsertCalls[0];
    expect(inserted.code).toBe(json.code);
    expect(inserted.product_code).toBe("SAJU_LIFETIME");
    expect(inserted.status).toBe("READY");
    expect(inserted.buyer_order_id).toBeNull();
    expect(inserted.sender_name).toBe("현이");
    expect(inserted.gift_message).toBe("생일 축하해!");
    const expiresMs = new Date(String(inserted.expires_at)).getTime();
    const expectedMs = Date.now() + 90 * 24 * 60 * 60 * 1000;
    expect(Math.abs(expiresMs - expectedMs)).toBeLessThan(60_000);
  });

  it("유효하지 않은 상품 코드는 400, 판매 중지 상품은 404", async () => {
    process.env.ADMIN_TEST_BYPASS_KEY = TEST_KEY;
    const badCodeRes = await issuePOST(
      jsonRequest("https://x/api/gifts/test-issue", {
        testKey: TEST_KEY,
        productCode: "NOT_A_PRODUCT",
      })
    );
    expect(badCodeRes.status).toBe(400);

    h.state.productsByCode.set("WEALTH", {
      code: "WEALTH",
      title: "중지 상품",
      is_active: false,
    });
    const inactiveRes = await issuePOST(
      jsonRequest("https://x/api/gifts/test-issue", {
        testKey: TEST_KEY,
        productCode: "WEALTH",
      })
    );
    expect(inactiveRes.status).toBe(404);
    expect(h.state.giftInsertCalls).toHaveLength(0);
  });

  it("004 마이그레이션 미실행(42P01)이면 원인과 SQL 힌트를 포함한 500 을 돌려준다", async () => {
    process.env.ADMIN_TEST_BYPASS_KEY = TEST_KEY;
    h.state.giftInsertError = { code: "42P01", message: 'relation "gift_codes" does not exist' };
    const res = await issuePOST(
      jsonRequest("https://x/api/gifts/test-issue", {
        testKey: TEST_KEY,
        productCode: "NEW_YEAR_2027",
      })
    );
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error).toContain("004_gift_codes.sql");
  });
});

// ─────────────────────────────────────────────────────────────
describe("GET /api/gifts/[code] — 선물권 상태 조회", () => {
  function setGift(overrides: Record<string, unknown> = {}) {
    h.state.giftRowByCode.set(CODE, {
      code: CODE,
      product_code: "SAJU_LIFETIME",
      status: "READY",
      sender_name: "현이",
      gift_message: "생일 축하해!",
      expires_at: futureIso(),
      created_at: new Date().toISOString(),
      used_at: null,
      // 보안 검증용: 설령 DB 행에 있어도 응답에 나오면 안 되는 값들
      used_report_token: "SECRET-REPORT-TOKEN",
      used_order_id: "11111111-1111-1111-1111-111111111111",
      ...overrides,
    });
  }

  it("형식이 잘못된 코드는 DB 조회 없이 404 NOT_FOUND", async () => {
    const res = await giftGET(getRequest("https://x/api/gifts/INVALID"), ctx("INVALID"));
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.status).toBe("NOT_FOUND");
  });

  it("없는 코드는 404 NOT_FOUND", async () => {
    const res = await giftGET(getRequest(`https://x/api/gifts/${CODE}`), ctx());
    expect(res.status).toBe(404);
    expect((await res.json()).status).toBe("NOT_FOUND");
  });

  it("READY 선물은 상품명·보낸 사람·메시지·만료일을 돌려주고 ?locale=en 이면 상품명이 영어로 바뀐다", async () => {
    setGift();
    const res = await giftGET(
      getRequest(`https://x/api/gifts/${CODE}?locale=en`),
      ctx()
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const json = await res.json();
    expect(json.status).toBe("READY");
    expect(json.alreadyUsed).toBe(false);
    expect(json.productCode).toBe("SAJU_LIFETIME");
    expect(json.productTitle).toBe("Bangul Dongja Classic Lifetime Saju Chart");
    expect(json.senderName).toBe("현이");
    expect(json.giftMessage).toBe("생일 축하해!");
    expect(json.expiresAt).toBeTruthy();
    expect(JSON.stringify(json)).not.toContain("SECRET-REPORT-TOKEN");
    expect(JSON.stringify(json)).not.toContain("11111111-1111-1111-1111-111111111111");
    expect(json).not.toHaveProperty("usedReportToken");
    expect(json).not.toHaveProperty("usedOrderId");
  });

  it("READY 여도 만료 시각이 지났으면 EXPIRED 로 돌려준다", async () => {
    setGift({ expires_at: pastIso() });
    const res = await giftGET(getRequest(`https://x/api/gifts/${CODE}`), ctx());
    const json = await res.json();
    expect(json.status).toBe("EXPIRED");
  });

  it("USED 선물은 alreadyUsed: true 만 주고 리포트 재열람 토큰은 절대 노출하지 않는다", async () => {
    setGift({ status: "USED", used_at: new Date().toISOString() });
    const res = await giftGET(getRequest(`https://x/api/gifts/${CODE}`), ctx());
    const json = await res.json();
    expect(json.status).toBe("USED");
    expect(json.alreadyUsed).toBe(true);
    expect(json.usedAt).toBeTruthy();
    expect(JSON.stringify(json)).not.toContain("SECRET-REPORT-TOKEN");
  });

  it("REFUNDED 선물은 REFUNDED 로 돌려준다", async () => {
    setGift({ status: "REFUNDED" });
    const res = await giftGET(getRequest(`https://x/api/gifts/${CODE}`), ctx());
    expect((await res.json()).status).toBe("REFUNDED");
  });

  it("Rate Limit 초과 시 429", async () => {
    setGift();
    h.state.rateLimitSuccess = false;
    const res = await giftGET(getRequest(`https://x/api/gifts/${CODE}`), ctx());
    expect(res.status).toBe(429);
  });
});

// ─────────────────────────────────────────────────────────────
describe("POST /api/gifts/[code]/redeem — 선물권 사용(수령)", () => {
  function setGift(overrides: Record<string, unknown> = {}) {
    h.state.giftRowByCode.set(CODE, {
      code: CODE,
      product_code: "NEW_YEAR_2027",
      status: "READY",
      buyer_order_id: null,
      expires_at: futureIso(),
      used_report_token: "SECRET-REPORT-TOKEN",
      ...overrides,
    });
  }

  function setRedeemed() {
    h.state.rpcResult = [
      {
        result_status: "REDEEMED",
        order_id: "order-uuid-1",
        access_token: "report-token-1",
        product_code: "NEW_YEAR_2027",
      },
    ];
  }

  it("코드 형식이 잘못되면 404 NOT_FOUND", async () => {
    const res = await redeemPOST(
      jsonRequest("https://x/api/gifts/INVALID/redeem", {
        sajuInput: validSingle,
        locale: "ko",
      }),
      ctx("INVALID")
    );
    expect(res.status).toBe(404);
  });

  it("이미 사용된 선물은 RPC 호출 없이 409 USED", async () => {
    setGift({ status: "USED" });
    const res = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: validSingle,
        locale: "ko",
      }),
      ctx()
    );
    expect(res.status).toBe(409);
    expect((await res.json()).status).toBe("USED");
    expect(h.state.rpcCalls).toHaveLength(0);
  });

  it("만료된 선물은 RPC 호출 없이 410 EXPIRED", async () => {
    setGift({ expires_at: pastIso() });
    const res = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: validSingle,
        locale: "ko",
      }),
      ctx()
    );
    expect(res.status).toBe(410);
    expect((await res.json()).status).toBe("EXPIRED");
    expect(h.state.rpcCalls).toHaveLength(0);
  });

  it("생년월일시가 올바르지 않으면 400 (SajuInputZodSchema 검증)", async () => {
    setGift();
    const res = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: { gender: "M", year: 1975, month: 10, day: 25 },
        locale: "ko",
      }),
      ctx()
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.messages?.length).toBeGreaterThan(0);
    expect(h.state.rpcCalls).toHaveLength(0);
  });

  it("테스트 선물(buyer_order_id null)은 pg_tid=ADMIN_TEST_GIFT 로 RPC 를 호출하고 reportToken 을 돌려준다", async () => {
    setGift();
    setRedeemed();
    const res = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: validSingle,
        locale: "ko",
      }),
      ctx()
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.reportToken).toBe("report-token-1");
    expect(json.reportUrl).toBe("/report/report-token-1?fresh=1");

    expect(h.state.rpcCalls).toHaveLength(1);
    const { fn, params } = h.state.rpcCalls[0];
    expect(fn).toBe("redeem_gift_code_atomic");
    expect(params.p_code).toBe(CODE);
    expect(params.p_pg_tid).toBe("ADMIN_TEST_GIFT");
    expect(params.p_locale).toBe("ko");
    // 라우트가 새 UUID 토큰 후보를 만들어 RPC 에 넘기고, 응답 토큰은 RPC 가 돌려준 access_token 이다
    expect(String(params.p_access_token)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    );
    expect(String(params.p_payment_id)).toMatch(/^bangul_[0-9]+_[a-f0-9]+$/);

    const sajuInput = params.p_saju_input as Record<string, unknown>;
    expect(sajuInput.locale).toBe("ko");
    expect(sajuInput.birthRegion).toBe("DAEJEON");
    expect(sajuInput.solarCorrectionMinutes).toBe(-30);
    expect(sajuInput.yajasiMode).toBe("NEXT_DAY");

    const sajuJson = params.p_saju_json as { me?: unknown; partner?: unknown };
    expect(sajuJson.me).toBeTruthy();
    expect(sajuJson.partner).toBeUndefined();

    // after() 로 AI 리포트 생성이 예약되고, 실행하면 주문 id 로 generateAndSaveReport 가 불린다
    expect(h.state.afterTasks).toHaveLength(1);
    await h.state.afterTasks[0]();
    expect(gen.calls).toEqual(["order-uuid-1"]);
  });

  it("실결제 선물(buyer_order_id 있음)은 pg_tid=GIFT_CODE 로 기록한다", async () => {
    setGift({ buyer_order_id: "buyer-order-uuid-9" });
    setRedeemed();
    const res = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: validSingle,
        locale: "en",
      }),
      ctx()
    );
    expect(res.status).toBe(200);
    expect(h.state.rpcCalls[0].params.p_pg_tid).toBe("GIFT_CODE");
    expect(h.state.rpcCalls[0].params.p_locale).toBe("en");
  });

  it("궁합 선물은 상대방 입력까지 검증하고 { me, partner } 만세력을 만든다", async () => {
    setGift({ product_code: "COMPATIBILITY" });
    h.state.rpcResult = [
      {
        result_status: "REDEEMED",
        order_id: "order-uuid-2",
        access_token: "report-token-2",
        product_code: "COMPATIBILITY",
      },
    ];

    const missingPartner = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: validSingle,
        locale: "ko",
      }),
      ctx()
    );
    expect(missingPartner.status).toBe(400);

    const res = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: { me: validSingle, partner: validPartner },
        locale: "ja",
      }),
      ctx()
    );
    expect(res.status).toBe(200);
    const params = h.state.rpcCalls[0].params;
    const sajuInput = params.p_saju_input as Record<string, unknown>;
    expect(sajuInput.me).toBeTruthy();
    expect(sajuInput.partner).toBeTruthy();
    expect(sajuInput.locale).toBe("ja");
    const sajuJson = params.p_saju_json as { me?: unknown; partner?: unknown };
    expect(sajuJson.me).toBeTruthy();
    expect(sajuJson.partner).toBeTruthy();
  });

  it("RPC 가 ALREADY_USED 를 돌려주면(동시 클릭 패배) 409 USED", async () => {
    setGift();
    h.state.rpcResult = [
      {
        result_status: "ALREADY_USED",
        order_id: null,
        access_token: null,
        product_code: "NEW_YEAR_2027",
      },
    ];
    const res = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: validSingle,
        locale: "ko",
      }),
      ctx()
    );
    expect(res.status).toBe(409);
    expect((await res.json()).status).toBe("USED");
    expect(h.state.afterTasks).toHaveLength(0);
  });

  it("RPC 가 EXPIRED / REFUNDED 를 돌려주면 각각 410", async () => {
    setGift();
    h.state.rpcResult = [
      { result_status: "EXPIRED", order_id: null, access_token: null, product_code: null },
    ];
    const expired = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: validSingle,
        locale: "ko",
      }),
      ctx()
    );
    expect(expired.status).toBe(410);
    expect((await expired.json()).status).toBe("EXPIRED");

    h.state.rpcResult = [
      { result_status: "REFUNDED", order_id: null, access_token: null, product_code: null },
    ];
    const refunded = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: validSingle,
        locale: "ko",
      }),
      ctx()
    );
    expect(refunded.status).toBe(410);
    expect((await refunded.json()).status).toBe("REFUNDED");
  });

  it("RPC 미존재(004 미실행) 오류면 500 과 마이그레이션 힌트", async () => {
    setGift();
    h.state.rpcError = { code: "PGRST202", message: "Could not find the function" };
    const res = await redeemPOST(
      jsonRequest(`https://x/api/gifts/${CODE}/redeem`, {
        sajuInput: validSingle,
        locale: "ko",
      }),
      ctx()
    );
    expect(res.status).toBe(500);
    expect((await res.json()).error).toContain("004_gift_codes.sql");
  });

  it("잘못된 JSON 본문은 400", async () => {
    setGift();
    const res = await redeemPOST(
      new Request(`https://x/api/gifts/${CODE}/redeem`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{not-json",
      }),
      ctx()
    );
    expect(res.status).toBe(400);
  });
});
