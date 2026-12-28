// src/app/api/gifts/[code]/redeem/route.ts
// 선물권 사용(수령) API (v3.20)
// - 받는 사람이 생년월일시(궁합이면 상대방 포함)를 입력하면
//   redeem_gift_code_atomic RPC 로 [READY→USED + 주문 생성(PAID·0원) + 리포트(GENERATING) 선삽입]을
//   한 트랜잭션으로 처리하고, after()로 실제 AI 유료 리포트 생성을 시작합니다.
// - 주문 pg_tid 는 실선물 "GIFT_CODE", 관리자 테스트 선물 "ADMIN_TEST_GIFT" 로 기록되어
//   리포트 생성 실패 시 포트원 자동 환불을 시도하지 않습니다(generateReport.ts).
import crypto from "crypto";
import { after, NextResponse } from "next/server";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
  supabaseAdmin,
} from "@/lib/supabase/admin";
import { calculateManseryeok, type SajuInput, type SajuResult } from "@/lib/saju/manseryeok";
import { withSajuPolicy } from "@/lib/saju/policy";
import {
  CompatibilityInputZodSchema,
  SajuInputZodSchema,
  extractValidationMessages,
} from "@/lib/saju/validation";
import { normalizeLocale } from "@/lib/i18n/config";
import { generatePaymentId } from "@/lib/orders/paymentId";
import { generateAndSaveReport } from "@/lib/ai/generateReport";
import { isValidGiftCode, normalizeGiftCode } from "@/lib/gift/giftCode";
import { checkRateLimit, getClientIp } from "@/lib/http/rateLimit";

// after() 백그라운드 AI 생성(파트별 병렬, 파트당 최대 90초×2회)이 끝까지 돌 수 있도록 상향
export const maxDuration = 300;

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

interface GiftLookupRow {
  code: string;
  product_code: string;
  status: string;
  buyer_order_id: string | null;
  expires_at: string;
}

interface RedeemRpcRow {
  result_status: string;
  order_id: string | null;
  access_token: string | null;
  product_code: string | null;
}

function giftRpcErrorHint(code?: string): string {
  if (code === "42P01" || code === "PGRST202" || code === "PGRST205") {
    return " (DB 마이그레이션 004_gift_codes.sql을 먼저 실행해 주세요)";
  }
  if (code === "42501") {
    return " (gift_codes / RPC 의 service_role 권한을 확인해 주세요)";
  }
  return "";
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: SERVICE_UNAVAILABLE_MESSAGE },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const { code: rawCode } = await context.params;
  const code = normalizeGiftCode(rawCode);
  if (!isValidGiftCode(code)) {
    return NextResponse.json(
      { status: "NOT_FOUND", error: "선물 링크를 찾을 수 없어요." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  try {
    // IP 기준 Rate Limit (분당 10회) — 중복 클릭·무작위 대입 방지
    const ip = getClientIp(request);
    const rl = await checkRateLimit("bangul:gift:redeem", ip, 10);
    if (!rl.success) {
      return NextResponse.json(
        { error: "요청이 너무 많습니다. 1분 후 다시 시도해 주세요." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(rl.retryAfterSec),
          },
        }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "올바른 JSON 형식이 아닙니다." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const raw = (body ?? {}) as { sajuInput?: unknown; locale?: unknown };
    const locale = normalizeLocale(raw.locale);

    // 1. 선물권 상태 확인 (없음/사용됨/만료/환불 사전 안내)
    const { data: giftData, error: giftError } = await supabaseAdmin
      .from("gift_codes")
      .select("code, product_code, status, buyer_order_id, expires_at")
      .eq("code", code)
      .maybeSingle();

    if (giftError) throw giftError;
    if (!giftData) {
      return NextResponse.json(
        { status: "NOT_FOUND", error: "선물 링크를 찾을 수 없어요." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const gift = giftData as unknown as GiftLookupRow;
    if (gift.status === "USED") {
      return NextResponse.json(
        {
          status: "USED",
          error: "이미 사용된 선물이에요. 받으신 풀이는 다시보기 링크나 주문번호로 다시 볼 수 있어요.",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }
    if (gift.status === "REFUNDED") {
      return NextResponse.json(
        {
          status: "REFUNDED",
          error: "환불 처리된 선물이에요. 자세한 내용은 선물을 보내신 분께 문의해 주세요.",
        },
        { status: 410, headers: NO_STORE_HEADERS }
      );
    }
    if (gift.status !== "READY") {
      return NextResponse.json(
        { status: "NOT_REDEEMABLE", error: "지금은 사용할 수 없는 선물이에요." },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }
    if (new Date(gift.expires_at).getTime() <= Date.now()) {
      return NextResponse.json(
        {
          status: "EXPIRED",
          error: "선물 링크의 유효기간이 지났어요. 선물을 보내신 분께 새 링크를 요청해 주세요.",
        },
        { status: 410, headers: NO_STORE_HEADERS }
      );
    }

    // 2. 생년월일시 검증 + 만세력 계산 (단품/궁합 분기 — SajuInputZodSchema 재사용)
    const isCompatibility = gift.product_code === "COMPATIBILITY";
    let normalizedSajuInput: Record<string, unknown>;
    let sajuJson: { me: SajuResult } | { me: SajuResult; partner: SajuResult };

    if (isCompatibility) {
      const parsed = CompatibilityInputZodSchema.safeParse(raw.sajuInput);
      if (!parsed.success) {
        const messages = extractValidationMessages(parsed.error) ?? [
          "궁합 생년월일 정보가 올바르지 않습니다.",
        ];
        return NextResponse.json(
          { error: messages[0], messages },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const meInput = withSajuPolicy(parsed.data.me as SajuInput);
      const partnerInput = withSajuPolicy(parsed.data.partner as SajuInput);
      const meResult = calculateManseryeok(meInput);
      const partnerResult = calculateManseryeok(partnerInput);
      normalizedSajuInput = { me: meInput, partner: partnerInput, locale };
      sajuJson = { me: meResult, partner: partnerResult };
    } else {
      const parsed = SajuInputZodSchema.safeParse(raw.sajuInput);
      if (!parsed.success) {
        const messages = extractValidationMessages(parsed.error) ?? [
          "생년월일 정보가 올바르지 않습니다.",
        ];
        return NextResponse.json(
          { error: messages[0], messages },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const meInput = withSajuPolicy(parsed.data as SajuInput);
      const meResult = calculateManseryeok(meInput);
      normalizedSajuInput = { ...meInput, locale };
      sajuJson = { me: meResult };
    }

    // 3. 원자적 사용 처리 RPC (READY→USED + orders + reports(GENERATING) 한 트랜잭션)
    const paymentId = generatePaymentId();
    const candidateToken = crypto.randomUUID();
    const pgTid = gift.buyer_order_id ? "GIFT_CODE" : "ADMIN_TEST_GIFT";

    const { data: rpcRows, error: rpcError } = await supabaseAdmin.rpc(
      "redeem_gift_code_atomic",
      {
        p_code: code,
        p_payment_id: paymentId,
        p_access_token: candidateToken,
        p_saju_input: normalizedSajuInput,
        p_saju_json: sajuJson,
        p_pg_tid: pgTid,
        p_locale: locale,
      }
    );

    if (rpcError) {
      const hint = giftRpcErrorHint(rpcError.code);
      console.error("[POST /api/gifts/[code]/redeem] RPC error:", rpcError);
      return NextResponse.json(
        { error: `선물권 사용 처리 중 오류가 발생했어요.${hint}` },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const rows = (Array.isArray(rpcRows) ? rpcRows : []) as RedeemRpcRow[];
    const row = rows[0];
    if (!row) {
      throw new Error("redeem_gift_code_atomic RPC 반환값 누락");
    }

    switch (row.result_status) {
      case "REDEEMED": {
        if (!row.order_id || !row.access_token) {
          throw new Error("redeem_gift_code_atomic 결과 누락");
        }
        const confirmedOrderId = row.order_id;
        const reportToken = row.access_token;

        // 4. 백그라운드 AI 유료 리포트 생성 (after 예외가 외부로 전파되지 않도록 try/catch)
        after(async () => {
          try {
            await generateAndSaveReport(confirmedOrderId);
          } catch (bgErr) {
            console.error("[gift redeem after generateAndSaveReport]", bgErr);
          }
        });

        return NextResponse.json(
          {
            ok: true,
            status: "REDEEMED",
            reportToken,
            reportUrl: `/report/${reportToken}?fresh=1`,
            paymentId,
          },
          { status: 200, headers: NO_STORE_HEADERS }
        );
      }
      case "ALREADY_USED":
        return NextResponse.json(
          {
            status: "USED",
            error: "이미 사용된 선물이에요. 받으신 풀이는 다시보기 링크나 주문번호로 다시 볼 수 있어요.",
          },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      case "REFUNDED":
        return NextResponse.json(
          {
            status: "REFUNDED",
            error: "환불 처리된 선물이에요. 자세한 내용은 선물을 보내신 분께 문의해 주세요.",
          },
          { status: 410, headers: NO_STORE_HEADERS }
        );
      case "EXPIRED":
        return NextResponse.json(
          {
            status: "EXPIRED",
            error: "선물 링크의 유효기간이 지났어요. 선물을 보내신 분께 새 링크를 요청해 주세요.",
          },
          { status: 410, headers: NO_STORE_HEADERS }
        );
      case "GIFT_NOT_FOUND":
        return NextResponse.json(
          { status: "NOT_FOUND", error: "선물 링크를 찾을 수 없어요." },
          { status: 404, headers: NO_STORE_HEADERS }
        );
      case "PRODUCT_NOT_FOUND":
        return NextResponse.json(
          { error: "선물 상품 정보를 찾을 수 없어요. 고객센터로 문의해 주세요." },
          { status: 500, headers: NO_STORE_HEADERS }
        );
      default:
        return NextResponse.json(
          { status: "NOT_REDEEMABLE", error: "지금은 사용할 수 없는 선물이에요." },
          { status: 409, headers: NO_STORE_HEADERS }
        );
    }
  } catch (err) {
    const validationMessages = extractValidationMessages(err);
    if (validationMessages) {
      return NextResponse.json(
        { error: validationMessages[0], messages: validationMessages },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    console.error("[POST /api/gifts/[code]/redeem]", err);
    const errCode =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : undefined;

    // 내부 오류 원문은 노출하지 않고, 마이그레이션·권한 누락 같은 운영 힌트만 덧붙인다.
    const hint = giftRpcErrorHint(errCode);
    return NextResponse.json(
      { error: `선물권 사용 처리 중 오류가 발생했어요.${hint}` },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
