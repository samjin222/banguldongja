// src/app/api/reports/[token]/route.ts
import { NextResponse, after } from "next/server";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
  supabaseAdmin,
} from "@/lib/supabase/admin";
import { generateAndSaveReport } from "@/lib/ai/generateReport";
import { extractReportSajuCharts, type SajuChartData } from "@/lib/saju/chart";
import { buildSajuPreviewFromInput } from "@/lib/saju/chartCompute";

// POST 재시도 시 after() AI 생성(파트별 병렬, 파트당 최대 90초×2회)이 끝까지 돌 수 있도록 상향
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: SERVICE_UNAVAILABLE_MESSAGE }, { status: 503 });
  }

  try {
    const { token } = await context.params;

    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select(
        `
        id,
        payment_id,
        status,
        purged_at,
        saju_input,
        products!inner ( code, title ),
        reports (
          status,
          saju_json,
          result_json,
          error_message,
          expires_at,
          completed_at
        )
      `
      )
      .eq("access_token", token)
      .maybeSingle();

    if (error) {
      console.error("[GET /api/reports/[token]]", error);
      return NextResponse.json({ error: "조회 중 오류가 발생했습니다." }, { status: 500 });
    }

    if (!order) {
      return NextResponse.json(
        { error: "존재하지 않는 조회 링크입니다." },
        { status: 404 }
      );
    }

    if (order.status === "READY") {
      return NextResponse.json(
        { status: "READY", message: "결제가 완료되지 않은 주문입니다." },
        { status: 403 }
      );
    }

    if (order.status === "CANCELLED" || order.status === "FAILED") {
      return NextResponse.json(
        {
          status: "CANCELLED",
          message: "취소되었거나 환불 처리된 주문입니다.",
        },
        { status: 403 }
      );
    }

    if (order.status === "REFUND_PENDING") {
      return NextResponse.json(
        {
          status: "REFUND_PENDING",
          message:
            "리포트 생성 오류로 자동 환불을 확인·처리 중입니다. 카드 취소 문자를 받지 못하셨다면 주문번호와 함께 고객센터로 문의해 주세요.",
        },
        { status: 409 }
      );
    }

    const report = Array.isArray(order.reports) ? order.reports[0] : order.reports;

    if (
      order.purged_at ||
      (report?.expires_at && new Date(report.expires_at).getTime() < Date.now())
    ) {
      return NextResponse.json(
        {
          status: "EXPIRED",
          message: "열람 기간(90일)이 만료되어 개인정보 보호를 위해 자동 파기되었습니다.",
        },
        { status: 410 }
      );
    }

    if (!report || report.status === "GENERATING") {
      return NextResponse.json({ status: "GENERATING" }, { status: 202 });
    }

    if (report.status === "FAILED") {
      return NextResponse.json(
        {
          status: "FAILED",
          message:
            report.error_message ||
            "풀이 생성 중 오류가 발생했습니다. 다시 시도하거나 고객센터로 문의해 주세요.",
        },
        { status: 200 }
      );
    }

    // 사주 원국 카드 데이터 — 최신 리포트는 reports.saju_json 에 4기둥·오행 분포가 모두 들어 있다.
    // 구버전 리포트처럼 saju_json 에 원국 데이터가 없으면 orders.saju_input 으로 엔진을 다시 돌려
    // sajuPreview(4기둥·오행 분포·세운·엔진 버전·서머타임 메타만, 개인 식별 정보 제외)로 내려준다.
    let sajuPreview: { me: SajuChartData; partner?: SajuChartData } | null = null;
    if (!extractReportSajuCharts(report.saju_json).me) {
      sajuPreview = buildSajuPreviewFromInput(order.saju_input);
    }

    return NextResponse.json({
      status: "COMPLETED",
      paymentId: order.payment_id,
      isPartialCancelled: order.status === "PARTIAL_CANCELLED",
      product: order.products,
      saju: report.saju_json,
      ...(sajuPreview ? { sajuPreview } : {}),
      report: report.result_json,
      completedAt: report.completed_at,
    });
  } catch (err) {
    console.error("[GET /api/reports/[token]]", err);
    return NextResponse.json({ error: "조회 중 오류가 발생했습니다." }, { status: 500 });
  }
}

// 실패한 리포트 수동 재시도 (조건부 업데이트로 동시 중복 클릭 시 409 반환)
export async function POST(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: SERVICE_UNAVAILABLE_MESSAGE }, { status: 503 });
  }

  try {
    const { token } = await context.params;

    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("id, status")
      .eq("access_token", token)
      .maybeSingle();

    if (!order || order.status !== "PAID") {
      return NextResponse.json(
        { error: "재시도할 수 없는 주문 상태입니다." },
        { status: 403 }
      );
    }

    const { data: locked, error } = await supabaseAdmin
      .from("reports")
      .update({ status: "GENERATING", started_at: new Date().toISOString() })
      .eq("order_id", order.id)
      .eq("status", "FAILED")
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: "상태 갱신 실패" }, { status: 500 });
    }

    if (!locked) {
      return NextResponse.json(
        { error: "이미 생성 중이거나 완료된 리포트입니다." },
        { status: 409 }
      );
    }

    after(async () => {
      try {
        await generateAndSaveReport(order.id);
      } catch (bgErr) {
        console.error("[after retry generateAndSaveReport]", bgErr);
      }
    });

    return NextResponse.json({ status: "GENERATING" }, { status: 202 });
  } catch (err) {
    console.error("[POST /api/reports/[token]]", err);
    return NextResponse.json({ error: "재시도 요청 중 오류가 발생했습니다." }, { status: 500 });
  }
}
