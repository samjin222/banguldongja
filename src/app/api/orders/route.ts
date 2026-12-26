// src/app/api/orders/route.ts
import { NextResponse } from "next/server";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
  supabaseAdmin,
} from "@/lib/supabase/admin";
import { calculateManseryeok } from "@/lib/saju/manseryeok";
import { withSajuPolicy } from "@/lib/saju/policy";
import { BIZ_INFO } from "@/lib/config/bizInfo";
import { getLocalizedProductTitle } from "@/lib/config/products";
import { generatePaymentId } from "@/lib/orders/paymentId";
import {
  CreateOrderRequestSchema,
  extractValidationMessages,
} from "@/lib/saju/validation";
import { normalizeLocale } from "@/lib/i18n/config";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: SERVICE_UNAVAILABLE_MESSAGE, messages: [SERVICE_UNAVAILABLE_MESSAGE] },
      { status: 503 }
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          error: "올바른 JSON 형식이 아닙니다.",
          messages: ["올바른 JSON 형식이 아닙니다."],
        },
        { status: 400 }
      );
    }

    const parsed = CreateOrderRequestSchema.safeParse(body);
    if (!parsed.success) {
      const messages = extractValidationMessages(parsed.error) ?? [
        "주문 요청 형식이 올바르지 않습니다.",
      ];
      return NextResponse.json({ error: messages[0], messages }, { status: 400 });
    }

    const req = parsed.data;
    const locale = normalizeLocale(req.locale);
    let normalizedSajuInput: Record<string, unknown>;
    if (req.productCode === "COMPATIBILITY") {
      const meInput = withSajuPolicy(req.sajuInput.me);
      const partnerInput = withSajuPolicy(req.sajuInput.partner);
      calculateManseryeok(meInput);
      calculateManseryeok(partnerInput);
      // locale은 별도 컬럼(003 마이그레이션, 선택)이 없어도 유지되도록 saju_input JSONB 안에도 함께 저장한다.
      normalizedSajuInput = { me: meInput, partner: partnerInput, locale };
    } else {
      const meInput = withSajuPolicy(req.sajuInput);
      calculateManseryeok(meInput);
      normalizedSajuInput = { ...meInput, locale };
    }

    const { data: product, error: prodError } = await supabaseAdmin
      .from("products")
      .select("id, code, title, sale_price, is_active")
      .eq("code", req.productCode)
      .eq("is_active", true)
      .single();

    if (prodError || !product) {
      return NextResponse.json(
        { error: "유효하지 않거나 판매 중지된 상품입니다." },
        { status: 404 }
      );
    }

    const nowIso = new Date().toISOString();
    const paymentId = generatePaymentId();

    // orders.locale 컬럼은 003_add_locale.sql 실행 전에는 없을 수 있으므로 insert에는 넣지 않는다.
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

    // 003 마이그레이션으로 locale 컬럼이 생겨 있으면 함께 기록한다(없으면 조용히 건너뜀).
    try {
      const { error: localeError } = await supabaseAdmin
        .from("orders")
        .update({ locale })
        .eq("payment_id", paymentId);
      if (localeError && localeError.code !== "42703" && localeError.code !== "PGRST204") {
        console.error("[POST /api/orders] locale column update skipped:", localeError.message);
      }
    } catch {
      // 컬럼 미존재 등은 주문 생성에 영향을 주지 않는다.
    }

    return NextResponse.json({
      paymentId,
      orderName: getLocalizedProductTitle(product.code, locale, product.title),
      totalAmount: product.sale_price,
      currency: "CURRENCY_KRW",
    });
  } catch (err) {
    const validationMessages = extractValidationMessages(err);
    if (validationMessages) {
      return NextResponse.json(
        { error: validationMessages[0], messages: validationMessages },
        { status: 400 }
      );
    }
    console.error("[POST /api/orders]", err);
    return NextResponse.json(
      { error: "주문 생성 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
