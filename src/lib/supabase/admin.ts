import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase Service Role 클라이언트.
 * - 모듈을 import하는 것만으로는 아무 것도 하지 않는다(환경 변수 없이 빌드 통과).
 * - 실제 호출 시점에 환경 변수가 없으면 SupabaseNotConfiguredError를 던진다.
 * - 브라우저에는 절대 포함되지 않도록 서버 코드(route handler, server module)에서만 사용한다.
 */
export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Supabase 환경 변수(NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)가 설정되지 않았습니다."
    );
    this.name = "SupabaseNotConfiguredError";
  }
}

function getSupabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || undefined;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

let cachedClient: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (cachedClient) return cachedClient;
  const url = getSupabaseUrl();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new SupabaseNotConfiguredError();
  }
  cachedClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedClient;
}

export const supabaseAdmin: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getClient();
    const value = Reflect.get(client as object, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

/** 라우트 핸들러에서 공통으로 쓰는 503 안내 응답 본문 */
export const SERVICE_UNAVAILABLE_MESSAGE =
  "지금은 서버 설정 준비 중이라 이 기능을 이용할 수 없어요. 잠시 후 다시 시도해 주세요.";
