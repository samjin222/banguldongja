// src/app/api/cron/recover/route.ts
import { NextResponse, after } from "next/server";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
  supabaseAdmin,
} from "@/lib/supabase/admin";
import { generateAndSaveReport } from "@/lib/ai/generateReport";

// after() 백그라운드 AI 생성(파트별 병렬, 파트당 최대 90초×2회)이 끝까지 돌 수 있도록 상향
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: SERVICE_UNAVAILABLE_MESSAGE }, { status: 503 });
  }

  const cronSecret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const twoMinutesAgo = new Date(Date.now() - 2 * 60_000).toISOString();

  // 2분 이상 멈춰 있는 GENERATING 리포트 중 가장 오래된 1건만 처리 (after로 위임)
  const { data: stuckRows, error } = await supabaseAdmin
    .from("reports")
    .select("id, order_id, orders!inner(status)")
    .eq("status", "GENERATING")
    .eq("orders.status", "PAID")
    .lt("started_at", twoMinutesAgo)
    .order("started_at", { ascending: true })
    .limit(1);

  if (error) {
    console.error("[cron/recover] select error:", error);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  const target = stuckRows?.[0];
  if (!target) {
    return NextResponse.json({ ok: true, queued: 0 });
  }

  // 낙관적 락: 중복 크론 실행 시 started_at을 갱신한 쪽만 처리
  const { data: claimed } = await supabaseAdmin
    .from("reports")
    .update({ started_at: new Date().toISOString() })
    .eq("id", target.id)
    .eq("status", "GENERATING")
    .lt("started_at", twoMinutesAgo)
    .select("id")
    .maybeSingle();

  if (!claimed) {
    return NextResponse.json({ ok: true, queued: 0 });
  }

  after(async () => {
    try {
      await generateAndSaveReport(target.order_id, {
        allowAutoRefundOnFinalFail: true,
      });
    } catch (err) {
      console.error("[cron/recover] after recover failed:", target.order_id, err);
    }
  });

  return NextResponse.json({
    ok: true,
    queued: 1,
    orderId: target.order_id,
  });
}
