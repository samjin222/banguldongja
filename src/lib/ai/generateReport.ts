// src/lib/ai/generateReport.ts
import { ThinkingLevel, type GenerateContentConfig } from "@google/genai";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { SajuResult } from "@/lib/saju/manseryeok";
import type { ProductCode } from "@/lib/saju/validation";
import type { Locale } from "@/lib/i18n/config";
import {
  getFallbackReportModel,
  getGenAI,
  getReportModel,
  isAiConfigured,
} from "./gemini";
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

/**
 * 실제 포트원 결제가 아닌 주문의 pg_tid (v3.20).
 * - ADMIN_TEST_BYPASS: 관리자 결제 건너뛰기 테스트 주문
 * - GIFT_CODE: 선물권으로 생성된 주문 — 결제는 선물 구매 시점에 끝났고 이 주문의 payment_id는 포트원에 없다
 * - ADMIN_TEST_GIFT: 관리자 테스트 선물권으로 생성된 주문
 * 이런 주문은 PortOne 자동 환불(cancelPayment)을 시도하지 않는다(없는 paymentId 취소 실패 → REFUND_PENDING 방지).
 */
export const NON_BILLABLE_PG_TIDS = [
  "ADMIN_TEST_BYPASS",
  "GIFT_CODE",
  "ADMIN_TEST_GIFT",
] as const;

/** 포트원 자동 환불을 시도하면 안 되는 주문인지 판별한다. */
export function shouldSkipPortoneRefund(pgTid: string | null | undefined): boolean {
  return (
    typeof pgTid === "string" &&
    (NON_BILLABLE_PG_TIDS as readonly string[]).includes(pgTid)
  );
}

/** 운영자 알림까지 생략하는 관리자 테스트 전용 주문인지 판별한다. */
export function isAdminTestOrderPgTid(pgTid: string | null | undefined): boolean {
  return pgTid === "ADMIN_TEST_BYPASS" || pgTid === "ADMIN_TEST_GIFT";
}

/**
 * Gemini API 일시적 과부하(503 UNAVAILABLE / 429 RESOURCE_EXHAUSTED) 대응:
 * - 기본 모델 재시도 전 대기: 2.5초 + 0~1.5초 지터
 * - 재시도에도 계속 과부하면 GEMINI_FALLBACK_MODEL(기본 gemini-3.5-flash-lite)로 폴백
 */
export const CAPACITY_RETRY_BASE_MS = 2_500;
export const CAPACITY_RETRY_JITTER_MS = 1_500;
const CAPACITY_STATUS_CODES = new Set([429, 503]);
const CAPACITY_TEXT_PATTERN =
  /(UNAVAILABLE|RESOURCE[\s_]?EXHAUSTED|OVERLOADED|HIGH\s+DEMAND|SERVICE\s+UNAVAILABLE|TEMPORARILY\s+UNAVAILABLE|TRY\s+AGAIN\s+LATER)/i;
const CAPACITY_JSON_CODE_PATTERN = /["']?(?:code|status)["']?\s*[:=]\s*["']?(?:429|503)\b/i;

/**
 * "지금 잠깐 몰려서 안 됨" 성격의 오류인지 판별한다.
 * GoogleGenAI ApiError(status: 503, message: '{"error":{"code":503,"status":"UNAVAILABLE",...}}')나
 * 일반 Error 메시지에 같은 문구가 들어온 경우 모두 감지한다.
 */
export function isCapacityError(err: unknown): boolean {
  if (!err) return false;
  const seen = new Set<unknown>();
  const texts: string[] = [];
  const statuses: number[] = [];

  const inspect = (value: unknown, depth: number) => {
    if (value === null || value === undefined || depth > 4) return;
    if (typeof value === "string") {
      texts.push(value);
      return;
    }
    if (typeof value === "number") {
      statuses.push(value);
      return;
    }
    if (typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    const obj = value as Record<string, unknown>;
    for (const key of ["status", "code"] as const) {
      const v = obj[key];
      if (typeof v === "number") statuses.push(v);
      else if (typeof v === "string") texts.push(v);
    }
    for (const key of ["message", "name"] as const) {
      const v = obj[key];
      if (typeof v === "string") texts.push(v);
    }
    if (typeof obj.error === "string") texts.push(obj.error);
    else if (obj.error && typeof obj.error === "object") inspect(obj.error, depth + 1);
    if (obj.cause !== undefined) inspect(obj.cause, depth + 1);
  };
  inspect(err, 0);

  if (statuses.some((s) => CAPACITY_STATUS_CODES.has(s))) return true;
  const joined = texts.join(" ");
  return CAPACITY_TEXT_PATTERN.test(joined) || CAPACITY_JSON_CODE_PATTERN.test(joined);
}

export interface PartAttemptArgs {
  model: string;
  /** 기본 모델 호출에만 true. 예비(폴백) 모델은 thinkingConfig 없이 호출한다. */
  useThinkingConfig: boolean;
  /** 이전 시도에서 스키마/파싱 오류가 났을 때 되돌려 주는 안내 */
  retryNote?: string;
}

export interface GeneratePartResilienceOptions {
  orderId: string;
  partKey: string;
  primaryModel: string;
  /** 빈 문자열이거나 primary와 같으면 폴백하지 않는다 */
  fallbackModel: string;
  /** 주어진 모델로 한 번 생성·검증을 시도한다 */
  runAttempt: (args: PartAttemptArgs) => Promise<Record<string, unknown>>;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  logger?: Pick<Console, "log" | "warn" | "error">;
  primaryMaxAttempts?: number;
  fallbackMaxAttempts?: number;
}

export interface GeneratePartOutcome {
  validated: Record<string, unknown>;
  model: string;
  fallbackUsed: boolean;
  primaryAttempts: number;
  fallbackAttempts: number;
}

/**
 * 파트 하나를 생성하되, 503/429 등 일시적 용량 오류에는 backoff 재시도 →
 * 그래도 실패하면 예비 모델로 자동 폴백한다. (다른 파트는 건드리지 않는다)
 */
export async function generatePartWithResilience(
  opts: GeneratePartResilienceOptions
): Promise<GeneratePartOutcome> {
  const sleepFn = opts.sleep ?? sleep;
  const randomFn = opts.random ?? Math.random;
  const log = opts.logger ?? console;
  const primaryMax = opts.primaryMaxAttempts ?? PART_MAX_ATTEMPTS;
  const fallbackMax = opts.fallbackMaxAttempts ?? 2;
  const { orderId, partKey, primaryModel } = opts;
  const fallbackModel =
    opts.fallbackModel && opts.fallbackModel !== primaryModel ? opts.fallbackModel : "";

  let retryNote: string | undefined;
  let primaryAttempts = 0;
  let lastErr = "Unknown AI error";
  let lastWasCapacity = false;

  for (let attempt = 1; attempt <= primaryMax; attempt++) {
    primaryAttempts = attempt;
    const startedAt = Date.now();
    try {
      const validated = await opts.runAttempt({
        model: primaryModel,
        useThinkingConfig: true,
        retryNote,
      });
      log.log(
        `[generateReport] order=${orderId} part=${partKey} model=${primaryModel} attempt=${attempt} ok in ${Date.now() - startedAt}ms`
      );
      return {
        validated,
        model: primaryModel,
        fallbackUsed: false,
        primaryAttempts,
        fallbackAttempts: 0,
      };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      lastWasCapacity = isCapacityError(err);
      log.error(
        `[generateReport] order=${orderId} part=${partKey} model=${primaryModel} attempt=${attempt} failed after ${Date.now() - startedAt}ms${lastWasCapacity ? " (capacity/overload)" : ""}:`,
        lastErr.slice(0, 500)
      );
      if (attempt >= primaryMax) break;
      if (lastWasCapacity) {
        // 용량 과부하는 프롬프트 문제가 아니므로 같은 프롬프트로 짧게 기다렸다 재시도
        const delay = CAPACITY_RETRY_BASE_MS + Math.floor(randomFn() * CAPACITY_RETRY_JITTER_MS);
        log.warn(
          `[generateReport] order=${orderId} part=${partKey} model=${primaryModel} transient ${lastErr.slice(0, 120)} → retry in ${delay}ms`
        );
        await sleepFn(delay);
      } else {
        retryNote = lastErr.slice(0, 800);
        await sleepFn(attempt * 1_000);
      }
    }
  }

  // 예비 모델 폴백은 "기본 모델이 계속 과부하"인 경우에만 수행
  if (!lastWasCapacity || !fallbackModel) {
    throw new Error(lastErr);
  }

  log.warn(
    `[generateReport] order=${orderId} part=${partKey} primary model=${primaryModel} still unavailable after ${primaryAttempts} attempt(s) → fallback to ${fallbackModel} (thinkingConfig omitted)`
  );

  let fallbackAttempts = 0;
  let fallbackRetryNote: string | undefined;
  for (let attempt = 1; attempt <= fallbackMax; attempt++) {
    fallbackAttempts = attempt;
    const startedAt = Date.now();
    try {
      const validated = await opts.runAttempt({
        model: fallbackModel,
        useThinkingConfig: false,
        retryNote: fallbackRetryNote,
      });
      log.warn(
        `[generateReport] order=${orderId} part=${partKey} fallback model=${fallbackModel} attempt=${attempt} ok in ${Date.now() - startedAt}ms (primary ${primaryModel} unavailable)`
      );
      return {
        validated,
        model: fallbackModel,
        fallbackUsed: true,
        primaryAttempts,
        fallbackAttempts,
      };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      const capacity = isCapacityError(err);
      log.error(
        `[generateReport] order=${orderId} part=${partKey} fallback model=${fallbackModel} attempt=${attempt} failed after ${Date.now() - startedAt}ms${capacity ? " (capacity/overload)" : ""}:`,
        lastErr.slice(0, 500)
      );
      if (attempt >= fallbackMax) break;
      if (capacity) {
        const delay = CAPACITY_RETRY_BASE_MS + Math.floor(randomFn() * CAPACITY_RETRY_JITTER_MS);
        log.warn(
          `[generateReport] order=${orderId} part=${partKey} fallback model=${fallbackModel} transient ${lastErr.slice(0, 120)} → retry in ${delay}ms`
        );
        await sleepFn(delay);
      } else {
        fallbackRetryNote = lastErr.slice(0, 800);
        await sleepFn(attempt * 1_000);
      }
    }
  }
  throw new Error(lastErr);
}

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
  const primaryModel = getReportModel();
  const fallbackModel = getFallbackReportModel();

  const outcome = await generatePartWithResilience({
    orderId,
    partKey: part.key,
    primaryModel,
    fallbackModel,
    runAttempt: async ({ model, useThinkingConfig, retryNote }) => {
      const prompt = buildPartUserPrompt(productCode, part, payload, locale, retryNote);
      // 기본 모델은 thinkingLevel LOW로 지연을 줄이고, 예비 모델은 thinkingConfig를 아예 보내지 않는다
      // (gemini-3.5-flash-lite 등 thinkingLevel을 거부하는 모델에서도 안전하게 동작).
      const config: GenerateContentConfig = useThinkingConfig
        ? {
            systemInstruction: systemPrompt,
            responseMimeType: "application/json",
            responseSchema: partSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }
        : {
            systemInstruction: systemPrompt,
            responseMimeType: "application/json",
            responseSchema: partSchema,
          };

      const response = await withTimeout(
        getGenAI().models.generateContent({ model, contents: prompt, config }),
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

      return partZod.parse(parsedJson) as Record<string, unknown>;
    },
  });

  return outcome.validated;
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

  // 관리자 테스트·선물권 주문은 실제 결제 주문이 아니므로 PortOne 자동 환불을 시도하지 않는다.
  // (v3.20: GIFT_CODE / ADMIN_TEST_GIFT 포함 — 실패 시 report만 FAILED로 두고, 재시도는 /api/reports/[token] POST)
  const skipPortoneRefund = shouldSkipPortoneRefund(orderInfo.pg_tid);
  const isAdminTestOrder = isAdminTestOrderPgTid(orderInfo.pg_tid);
  const allowAutoRefund = allowAutoRefundOption && !skipPortoneRefund;

  /**
   * 최종 실패 처리.
   * - 실제 결제 주문: PortOne 자동 전액 환불 → 성공 시 CANCELLED, 실패·미확정 시 REFUND_PENDING + 알림
   * - 테스트 바이패스·선물권 주문: 환불 시도 없이 report만 FAILED + 정확한 에러 메시지 기록
   *   (선물권 GIFT_CODE는 환불 시도는 없지만 운영자가 알 수 있게 알림을 보낸다)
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

    if (!isAdminTestOrder) {
      await sendOpsAlert("리포트 생성 실패 (자동 환불 비활성)", {
        orderId: orderInfo.id,
        paymentId: orderInfo.payment_id,
        reportId: report.id,
        reason,
        pgTid: orderInfo.pg_tid ?? "null",
      });
    } else {
      console.error(
        `[generateAndSaveReport] 관리자 테스트 주문 생성 실패 (환불 시도 없음): order=${orderInfo.id} pg_tid=${orderInfo.pg_tid ?? "null"} reason=${reason}`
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
