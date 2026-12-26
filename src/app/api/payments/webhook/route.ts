// src/app/api/payments/webhook/route.ts
import { NextResponse } from "next/server";
import * as PortOne from "@portone/server-sdk";
import { verifyAndConfirmPayment } from "@/lib/portone/verifyPayment";
import { getPortoneClient } from "@/lib/portone/client";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
  supabaseAdmin,
} from "@/lib/supabase/admin";

// Transaction.Paid 웹훅이 verifyAndConfirmPayment → after() AI 생성을 이어 돌릴 수 있도록 상향
export const maxDuration = 300;

export async function POST(request: Request) {
  const webhookSecret = process.env.PORTONE_WEBHOOK_SECRET;
  if (!isSupabaseConfigured() || !webhookSecret) {
    return NextResponse.json({ error: SERVICE_UNAVAILABLE_MESSAGE }, { status: 503 });
  }

  const rawBody = await request.text();
  const headers = Object.fromEntries(request.headers.entries());

  let webhook: Awaited<ReturnType<typeof PortOne.Webhook.verify>>;
  try {
    webhook = await PortOne.Webhook.verify(webhookSecret, rawBody, headers);
  } catch (err) {
    console.warn("[Webhook] 서명 검증 실패:", err);
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
  }

  if (PortOne.Webhook.isUnrecognizedWebhook(webhook)) {
    return NextResponse.json({ received: true });
  }

  // webhook-id 중복 방지 기록
  const webhookId = request.headers.get("webhook-id");
  const paymentId =
    "paymentId" in webhook.data ? (webhook.data.paymentId as string) : null;

  if (webhookId) {
    const { error: dupErr } = await supabaseAdmin.from("payment_events").insert({
      provider: "portone",
      event_id: webhookId,
      event_type: webhook.type,
      payment_id: paymentId,
    });

    if (dupErr) {
      // Postgres unique_violation(23505)이면 이미 처리한 웹훅이므로 즉시 200 응답
      if (dupErr.code === "23505") {
        return NextResponse.json({ received: true, duplicate: true });
      }
      throw dupErr;
    }
  }

  try {
    switch (webhook.type) {
      case "Transaction.Paid": {
        await verifyAndConfirmPayment(webhook.data.paymentId);
        break;
      }
      case "Transaction.Cancelled": {
        await supabaseAdmin
          .from("orders")
          .update({ status: "CANCELLED" })
          .eq("payment_id", webhook.data.paymentId);
        break;
      }
      case "Transaction.PartialCancelled": {
        // 포트원 V2 웹훅 data에는 취소 금액이 없다(paymentId·cancellationId만 제공).
        // 결제 단건 조회로 누적 취소 금액(amount.cancelled)을 확인해 기록한다.
        let cancelledAmt = 0;
        try {
          const payment = await getPortoneClient().payment.getPayment({
            paymentId: webhook.data.paymentId,
          });
          const amountInfo = (
            payment as unknown as { amount?: { cancelled?: number } }
          ).amount;
          if (typeof amountInfo?.cancelled === "number") {
            cancelledAmt = amountInfo.cancelled;
          }
        } catch (fetchErr) {
          console.error("[Webhook] 부분취소 금액 조회 실패:", fetchErr);
        }

        await supabaseAdmin
          .from("orders")
          .update({
            status: "PARTIAL_CANCELLED",
            ...(cancelledAmt > 0 ? { partial_cancelled_amount: cancelledAmt } : {}),
          })
          .eq("payment_id", webhook.data.paymentId);
        break;
      }
      case "Transaction.Failed": {
        await supabaseAdmin
          .from("orders")
          .update({ status: "FAILED" })
          .eq("payment_id", webhook.data.paymentId)
          .eq("status", "READY");
        break;
      }
      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[Webhook] 처리 실패:", err);
    // 재전송 시 재처리되도록 기록 삭제 후 500 반환
    if (webhookId) {
      await supabaseAdmin
        .from("payment_events")
        .delete()
        .eq("provider", "portone")
        .eq("event_id", webhookId);
    }
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
