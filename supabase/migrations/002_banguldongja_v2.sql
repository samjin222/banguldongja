-- supabase/migrations/002_banguldongja_v2.sql (보안 권한 회수 반영 수정본)

-- =========================================================
-- 1. 번들 상품 2종 추가
-- =========================================================
insert into public.products (code, title, regular_price, sale_price, prompt_version, is_active)
values
  ('BUNDLE_NY_WEALTH', '방울동자 2027 신년운 + 재물운 세트', 41900, 22900, 'v2', true),
  ('BUNDLE_ALL', '방울동자 올인원 3종 (사주+신년+재물)', 70900, 34900, 'v2', true)
on conflict (code) do update
set
  title = excluded.title,
  regular_price = excluded.regular_price,
  sale_price = excluded.sale_price,
  prompt_version = excluded.prompt_version,
  is_active = excluded.is_active;

-- =========================================================
-- 2. orders 테이블 보강 (동의 시각, 부분취소, 환불대기, 파기 표식, buyer_phone 제거)
-- =========================================================
alter table public.orders
  add column if not exists terms_version text not null default '2026-12-24',
  add column if not exists terms_agreed_at timestamptz,
  add column if not exists refund_consent_at timestamptz,
  add column if not exists age14_confirmed_at timestamptz,
  add column if not exists partial_cancelled_amount integer not null default 0,
  add column if not exists purged_at timestamptz;

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('READY', 'PAID', 'CANCELLED', 'PARTIAL_CANCELLED', 'REFUND_PENDING', 'FAILED'));

-- 개인정보 최소화: 평문 buyer_phone 컬럼 삭제 (주문번호 paymentId 조회로 일원화)
alter table public.orders drop column if exists buyer_phone;

-- =========================================================
-- 3. reports 테이블 보강 (멈춘 GENERATING 복구 추적용)
-- =========================================================
alter table public.reports
  add column if not exists started_at timestamptz not null default now(),
  add column if not exists attempt_count integer not null default 0;

create index if not exists idx_reports_stuck_generating
  on public.reports (status, started_at)
  where status = 'GENERATING';

-- =========================================================
-- 4. 웹훅 멱등성 테이블 (payment_events)
-- =========================================================
create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_type text,
  payment_id text,
  processed_at timestamptz not null default now(),
  unique (provider, event_id)
);

alter table public.payment_events enable row level security;
-- anon/authenticated 정책 미부여 -> 기본 전면 거부 (service_role 전용)

-- =========================================================
-- 5. 원자적 결제 확정 RPC (report GENERATING 선삽입 + order READY->PAID)
-- =========================================================
create or replace function public.confirm_order_atomic(
  p_payment_id text,
  p_pg_tid text,
  p_paid_at timestamptz,
  p_access_token uuid,
  p_saju_json jsonb
)
returns table (
  result_status text,
  order_id uuid,
  access_token uuid
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_order public.orders%rowtype;
  v_token uuid;
begin
  select *
  into v_order
  from public.orders
  where payment_id = p_payment_id
  for update;

  if not found then
    return query select 'ORDER_NOT_FOUND'::text, null::uuid, null::uuid;
    return;
  end if;

  if v_order.status = 'PAID' then
    return query select 'ALREADY_PAID'::text, v_order.id, v_order.access_token;
    return;
  end if;

  if v_order.status <> 'READY' then
    return query select 'ORDER_NOT_PAYABLE'::text, v_order.id, null::uuid;
    return;
  end if;

  v_token := coalesce(v_order.access_token, p_access_token);

  -- reports(GENERATING) 먼저 생성 (실패 시 트랜잭션 전체 롤백)
  insert into public.reports (
    order_id,
    access_token,
    saju_json,
    status,
    started_at,
    attempt_count
  )
  values (
    v_order.id,
    v_token,
    p_saju_json,
    'GENERATING',
    now(),
    0
  )
  on conflict (order_id) do nothing;

  update public.orders
  set
    status = 'PAID',
    pg_tid = p_pg_tid,
    paid_at = coalesce(p_paid_at, now()),
    access_token = v_token
  where id = v_order.id;

  return query
    select 'PAID'::text, v_order.id, v_token;
end;
$$;

-- =========================================================
-- 6. 90일 자동 파기 함수 v2 (REFUND_PENDING·purged_at·payment_events 포함)
-- =========================================================
create or replace function public.purge_expired_personal_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- (1) 만료된 리포트 본문 삭제
  delete from public.reports
  where expires_at < now();

  -- (2) 결제 후 90일 경과 주문의 생년월일 JSON 마스킹 및 purged_at 표식 (회계 기록 5년 보존)
  update public.orders
  set
    saju_input = '{"purged":true}'::jsonb,
    purged_at = coalesce(purged_at, now())
  where status in ('PAID', 'CANCELLED', 'PARTIAL_CANCELLED', 'REFUND_PENDING')
    and created_at < now() - interval '90 days'
    and purged_at is null;

  -- (3) 24시간 이상 방치된 READY/FAILED 임시 주문 삭제
  delete from public.orders
  where status in ('READY', 'FAILED')
    and created_at < now() - interval '24 hours';

  -- (4) 90일 경과 웹훅 이벤트 로그 정리
  delete from public.payment_events
  where processed_at < now() - interval '90 days';
end;
$$;

-- =========================================================
-- 7. [필수 보안] search_path 고정 및 public/anon/authenticated EXECUTE 권한 회수
-- =========================================================
alter function public.confirm_order_atomic(text, text, timestamptz, uuid, jsonb)
  set search_path = public;
alter function public.purge_expired_personal_data()
  set search_path = public;

revoke all on function public.confirm_order_atomic(text, text, timestamptz, uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.confirm_order_atomic(text, text, timestamptz, uuid, jsonb)
  to service_role;

revoke all on function public.purge_expired_personal_data()
  from public, anon, authenticated;
grant execute on function public.purge_expired_personal_data()
  to service_role;
