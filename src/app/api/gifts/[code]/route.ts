// src/app/api/gifts/[code]/route.ts
// 선물권 상태 조회 (v3.20) — 선물 받는 사람의 /gift/[code] 화면이 호출합니다.
// - 상태: READY(사용 가능) | USED(사용 완료) | EXPIRED(만료) | REFUNDED(환불) | NOT_FOUND
// - 보안: 이미 사용된 선물이어도 used_report_token·used_order_id 는 절대 노출하지 않습니다.
//   받은 사람은 수령 직후 결과 화면에서 안내하는 다시보기 링크·주문번호로만 재열람합니다.
import { NextResponse } from "next/server";
import {
  isSupabaseConfigured,
  SERVICE_UNAVAILABLE_MESSAGE,
  supabaseAdmin,
} from "@/lib/supabase/admin";
import { getCatalogProduct, getProductText } from "@/lib/config/products";
import { normalizeLocale } from "@/lib/i18n/config";
import { isValidGiftCode, normalizeGiftCode } from "@/lib/gift/giftCode";
import { checkRateLimit, getClientIp } from "@/lib/http/rateLimit";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

type GiftState = "READY" | "USED" | "EXPIRED" | "REFUNDED";

interface GiftRow {
  code: string;
  product_code: string;
  status: string;
  sender_name: string | null;
  gift_message: string | null;
  expires_at: string;
  created_at: string;
  used_at: string | null;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: SERVICE_UNAVAILABLE_MESSAGE },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const { code: rawCode } = await context.params;
  const code = normalizeGiftCode(rawCode);
  if (!isValidGiftCode(code)) {
    return NextResponse.json(
      { status: "NOT_FOUND", error: "선물 링크를 찾을 수 없어요." },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  try {
    // IP 기준 Rate Limit (분당 60회) — 코드 무작위 대입 방지
    const ip = getClientIp(request);
    const rl = await checkRateLimit("bangul:gift:lookup", ip, 60);
    if (!rl.success) {
      return NextResponse.json(
        { error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            "Retry-After": String(rl.retryAfterSec),
          },
        }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("gift_codes")
      .select(
        "code, product_code, status, sender_name, gift_message, expires_at, created_at, used_at"
      )
      .eq("code", code)
      .maybeSingle();

    if (error) {
      console.error("[GET /api/gifts/[code]]", error);
      return NextResponse.json(
        { error: "선물 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    if (!data) {
      return NextResponse.json(
        { status: "NOT_FOUND", error: "선물 링크를 찾을 수 없어요." },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const gift = data as unknown as GiftRow;
    let state: GiftState;
    if (gift.status === "USED") {
      state = "USED";
    } else if (gift.status === "REFUNDED") {
      state = "REFUNDED";
    } else if (gift.status !== "READY") {
      state = "REFUNDED";
    } else if (new Date(gift.expires_at).getTime() <= Date.now()) {
      state = "EXPIRED";
    } else {
      state = "READY";
    }

    const locale = normalizeLocale(
      new URL(request.url).searchParams.get("locale")
    );
    let productTitle: string;
    const catalogProduct = getCatalogProduct(gift.product_code);
    if (catalogProduct) {
      productTitle = getProductText(catalogProduct, locale).title;
    } else {
      const { data: product } = await supabaseAdmin
        .from("products")
        .select("title")
        .eq("code", gift.product_code)
        .maybeSingle();
      productTitle =
        (product as { title?: string } | null)?.title ?? gift.product_code;
    }

    return NextResponse.json(
      {
        status: state,
        code: gift.code,
        productCode: gift.product_code,
        productTitle,
        senderName: gift.sender_name,
        giftMessage: gift.gift_message,
        expiresAt: gift.expires_at,
        createdAt: gift.created_at,
        usedAt: state === "USED" ? gift.used_at : null,
        alreadyUsed: state === "USED",
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error("[GET /api/gifts/[code]]", err);
    return NextResponse.json(
      { error: "선물 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
