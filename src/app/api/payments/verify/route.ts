// src/app/api/payments/verify/route.ts
import { NextResponse } from "next/server";
import { verifyAndConfirmPayment } from "@/lib/portone/verifyPayment";
import { isPortOneConfigured } from "@/lib/portone/client";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
} from "@/lib/supabase/admin";

// after() 백그라운드 AI 생성(파트별 병렬, 파트당 최대 90초×2회)이 끝까지 돌 수 있도록 상향
export const maxDuration = 300;

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isPortOneConfigured()) {
    return NextResponse.json({ error: SERVICE_UNAVAILABLE_MESSAGE }, { status: 503 });
  }

  try {
    let body: { paymentId?: unknown };
    try {
      body = (await request.json()) as { paymentId?: unknown };
    } catch {
      return NextResponse.json(
        { error: "올바른 JSON 형식이 아닙니다." },
        { status: 400 }
      );
    }

    const paymentId =
      typeof body.paymentId === "string" ? body.paymentId.trim() : "";
    if (!paymentId) {
      return NextResponse.json(
        { error: "paymentId가 필요합니다." },
        { status: 400 }
      );
    }

    const result = await verifyAndConfirmPayment(paymentId);

    if (!result.ok) {
      const httpStatus =
        result.status === "ORDER_NOT_FOUND"
          ? 404
          : result.status === "ORDER_NOT_PAYABLE"
            ? 409
            : 400;
      return NextResponse.json(result, { status: httpStatus });
    }

    return NextResponse.json({
      ok: true,
      status: result.status,
      accessToken: result.accessToken,
      reportUrl: `/report/${result.accessToken}`,
    });
  } catch (err) {
    console.error("[POST /api/payments/verify]", err);
    return NextResponse.json(
      { error: "결제 검증 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
