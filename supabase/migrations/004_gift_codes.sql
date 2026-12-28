-- supabase/migrations/004_gift_codes.sql
-- 방울동자 v3.20 사주 선물권(기프티콘 링크) — gift_codes 테이블 + 원자적 사용 RPC
-- 실행 순서: 001 → 002 → 003 → 004 (Supabase SQL Editor에 아래 전체를 붙여넣고 Run)
-- ※ 여러 번 실행해도 안전하도록 작성했습니다(if not exists / create or replace / drop policy if exists).
-- ※ 이 파일은 003_add_locale.sql(orders.locale)을 아직 실행하지 않았어도 동작하도록 locale 컬럼을 보강합니다.

-- =========================================================
-- 0. orders.locale 컬럼 보강 (003 미실행 대비, 이미 있으면 그대로 둠)
-- =========================================================
alter table public.orders
  add column if not exists locale text not null default 'ko';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'orders_locale_check'
      and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_locale_check check (locale in ('ko', 'en', 'ja'));
  end if;
end
$$;

-- =========================================================
-- 1. 선물권 테이블 (gift_codes)
--    - 코드 1개 = 선물 링크 1개 = 1회 사용
--    - 선물하는 사람이 결제한 주문(buyer_order_id)과, 받는 사람이 사용해 만들어진
--      주문(used_order_id)을 연결합니다. 테스트 발급은 buyer_order_id가 null입니다.
-- =========================================================
create table if not exists public.gift_codes (
  code text primary key,
  product_code text not null references public.products (code),
  status text not null default 'READY'
    check (status in ('READY', 'USED', 'REFUNDED')),
  buyer_order_id uuid references public.orders (id) on delete set null,
  sender_name text,
  gift_message text,
  used_order_id uuid references public.orders (id) on delete set null,
  used_report_token text,
  expires_at timestamptz not null default (now() + interval '90 days'),
  created_at timestamptz not null default now(),
  used_at timestamptz,
  -- 코드 형식: 대문자·숫자 8자리 (혼동 문자 0/O/1/I 제외, 예: BG7K2P9Q)
  constraint gift_codes_code_format_check check (code ~ '^[A-Z0-9]{8}$'),
  constraint gift_codes_sender_name_len_check
    check (sender_name is null or char_length(sender_name) <= 30),
  constraint gift_codes_gift_message_len_check
    check (gift_message is null or char_length(gift_message) <= 300)
);

create index if not exists idx_gift_codes_status_expires
  on public.gift_codes (status, expires_at);
create index if not exists idx_gift_codes_buyer_order
  on public.gift_codes (buyer_order_id);
create index if not exists idx_gift_codes_used_order
  on public.gift_codes (used_order_id);

comment on table public.gift_codes is
  '방울동자 사주 선물권. 선물 링크(/gift/[code]) 1개당 1회 사용. 서버(service_role) 전용 테이블.';
comment on column public.gift_codes.status is
  'READY(사용 가능) | USED(사용 완료) | REFUNDED(환불)';
comment on column public.gift_codes.buyer_order_id is
  '선물을 결제한 구매자 주문 id. 관리자 테스트 발급은 null.';
comment on column public.gift_codes.used_report_token is
  '선물 사용으로 생성된 리포트의 access_token. 보안상 외부 API 응답에는 노출하지 않는다.';

-- =========================================================
-- 2. 행 수준 보안 (RLS)
--    - anon/authenticated 정책을 두지 않아 기본 거부(Deny All)
--    - Next.js 서버의 service_role 클라이언트만 접근
-- =========================================================
alter table public.gift_codes enable row level security;

-- =========================================================
-- 3. service_role 권한 부여 (과거 42501 permission denied 재발 방지)
-- =========================================================
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.gift_codes to service_role;
revoke all on table public.gift_codes from public, anon, authenticated;

-- =========================================================
-- 4. 원자적 선물권 사용 RPC (redeem_gift_code_atomic)
--    - status='READY' 이고 만료 전일 때만 USED 로 전환
--    - orders 생성(PAID·금액 0·pg_tid=GIFT_CODE/ADMIN_TEST_GIFT) + reports(GENERATING) 선삽입
--      을 한 트랜잭션으로 처리해 중복 클릭·재사용을 원천 차단
--    - 반환 result_status: REDEEMED | GIFT_NOT_FOUND | ALREADY_USED | REFUNDED
--                          | EXPIRED | NOT_REDEEMABLE | PRODUCT_NOT_FOUND
--    - ※ 002의 42702(column reference "order_id" is ambiguous) 재발 방지를 위해
--      #variable_conflict use_column 을 반드시 포함한다.
-- =========================================================
create or replace function public.redeem_gift_code_atomic(
  p_code text,
  p_payment_id text,
  p_access_token uuid,
  p_saju_input jsonb,
  p_saju_json jsonb,
  p_pg_tid text default 'GIFT_CODE',
  p_locale text default 'ko',
  p_terms_version text default '2026-12-24'
)
returns table (
  result_status text,
  order_id uuid,
  access_token uuid,
  product_code text
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_gift public.gift_codes%rowtype;
  v_product public.products%rowtype;
  v_order_id uuid;
  v_locale text;
  v_pg_tid text;
begin
  v_locale := case when p_locale in ('ko', 'en', 'ja') then p_locale else 'ko' end;
  v_pg_tid := coalesce(nullif(p_pg_tid, ''), 'GIFT_CODE');

  -- 같은 코드를 동시에 두 번 클릭해도 한 트랜잭션만 통과하도록 행 잠금
  select *
  into v_gift
  from public.gift_codes
  where code = p_code
  for update;

  if not found then
    return query select 'GIFT_NOT_FOUND'::text, null::uuid, null::uuid, null::text;
    return;
  end if;

  if v_gift.status = 'USED' then
    return query select 'ALREADY_USED'::text, null::uuid, null::uuid, v_gift.product_code;
    return;
  end if;

  if v_gift.status = 'REFUNDED' then
    return query select 'REFUNDED'::text, null::uuid, null::uuid, v_gift.product_code;
    return;
  end if;

  if v_gift.status <> 'READY' then
    return query select 'NOT_REDEEMABLE'::text, null::uuid, null::uuid, v_gift.product_code;
    return;
  end if;

  if v_gift.expires_at <= now() then
    return query select 'EXPIRED'::text, null::uuid, null::uuid, v_gift.product_code;
    return;
  end if;

  select *
  into v_product
  from public.products
  where code = v_gift.product_code
    and is_active = true;

  if not found then
    return query select 'PRODUCT_NOT_FOUND'::text, null::uuid, null::uuid, v_gift.product_code;
    return;
  end if;

  -- (1) 선물 사용 주문 생성 (선물이라 결제 금액은 0, pg_tid로 테스트/실선물 구분)
  insert into public.orders (
    payment_id,
    product_id,
    amount,
    status,
    pg_tid,
    saju_input,
    access_token,
    paid_at,
    terms_version,
    terms_agreed_at,
    refund_consent_at,
    age14_confirmed_at,
    locale
  )
  values (
    p_payment_id,
    v_product.id,
    0,
    'PAID',
    v_pg_tid,
    p_saju_input,
    p_access_token,
    now(),
    coalesce(nullif(p_terms_version, ''), '2026-12-24'),
    now(),
    now(),
    now(),
    v_locale
  )
  returning id into v_order_id;

  -- (2) reports(GENERATING) 선삽입 (실패 시 트랜잭션 전체 롤백)
  insert into public.reports (
    order_id,
    access_token,
    saju_json,
    status,
    started_at,
    attempt_count
  )
  values (
    v_order_id,
    p_access_token,
    p_saju_json,
    'GENERATING',
    now(),
    0
  );

  -- (3) 조건부 UPDATE로 READY -> USED 원자적 전환 (이미 바뀌었으면 0행 → 예외로 전체 롤백)
  update public.gift_codes
  set
    status = 'USED',
    used_order_id = v_order_id,
    used_report_token = p_access_token::text,
    used_at = now()
  where code = p_code
    and status = 'READY';

  if not found then
    raise exception 'GIFT_ALREADY_REDEEMED' using errcode = 'P0001';
  end if;

  return query select 'REDEEMED'::text, v_order_id, p_access_token, v_gift.product_code;
end;
$$;

-- =========================================================
-- 5. 함수 실행 권한: public/anon/authenticated 회수, service_role만 허용
-- =========================================================
alter function public.redeem_gift_code_atomic(text, text, uuid, jsonb, jsonb, text, text, text)
  set search_path = public;

revoke all on function public.redeem_gift_code_atomic(text, text, uuid, jsonb, jsonb, text, text, text)
  from public, anon, authenticated;

grant execute on function public.redeem_gift_code_atomic(text, text, uuid, jsonb, jsonb, text, text, text)
  to service_role;
