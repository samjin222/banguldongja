import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CAPACITY_RETRY_BASE_MS,
  CAPACITY_RETRY_JITTER_MS,
  generatePartWithResilience,
  isCapacityError,
  type PartAttemptArgs,
} from "@/lib/ai/generateReport";
import {
  DEFAULT_FALLBACK_REPORT_MODEL,
  getFallbackReportModel,
} from "@/lib/ai/gemini";

/** @google/genai ApiError와 같은 모양(HTTP status + JSON 메시지)의 503 오류 */
function apiError503() {
  const err = new Error(
    JSON.stringify({
      error: {
        code: 503,
        message:
          "This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.",
        status: "UNAVAILABLE",
      },
    })
  ) as Error & { status: number };
  err.name = "ApiError";
  err.status = 503;
  return err;
}

function apiError429() {
  const err = new Error(
    JSON.stringify({
      error: { code: 429, message: "Quota exceeded", status: "RESOURCE_EXHAUSTED" },
    })
  ) as Error & { status: number };
  err.name = "ApiError";
  err.status = 429;
  return err;
}

function makeLogger() {
  return {
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  };
}

const PRIMARY = "gemini-3.6-flash";
const FALLBACK = "gemini-3.5-flash-lite";
const OK = { sections: [{ id: "temperament" }] };

afterEach(() => {
  delete process.env.GEMINI_FALLBACK_MODEL;
});

describe("isCapacityError — 503/429/과부하 오류 판별", () => {
  it("ApiError(status 503 + UNAVAILABLE JSON 메시지)를 감지한다", () => {
    expect(isCapacityError(apiError503())).toBe(true);
  });

  it("429/RESOURCE_EXHAUSTED, high demand, overloaded 문구를 감지한다", () => {
    expect(isCapacityError(apiError429())).toBe(true);
    expect(isCapacityError({ status: 429, message: "Too many requests" })).toBe(true);
    expect(isCapacityError(new Error("The model is overloaded"))).toBe(true);
    expect(isCapacityError(new Error("high demand, try again later"))).toBe(true);
    expect(isCapacityError(new Error('{"error":{"code":503}}'))).toBe(true);
    expect(isCapacityError(new Error("RESOURCE_EXHAUSTED: quota"))).toBe(true);
  });

  it("스키마/파싱/타임아웃 등 일반 오류는 과부하 오류로 보지 않는다", () => {
    expect(isCapacityError(new Error("AI 응답을 JSON으로 파싱하지 못했습니다."))).toBe(false);
    expect(isCapacityError(new Error("AI timeout (150000ms)"))).toBe(false);
    expect(isCapacityError(new Error("Invalid input: expected string, received undefined"))).toBe(
      false
    );
    expect(isCapacityError(null)).toBe(false);
    expect(isCapacityError(undefined)).toBe(false);
  });
});

describe("generatePartWithResilience — 503 재시도 + 예비 모델 폴백", () => {
  it("503이면 2.5~4초 backoff 후 기본 모델로 1회 재시도해 완주한다", async () => {
    const calls: PartAttemptArgs[] = [];
    const sleep = vi.fn(async (_ms: number) => {});
    const logger = makeLogger();

    const outcome = await generatePartWithResilience({
      orderId: "o1",
      partKey: "B",
      primaryModel: PRIMARY,
      fallbackModel: FALLBACK,
      sleep,
      random: () => 0.5,
      logger,
      runAttempt: async (args) => {
        calls.push(args);
        if (calls.length === 1) throw apiError503();
        return OK;
      },
    });

    expect(outcome.validated).toBe(OK);
    expect(outcome.fallbackUsed).toBe(false);
    expect(outcome.model).toBe(PRIMARY);
    expect(outcome.primaryAttempts).toBe(2);
    expect(calls.map((c) => c.model)).toEqual([PRIMARY, PRIMARY]);
    expect(calls.map((c) => c.useThinkingConfig)).toEqual([true, true]);
    // 지터 포함 대기: 2500 + 0.5*1500 = 3250ms
    expect(sleep).toHaveBeenCalledTimes(1);
    const waited = sleep.mock.calls[0][0] as number;
    expect(waited).toBe(CAPACITY_RETRY_BASE_MS + 0.5 * CAPACITY_RETRY_JITTER_MS);
    expect(waited).toBeGreaterThanOrEqual(2_500);
    expect(waited).toBeLessThanOrEqual(2_500 + CAPACITY_RETRY_JITTER_MS);
  });

  it("503이 두 번 계속되면 예비 모델로 자동 폴백하고, 폴백 호출은 thinkingConfig 없이(useThinkingConfig=false) 실행한다", async () => {
    const calls: PartAttemptArgs[] = [];
    const sleep = vi.fn(async (_ms: number) => {});
    const logger = makeLogger();

    const outcome = await generatePartWithResilience({
      orderId: "o2",
      partKey: "B",
      primaryModel: PRIMARY,
      fallbackModel: FALLBACK,
      sleep,
      random: () => 0,
      logger,
      runAttempt: async (args) => {
        calls.push(args);
        if (args.model === PRIMARY) throw apiError503();
        return OK;
      },
    });

    expect(outcome.validated).toBe(OK);
    expect(outcome.fallbackUsed).toBe(true);
    expect(outcome.model).toBe(FALLBACK);
    expect(outcome.primaryAttempts).toBe(2);
    expect(outcome.fallbackAttempts).toBe(1);
    expect(calls.map((c) => c.model)).toEqual([PRIMARY, PRIMARY, FALLBACK]);
    expect(calls.map((c) => c.useThinkingConfig)).toEqual([true, true, false]);
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep.mock.calls[0][0]).toBe(2_500);

    // 폴백 전환과 폴백 성공이 서버 로그에 명확히 남는다
    const warnLogs = logger.warn.mock.calls.map((c) => String(c[0])).join("\n");
    expect(warnLogs).toContain(`fallback to ${FALLBACK}`);
    expect(warnLogs).toContain(`fallback model=${FALLBACK}`);
    expect(warnLogs).toContain("(primary gemini-3.6-flash unavailable)");
  });

  it("429(RESOURCE_EXHAUSTED)도 같은 경로로 폴백한다", async () => {
    const calls: PartAttemptArgs[] = [];
    const outcome = await generatePartWithResilience({
      orderId: "o3",
      partKey: "A",
      primaryModel: PRIMARY,
      fallbackModel: FALLBACK,
      sleep: async () => {},
      random: () => 0.99,
      logger: makeLogger(),
      runAttempt: async (args) => {
        calls.push(args);
        if (args.model === PRIMARY) throw apiError429();
        return OK;
      },
    });
    expect(outcome.fallbackUsed).toBe(true);
    expect(calls.map((c) => c.model)).toEqual([PRIMARY, PRIMARY, FALLBACK]);
  });

  it("폴백 모델도 첫 시도에 503이면 한 번 더 기다렸다 재시도해 완주한다", async () => {
    const calls: PartAttemptArgs[] = [];
    const sleep = vi.fn(async (_ms: number) => {});
    let fallbackTries = 0;

    const outcome = await generatePartWithResilience({
      orderId: "o4",
      partKey: "B",
      primaryModel: PRIMARY,
      fallbackModel: FALLBACK,
      sleep,
      random: () => 0,
      logger: makeLogger(),
      runAttempt: async (args) => {
        calls.push(args);
        if (args.model === PRIMARY) throw apiError503();
        fallbackTries += 1;
        if (fallbackTries === 1) throw apiError503();
        return OK;
      },
    });

    expect(outcome.fallbackUsed).toBe(true);
    expect(outcome.fallbackAttempts).toBe(2);
    expect(calls.map((c) => c.model)).toEqual([PRIMARY, PRIMARY, FALLBACK, FALLBACK]);
    expect(calls.map((c) => c.useThinkingConfig)).toEqual([true, true, false, false]);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it("스키마/파싱 오류(비-과부하)는 폴백하지 않고 retryNote를 붙여 기본 모델로 재시도한다", async () => {
    const calls: PartAttemptArgs[] = [];
    const sleep = vi.fn(async (_ms: number) => {});
    const logger = makeLogger();

    const outcome = await generatePartWithResilience({
      orderId: "o5",
      partKey: "A",
      primaryModel: PRIMARY,
      fallbackModel: FALLBACK,
      sleep,
      logger,
      runAttempt: async (args) => {
        calls.push(args);
        if (calls.length === 1) throw new Error("AI 응답을 JSON으로 파싱하지 못했습니다.");
        return OK;
      },
    });

    expect(outcome.fallbackUsed).toBe(false);
    expect(outcome.model).toBe(PRIMARY);
    expect(calls.map((c) => c.model)).toEqual([PRIMARY, PRIMARY]);
    expect(calls[0].retryNote).toBeUndefined();
    expect(calls[1].retryNote).toContain("JSON으로 파싱하지 못했습니다");
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(sleep.mock.calls[0][0]).toBe(1_000);
    const warnLogs = logger.warn.mock.calls.map((c) => String(c[0])).join("\n");
    expect(warnLogs).not.toContain("fallback to");
  });

  it("비-과부하 오류가 두 번 나면 예비 모델을 쓰지 않고 실패한다", async () => {
    const calls: PartAttemptArgs[] = [];
    const logger = makeLogger();
    await expect(
      generatePartWithResilience({
        orderId: "o6",
        partKey: "A",
        primaryModel: PRIMARY,
        fallbackModel: FALLBACK,
        sleep: async () => {},
        logger,
        runAttempt: async (args) => {
          calls.push(args);
          throw new Error("Invalid schema");
        },
      })
    ).rejects.toThrow("Invalid schema");
    expect(calls.map((c) => c.model)).toEqual([PRIMARY, PRIMARY]);
  });

  it("예비 모델명이 비어 있거나 기본 모델과 같으면 폴백하지 않고 실패한다", async () => {
    const calls: PartAttemptArgs[] = [];
    await expect(
      generatePartWithResilience({
        orderId: "o7",
        partKey: "B",
        primaryModel: PRIMARY,
        fallbackModel: PRIMARY,
        sleep: async () => {},
        logger: makeLogger(),
        runAttempt: async (args) => {
          calls.push(args);
          throw apiError503();
        },
      })
    ).rejects.toThrow(/UNAVAILABLE/);
    expect(calls.map((c) => c.model)).toEqual([PRIMARY, PRIMARY]);
  });

  it("기본 모델 1회차 스키마 오류 → 2회차 503이면, 그때도 예비 모델로 폴백한다", async () => {
    const calls: PartAttemptArgs[] = [];
    const outcome = await generatePartWithResilience({
      orderId: "o8",
      partKey: "B",
      primaryModel: PRIMARY,
      fallbackModel: FALLBACK,
      sleep: async () => {},
      random: () => 0,
      logger: makeLogger(),
      runAttempt: async (args) => {
        calls.push(args);
        if (args.model === FALLBACK) return OK;
        if (calls.length === 1) throw new Error("schema mismatch");
        throw apiError503();
      },
    });
    expect(outcome.fallbackUsed).toBe(true);
    expect(calls.map((c) => c.model)).toEqual([PRIMARY, PRIMARY, FALLBACK]);
  });
});

describe("예비 모델 환경변수 (GEMINI_FALLBACK_MODEL)", () => {
  it("기본값은 gemini-3.5-flash-lite", () => {
    expect(DEFAULT_FALLBACK_REPORT_MODEL).toBe("gemini-3.5-flash-lite");
    expect(getFallbackReportModel()).toBe("gemini-3.5-flash-lite");
  });

  it("환경변수로 교체할 수 있고 off/none이면 폴백을 끈다", () => {
    process.env.GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite-custom";
    expect(getFallbackReportModel()).toBe("gemini-3.5-flash-lite-custom");
    process.env.GEMINI_FALLBACK_MODEL = "off";
    expect(getFallbackReportModel()).toBe("");
    process.env.GEMINI_FALLBACK_MODEL = "none";
    expect(getFallbackReportModel()).toBe("");
  });
});
