-- supabase/migrations/003_add_locale.sql
-- 방울동자 다국어(한국어 ko / 영어 en / 일본어 ja) 지원 — 주문 언어(locale) 컬럼 추가
-- ※ 기존 001·002 마이그레이션은 수정하지 않습니다.
-- ※ 이 파일을 실행하지 않아도 사이트는 정상 동작합니다.
--    앱은 주문 생성 시 선택 언어를 orders.saju_input JSONB 안(locale 키)에 항상 함께 저장하고,
--    유료 리포트 생성 시 그 값을 읽습니다. 이 SQL을 실행하면 orders.locale 컬럼에도 같은 값이 기록되어
--    통계·운영 조회가 쉬워집니다.
-- 실행 방법: Supabase → SQL Editor → New query → 아래 전체 붙여넣기 → Run

-- 1) locale 컬럼 추가 (이미 있으면 그대로 둠)
alter table public.orders
  add column if not exists locale text not null default 'ko';

-- 2) 허용 값 제한 (ko | en | ja)
alter table public.orders drop constraint if exists orders_locale_check;
alter table public.orders
  add constraint orders_locale_check check (locale in ('ko', 'en', 'ja'));

-- 3) 기존 주문 백필: saju_input.locale 값을 컬럼으로 옮김
update public.orders
set locale = saju_input->>'locale'
where saju_input is not null
  and (saju_input->>'locale') in ('ko', 'en', 'ja')
  and locale is distinct from (saju_input->>'locale');

-- 4) 자주 쓰지 않지만 운영 조회용 인덱스
create index if not exists idx_orders_locale on public.orders (locale);

comment on column public.orders.locale is
  '주문 시 선택한 화면·풀이 언어 (ko | en | ja). 앱은 saju_input.locale에도 항상 같은 값을 저장한다.';

-- 확인용(선택): 실행 후 아래 쿼리로 언어별 주문 수를 확인할 수 있습니다.
-- select locale, count(*) from public.orders group by locale order by locale;
