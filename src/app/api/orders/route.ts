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
import { generatePaymentId } from "@/lib/orders/paymentId";
import {
  CreateOrderRequestSchema,
  extractValidationMessages,
} from "@/lib/saju/validation";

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
    let normalizedSajuInput: unknown;
    if (req.productCode === "COMPATIBILITY") {
      const meInput = withSajuPolicy(req.sajuInput.me);
      const partnerInput = withSajuPolicy(req.sajuInput.partner);
      calculateManseryeok(meInput);
      calculateManseryeok(partnerInput);
      normalizedSajuInput = { me: meInput, partner: partnerInput };
    } else {
      const meInput = withSajuPolicy(req.sajuInput);
      calculateManseryeok(meInput);
      normalizedSajuInput = meInput;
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

    return NextResponse.json({
      paymentId,
      orderName: product.title,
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
