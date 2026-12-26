-- supabase/migrations/001_banguldongja_init.sql
-- 방울동자 초기 스키마: 상품·주문·리포트 테이블, RLS, 90일 개인정보 자동 파기(pg_cron)
-- 실행 순서: 001 → 002 (Supabase SQL Editor에 붙여넣고 실행)
-- ※ 002가 이 파일의 purge_expired_personal_data() 함수·주문 상태 제약을 최신 버전으로 교체합니다.
-- =========================================================
-- 1. 확장 모듈 활성화 (UUID 생성 및 자동 파기 스케줄러)
-- =========================================================
create extension if not exists "pgcrypto";
create extension if not exists "pg_cron";

-- =========================================================
-- 2. 상품 메타데이터 테이블 (products)
-- =========================================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,               -- SAJU_LIFETIME, COMPATIBILITY, NEW_YEAR_2027, WEALTH
  title text not null,
  regular_price integer not null check (regular_price >= 0),
  sale_price integer not null check (sale_price >= 0),
  prompt_version text not null default 'v1',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 초기 4대 핵심 상품 시드 데이터
insert into public.products (code, title, regular_price, sale_price, prompt_version, is_active)
values
  ('SAJU_LIFETIME', '방울동자 정통 평생 사주팔자', 29000, 19800, 'v1', true),
  ('COMPATIBILITY', '방울동자 두 사람 정밀 궁합', 29000, 19800, 'v1', true),
  ('NEW_YEAR_2027', '방울동자 2027 정미년 신년 종합 대운', 19900, 12900, 'v1', true),
  ('WEALTH', '방울동자 재물운·부자 그릇 정밀 분석', 22000, 14900, 'v1', true)
on conflict (code) do nothing;

-- =========================================================
-- 3. 주문 및 결제 상태 테이블 (orders)
-- =========================================================
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  payment_id text not null unique,         -- 포트원 V2 고객사 주문번호
  product_id uuid not null references public.products(id),
  amount integer not null check (amount >= 0),
  status text not null default 'READY'
    check (status in ('READY', 'PAID', 'CANCELLED', 'FAILED')),
  pg_tid text,                             -- PG사 거래고유번호
  buyer_phone text,                        -- [내 풀이 보기] 조회용 (90일 후 마스킹)
  saju_input jsonb,                        -- 생년월일 입력 원본 (90일 후 NULL 파기)
  access_token uuid unique,                -- 비회원 리포트 영구 조회 토큰
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_payment_id on public.orders (payment_id);
create index if not exists idx_orders_access_token on public.orders (access_token);
create index if not exists idx_orders_status_created on public.orders (status, created_at);

-- =========================================================
-- 4. AI 생성 사주 리포트 영구 보관 테이블 (reports)
-- =========================================================
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  access_token uuid not null unique,
  saju_json jsonb not null,                -- 만세력 엔진 확정 결과
  result_json jsonb,                       -- AI 생성 풀이 JSON
  status text not null default 'GENERATING'
    check (status in ('GENERATING', 'COMPLETED', 'FAILED')),
  error_message text,
  expires_at timestamptz not null default (now() + interval '90 days'),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_reports_access_token on public.reports (access_token);
create index if not exists idx_reports_expires_at on public.reports (expires_at);

-- =========================================================
-- 5. 행 수준 보안 (RLS) 설정
--    - 상품 목록만 공개 조회 허용
--    - orders / reports는 브라우저 직접 접근 전면 차단 (Next.js Service Role API 전용)
-- =========================================================
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.reports enable row level security;

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products
  for select
  to anon, authenticated
  using (is_active = true);

-- orders, reports는 anon/authenticated 정책을 두지 않아 기본 거부(Deny All) 유지

-- =========================================================
-- 6. 90일 만료 개인정보 자동 파기 함수 및 pg_cron 등록
-- =========================================================
create or replace function public.purge_expired_personal_data()
returns void
language plpgsql
security definer
as $$
begin
  -- (1) 열람 기간(90일)이 만료된 리포트 본문 삭제
  delete from public.reports
  where expires_at < now();

  -- (2) 결제 후 90일이 지난 주문의 개인정보(생년월일·전화번호)만 파기 (회계 기록은 보존)
  update public.orders
  set
    saju_input = null,
    buyer_phone = null
  where status in ('PAID', 'CANCELLED')
    and created_at < now() - interval '90 days'
    and (saju_input is not null or buyer_phone is not null);

  -- (3) 결제창에서 이탈해 24시간 이상 방치된 미결제(READY/FAILED) 임시 주문 정리
  delete from public.orders
  where status in ('READY', 'FAILED')
    and created_at < now() - interval '24 hours';
end;
$$;

-- 기존 동일 이름 잡이 있으면 제거 후 재등록
select cron.unschedule('banguldongja-daily-privacy-purge')
where exists (select 1 from cron.job where jobname = 'banguldongja-daily-privacy-purge');

-- 매일 새벽 03:00 KST (= 18:00 UTC) 실행
select cron.schedule(
  'banguldongja-daily-privacy-purge',
  '0 18 * * *',
  $$ select public.purge_expired_personal_data(); $$
);

-- pg_cron 실행 로그가 디스크를 차지하지 않도록 최근 7일치만 유지
select cron.unschedule('banguldongja-cron-log-cleanup')
where exists (select 1 from cron.job where jobname = 'banguldongja-cron-log-cleanup');

select cron.schedule(
  'banguldongja-cron-log-cleanup',
  '30 18 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '7 days'; $$
);
