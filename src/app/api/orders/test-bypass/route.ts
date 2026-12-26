// src/app/api/orders/test-bypass/route.ts
// 관리자 전용 결제 건너뛰기 테스트 API.
// Vercel 환경변수 ADMIN_TEST_BYPASS_KEY가 설정되어 있을 때만 활성화되며,
// 미설정 시 항상 404를 반환해 운영 환경에서는 완전히 꺼져 있다.
import crypto from "crypto";
import { after, NextResponse } from "next/server";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
  supabaseAdmin,
} from "@/lib/supabase/admin";
import { calculateManseryeok, type SajuInput, type SajuResult } from "@/lib/saju/manseryeok";
import { withSajuPolicy } from "@/lib/saju/policy";
import { BIZ_INFO } from "@/lib/config/bizInfo";
import { generatePaymentId } from "@/lib/orders/paymentId";
import {
  CreateOrderRequestSchema,
  extractValidationMessages,
} from "@/lib/saju/validation";
import { normalizeLocale } from "@/lib/i18n/config";
import { generateAndSaveReport } from "@/lib/ai/generateReport";

// 파트별 병렬 생성(파트당 최대 90초×2회)이 끝까지 돌 수 있도록 함수 최대 실행 시간을 늘린다.
export const maxDuration = 300;

function safeSecretEqual(input: string, secret: string): boolean {
  const a = Buffer.from(input, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.ADMIN_TEST_BYPASS_KEY?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "테스트 모드가 활성화되어 있지 않습니다." },
      { status: 404 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: SERVICE_UNAVAILABLE_MESSAGE },
      { status: 503 }
    );
  }

  try {
    let raw: Record<string, unknown>;
    try {
      raw = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "올바른 JSON 형식이 아닙니다." },
        { status: 400 }
      );
    }

    const testKey = typeof raw.testKey === "string" ? raw.testKey.trim() : "";
    if (!testKey || !safeSecretEqual(testKey, secret)) {
      return NextResponse.json(
        { error: "테스트 비밀코드가 일치하지 않습니다." },
        { status: 403 }
      );
    }

    const parsed = CreateOrderRequestSchema.safeParse({
      productCode: raw.productCode,
      sajuInput: raw.sajuInput,
      locale: raw.locale,
      agreeRefund: true,
      agreeAge14: true,
      payerBirthYear: raw.payerBirthYear ?? 1990,
    });

    if (!parsed.success) {
      const messages = extractValidationMessages(parsed.error) ?? [
        "요청 형식이 올바르지 않습니다.",
      ];
      return NextResponse.json({ error: messages[0], messages }, { status: 400 });
    }

    const req = parsed.data;
    const locale = normalizeLocale(req.locale);

    let normalizedSajuInput: Record<string, unknown>;
    let sajuJson: { me: SajuResult } | { me: SajuResult; partner: SajuResult };

    if (req.productCode === "COMPATIBILITY") {
      const meInput = withSajuPolicy(req.sajuInput.me as SajuInput);
      const partnerInput = withSajuPolicy(req.sajuInput.partner as SajuInput);
      const meResult = calculateManseryeok(meInput);
      const partnerResult = calculateManseryeok(partnerInput);
      normalizedSajuInput = { me: meInput, partner: partnerInput, locale };
      sajuJson = { me: meResult, partner: partnerResult };
    } else {
      const meInput = withSajuPolicy(req.sajuInput as SajuInput);
      const meResult = calculateManseryeok(meInput);
      normalizedSajuInput = { ...meInput, locale };
      sajuJson = { me: meResult };
    }

    const { data: product, error: prodError } = await supabaseAdmin
      .from("products")
      .select("id, code, title, sale_price, is_active")
      .eq("code", req.productCode)
      .eq("is_active", true)
      .single();

    if (prodError || !product) {
      console.error("[POST /api/orders/test-bypass] product lookup failed:", prodError, "code:", req.productCode);
      return NextResponse.json(
        {
          error: prodError
            ? `DB 상품 조회 오류: ${prodError.message} (${prodError.code ?? "no-code"})`
            : `유효하지 않거나 판매 중지된 상품입니다. (code: ${req.productCode})`,
        },
        { status: prodError ? 500 : 404 }
      );
    }

    const nowIso = new Date().toISOString();
    const paymentId = generatePaymentId();

    const { error: insertError } = await supabaseAdmin.from("orders").insert({
      payment_id: paymentId,
      product_id: product.id,
      amount: product.sale_price,
      status: "READY",
      saju_input: normalizedSajuInput,
      terms_version: BIZ_INFO.termsVersion,
      terms_agreed_at: nowIso,
      refund_consent_at: nowIso,
      age14_confirmed_at: nowIso,
    });

    if (insertError) throw insertError;

    try {
      const { error: localeError } = await supabaseAdmin
        .from("orders")
        .update({ locale })
        .eq("payment_id", paymentId);
      if (localeError && localeError.code !== "42703" && localeError.code !== "PGRST204") {
        console.error("[POST /api/orders/test-bypass] locale update skipped:", localeError.message);
      }
    } catch {
      // 003 마이그레이션 미실행 시 무시
    }

    const candidateToken = crypto.randomUUID();
    const { data: rpcRows, error: rpcError } = await supabaseAdmin.rpc(
      "confirm_order_atomic",
      {
        p_payment_id: paymentId,
        p_pg_tid: "ADMIN_TEST_BYPASS",
        p_paid_at: nowIso,
        p_access_token: candidateToken,
        p_saju_json: sajuJson,
      }
    );

    if (rpcError || !rpcRows || rpcRows.length === 0) {
      throw rpcError || new Error("confirm_order_atomic RPC 반환값 누락");
    }

    const row = rpcRows[0] as {
      result_status: string;
      order_id: string | null;
      access_token: string | null;
    };

    if (!row.order_id || !row.access_token) {
      throw new Error(`테스트 주문 확정 실패: ${row.result_status}`);
    }

    const confirmedOrderId = row.order_id;
    after(async () => {
      try {
        await generateAndSaveReport(confirmedOrderId);
      } catch (bgErr) {
        console.error("[test-bypass after generateAndSaveReport]", bgErr);
      }
    });

    return NextResponse.json({
      ok: true,
      paymentId,
      accessToken: row.access_token,
      reportUrl: `/report/${row.access_token}`,
    });
  } catch (err) {
    const validationMessages = extractValidationMessages(err);
    if (validationMessages) {
      return NextResponse.json(
        { error: validationMessages[0], messages: validationMessages },
        { status: 400 }
      );
    }
    console.error("[POST /api/orders/test-bypass]", err);
    const detail =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message?: unknown }).message)
          : String(err);
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : undefined;
    return NextResponse.json(
      { error: `테스트 주문 오류: ${detail}${code ? ` (${code})` : ""}` },
      { status: 500 }
    );
  }
}
