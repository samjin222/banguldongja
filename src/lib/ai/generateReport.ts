// src/lib/ai/generateReport.ts
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { SajuResult } from "@/lib/saju/manseryeok";
import type { ProductCode } from "@/lib/saju/validation";
import type { Locale } from "@/lib/i18n/config";
import { getGenAI, getReportModel, isAiConfigured } from "./gemini";
import { getPortoneClient } from "@/lib/portone/client";
import { normalizeLocale } from "@/lib/i18n/config";
import {
  EXPECTED_SECTION_IDS,
  buildPartUserPrompt,
  buildSystemPrompt,
  getReportPartSpecs,
  type ReportPartSpec,
} from "./prompts";
import {
  getGeminiPartSchema,
  getProductReportZod,
  getReportPartZod,
} from "./schemas";

/**
 * 파트별 호출 하나에 허용하는 시간.
 * 프리미엄 분량(1,000~1,600자 × 여러 목차)을 thinking 포함해 여유 있게 끝내도록 90초로 늘렸다.
 * (라우트 maxDuration 300초 안에서 파트별 최대 2회 시도까지 안전하게 들어온다.)
 */
const ATTEMPT_TIMEOUT_MS = 150_000;
/** 한 파트가 실패했을 때 같은 실행 안에서 한 번 더 시도 */
const PART_MAX_ATTEMPTS = 2;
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

/** 한 파트(목차 묶음 + 지정 필드)를 Gemini로 생성하고 해당 파트 스키마로 검증한다. */
async function generateReportPart(
  part: ReportPartSpec,
  productCode: ProductCode,
  payload: { me: SajuResult; partner?: SajuResult },
  locale: Locale,
  orderId: string
): Promise<Record<string, unknown>> {
  const partSchema = getGeminiPartSchema(part, locale);
  const partZod = getReportPartZod(part, locale);
  const systemPrompt = buildSystemPrompt(locale);
  const model = getReportModel();
  let lastErr = "Unknown AI error";

  for (let attempt = 1; attempt <= PART_MAX_ATTEMPTS; attempt++) {
    const startedAt = Date.now();
    try {
      const prompt = buildPartUserPrompt(
        productCode,
        part,
        payload,
        locale,
        attempt === 1 ? undefined : lastErr.slice(0, 800)
      );

      const response = await withTimeout(
        getGenAI().models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: "application/json",
            responseSchema: partSchema,
            thinkingConfig: {
              // gemini-3.6-flash 기본값(MEDIUM)은 파트 B(12개월 메타)에서 지연되므로 LOW로 최적화
              thinkingLevel: "LOW" as never,
            },
          },
        }),
        ATTEMPT_TIMEOUT_MS
      );

      const rawText = response.text;
      if (!rawText) throw new Error("AI 응답 본문이 비어 있습니다.");

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new Error("AI 응답을 JSON으로 파싱하지 못했습니다.");
      }

      const validated = partZod.parse(parsedJson) as Record<string, unknown>;
      console.log(
        `[generateReport] order=${orderId} part=${part.key} model=${model} attempt=${attempt} ok in ${Date.now() - startedAt}ms`
      );
      return validated;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      console.error(
        `[generateReport] order=${orderId} part=${part.key} model=${model} attempt=${attempt} failed after ${Date.now() - startedAt}ms:`,
        lastErr.slice(0, 500)
      );
      if (attempt < PART_MAX_ATTEMPTS) {
        await sleep(attempt * 1_000);
      }
    }
  }

  throw new Error(lastErr);
}

/** 파트별 결과를 하나의 리포트 JSON으로 합친다. sections는 EXPECTED_SECTION_IDS 순서로 정렬한다. */
function mergeReportParts(
  productCode: ProductCode,
  parts: readonly ReportPartSpec[],
  partResults: Record<string, unknown>[]
): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  const sections: Array<Record<string, unknown>> = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const res = partResults[i];
    if (!res) continue;

    if (Array.isArray(res.sections)) {
      sections.push(...(res.sections as Array<Record<string, unknown>>));
    }
    if (part.includeHeadline) {
      merged.summaryHeadline = res.summaryHeadline;
      merged.keywords = res.keywords;
      merged.luckyGuide = res.luckyGuide;
      merged.closingMessage = res.closingMessage;
    }
    if (part.includeCompatibilityMeta) merged.compatibilityMeta = res.compatibilityMeta;
    if (part.includeNewYearMeta) merged.newYearMeta = res.newYearMeta;
    if (part.includeWealthMeta) merged.wealthMeta = res.wealthMeta;
  }

  const expectedOrder = EXPECTED_SECTION_IDS[productCode];
  sections.sort((a, b) => {
    const ai = expectedOrder.indexOf(String(a.id));
    const bi = expectedOrder.indexOf(String(b.id));
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
  });
  merged.sections = sections;
  return merged;
}

export async function generateAndSaveReport(
  orderId: string,
  options?: { allowAutoRefundOnFinalFail?: boolean }
): Promise<void> {
  const allowAutoRefundOption = options?.allowAutoRefundOnFinalFail ?? true;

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
        pg_tid,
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
    pg_tid: string | null;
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

  // 관리자 테스트 바이패스 주문은 실제 결제가 아니므로 PortOne 자동 환불을 시도하지 않는다.
  const isAdminTestBypass = orderInfo.pg_tid === "ADMIN_TEST_BYPASS";
  const allowAutoRefund = allowAutoRefundOption && !isAdminTestBypass;

  /**
   * 최종 실패 처리.
   * - 실제 결제 주문: PortOne 자동 전액 환불 → 성공 시 CANCELLED, 실패·미확정 시 REFUND_PENDING + 알림
   * - 테스트 바이패스 주문: 환불 시도 없이 report만 FAILED + 정확한 에러 메시지 기록
   */
  const finalizeFailure = async (reason: string) => {
    if (allowAutoRefund) {
      await autoRefundOrder(orderInfo.id, orderInfo.payment_id, report.id, reason);
      return;
    }

    await supabaseAdmin
      .from("reports")
      .update({ status: "FAILED", error_message: reason })
      .eq("id", report.id);

    if (!isAdminTestBypass) {
      await sendOpsAlert("리포트 생성 실패 (자동 환불 비활성)", {
        orderId: orderInfo.id,
        paymentId: orderInfo.payment_id,
        reportId: report.id,
        reason,
      });
    } else {
      console.error(
        `[generateAndSaveReport] 관리자 테스트 바이패스 주문 생성 실패 (환불 시도 없음): order=${orderInfo.id} reason=${reason}`
      );
    }
  };

  let currentAttemptCount = report.attempt_count ?? 0;

  // 이전 실행 누적 횟수가 이미 상한에 도달한 경우 즉시 최종 실패 처리
  if (currentAttemptCount >= MAX_TOTAL_ATTEMPTS) {
    const capMsg = `최대 재시도 횟수(${MAX_TOTAL_ATTEMPTS}회) 초과`;
    await finalizeFailure(capMsg);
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

  const parts = getReportPartSpecs(productCode);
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
      const runStartedAt = Date.now();
      try {
        await supabaseAdmin
          .from("reports")
          .update({
            started_at: new Date().toISOString(),
            attempt_count: currentAttemptCount,
          })
          .eq("id", report.id);

        console.log(
          `[generateAndSaveReport] order=${orderId} product=${productCode} locale=${orderLocale} model=${getReportModel()} parts=${parts
            .map((p) => p.key)
            .join("+")} start`
        );

        // 핵심: 파트별 병렬 생성 (BUNDLE_ALL 3파트, BUNDLE_NY_WEALTH 2파트, 단품 2파트)
        const settled = await Promise.allSettled(
          parts.map((part) =>
            generateReportPart(part, productCode, payload, orderLocale, orderId)
          )
        );

        const failures = settled
          .map((s, i) =>
            s.status === "rejected"
              ? `파트 ${parts[i].key}: ${
                  s.reason instanceof Error ? s.reason.message : String(s.reason)
                }`
              : null
          )
          .filter((v): v is string => Boolean(v));

        if (failures.length > 0) {
          throw new Error(failures.join(" / "));
        }

        const partResults = settled.map(
          (s) => (s as PromiseFulfilledResult<Record<string, unknown>>).value
        );
        const merged = mergeReportParts(productCode, parts, partResults);

        // 합친 최종 결과를 기존 전체 리포트 스키마(목차 순서·글자 수·메타 규칙)로 최종 검증
        const validated = zodValidator.parse(merged);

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

        console.log(
          `[generateAndSaveReport] order=${orderId} completed in ${Date.now() - runStartedAt}ms`
        );
        return;
      } catch (err) {
        lastErrorMsg = err instanceof Error ? err.message : String(err);
        console.error(
          `[generateAndSaveReport] order=${orderId} totalAttempt=${currentAttemptCount} failed after ${Date.now() - runStartedAt}ms:`,
          lastErrorMsg.slice(0, 800)
        );
        if (attempt < MAX_ATTEMPTS_PER_RUN && currentAttemptCount < MAX_TOTAL_ATTEMPTS) {
          await sleep(attempt * 1_000);
        }
      }
    }
  }

  await finalizeFailure(lastErrorMsg);
}
