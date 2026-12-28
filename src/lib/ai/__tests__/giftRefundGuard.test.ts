import { describe, expect, it } from "vitest";
import {
  NON_BILLABLE_PG_TIDS,
  isAdminTestOrderPgTid,
  shouldSkipPortoneRefund,
} from "@/lib/ai/generateReport";

describe("v3.20 선물권 주문 자동 환불 제외 가드", () => {
  it("선물권·관리자 테스트 pg_tid 목록이 정확히 세 가지다", () => {
    expect([...NON_BILLABLE_PG_TIDS]).toEqual([
      "ADMIN_TEST_BYPASS",
      "GIFT_CODE",
      "ADMIN_TEST_GIFT",
    ]);
  });

  it("GIFT_CODE / ADMIN_TEST_GIFT / ADMIN_TEST_BYPASS 는 PortOne 자동 환불을 시도하지 않는다", () => {
    expect(shouldSkipPortoneRefund("GIFT_CODE")).toBe(true);
    expect(shouldSkipPortoneRefund("ADMIN_TEST_GIFT")).toBe(true);
    expect(shouldSkipPortoneRefund("ADMIN_TEST_BYPASS")).toBe(true);
  });

  it("실제 포트원 거래번호·빈 값은 자동 환불 대상이다", () => {
    expect(shouldSkipPortoneRefund("pg_tid_1234567890")).toBe(false);
    expect(shouldSkipPortoneRefund("")).toBe(false);
    expect(shouldSkipPortoneRefund(null)).toBe(false);
    expect(shouldSkipPortoneRefund(undefined)).toBe(false);
  });

  it("운영자 알림에서 제외하는 건 관리자 테스트 주문뿐이고, 실선물(GIFT_CODE)은 알림을 보낸다", () => {
    expect(isAdminTestOrderPgTid("ADMIN_TEST_BYPASS")).toBe(true);
    expect(isAdminTestOrderPgTid("ADMIN_TEST_GIFT")).toBe(true);
    expect(isAdminTestOrderPgTid("GIFT_CODE")).toBe(false);
    expect(isAdminTestOrderPgTid("pg_tid_1234567890")).toBe(false);
    expect(isAdminTestOrderPgTid(null)).toBe(false);
  });
});
