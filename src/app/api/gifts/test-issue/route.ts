// src/app/api/gifts/test-issue/route.ts
// 관리자 전용 "테스트 선물권" 발급 API (v3.20).
// - Vercel 환경변수 ADMIN_TEST_BYPASS_KEY가 설정되어 있을 때만 활성화되며,
//   미설정 시 항상 404를 반환해 운영 환경에서는 완전히 잠깁니다.
// - 실결제(포트원) 연동 전이므로 buyer_order_id: null 인 테스트 선물권만 발급합니다.
import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
  supabaseAdmin,
} from "@/lib/supabase/admin";
import { PRODUCT_CODES, LocaleZodSchema } from "@/lib/saju/validation";
import { getLocalizedProductTitle } from "@/lib/config/products";
import { resolveSiteUrl } from "@/lib/config/bizInfo";
import { normalizeLocale } from "@/lib/i18n/config";
import {
  DEFAULT_GIFT_EXPIRY_DAYS,
  buildGiftPath,
  buildGiftShareMessage,
  buildGiftUrl,
  computeGiftExpiry,
  generateGiftCode,
  sanitizeGiftMessage,
  sanitizeGiftSenderName,
} from "@/lib/gift/giftCode";

const GiftIssueRequestSchema = z.object({
  testKey: z.string().trim().min(1, "관리자 테스트 키를 입력해 주세요."),
  productCode: z.enum(PRODUCT_CODES, { error: "유효하지 않은 상품 코드입니다." }),
  senderName: z.string().nullable().optional(),
  giftMessage: z.string().nullable().optional(),
  locale: LocaleZodSchema.optional(),
});

function safeSecretEqual(input: string, secret: string): boolean {
  const a = Buffer.from(input, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * 선물 링크에 넣을 사이트 origin 을 정한다.
 * - BIZ_INFO.domain 이 실제 도메인으로 채워져 있으면 그 값을 최우선으로 쓴다.
 * - 브라우저 Origin 헤더보다 요청이 도착한 호스트(x-forwarded-host/host)를 우선해
 *   외부에서 임의의 Origin 으로 링크를 바꿔치기할 수 없게 한다.
 */
function resolveRequestOrigin(request: Request): string {
  const configured = resolveSiteUrl();
  if (configured) return configured;

  const firstHeader = (name: string) => {
    const raw = request.headers.get(name);
    if (!raw) return "";
    return raw.split(",")[0]?.trim() ?? "";
  };

  const host = firstHeader("x-forwarded-host") || firstHeader("host");
  if (host) {
    // Vercel 배포별 임시 미리보기 주소(예: banguldongja-n4lr0e85q-bangul.vercel.app)는
    // Protected Deployment 로 잠겨 카톡 등에서 열리지 않으므로 대표 공개 주소로 치환한다.
    if (/^banguldongja-[a-z0-9-]+-[a-z0-9-]+\.vercel\.app$/i.test(host)) {
      return "https://banguldongja.vercel.app";
    }
    const proto = firstHeader("x-forwarded-proto") || "https";
    return `${proto}://${host}`;
  }

  try {
    return new URL(request.url).origin;
  } catch {
    return "https://banguldongja.vercel.app";
  }
}

function giftDbErrorHint(code?: string): string {
  if (code === "42P01" || code === "PGRST205") {
    return " (004_gift_codes.sql 마이그레이션을 먼저 실행해 주세요)";
  }
  if (code === "42501") {
    return " (gift_codes 의 service_role 권한 SQL을 확인해 주세요)";
  }
  return "";
}

export async function POST(request: Request) {
  const secret = process.env.ADMIN_TEST_BYPASS_KEY?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "테스트 모드가 활성화되어 있지 않습니다." },
      { status: 404 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: SERVICE_UNAVAILABLE_MESSAGE },
      { status: 503 }
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "올바른 JSON 형식이 아닙니다." },
        { status: 400 }
      );
    }

    const parsed = GiftIssueRequestSchema.safeParse(body);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((issue) => {
        const path = issue.path.length ? `[${issue.path.join(".")}] ` : "";
        return `${path}${issue.message}`;
      });
      return NextResponse.json(
        { error: messages[0] ?? "요청 형식이 올바르지 않습니다.", messages },
        { status: 400 }
      );
    }

    const req = parsed.data;
    if (!safeSecretEqual(req.testKey, secret)) {
      return NextResponse.json(
        { error: "테스트 비밀코드가 일치하지 않습니다." },
        { status: 403 }
      );
    }

    const locale = normalizeLocale(req.locale);
    const senderName = sanitizeGiftSenderName(req.senderName);
    const giftMessage = sanitizeGiftMessage(req.giftMessage);

    const { data: product, error: prodError } = await supabaseAdmin
      .from("products")
      .select("code, title, is_active")
      .eq("code", req.productCode)
      .eq("is_active", true)
      .maybeSingle();

    if (prodError) throw prodError;
    if (!product) {
      return NextResponse.json(
        { error: "유효하지 않거나 판매 중지된 상품입니다." },
        { status: 404 }
      );
    }

    const expiresAt = computeGiftExpiry(new Date(), DEFAULT_GIFT_EXPIRY_DAYS);

    // 코드 충돌(23505) 시 최대 5번 새 코드로 재시도
    let issuedCode: string | null = null;
    let lastInsertError: { message?: string; code?: string } | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateGiftCode();
      const { error: insertError } = await supabaseAdmin.from("gift_codes").insert({
        code: candidate,
        product_code: product.code,
        status: "READY",
        buyer_order_id: null,
        sender_name: senderName,
        gift_message: giftMessage,
        expires_at: expiresAt,
      });

      if (!insertError) {
        issuedCode = candidate;
        break;
      }
      lastInsertError = insertError;
      if (insertError.code !== "23505") break;
    }

    if (!issuedCode) {
      const errCode = lastInsertError?.code;
      console.error("[POST /api/gifts/test-issue] insert failed:", lastInsertError);
      return NextResponse.json(
        {
          error: `테스트 선물권 발급 오류: ${
            lastInsertError?.message ?? "알 수 없는 오류"
          }${errCode ? ` (${errCode})` : ""}${giftDbErrorHint(errCode)}`,
        },
        { status: 500 }
      );
    }

    const origin = resolveRequestOrigin(request);
    const giftUrl = buildGiftUrl(origin, issuedCode);
    const productTitle = getLocalizedProductTitle(product.code, locale, product.title);
    const shareText = buildGiftShareMessage(
      {
        giftUrl,
        productTitle,
        senderName,
        giftMessage,
        expiresAt,
      },
      locale
    );

    return NextResponse.json({
      ok: true,
      code: issuedCode,
      productCode: product.code,
      productTitle,
      senderName,
      giftMessage,
      expiresAt,
      giftPath: buildGiftPath(issuedCode),
      giftUrl,
      shareText,
    });
  } catch (err) {
    console.error("[POST /api/gifts/test-issue]", err);
    const detail =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err !== null && "message" in err
          ? String((err as { message?: unknown }).message)
          : String(err);
    const code =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : undefined;
    return NextResponse.json(
      {
        error: `테스트 선물권 발급 오류: ${detail}${code ? ` (${code})` : ""}${giftDbErrorHint(code)}`,
      },
      { status: 500 }
    );
  }
}
