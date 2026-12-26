// src/lib/ai/generateReport.ts
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { SajuResult } from "@/lib/saju/manseryeok";
import type { ProductCode } from "@/lib/saju/validation";
import { getGenAI, isAiConfigured } from "./gemini";
import { getPortoneClient } from "@/lib/portone/client";
import { normalizeLocale } from "@/lib/i18n/config";
import { buildSystemPrompt, buildUserPrompt } from "./prompts";
import { getGeminiResponseSchema, getProductReportZod } from "./schemas";

const ATTEMPT_TIMEOUT_MS = 50_000;
const MAX_ATTEMPTS_PER_RUN = 1;
const MAX_TOTAL_ATTEMPTS = 6;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`AI timeout (${ms}ms)`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function sendOpsAlert(title: string, details: Record<string, string | number>) {
  const webhookUrl = process.env.OPS_ALERT_WEBHOOK_URL;
  const bodyText = `[방울동자 운영 알림] ${title}\n${Object.entries(details)
    .map(([k, v]) => `- ${k}: ${v}`)
    .join("\n")}`;

  console.error(bodyText);
  if (!webhookUrl) return;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_000);
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: bodyText }),
      signal: controller.signal,
    });
  } catch (alertErr) {
    console.error("[sendOpsAlert] webhook 전송 실패:", alertErr);
  } finally {
    clearTimeout(timer);
  }
}

async function autoRefundOrder(
  orderId: string,
  paymentId: string,
  reportId: string,
  reason: string
) {
  let refundSucceeded = false;
  let refundNote = "";

  try {
    const cancelRes = await getPortoneClient().payment.cancelPayment({
      paymentId,
      reason: `방울동자 리포트 생성 실패 자동 전액 환불: ${reason.slice(0, 80)}`,
    });

    const cancelStatus = (
      cancelRes as unknown as { cancellation?: { status?: string } } | undefined
    )?.cancellation?.status;

    if (cancelStatus === "SUCCEEDED") {
      refundSucceeded = true;
      refundNote = "자동 전액 환불 완료(SUCCEEDED)";
    } else {
      refundNote = `환불 미확정(cancellation.status=${cancelStatus ?? "UNKNOWN"}) — 포트원 콘솔 수동 확인 필요`;
    }
  } catch (refundErr) {
    console.error("[autoRefundOrder] PortOne cancel failed:", refundErr);
    refundNote = `자동 환불 API 실패: ${
      refundErr instanceof Error ? refundErr.message : String(refundErr)
    }`;
  }

  if (refundSucceeded) {
    await supabaseAdmin
      .from("orders")
      .update({ status: "CANCELLED" })
      .eq("id", orderId)
      .in("status", ["PAID", "READY", "REFUND_PENDING"]);
  } else {
    // 환불 실패·미확정 시 절대 CANCELLED로 바꾸지 않고 REFUND_PENDING으로 유지 + 운영자 알림
    await supabaseAdmin
      .from("orders")
      .update({ status: "REFUND_PENDING" })
      .eq("id", orderId)
      .in("status", ["PAID", "READY"]);

    await sendOpsAlert("자동 환불 실패·미확정 (수동 확인 필요)", {
      orderId,
      paymentId,
      reportId,
      reason,
      refundNote,
    });
  }

  await supabaseAdmin
    .from("reports")
    .update({
      status: "FAILED",
      error_message: `${reason} | ${refundNote}`,
    })
    .eq("id", reportId);
}

export async function generateAndSaveReport(
  orderId: string,
  options?: { allowAutoRefundOnFinalFail?: boolean }
): Promise<void> {
  const allowAutoRefund = options?.allowAutoRefundOnFinalFail ?? true;

  const { data: report, error } = await supabaseAdmin
    .from("reports")
    .select(
      `
      id,
      status,
      saju_json,
      attempt_count,
      orders!inner (
        id,
        payment_id,
        status,
        saju_input,
        products!inner ( code )
      )
    `
    )
    .eq("order_id", orderId)
    .single();

  if (error || !report) {
    console.error("[generateAndSaveReport] 레코드 없음:", orderId, error);
    return;
  }

  const orderInfo = report.orders as unknown as {
    id: string;
    payment_id: string;
    status: string;
    saju_input: unknown;
    products: { code: ProductCode };
  };

  if (
    report.status === "COMPLETED" ||
    orderInfo.status === "CANCELLED" ||
    orderInfo.status === "REFUND_PENDING"
  ) {
    return;
  }

  let currentAttemptCount = report.attempt_count ?? 0;

  // 이전 실행 누적 횟수가 이미 상한에 도달한 경우 즉시 최종 실패 처리
  if (currentAttemptCount >= MAX_TOTAL_ATTEMPTS) {
    const capMsg = `최대 재시도 횟수(${MAX_TOTAL_ATTEMPTS}회) 초과`;
    if (allowAutoRefund) {
      await autoRefundOrder(orderInfo.id, orderInfo.payment_id, report.id, capMsg);
    } else {
      await supabaseAdmin
        .from("reports")
        .update({ status: "FAILED", error_message: capMsg })
        .eq("id", report.id);
    }
    return;
  }

  const productCode = orderInfo.products.code;
  // 주문 언어는 orders.saju_input.locale에 항상 저장된다(003 마이그레이션 전에도 동작, 없으면 ko).
  const orderLocale =
    orderInfo.saju_input && typeof orderInfo.saju_input === "object"
      ? normalizeLocale((orderInfo.saju_input as { locale?: unknown }).locale)
      : "ko";
  const rawSaju = report.saju_json as
    | SajuResult
    | { me: SajuResult; partner?: SajuResult };
  const payload = "me" in rawSaju ? rawSaju : { me: rawSaju };

  const userPrompt = buildUserPrompt(productCode, payload, orderLocale);
  const responseSchema = getGeminiResponseSchema(productCode, orderLocale);
  const zodValidator = getProductReportZod(productCode, orderLocale);

  let lastErrorMsg = "Unknown AI error";

  if (!isAiConfigured()) {
    // API 키가 없으면 재시도해도 소용없으므로 즉시 최종 실패 처리로 넘어간다.
    lastErrorMsg = "AI 설정 누락(GEMINI_API_KEY 미설정)";
    console.error("[generateAndSaveReport]", lastErrorMsg, orderId);
  } else {
    for (
      let attempt = 1;
      attempt <= MAX_ATTEMPTS_PER_RUN && currentAttemptCount < MAX_TOTAL_ATTEMPTS;
      attempt++
    ) {
      currentAttemptCount += 1;
      try {
        await supabaseAdmin
          .from("reports")
          .update({
            started_at: new Date().toISOString(),
            attempt_count: currentAttemptCount,
          })
          .eq("id", report.id);

        const response = await withTimeout(
          getGenAI().models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: userPrompt,
            config: {
              systemInstruction: buildSystemPrompt(orderLocale),
              responseMimeType: "application/json",
              responseSchema,
              temperature: 0.7,
            },
          }),
          ATTEMPT_TIMEOUT_MS
        );

        const rawText = response.text;
        if (!rawText) throw new Error("AI 응답 본문이 비어 있습니다.");

        const parsedJson = JSON.parse(rawText);
        const validated = zodValidator.parse(parsedJson);

        const { error: updateErr } = await supabaseAdmin
          .from("reports")
          .update({
            result_json: validated,
            status: "COMPLETED",
            error_message: null,
            completed_at: new Date().toISOString(),
          })
          .eq("id", report.id);

        if (updateErr) throw updateErr;
        return;
      } catch (err) {
        lastErrorMsg = err instanceof Error ? err.message : String(err);
        console.error(
          `[generateAndSaveReport] order=${orderId} totalAttempt=${currentAttemptCount}:`,
          lastErrorMsg
        );
        if (attempt < MAX_ATTEMPTS_PER_RUN && currentAttemptCount < MAX_TOTAL_ATTEMPTS) {
          await sleep(attempt * 1_000);
        }
      }
    }
  }

  if (allowAutoRefund) {
    await autoRefundOrder(orderInfo.id, orderInfo.payment_id, report.id, lastErrorMsg);
  } else {
    await supabaseAdmin
      .from("reports")
      .update({ status: "FAILED", error_message: lastErrorMsg })
      .eq("id", report.id);
    await sendOpsAlert("리포트 생성 실패 (자동 환불 비활성)", {
      orderId: orderInfo.id,
      paymentId: orderInfo.payment_id,
      reportId: report.id,
      reason: lastErrorMsg,
    });
  }
}
