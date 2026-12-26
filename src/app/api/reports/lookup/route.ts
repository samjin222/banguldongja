// src/app/api/reports/lookup/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
  supabaseAdmin,
} from "@/lib/supabase/admin";
import { PAYMENT_ID_REGEX } from "@/lib/orders/paymentId";
import { checkRateLimit, getClientIp } from "@/lib/http/rateLimit";

const LookupSchema = z.object({
  paymentId: z
    .string()
    .trim()
    .regex(PAYMENT_ID_REGEX, "올바른 주문번호 형식이 아닙니다."),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: SERVICE_UNAVAILABLE_MESSAGE }, { status: 503 });
  }

  try {
    // IP 기준 Rate Limit (분당 10회) — Upstash Redis, 미설정 시 인메모리 폴백
    const ip = getClientIp(request);
    const rl = await checkRateLimit("bangul:lookup:rl", ip, 10);
    if (!rl.success) {
      return NextResponse.json(
        { error: "조회 요청이 너무 많습니다. 1분 후 다시 시도해 주세요." },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSec) },
        }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "올바른 JSON 형식이 아닙니다." },
        { status: 400 }
      );
    }

    const parsed = LookupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "주문번호를 확인해 주세요." },
        { status: 400 }
      );
    }

    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select(
        `
        payment_id,
        amount,
        status,
        paid_at,
        purged_at,
        access_token,
        products!inner ( code, title ),
        reports ( status, expires_at )
      `
      )
      .eq("payment_id", parsed.data.paymentId)
      .maybeSingle();

    if (error) throw error;
    if (!order) {
      return NextResponse.json(
        { error: "일치하는 주문번호를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    if (order.status === "REFUND_PENDING") {
      return NextResponse.json(
        {
          status: "REFUND_PENDING",
          paymentId: order.payment_id,
          error:
            "리포트 생성 오류로 환불 처리를 확인 중인 주문입니다. 고객센터로 문의해 주세요.",
        },
        { status: 409 }
      );
    }

    if (order.status === "READY") {
      return NextResponse.json(
        { error: "결제가 완료되지 않은 주문입니다." },
        { status: 403 }
      );
    }

    if (order.status === "CANCELLED" || order.status === "FAILED") {
      return NextResponse.json(
        { error: "취소되었거나 완료되지 않은 주문입니다." },
        { status: 403 }
      );
    }

    // 허용 상태(PAID / PARTIAL_CANCELLED) 외에는 기본 차단
    if (order.status !== "PAID" && order.status !== "PARTIAL_CANCELLED") {
      return NextResponse.json(
        { error: "조회할 수 없는 주문 상태입니다." },
        { status: 403 }
      );
    }

    const report = Array.isArray(order.reports) ? order.reports[0] : order.reports;
    const isExpired =
      Boolean(order.purged_at) ||
      (report?.expires_at && new Date(report.expires_at).getTime() < Date.now());

    if (isExpired) {
      return NextResponse.json(
        { error: "열람 기간(90일)이 만료되어 자동 파기된 리포트입니다." },
        { status: 410 }
      );
    }

    if (!order.access_token) {
      console.error("[lookup] 결제 완료 주문에 access_token 누락:", order.payment_id);
      return NextResponse.json(
        { error: "리포트 조회 링크를 확인하는 중 오류가 발생했습니다." },
        { status: 500 }
      );
    }

    const product = order.products as unknown as { code: string; title: string };
    return NextResponse.json({
      paymentId: order.payment_id,
      productTitle: product.title,
      productCode: product.code,
      amount: order.amount,
      paidAt: order.paid_at,
      isPartialCancelled: order.status === "PARTIAL_CANCELLED",
      reportStatus: report?.status ?? "GENERATING",
      expiresAt: report?.expires_at ?? null,
      reportUrl: `/report/${order.access_token}`,
    });
  } catch (err) {
    console.error("[POST /api/reports/lookup]", err);
    return NextResponse.json(
      { error: "주문 조회 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
