// src/lib/portone/verifyPayment.ts
import crypto from "crypto";
import { after } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { calculateManseryeok, type SajuInput, type SajuResult } from "@/lib/saju/manseryeok";
import { withSajuPolicy } from "@/lib/saju/policy";
import type { ProductCode } from "@/lib/saju/validation";
import { generateAndSaveReport } from "@/lib/ai/generateReport";
import { getPortoneClient } from "@/lib/portone/client";

export interface VerifyResult {
  ok: boolean;
  status:
    | "PAID"
    | "ALREADY_PAID"
    | "NOT_PAID"
    | "AMOUNT_MISMATCH"
    | "ORDER_NOT_FOUND"
    | "ORDER_NOT_PAYABLE";
  accessToken?: string;
  message?: string;
}

function computeOrderSajuJson(
  productCode: ProductCode,
  rawSajuInput: unknown
): { me: SajuResult } | { me: SajuResult; partner: SajuResult } {
  if (productCode === "COMPATIBILITY") {
    const pair = rawSajuInput as { me: SajuInput; partner: SajuInput };
    if (!pair?.me || !pair?.partner) {
      throw new Error("궁합 주문에 본인/상대방 생년월일 정보가 누락되었습니다.");
    }
    return {
      me: calculateManseryeok(withSajuPolicy(pair.me)),
      partner: calculateManseryeok(withSajuPolicy(pair.partner)),
    };
  }
  const single =
    typeof rawSajuInput === "object" && rawSajuInput !== null && "me" in rawSajuInput
      ? (rawSajuInput as { me: SajuInput }).me
      : (rawSajuInput as SajuInput);

  return { me: calculateManseryeok(withSajuPolicy(single)) };
}

export async function verifyAndConfirmPayment(paymentId: string): Promise<VerifyResult> {
  // 1. 주문 + 상품 코드 조회
  const { data: order, error: orderError } = await supabaseAdmin
    .from("orders")
    .select(
      `
      id,
      payment_id,
      amount,
      status,
      saju_input,
      access_token,
      products!inner ( code )
    `
    )
    .eq("payment_id", paymentId)
    .maybeSingle();

  if (orderError || !order) {
    return {
      ok: false,
      status: "ORDER_NOT_FOUND",
      message: "주문 정보를 찾을 수 없습니다.",
    };
  }

  if (order.status === "PAID") {
    return { ok: true, status: "ALREADY_PAID", accessToken: order.access_token };
  }

  if (order.status !== "READY") {
    return {
      ok: false,
      status: "ORDER_NOT_PAYABLE",
      message: "취소되었거나 결제할 수 없는 상태의 주문입니다.",
    };
  }

  // 2. 포트원 V2 단건 실결제 조회
  const portoneClient = getPortoneClient();
  const payment = await portoneClient.payment.getPayment({ paymentId });

  if (payment.status !== "PAID") {
    return {
      ok: false,
      status: "NOT_PAID",
      message: `결제가 완료되지 않은 상태입니다. (${String(payment.status)})`,
    };
  }

  // 3. 금액·통화 교차 검증 (불일치 시 즉시 망취소)
  const paidAmount = payment.amount.total;
  if (paidAmount !== order.amount || payment.currency !== "KRW") {
    try {
      await portoneClient.payment.cancelPayment({
        paymentId,
        reason: `결제 금액 불일치 자동 취소 (주문:${order.amount}, 실결제:${paidAmount})`,
      });
    } catch (cancelErr) {
      console.error("[verifyPayment] 망취소 API 실패:", cancelErr);
    }

    await supabaseAdmin
      .from("orders")
      .update({ status: "CANCELLED", pg_tid: payment.pgTxId ?? null })
      .eq("id", order.id);

    return {
      ok: false,
      status: "AMOUNT_MISMATCH",
      message: "결제 금액이 주문 정보와 일치하지 않아 자동 취소되었습니다.",
    };
  }

  // 4. 만세력 계산 (단품 / 궁합 분기)
  const productCode = (order.products as unknown as { code: ProductCode }).code;
  const sajuJson = computeOrderSajuJson(productCode, order.saju_input);
  const candidateToken = order.access_token || crypto.randomUUID();

  // 5. 단일 트랜잭션 RPC: report(GENERATING) 선삽입 + order READY->PAID 확정
  const { data: rpcRows, error: rpcError } = await supabaseAdmin.rpc(
    "confirm_order_atomic",
    {
      p_payment_id: paymentId,
      p_pg_tid: payment.pgTxId ?? null,
      p_paid_at: payment.paidAt ?? new Date().toISOString(),
      p_access_token: candidateToken,
      p_saju_json: sajuJson,
    }
  );

  if (rpcError || !rpcRows || rpcRows.length === 0) {
    throw rpcError || new Error("confirm_order_atomic RPC 반환값 누락");
  }

  const row = rpcRows[0] as {
    result_status: "PAID" | "ALREADY_PAID" | "ORDER_NOT_PAYABLE" | "ORDER_NOT_FOUND";
    order_id: string | null;
    access_token: string | null;
  };

  if (row.result_status === "ORDER_NOT_PAYABLE") {
    return {
      ok: false,
      status: "ORDER_NOT_PAYABLE",
      message: "이미 취소되었거나 결제 불가 상태인 주문입니다.",
    };
  }

  if (row.result_status === "ORDER_NOT_FOUND") {
    return {
      ok: false,
      status: "ORDER_NOT_FOUND",
      message: "주문을 찾을 수 없습니다.",
    };
  }

  if (row.result_status === "ALREADY_PAID") {
    return {
      ok: true,
      status: "ALREADY_PAID",
      accessToken: row.access_token ?? candidateToken,
    };
  }

  // 6. 백그라운드 AI 생성 (after 예외가 외부로 전파되지 않도록 try/catch 보호)
  const confirmedOrderId = row.order_id!;
  after(async () => {
    try {
      await generateAndSaveReport(confirmedOrderId);
    } catch (bgErr) {
      console.error("[after generateAndSaveReport]", bgErr);
    }
  });

  return {
    ok: true,
    status: "PAID",
    accessToken: row.access_token ?? candidateToken,
  };
}
