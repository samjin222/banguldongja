# 방울동자 (banguldongja) — 배포용 Next.js 프로젝트

유료 사주·운세 사이트 **방울동자**(운영: 주식회사 엘제이티, 대표 이성일)의 배포용 Next.js 15(App Router) + TypeScript 프로젝트입니다.
제미나이(Gemini)가 만들어 준 코드 조각들을 하나의 Next.js 프로젝트로 조립하고, 환경 변수가 하나도 없는 첫 배포에서도 **랜딩 페이지와 무료 만세력(오행) 확인**이 동작하도록 방어 코드를 넣은 것입니다.

- 프레임워크: Next.js 15.5 (App Router) · React 19 · TypeScript 5.9 · Tailwind CSS v4
- 데이터: Supabase(PostgreSQL) · 결제: 포트원(PortOne) V2 · AI: Google Gemini 2.5 Flash · 캐시/제한: Upstash Redis(선택)
- 만세력 엔진: `src/lib/saju/manseryeok.js` (순수 JS, VSOP87D 내장, 외부 천문 패키지 불필요)

> 아래 “검증 결과”대로 이 폴더에서 `npm install` → `tsc --noEmit` → `npm test`(9/9 통과) → `npm run build`(환경 변수 0개) → `next start` 스모크 테스트까지 실제로 실행해 확인했습니다.
> **2026-12-27 추가**: 한·영·일(ko/en/ja) 다국어(UI·무료 맛보기·유료 AI 풀이·약관 요약)와 방울동자 캐릭터 이미지·10초 로딩 영상 연결을 반영하고 다시 검증했습니다(아래 5장 끝 “다국어·미디어 반영 후 재검증”).
> **2026-12-28 추가 (v3.20 — 사주 선물권/기프티콘 링크)**: 선물하는 분이 상대방의 생년월일시를 몰라도 상품(단품·궁합·세트)을 결제해 고유 선물 링크 `/gift/[code]` 를 받아 카카오톡으로 보내고, 받는 분이 그 링크에서 생년월일시를 입력해 유료 풀이를 받아보는 구조를 넣었습니다. (1) **DB `supabase/migrations/004_gift_codes.sql`** — `public.gift_codes`(code PK · product_code FK · status READY/USED/REFUNDED · buyer_order_id · sender_name · gift_message · used_order_id · used_report_token · expires_at(+90일) · created_at · used_at) + RLS(정책 없음 = service_role 전용) + `grant ... to service_role`(42501 재발 방지) + 원자적 RPC `redeem_gift_code_atomic`(코드 행 `for update` 잠금 → `status='READY'`·만료 전일 때만 `USED` 로 바꾸며 `orders`(PAID·0원·pg_tid=GIFT_CODE/ADMIN_TEST_GIFT) + `reports`(GENERATING) 를 한 트랜잭션으로 생성, `#variable_conflict use_column` 포함으로 42702 재발 방지). (2) **유틸** `src/lib/gift/giftCode.ts` — 혼동 문자 0/O/1/I 를 뺀 32글자 알파벳에서 `BG` + 6글자 = 8자리 코드 생성, 코드 정규화·형식 검증, 보낸 이름/메시지 정리(20/200자), 만료 표기(한국 시간 YYYY.MM.DD), 카톡 복사용 선물 메시지(ko/en/ja). (3) **API** — `POST /api/gifts/test-issue`(`ADMIN_TEST_BYPASS_KEY` 미설정 시 항상 404, `crypto.timingSafeEqual` 일치 시 `buyer_order_id: null` 테스트 선물권 발급 → `{ code, giftUrl, shareText }`), `GET /api/gifts/[code]`(상태·상품명·보낸 사람·메시지·만료일, USED 여도 `used_report_token`·`used_order_id` 는 절대 노출하지 않음, IP Rate Limit), `POST /api/gifts/[code]/redeem`(`SajuInputZodSchema`/궁합 이중 검증 → RPC → `after(generateAndSaveReport)` → `{ reportToken }`). `generateReport.ts` 는 `GIFT_CODE`·`ADMIN_TEST_GIFT` 도 테스트 바이패스와 같이 **PortOne 자동 환불을 시도하지 않도록** 가드를 확장했습니다(실선물 실패 시 report만 FAILED + 운영 알림 → `/api/reports/[token]` POST 로 재시도 가능). (4) **화면** — `/gift/[code]`(`page.tsx` noindex + `GiftRedeemClient.tsx`): READY(『OOO님이 보내신 선물이에요! 🎁』 카드 · 상품 · 보낸 메시지 · 만료일 + **기존 `BirthInputForm` 재사용**으로 숫자 8자리 생년월일·출생지 경도 보정·서머타임 배지 유지, 제출 시 `/report/[token]?fresh=1` 이동) / USED / EXPIRED / REFUNDED / NOT_FOUND 상태 화면, ko/en/ja, 모바일 우선, 인쇄 시 `.gift-print` 흰 배경·진한 글자·입력폼 숨김. `/products` 하단 접이식 **「🎁 사주 선물하기 (준비 중 · 테스트 발급)」**(`GiftTestIssueCard.tsx`): 관리자 키·상품·보낸 이름·메시지 입력 → 테스트 선물권 발급(없으면 404 안내, 403 키 불일치) → 선물 링크 복사·카톡 문구 복사·선물 페이지 열기(가짜 결제 버튼 없음). (5) `.env.example` 에 `ADMIN_TEST_BYPASS_KEY` 설명 추가, `robots.ts` 에 `/gift/` 차단 추가. 검증: `tsc --noEmit` 0오류 · `npm test` **16파일/185테스트 통과**(신규 45: giftCode 18 · 라우트 핸들러 23 · 환불 가드 4) · `next build` **26라우트**(v3.19 대비 +4) 성공 · headless Chromium 으로 모바일 390/데스크톱 1280 · ko/en/ja · 인쇄 스타일 · 폼 제출 후 `/report/...?fresh=1` 이동 · 링크/문구 복사까지 확인했습니다. **실제 Supabase 에서는 `004_gift_codes.sql` 을 먼저 실행해야 선물권 발급·수령이 동작합니다.**
> **2026-12-27 추가 ⑥(v3.4 — 유료 리포트 「사주 원국(만세력)」 카드 추가)**: 무료 맛보기에만 있던 **사주 원국 카드**(년·월·일·시주 한자/한글/십성 + 오행 분포 5색 막대 + 2027 정미(丁未) 세운 + 적용 기준 + 엔진 버전)를 공용 컴포넌트 `src/components/SajuChartCard.tsx`로 추출해 `HomeClient.tsx`(무료 맛보기)와 `ReportPageClient.tsx`(유료 리포트)가 그대로 함께 씁니다. 리포트에서는 상단 헤더(제목·해시태그·글자수) 바로 아래·궁합 점수/12개월/PART 01 앞에 배치하고, 궁합 상품에서 상대방 원국이 있으면 「상대방 사주 원국」으로 아래에 작게(compact) 표시합니다(ko/en/ja). 리포트 상단 서머타임 배지와 중복되지 않게 카드 안 배지는 `showDstBadge={false}`로 숨기고, 헤더의 `적용 기준` 줄은 카드 하단에 같은 문구가 있어 카드가 있을 때만 헤더에서 감춥니다. 리포트 API `GET /api/reports/[token]`은 이미 `saju`(reports.saju_json — 4기둥·오행 분포·세운·엔진 버전 포함)를 내려주고 있어 최신 리포트는 그대로 그리고, 구버전 리포트처럼 `saju_json`에 원국이 없으면 `orders.saju_input`으로 만세력 엔진을 다시 돌려 `sajuPreview`(4기둥·오행·세운·엔진 버전·서머타임 메타만, 개인 식별 정보 제외)로 내려줍니다(`src/lib/saju/chart.ts`·`chartCompute.ts`). 원국이 없거나 데이터가 깨진 리포트는 카드만 조용히 생략하고 나머지는 그대로 표시합니다(오류 없음). 인쇄/PDF는 `globals.css`의 `.print-saju-*`로 흰 카드(`1px solid #cbd5e1`, `break-inside: avoid`) + 4기둥 `#f8fafc`/`#e2e8f0`/한자 `#92400e` + 오행 5색 막대(목 `#10b981`·화 `#ef4444`·토 `#f59e0b`·금 `#64748b`·수 `#3b82f6`, 트랙 `#e2e8f0`, `print-color-adjust: exact`) + 세운 박스(`#fffbeb`/`#78350f`/`#e6d3a3`)이며 v3.3의 `@page 16mm 14mm`·`.print-flow-card`·문단 `break-inside: avoid`, v3.2 파스텔 배지, `← 처음으로 돌아가기`(`print:hidden`), 화면 다크 네이비 테마는 그대로입니다. headless Chromium으로 실제 빌드본을 A4 PDF로 뽑아 1쪽(헤더 다음 카드·오행 막대)과 2쪽(위 20.3mm·좌우 14mm 이상, 잘림 없음)을 눈으로 확인했습니다.
> **2026-12-27 추가 ⑦(v3.5 — 12개월 미니 그래프 · 공유 카드 · 추가 보기 CTA)**: (1) 2027 신년운 월별 섹션의 12개월 카드 리스트 바로 위에 **순수 SVG 미니 그래프** `src/components/MonthlyScoreChart.tsx`(막대 12개 + 평균 점선, BEST `#10b981` · CAUTION `#f97316` · NORMAL 화면 `#64748b`/인쇄 `#94a3b8`, 막대 위 점수·아래 `1월~12월`, 범례 `최고 / 무난 / 주의` + `평균 N`, 인쇄 `.print-mchart-*` 흰 배경·`#e2e8f0` 테두리·`break-inside: avoid`·`print-color-adjust: exact`)를 추가했습니다. (2) 리포트 상단 `PDF로 저장` 옆에 **`공유 카드 만들기`** 버튼 `src/components/ShareSummaryCard.tsx` — 모달에서 순수 HTML Canvas(외부 패키지 0)로 **1080×1080 PNG**를 만들어 미리보기·`이미지 저장`(PNG 다운로드)·`링크 복사`(사이트 주소만 복사 — 비공개 리포트 링크·주문번호 제외)·Web Share API 지원 기기의 `공유하기`를 제공합니다(이름·생년월일시·주문번호는 카드에 절대 넣지 않음 — `src/lib/report/shareCard.ts`, 일주 한자/한글·점수·최고/주의 달·키워드 3개·워터마크만). (3) 리포트 하단(`← 처음으로 돌아가기` 위)에 **「다른 사람 사주도 궁금하신가요?」 CTA**(`궁합 보러 가기` `/#products` · `가족·친구 사주 보기` `/`, ko/en/ja, `print:hidden`)를 추가했습니다. 할인율·쿠폰 문구는 넣지 않았습니다.
> **2026-12-27 추가 ⑧(v3.6 — 멀티페이지 분리 · 무료 사주 4개 카드 대폭 강화)**: 첫 화면이 싱글페이지라 «싸 보인다»는 피드백과 «무료 사주 보기가 너무 짧다»는 피드백을 반영해 (1) Next.js App Router 페이지를 **`/`(홈 랜딩) · `/preview`(무료 사주) · `/products`(유료 상품·결제)** 3개로 분리하고 공용 헤더 `SiteHeader.tsx`를 `홈 · 무료 사주 · 상품 · 내 리포트(/lookup)` + `KO·EN·JA` 로 재구성했습니다(모바일 390px에서도 한 줄, `print:hidden`). 홈은 `HomeLanding.tsx`로 히어로(방울동자 캐릭터)·헤드라인·서브카피·버튼 2개(`무료 사주 먼저 보기`→`/preview`, `유료 리포트 보기`→`/products`)·신뢰 포인트 3개(`천문 만세력 엔진`·`한국 서머타임 자동 보정`·`한·영·일 지원`)·이용 흐름 3단계만 남겨 여백을 넓혔고, 입력폼과 상품 6종 카드는 각 페이지로 옮겼습니다. (2) 무료 사주 풀이(`/api/saju/preview`)는 2~3줄 `summary` 대신 **4개 카드 구조** — `personality`(타고난 성격 & 기질, 2~3문단 ko 250~350자) · `yearOutlook`(2027 정미년 핵심 분위기, 200~300자) + `keywords` 정확히 3개 · `strength`/`caution`(강점 vs 조심할 함정, 각 120~180자) · `actionTip`(오늘의 한 줄 조언) · `teaserHook` — 로 확장(ko 총 800~1,200자, en/ja 동급; 규칙 기반 폴백도 같은 구조·분량, 모든 샘플에서 스키마·분량 검증). 모델은 `gemini-3.5-flash-lite` 유지, 실패 시 0.7초 쉬고 1회 재시도 후 규칙 기반 폴백, Redis 캐시 키 **v4→v5**. 결과 하단에 블러+자물쇠 **유료 잠금 티저 카드**(`PaidTeaserCard.tsx`, 열리는 4가지 + `전체 리포트 보러 가기 →` `/products`). (3) `/preview`에서 입력한 생년월일은 `localStorage`(`bangul_last_saju_input_v1`, `src/lib/client/sajuStorage.ts`)에 저장해 `/products`에서 배너·«이 사주로 결제하기»로 그대로 불러오고(직접 입력으로 전환·복귀 가능), 궁합은 2인 입력 폼, 기존 `PayButton`·관리자 테스트 바이패스·`/lookup`·`/report/[token]`·`/privacy`·`/terms`·`/refund`·`/api/**`는 그대로입니다. 리포트 하단 CTA는 `궁합 보러 가기`→`/products`, `가족·친구 사주 보기`→`/preview`로 갱신. v3.5 기능(서머타임 자동 보정·503 폴백·인쇄 여백 16/14mm·파스텔 배지·사주 원국 카드·12개월 그래프·1080×1080 공유 카드·`← 처음으로 돌아가기`·다국어)은 전부 유지했습니다.
> **2026-12-27 추가 ⑤(v3.3 — 인쇄 여백 · 페이지 넘김 위쪽 잘림 수정)**: 실제 프린트에서 쪽 여백이 너무 좁아 다음 쪽 첫 줄이 종이 위쪽 끝에 붙어 깎이던 문제를 고쳤습니다. `globals.css`의 `@page`를 `A4 portrait` · 여백 `16mm 14mm`(위·아래 16mm, 좌·우 14mm)로 넓혀 프린터의 하드웨어 비인쇄 영역을 피하고, `html`/`body`/`.print-sheet` 인쇄 시 `margin/padding: 0`, `overflow: visible`로 정리했습니다. 페이지를 넘어갈 수 있는 긴 PART·신년운 섹션(`.print-flow-card`)은 인쇄에서 바깥 상자 테두리·좌우 padding을 없애고 **얇은 상단 구분선 + `box-decoration-break: clone`**만 남겨, 다음 쪽이 시작돼도 padding·테두리 조각 없이 `@page` 여백 아래에서 새 문단으로 시작합니다. 또 `ReportPageClient.tsx`에서 PART 본문을 빈 줄(`\n\n`) 기준 문단(`<p class="print-para">`)으로 나누고 PART 머리말(번호·제목·핵심 한 줄)과 첫 문단을 `.print-part-top`으로 묶었으며, 인쇄 CSS에 모든 `p`/`li` `break-inside: avoid`(orphans/widows 3), `h1~h3` `break-after: avoid`, `footer` `break-inside: avoid`를 적용했습니다. v3.2의 라이트 파스텔 배지·칩 색상과 `← 처음으로 돌아가기`(`print:hidden`) 버튼, 화면의 다크 네이비 테마는 그대로입니다(화면 스크린샷 before/after 픽셀 차이 0). headless Chromium으로 실제 빌드본을 A4 PDF로 뽑아 7쪽 모두에서 글자 시작 위치가 위 18.3mm 이상·아래 19.5mm 이상·좌우 14mm 이상임을 실측했습니다(수정 전에는 5·7쪽 첫 글자가 14.55mm로 `@page` 여백에 붙어 있었음).
> **2026-12-27 추가 ④(v3.2 — 인쇄·PDF 가독성 · 처음으로 돌아가기)**: 컬러 프린트·PDF 저장 시 배지·칩이 어두운 배경에 어두운 글자로 겹쳐 보이던 문제를 고치기 위해 `globals.css`의 `@media print`를 **인쇄 전용 라이트 팔레트**(연한 파스텔 배경 + 진한 글자 + 1px 옅은 테두리, `print-color-adjust: exact`)로 정리하고, `ReportPageClient.tsx`의 모든 배지·칩·카드·강조 상자에 `print-*` 클래스를 부여했습니다(화면의 다크 네이비 테마는 그대로 유지). 해시태그 칩(`#f1f5f9`/`#1e293b`), 글자수·읽기시간 칩(`#fef9ec`/`#334155`), 월별 배지(`최고의 달` `#dcfce7`/`#166534`, `무난` `#f1f5f9`/`#334155`, `주의할 달` `#ffedd5`/`#9a3412`), 서머타임 배지·하이라이트(`#fffbeb`/`#78350f`), 실천 팁(`#f0fdf4`/`#166534`) 등이며, 페이지 잘림 방지(`break-inside: avoid`)도 함께 보강했습니다. 또한 리포트 상·하단에 **`← 처음으로 돌아가기`**(`Link href="/"`, ko/en/ja, `print:hidden`, PDF·인쇄 시 숨김)를 추가했습니다. headless Chromium 의 print media 로 151개 텍스트 노드의 실제 계산 대비를 전수 측정해 최저 4.76:1(모두 4.5:1 이상), 인쇄 시 버튼·링크 숨김을 확인했습니다.
> **2026-12-27 추가 ③(v3.1 — 서머타임 자동 보정 · AI 503 폴백)**: 한국 과거 서머타임(1948~1951·1955~1960·1987~1988, KASI/IANA tzdb 검증) 자동 보정(−60분, 진태양시 −32분과 합산 −92분)과 무료 맛보기·유료 리포트 상단 배지·폼 안내(ko/en/ja)를 넣었습니다(`src/lib/saju/koreaDst.ts`, `src/lib/saju/__tests__/koreaDst.test.ts`). 또한 Gemini API의 일시적 `503 UNAVAILABLE`/`429 RESOURCE_EXHAUSTED`에는 2.5~4초 backoff 후 기본 모델 1회 재시도 → 계속 과부하면 `GEMINI_FALLBACK_MODEL`(기본 `gemini-3.5-flash-lite`, `thinkingConfig` 미전송)로 해당 파트만 자동 폴백합니다(`src/lib/ai/generateReport.ts`, `src/lib/ai/__tests__/generateReportResilience.test.ts`).
> **2026-12-27 추가 ②(프리미엄 업그레이드)**: 유료 리포트를 2~3만 원대 상품답게 끌어올렸습니다 — `GEMINI_MODEL` 환경변수(기본 `gemini-3.6-flash`) · **파트별 병렬 생성**(올인원 3파트 / 세트 2파트 / 단품 2파트) · 섹션 목표 1,000~1,600자(스키마 ko 500~3,000 · en 800~8,000 · ja 450~3,200) · 파트당 90초 타임아웃 · 라우트 `maxDuration = 300` · 리포트 `📄 PDF로 저장 / 인쇄` 버튼과 인쇄용 CSS · 관리자 테스트 바이패스 주문은 자동 환불을 시도하지 않고 `FAILED`만 기록(아래 6장 E절, 3장 업데이트 방법).
> 단, **실제 결제·AI·DB 호출(E2E)** 은 API 키가 없어 확인하지 못했습니다(아래 “남은 위험” 참고).

---

## 1. 폴더 구조

```
site/
├── .env.example                     환경 변수 예시(이름·설명·미설정 시 동작)
├── .gitignore                       node_modules·.next·.env* 제외
├── next.config.ts                   Next.js 설정(reactStrictMode)
├── package.json                     의존성·스크립트(dev/build/start/test/typecheck)
├── package-lock.json                npm 잠금 파일(Vercel 재현 설치용)
├── postcss.config.mjs               Tailwind v4 PostCSS 플러그인
├── tsconfig.json                    TS 설정(@/* → src/*, allowJs, strict)
├── next-env.d.ts                    Next 타입 참조(빌드 시 Next가 갱신)
├── vercel.json                      regions: icn1(서울) · cron 1분마다 /api/cron/recover
├── vitest.config.ts                 Vitest 설정(@ 별칭)
├── README.md                        이 문서
├── supabase/migrations/
│   ├── 001_banguldongja_init.sql    상품·주문·리포트 테이블, RLS, 90일 자동 파기(pg_cron)
│   ├── 002_banguldongja_v2.sql      번들 상품 2종·동의 컬럼·REFUND_PENDING·payment_events·RPC·EXECUTE 권한 회수(최종본)
│   ├── 003_add_locale.sql           [선택] 주문 언어(locale) 컬럼 추가·백필 — 실행하지 않아도 사이트 정상 동작
│   └── 004_gift_codes.sql           v3.20 사주 선물권 — gift_codes 테이블·RLS·service_role 권한·redeem_gift_code_atomic RPC
├── public/
│   ├── images/bangul-hero.png       방울동자 캐릭터 대표 이미지(히어로·OG/Twitter 카드)
│   ├── images/bangul-loading-poster.png  로딩 영상 포스터/대체 이미지
│   └── videos/bangul-loading.mp4    10초 로딩 동영상
└── src/
    ├── app/
    │   ├── layout.tsx               루트 레이아웃·전역 메타데이터(OG/Twitter 이미지)·I18nProvider
    │   ├── globals.css              Tailwind v4 import + 네이비·골드 테마 + 법률 문서 타이포
    │   ├── page.tsx                 v3.6 홈(브랜드 랜딩 — 히어로·버튼 2개·신뢰 포인트·이용 흐름 + 헤더·푸터)
    │   ├── preview/page.tsx         v3.6 무료 사주 페이지(생년월일 입력 → 원국 카드 + 4개 카드 풀이 + 유료 잠금 티저)
    │   ├── products/page.tsx        v3.6 유료 상품·결제 페이지(단품/궁합/세트 6종 + 주문 패널)
    │   ├── robots.ts                크롤링 규칙(/report·/payment·/lookup·/api 차단, sitemap)
    │   ├── sitemap.ts               공개 페이지 6개 사이트맵(/ · /preview · /products · 약관 3종)
    │   ├── terms/page.tsx           이용약관(EN/JA 선택 시 상단 요약 안내)
    │   ├── privacy/page.tsx         개인정보처리방침(위탁·국외이전 표 포함, EN/JA 요약 안내)
    │   ├── refund/page.tsx          환불 규정(청약철회 제한·자동 환불, EN/JA 요약 안내)
    │   ├── lookup/page.tsx          “내 풀이 다시보기” 페이지(문구는 LookupForm에서 다국어 렌더)
    │   ├── payment/complete/page.tsx  결제 후 검증·리다이렉트 복귀 페이지(주문번호 표시·다국어)
    │   ├── report/[token]/page.tsx  리포트 서버 래퍼(metadata robots noindex)
    │   ├── report/[token]/ReportPageClient.tsx  리포트 화면(폴링·로딩영상·결과·주문번호·다국어)
    │   ├── gift/[code]/page.tsx    v3.20 선물 수령 페이지(서버 래퍼, robots noindex)
    │   ├── gift/[code]/GiftRedeemClient.tsx  v3.20 선물 상태별 화면 + BirthInputForm 재사용 → /report/[token]?fresh=1
    │   └── api/
    │       ├── gifts/test-issue/route.ts     v3.20 관리자 테스트 선물권 발급(ADMIN_TEST_BYPASS_KEY 없으면 404)
    │       ├── gifts/[code]/route.ts         v3.20 선물권 상태 조회(토큰 비노출)
    │       ├── gifts/[code]/redeem/route.ts  v3.20 선물 사용 → redeem_gift_code_atomic → after(AI 리포트)
    │       ├── saju/preview/route.ts         v3.6 무료 사주 풀이(만세력 계산 + AI 4개 카드 / 규칙 폴백, ko/en/ja, 캐시 키 v5)
    │       ├── orders/route.ts               주문(READY) 생성 — bangul_ 주문번호, 동의 시각·locale 기록(saju_input.locale + 선택적 locale 컬럼)
    │       ├── payments/verify/route.ts      결제 검증(결제창 복귀 시) → PAID 확정 + after()로 AI 생성
    │       ├── payments/webhook/route.ts     포트원 웹훅(서명 검증·webhook-id 멱등·취소/부분취소/실패)
    │       ├── reports/[token]/route.ts      리포트 조회(GET 폴링: 202/403/409/410) + 실패 재시도(POST 락)
    │       ├── reports/lookup/route.ts       주문번호로 다시보기 조회(READY 차단·Rate Limit)
    │       └── cron/recover/route.ts         멈춘 GENERATING 복구(1분 크론, 1건씩 after 위임)
    ├── components/
    │   ├── HomeLanding.tsx         v3.6 홈 랜딩(히어로 캐릭터·헤드라인·버튼 2개·신뢰 포인트 3개·이용 흐름 3단계)
    │   ├── PreviewClient.tsx        v3.6 /preview 본문(저장 사주 배너·폼·10초 로딩·원국 카드·4개 카드 풀이·유료 티저)
    │   ├── PreviewReading.tsx       v3.6 무료 풀이 4개 카드 렌더(성격·2027 흐름+키워드·강점/함정·실천 팁, 구형 summary 호환)
    │   ├── PaidTeaserCard.tsx       v3.6 유료 잠금 티저(블러+자물쇠 미리보기·열리는 4가지·전체 리포트 보러 가기 → /products)
    │   ├── ProductsClient.tsx       v3.6 /products 본문(단품/궁합/세트 분류·BUNDLE_ALL 강조·주문 패널·저장 사주 연동)
    │   ├── SajuChartCard.tsx        「나의 사주 원국 (만세력)」 공용 카드(무료 맛보기·유료 리포트·인쇄 라이트 팔레트·compact 상대방 원국)
    │   ├── MonthlyScoreChart.tsx    v3.5 12개월 운세 미니 그래프(순수 SVG 막대 12개+평균선·인쇄 라이트 팔레트·ko/en/ja)
    │   ├── ShareSummaryCard.tsx     v3.5 공유 카드 버튼·모달(순수 Canvas 1080×1080 PNG·이미지 저장·링크 복사·Web Share)
    │   ├── BirthInputForm.tsx       생년월일·시각 입력(정확 시각/12지시/시 모름, 음력·윤달, 궁합 2인·다국어)
    │   ├── PayButton.tsx            결제 버튼(카드/간편결제, 만14세·환불제한 동의, 포트원 V2 호출, 주문에 locale 전송)
    │   ├── VideoLoadingOverlay.tsx  10초 로딩 화면(기본 /videos/bangul-loading.mp4·포스터, env 우선, 실패 시 방울 애니메이션 폴백)
    │   ├── ReviewsSection.tsx       “후기 준비 중”(가짜 후기·평점 없음·다국어)
    │   ├── LookupForm.tsx           주문번호 조회 폼·결과 카드·제목(다국어)
    │   ├── LegalLanguageNotice.tsx  약관·방침·환불 상단 EN/JA 요약 안내(한국어 선택 시 미표시)
    │   ├── SiteHeader.tsx           상단 공용 헤더(홈·무료 사주·상품·내 리포트 + KO·EN·JA 언어 전환·현재 페이지 강조·모바일 한 줄)
    │   └── SiteFooter.tsx           사업자 정보·약관 링크·AI 고지·면책 문구(다국어)
    └── lib/
        ├── saju/manseryeok.js       만세력 엔진 v2(계산) — 원본 그대로 + 윤달 검증 1곳 보강
        ├── saju/manseryeok.d.ts     엔진 타입 선언
        ├── saju/policy.ts           진태양시 −32분·NEXT_DAY·2027 세운 정책, 12지시 변환표
        ├── saju/validation.ts       Zod v4 검증 스키마(상품·입력·동의·만14세·locale)
        ├── saju/chart.ts            사주 원국 카드용 데이터 정규화(개인 식별 정보 제외·하위 호환 null)
        ├── saju/chartCompute.ts     [서버] orders.saju_input → sajuPreview 폴백 계산
        ├── saju/__tests__/manseryeok.test.ts  엔진 단위 테스트 9케이스
        ├── saju/__tests__/chart.test.ts  사주 원국 카드 데이터·폴백 단위 테스트 14케이스
        ├── ai/prompts.ts            상품별(6종) 한국어/영어/일본어 시스템·유저 프롬프트와 목차 ID
        ├── ai/schemas.ts            리포트 Zod 검증(언어별 글자 수 기준) + Gemini responseSchema 빌더
        ├── ai/generateReport.ts     AI 생성(파트별 병렬·주문 locale로 언어 결정·재시도) + 실패 시 자동 전액 환불/REFUND_PENDING(테스트 바이패스 제외)
        ├── ai/__tests__/reportParts.test.ts  파트 분할·스키마·프롬프트 단위 테스트 8케이스
        ├── ai/gemini.ts             Gemini 클라이언트 lazy 초기화(키 없으면 요청 시점 예외)
        ├── i18n/config.ts           ko·en·ja 언어 설정(localStorage 키·html lang·짧은 라벨)
        ├── i18n/locales/ko.ts       한국어 문구(기준 타입 Messages)
        ├── i18n/locales/en.ts       영어 문구
        ├── i18n/locales/ja.ts       일본어 문구
        ├── i18n/messages.ts         언어별 문구 묶음 + {placeholder} 치환 헬퍼
        ├── i18n/I18nProvider.tsx    경량 i18n Context(localStorage + <html lang> + useI18n)
        ├── i18n/saju-terms.ts       오행·십성 이름, 금액·월 표기 언어별 변환
        ├── report/monthlyChart.ts   v3.5 12개월 점수 모델(정렬·평균·최고/주의 달·이상 데이터 null)
        ├── report/shareCard.ts      v3.5 공유 카드 모델(개인정보 제외 허용 필드만)·순수 Canvas 2D 드로잉(1080×1080)
        ├── report/__tests__/monthlyChart.test.ts  미니 그래프 모델 단위 테스트 6케이스
        ├── report/__tests__/shareCard.test.ts     공유 카드 모델·개인정보 제외·Canvas 드로잉 테스트 8케이스
        ├── preview/schema.ts        v3.6 무료 풀이 스키마(PreviewContent·구형/신형 구분·문자 수)·언어별 Zod 검증
        ├── preview/fallback.ts      v3.6 규칙 기반 4개 카드 폴백(일간 10종·십성 10종·오행 조언, ko/en/ja)
        ├── preview/__tests__/previewSchema.test.ts  무료 풀이 스키마·폴백 분량·결정론 테스트 15케이스
        ├── client/sajuStorage.ts    v3.6 생년월일 localStorage 저장·검증·폼 되돌리기
        ├── client/describeSajuInput.ts  입력 요약 한 줄(양력 1976.02.18 · 여성 · 16:00)
        ├── client/__tests__/sajuStorage.test.ts  저장 직렬화·깨진 값 무시·예외 안전 테스트 8케이스
        ├── portone/verifyPayment.ts 결제 조회·금액 검증·RPC 확정·after() 백그라운드 생성
        ├── portone/client.ts        포트원 서버 클라이언트 lazy 초기화
        ├── orders/paymentId.ts      주문번호 접두사 bangul_·정규식·생성기
        ├── config/bizInfo.ts        사업자 정보 상수(TODO_ACTUAL_BIZ_INFO)와 URL 헬퍼
        ├── config/products.ts       랜딩 상품 카탈로그(6종 가격·목차·ko/en/ja 번역 — 화면 표시용)
        ├── http/rateLimit.ts        IP 판별 + Upstash Rate Limit(미설정 시 인메모리 폴백)
        └── supabase/admin.ts        Service Role 클라이언트 lazy Proxy + 설정 여부 확인
```

파일 수: **95개**(package-lock 포함, `public/` 이미지·영상 3개와 i18n 파일 포함 — v3.6 신규 13개: `app/preview/page.tsx`·`app/products/page.tsx`·`components/HomeLanding.tsx`·`PreviewClient.tsx`·`PreviewReading.tsx`·`PaidTeaserCard.tsx`·`ProductsClient.tsx`·`lib/preview/schema.ts`·`lib/preview/fallback.ts`·`lib/preview/__tests__/previewSchema.test.ts`·`lib/client/sajuStorage.ts`·`lib/client/describeSajuInput.ts`·`lib/client/__tests__/sajuStorage.test.ts`, 삭제 1개: `components/HomeClient.tsx`). GitHub 웹 업로드 한도(한 번에 100개) 안에 들어갑니다.
`node_modules/`, `.next/`, `tsconfig.tsbuildinfo`는 이 폴더에 없습니다(올리지 마세요 — Vercel이 자동 설치·빌드합니다).

---

## 2. 로컬에서 확인하기 (선택)

Node.js 20 이상이 필요합니다(권장 22).

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 만세력 엔진 단위 테스트 9케이스
npm run typecheck  # TypeScript 검사
npm run build      # 프로덕션 빌드 (환경 변수 없이도 통과)
```

환경 변수 없이 `npm run dev`를 켜도:
- `/` 랜딩, 무료 맛보기(만세력 계산 + 규칙 기반 기본 요약), 약관·방침·환불·내 풀이 페이지가 동작합니다.
- `/api/orders`, `/api/payments/*`, `/api/reports/*`, `/api/cron/recover`는 “지금은 서버 설정 준비 중이라 이 기능을 이용할 수 없어요.”라는 **503 안내**를 돌려줍니다.

---

## 3. GitHub → Vercel 배포 순서 (처음 하는 경우)

### ① GitHub에 올리기 (웹 브라우저만으로)
1. github.com 로그인 → 오른쪽 위 **+** → **New repository** → 이름 `banguldongja`(또는 원하는 이름) → **Private** → Create repository.
2. 새 저장소 화면의 **uploading an existing file** 링크를 누릅니다.
3. 이 `site` 폴더 **안의 내용물 전부**(`.env.example`, `.gitignore`, `package.json`, `package-lock.json`, `next.config.ts`, `postcss.config.mjs`, `tsconfig.json`, `next-env.d.ts`, `vercel.json`, `vitest.config.ts`, `README.md`, `src/`, `supabase/`)을 끌어다 놓습니다.
   - ⚠️ `node_modules`, `.next` 폴더는 올리지 않습니다(있으면 지우고 올리세요).
   - 숨김 파일 `.env.example`, `.gitignore`가 빠지지 않게 확인하세요(없어도 사이트는 뜨지만, `.gitignore`는 꼭 있는 편이 좋습니다).
4. 아래 **Commit changes** → Commit.

#### 이미 저장소가 있는 경우 — 2026-12-27 ④ v3.6 멀티페이지 분리 변경분 다시 올리기
GitHub 저장소 화면 → **Add file → Upload files**로 아래 파일을 올리고, **삭제한 파일 `src/components/HomeClient.tsx`는 저장소에서 지워 주세요**(파일 → Delete file).
- **새로 추가하는 파일(13개)**: `src/app/preview/page.tsx`, `src/app/products/page.tsx`, `src/components/HomeLanding.tsx`, `src/components/PreviewClient.tsx`, `src/components/ProductsClient.tsx`, `src/components/PreviewReading.tsx`, `src/components/PaidTeaserCard.tsx`, `src/lib/preview/schema.ts`, `src/lib/preview/fallback.ts`, `src/lib/preview/__tests__/previewSchema.test.ts`, `src/lib/client/sajuStorage.ts`, `src/lib/client/describeSajuInput.ts`, `src/lib/client/__tests__/sajuStorage.test.ts`
- **내용이 바뀌어 다시 올릴 파일(11개)**: `README.md`, `src/app/page.tsx`, `src/app/sitemap.ts`, `src/app/report/[token]/ReportPageClient.tsx`, `src/app/api/saju/preview/route.ts`, `src/components/BirthInputForm.tsx`, `src/components/SiteHeader.tsx`, `src/components/SiteFooter.tsx`, `src/lib/i18n/locales/ko.ts`, `src/lib/i18n/locales/en.ts`, `src/lib/i18n/locales/ja.ts`
- **삭제할 파일(1개)**: `src/components/HomeClient.tsx`(기능이 HomeLanding·PreviewClient·ProductsClient로 나뉘어 더 이상 쓰지 않음)
- 환경변수는 그대로입니다(`GEMINI_PREVIEW_MODEL=gemini-3.5-flash-lite` 유지).

#### (이전) 2026-12-27 ② 프리미엄 업그레이드 변경분 다시 올리기
GitHub 저장소 화면 → **Add file → Upload files**로 아래 파일만 드래그하면 같은 경로의 기존 파일이 새 내용으로 바뀝니다(파일명·폴더 구조 그대로).
- **새로 추가하는 파일(1개)**: `src/lib/ai/__tests__/reportParts.test.ts`
- **내용이 바뀌어 다시 올릴 파일(17개)**: `.env.example`, `README.md`, `src/lib/ai/gemini.ts`, `src/lib/ai/prompts.ts`, `src/lib/ai/schemas.ts`, `src/lib/ai/generateReport.ts`, `src/app/api/saju/preview/route.ts`, `src/app/api/orders/test-bypass/route.ts`, `src/app/api/payments/verify/route.ts`, `src/app/api/payments/webhook/route.ts`, `src/app/api/reports/[token]/route.ts`, `src/app/api/cron/recover/route.ts`, `src/app/report/[token]/ReportPageClient.tsx`, `src/app/globals.css`, `src/lib/i18n/locales/ko.ts`, `src/lib/i18n/locales/en.ts`, `src/lib/i18n/locales/ja.ts`
- 업로드 후 Vercel이 자동으로 새 배포를 만듭니다(또는 Vercel → Deployments → 최신 항목 → Redeploy). 환경변수는 바꾸지 않아도 기본값(`GEMINI_MODEL=gemini-3.6-flash`, `GEMINI_PREVIEW_MODEL=gemini-3.5-flash-lite`)으로 동작합니다.

#### (이전) 2026-12-27 다국어·미디어 변경분 다시 올리기
GitHub 저장소 화면 → **Add file → Upload files**로 아래 파일만 드래그하면 같은 경로의 기존 파일이 새 내용으로 바뀝니다(파일명·폴더 구조를 그대로 유지).
- **새로 추가하는 파일(12개)**: `public/images/bangul-hero.png`, `public/images/bangul-loading-poster.png`, `public/videos/bangul-loading.mp4`, `supabase/migrations/003_add_locale.sql`, `src/lib/i18n/config.ts`, `src/lib/i18n/messages.ts`, `src/lib/i18n/I18nProvider.tsx`, `src/lib/i18n/saju-terms.ts`, `src/lib/i18n/locales/ko.ts`, `src/lib/i18n/locales/en.ts`, `src/lib/i18n/locales/ja.ts`, `src/components/LegalLanguageNotice.tsx`
- **내용이 바뀌어 다시 올릴 파일**: `.env.example`, `README.md`, `src/app/layout.tsx`, `src/app/lookup/page.tsx`, `src/app/payment/complete/page.tsx`, `src/app/report/[token]/ReportPageClient.tsx`, `src/app/terms/page.tsx`, `src/app/privacy/page.tsx`, `src/app/refund/page.tsx`, `src/app/api/saju/preview/route.ts`, `src/app/api/orders/route.ts`, `src/components/BirthInputForm.tsx`, `src/components/HomeClient.tsx`, `src/components/LookupForm.tsx`, `src/components/PayButton.tsx`, `src/components/ReviewsSection.tsx`, `src/components/SiteFooter.tsx`, `src/components/SiteHeader.tsx`, `src/components/VideoLoadingOverlay.tsx`, `src/lib/ai/generateReport.ts`, `src/lib/ai/prompts.ts`, `src/lib/ai/schemas.ts`, `src/lib/config/products.ts`, `src/lib/saju/validation.ts`
- GitHub 웹 업로드 화면은 한 번에 여러 파일을 끌어다 놓을 수 있습니다. 폴더째 끌어다 놓으면 경로가 유지됩니다. (`node_modules`, `.next`는 절대 올리지 마세요.)
- 업로드 후 Vercel이 자동으로 새 배포를 만듭니다(또는 Vercel → Deployments → 최신 항목 → Redeploy).

### ② Supabase (DB) 만들기
1. supabase.com → **New project** → 리전 **Northeast Asia (Seoul / ap-northeast-2)** → 비밀번호 저장.
2. 왼쪽 **SQL Editor** → **New query** →
   - `supabase/migrations/001_banguldongja_init.sql` 내용을 붙여넣고 **Run**
   - `supabase/migrations/002_banguldongja_v2.sql` 내용을 붙여넣고 **Run**
   - (2026-12-27 다국어 추가) `supabase/migrations/003_add_locale.sql` 내용을 붙여넣고 **Run** — **선택 사항**. 실행하지 않아도 주문·리포트는 정상 동작합니다(언어는 `orders.saju_input.locale`에 항상 저장됨). 실행하면 `orders.locale` 컴럼에도 같은 값이 기록됩니다.
   - (2026-12-28 v3.20 선물권) `supabase/migrations/004_gift_codes.sql` 내용을 붙여넣고 **Run** — **선물권 발급·수령에 필수**. `gift_codes` 테이블 + RLS + `service_role` 권한 + `redeem_gift_code_atomic` RPC 를 만들며, 003 을 건너뛰었어도 `orders.locale` 컬럼을 함께 보강합니다.
3. (확인) **Database → Extensions**에서 `pg_cron`이 켜져 있는지 확인. SQL Editor에서 아래가 `anon_can_exec=false`, `service_role_can_exec=true`로 나오면 권한 회수까지 정상입니다.
   ```sql
   select p.proname, has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_exec,
          has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_can_exec,
          p.proconfig
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef = true;
   ```
4. **Project Settings → API**에서 `Project URL`, `anon public key`, `service_role secret key`를 복사해 둡니다.

### ③ Vercel로 배포
1. vercel.com → **Add New → Project** → GitHub 저장소 `banguldongja` **Import**.
2. Framework Preset은 자동으로 **Next.js**로 잡힙니다(그대로 두기).
3. **Environment Variables**에 아래 표의 값을 붙여넣습니다(값이 없는 항목은 나중에 추가해도 됩니다).
4. **Deploy** → 1~2분 후 `https://<프로젝트>.vercel.app` 주소가 나옵니다. 이 주소에서 랜딩이 뜨면 첫 단계 성공입니다.
5. 커스텀 도메인: Vercel 프로젝트 → **Settings → Domains** → 도메인 추가 → 안내되는 DNS 레코드를 도메인 등록처(또는 Cloudflare)에 등록.
6. 리전은 `vercel.json`의 `regions: ["icn1"]`(서울)로 고정되어 있습니다. 1분 주기 크론(`/api/cron/recover`)은 **Vercel Pro** 플랜에서 동작합니다(Hobby는 1일 1회 제한).

### ④ 포트원(PortOne) V2 설정
1. 포트원 콘솔 → **결제 연동 → 채널 관리**: 카드 채널과(원하면) 간편결제 채널을 만든 뒤 **채널 키**를 복사 → `NEXT_PUBLIC_PORTONE_CHANNEL_KEY_CARD`, `NEXT_PUBLIC_PORTONE_CHANNEL_KEY_EASY_PAY`.
2. **상점 ID** → `NEXT_PUBLIC_PORTONE_STORE_ID`.
3. **API Secret** → `PORTONE_API_SECRET`.
4. **결제알림(Webhook) 관리** → URL `https://<도메인>/api/payments/webhook` 등록 → 발급된 **Webhook Secret** → `PORTONE_WEBHOOK_SECRET`.
5. 모바일 결제 복귀 URL: `https://<도메인>/payment/complete` (콘솔의 리다이렉트 설정 또는 채널 설정에 등록).
6. 환경 변수를 바꾼 뒤에는 Vercel에서 **Redeploy** 해야 반영됩니다(`NEXT_PUBLIC_*` 값은 빌드 시 번들에 들어갑니다).

### ⑤ 배포 전에 꼭 채워야 하는 값 — `src/lib/config/bizInfo.ts`
`TODO_ACTUAL_BIZ_INFO`의 값만 바꾸면 푸터·약관·방침·환불·사이트맵에 한꺼번에 반영됩니다.

| 상수 | 의미 | 예시 |
|---|---|---|
| `mailOrderRegNo` | 통신판매업 신고번호 | `제2026-대전대덕-0000호` |
| `landlinePhone` | 고객센터 유선/070 번호(휴대폰 번호는 PG 심사 불가) | `042-000-0000` |
| `supportEmail` | 고객센터 이메일 | `help@banguldongja.kr` |
| `domain` | 실제 도메인(사이트맵·robots·metadataBase) | `banguldongja.kr` |
| `pgCompanyName` | 계약 완료된 PG사명 | `㈜토스페이먼츠` |
| `promoEndDate` | 오픈 특가 종료일(결제창에 `~종료일` 표시) | `2027-02-28` |

---

## 4. 환경 변수 목록

`.env.example`과 동일합니다. “없을 때 동작” 열을 보고 **첫 배포**에서는 비워 두어도 됩니다.

| 변수 | 필수도 | 어디서 | 없을 때 동작 |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 필수(결제) | Supabase → Settings → API | 주문·조회·결제 라우트가 503 안내 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 선택 | 〃 | 현재 서버 코드는 service_role만 사용(브라우저 직접 DB 접근 없음) |
| `SUPABASE_SERVICE_ROLE_KEY` | 필수(결제) | 〃 | 위와 동일(503). **절대 브라우저 노출 금지** |
| `GEMINI_API_KEY` | 필수(AI) | Google AI Studio | 무료 맛보기는 규칙 기반 기본 요약으로 폴백, 유료 생성은 실패 처리 |
| `GEMINI_MODEL` | 선택 | 유료 리포트 생성 모델 (기본 `gemini-3.6-flash`) | 기본값 사용. `gemini-3.8-flash`는 thinking 과다로 50초 타임아웃이 잦았고 `3.5-flash-lite`는 깊이가 얕아 그 사이의 Flash를 기본값으로 둠 |
| `GEMINI_FALLBACK_MODEL` | 선택 | 과부하(503/429) 시 예비 모델 (기본 `gemini-3.5-flash-lite`) | 재시도 후에도 계속 과부하면 해당 파트만 폴백(`thinkingConfig` 미전송). `off`/`none`이면 폴백 비활성 |
| `GEMINI_PREVIEW_MODEL` | 선택 | 무료 맛보기 모델 (기본 `gemini-3.5-flash-lite`) | 기본값 사용(빠른 응답 우선) |
| `PORTONE_API_SECRET` | 필수(결제) | 포트원 콘솔 → API Secret | 결제 검증 라우트 503 |
| `PORTONE_WEBHOOK_SECRET` | 필수(결제) | 포트원 콘솔 → 웹훅 관리 | 웹훅 라우트 503 |
| `NEXT_PUBLIC_PORTONE_STORE_ID` | 필수(결제) | 포트원 콘솔 | 결제 버튼이 “결제 준비 중” 안내 |
| `NEXT_PUBLIC_PORTONE_CHANNEL_KEY_CARD` | 필수(결제) | 포트원 채널 키 | “선택하신 결제 수단이 아직 연결되지 않았습니다.” |
| `NEXT_PUBLIC_PORTONE_CHANNEL_KEY_EASY_PAY` | 선택 | 포트원 채널 키 | 간편결제 버튼이 화면에 나타나지 않음 |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | 권장 | Upstash Redis | 인스턴스별 인메모리 Rate Limit(개발용)으로 대체, 캐시 없음 |
| `CRON_SECRET` | 권장 | 직접 만든 긴 무작위 문자열 | 크론 라우트가 401(크론 실행 불가) |
| `OPS_ALERT_WEBHOOK_URL` | 선택 | Slack/Discord Incoming Webhook | 자동 환불 실패 시 서버 로그로만 기록 |
| `NEXT_PUBLIC_LOADING_VIDEO_URL` / `NEXT_PUBLIC_LOADING_POSTER_URL` | 선택 | Cloudflare R2 등 공개 URL | 비워 두면 사이트에 포함된 `/videos/bangul-loading.mp4`와 `/images/bangul-loading-poster.png`를 사용. 영상이 없거나 실패하면 포스터+방울(“命”) 애니메이션 폴백 |

---

## 5. 검증 결과 (2026-12-26, 이 작업실에서 실제 실행)

이 작업실에 Node가 없어 보이는 상태여서, 포터블 Node v22.24.0 바이너리를 작업실 `tmp/`에 내려받아 **실제로 설치·타입검사·테스트·빌드·기동**까지 확인했습니다.

| 항목 | 결과 |
|---|---|
| `npm install` | 성공(lock 생성, 149 패키지). ※ `vitest@^4.1.12`는 npm 10.9.9 arborist 오류(`Cannot read properties of null (reading 'edgesOut')`)로 설치 실패 → `vitest@^3.2.7`로 고정 |
| `npx tsc --noEmit` | **오류 0** (수정 1건: `verifyPayment.ts`의 `payment.status` 문자열 보간을 `String(...)`으로 감쌈) |
| `npm test` (vitest) | **9/9 통과** — 단, 2건은 원본 테스트/엔진을 아래 “알려진 차이”대로 손봄 |
| `npm run build` (환경 변수 0개) | **성공** — 정적 17개 라우트(/, /lookup, /terms, /privacy, /refund, /payment/complete, /robots.txt, /sitemap.xml) + 동적 API 7개, Tailwind CSS 38KB 생성 |
| `next start` 스모크 테스트 | `/` 200(방울동자 렌더), `/lookup`·`/terms`·`/privacy`·`/refund`·`/robots.txt`·`/sitemap.xml`·`/payment/complete`·`/report/<가짜토큰>` 200, `POST /api/saju/preview` 200(RULE 요약, `previewSource:"RULE"`), 존재하지 않는 양력 400, 없는 윤달 400, `/api/orders`·`/api/reports/lookup`·`/api/payments/verify`·`/api/payments/webhook`·`/api/cron/recover`·`/api/reports/<토큰>` 모두 503(안내 문구), 무료 맛보기 11번째 호출 429(Rate Limit 동작) |
| `robots.txt` / `sitemap.xml` | `/report/`·`/payment/`·`/lookup`·`/api/` 차단 규칙 확인, sitemap은 도메인 TODO라 `https://example.com`으로 임시 생성 |

### 빌드에서 문제가 될 수 있는 지점(확인 결과)
- **모듈 최상단 `process.env.X!` 제거**: `new GoogleGenAI({apiKey: process.env.GEMINI_API_KEY!})`는 키가 없으면 **생성자에서 즉시 throw**하는 것을 SDK 소스에서 확인했고, `@portone/server-sdk`, `@supabase/supabase-js`, `@upstash/*`도 모두 lazy 초기화(`getGenAI`, `getPortoneClient`, `supabaseAdmin` Proxy, `getRedisClient`)로 바꿨습니다. → import만으로는 예외가 나지 않음.
- **`@google/genai` 1.x 고정**: 최신은 3.x지만 코드가 쓰는 `Type`·`responseSchema`·`thinkingConfig`·`candidates[0].finishReason` API가 1.x(1.52.0) 기준으로 확인되어 `^1.52.0`으로 고정했습니다. 2.x/3.x로 올릴 때는 API 변경을 확인하세요.
- **Zod**: `^4.6.7` 설치 확인. `validation.ts`는 Zod v4 문법(`{ error: ... }`, `code: "custom"`) 그대로 타입검사 통과.
- **Tailwind v4**: 기존 컴포넌트가 쓰는 `bg-slate-900`·`text-amber-300` 등 유틸리티가 실제 CSS로 생성되는 것을 빌드 산출물에서 확인했습니다.
- **`next-env.d.ts`**: Next가 빌드 때 `.next/types/routes.d.ts` 참조를 자동 추가합니다(빌드 후 원래대로 돌려 두었습니다).

### 프리미엄 업그레이드 후 재검증 (2026-12-27, 환경 변수 0개)

| 항목 | 결과 |
|---|---|
| `npx tsc --noEmit` | **오류 0** |
| `npm test` (vitest) | **17/17 통과** — 기존 만세력 9케이스 + 신규 `reportParts.test.ts` 8케이스(파트 분할이 모든 목차를 순서대로 덮는지, 파트/전체 스키마 생성, 모든 파트 프롬프트에 현재 연도·나이·대운 고정 안내 포함, 500자 하한·3,000자 상한, 번들·궁합 메타 검증) |
| `npm run build` | **성공** — 정적 18개 라우트, `/report/[token]` 131kB. 빌드 CSS에 `@media print`·`.print-hide`·`.print-sheet` 포함 확인 |
| `next start` 스모크 | `/` 200(히어로 “방울 소리가 일러주는” 정상), `/report/<가짜토큰>` 200, `POST /api/saju/preview` 200(RULE 폴백), 키 미설정 시 `POST /api/orders/test-bypass` 404 |
| 참고 | 실제 Gemini 파트별 병렬 호출·자동 환불·PDF 인쇄 화면은 API 키/DB가 없어 실호출로 확인하지 못했습니다. |

### 다국어·미디어 반영 후 재검증 (2026-12-27, 환경 변수 0개)

| 항목 | 결과 |
|---|---|
| `npx tsc --noEmit` | **오류 0** |
| `npm test` (vitest) | **9/9 통과** |
| `npm run build` | **성공** — 정적 17개 라우트·동적 API 7개 그대로. 첫 로드 JS: `/` 144kB, `/lookup` 132kB, `/terms`·`/privacy`·`/refund` 127kB, `/report/[token]` 130kB (i18n 문구·Provider 포함) |
| `next start` 스모크 | `/` 200(히어로 `<img src="/images/bangul-hero.png">`·OG/Twitter `og:image` 태그·KO/EN/JA 버튼 3개·`<html lang="ko">`), `/lookup`·`/terms` 200 |
| 무료 맛보기 API (RULE 폴백) | `locale:"ko"` → 한국어 요약, `locale:"en"` → “Looking at all eight characters… your innate Day Master is 癸, born with the Water (水) element…” 영어 요약, `locale:"ja"` → 日本語 요약, locale 생략 → ko. 응답의 `locale` 필드도 확인 |
| 공개 파일 | `public/images/bangul-hero.png`(864×1152 PNG), `public/images/bangul-loading-poster.png`, `public/videos/bangul-loading.mp4` 포함 |
| 참고 | 실제 Gemini 호출(영어·일본어 유료 리포트 생성)과 Supabase·포트원 E2E는 API 키가 없어 확인하지 못했습니다(아래 7장). |

### v3.4 사주 원국 카드 반영 후 재검증 (2026-12-27, 환경 변수 0개)

| 항목 | 결과 |
|---|---|
| `npx tsc --noEmit` | **오류 0** |
| `npm test` (vitest) | **64/64 통과** — 기존 50케이스 + 신규 `src/lib/saju/__tests__/chart.test.ts` 14케이스(원국 데이터 정규화·개인 식별 정보 제외·구버전 null 생략·궁합 partner 추출·orders.saju_input 폴백 계산) |
| `npm run build` | **성공** — 정적 18개 라우트 그대로, `/` 156kB, `/report/[token]` 146kB |
| headless Chromium (Playwright, 실제 빌드본 + `/api/reports/[token]` 목 응답) | 리포트 인쇄 계산값 실측: 카드 `rgb(255,255,255)`·`1px solid rgb(203,213,225)`·`break-inside: avoid`, 4기둥 `rgb(248,250,252)`·`rgb(226,232,240)`·한자 `rgb(146,64,14)`, 오행 막대 `rgb(16,185,129)`/`rgb(239,68,68)`/`rgb(245,158,11)`/`rgb(100,116,139)`/`rgb(59,130,246)`·트랙 `rgb(226,232,240)`, 세운 박스 `rgb(255,251,235)`/`rgb(120,53,15)`/`rgb(230,211,163)`. A4 PDF 8쪽 모두 글자 위 18.3mm·좌우 14mm 이상, 위·아래 16mm 여백 침범 0건 |
| 시나리오 검증 | 단품 1장, 서머타임 출생(상단 배지 1개·카드 안 배지 0개로 중복 없음), 시각 모름(시주 「時」), 궁합(본인 + 「상대방 사주 원국」 compact 2장, ko/en/ja), 구버전 `saju`에 원국 없음(카드 0·헤더 기준 줄 유지·오류 0), `sajuPreview` 폴백(카드 표시), 무료 맛보기(공용 컴포넌트 전환 후 같은 DOM·치수 442px·오행 막대·기준 줄 동일) |
| 참고 | Supabase·PortOne·Gemini 키가 없어 실제 DB의 `orders.saju_input` 폴백 경로와 실제 결제 E2E는 실호출로 확인하지 못했습니다(`chartCompute.ts` 로직은 단위 테스트로, `/api/reports` 응답 경로는 목 응답으로 확인). |

### v3.5 12개월 미니 그래프 · 공유 카드 · 추가 보기 CTA 반영 후 재검증 (2026-12-27, 환경 변수 0개)

| 항목 | 결과 |
|---|---|
| `npx tsc --noEmit` | **오류 0** |
| `npm test` (vitest) | **78/78 통과** — 기존 64케이스 + 신규 `src/lib/report/__tests__/monthlyChart.test.ts` 6케이스(정렬·평균·최고/주의 달·0~100 보정·태그 정규화·이상 데이터 null) + `shareCard.test.ts` 8케이스(공유 카드 모델·개인정보 제외 키 목록·Canvas 드로잉 텍스트에 이름/생년월일/주문번호 미포함·en/ja 라벨·비례 축소) |
| `npm run build` | **성공** — 정적 18개 라우트 그대로, `/report/[token]` 9.74kB(First Load 152kB) |
| headless Chromium (Playwright, 실제 빌드본 + `/api/reports/[token]` 목 응답) — 화면(430px) | 신년운 리포트: 그래프 12개 막대(BEST `rgb(16,185,129)` · CAUTION `rgb(249,115,22)` · NORMAL `rgb(100,116,139)`), 점수 12개·월 라벨 `1월~12월`, 범례 `최고/무난/주의`, `평균 77`·평균선 y=83.76, 그래프 다음 형제가 월별 `<ul>`(카드 리스트 바로 위), 가로 오버플로 0(430/430). ko/en/ja 각각 title·월 이름(`Jan…Dec`/`1月…12月`)·CTA 문구 확인. 궁합 상품(월별 데이터 없음)은 그래프 0·CTA 정상. `이미지 저장` 다운로드 파일명 `banguldongja-share-card.png`·미리보기와 바이트 동일. `링크 복사` → 토스트 `복사됐어요!` + 클립보드 실제 값 `http://127.0.0.1:3212/`(사이트 주소만, 비공개 리포트 링크 아님). Web Share API 지원 컨텍스트에서는 `공유하기` 버튼이 나타나 PNG File(name `banguldongja-share-card.png`, type `image/png`)을 `navigator.share`로 전달, 실패(NotAllowedError) 시 `이 기기에서는 이미지 저장이나 링크 복사를 이용해 주세요.` 토스트 |
| 공유 카드 PNG | 실제 생성 파일 `share_card_single.png`(ko)·`share_card_single_en.png`·`share_card_single_ja.png`·`share_card_compat.png`(총점 라벨 `궁합 점수` 84)·`share_card_nochart.png`(일주 없음) — IHDR 실측 **1080×1080** PNG(약 1.3MB), 눈으로 확인: 방울동자 로고·`庚子`/`경자 일주`·`2027 총점 82`·`최고의 달 2월·7월`·`주의할 달 5월·11월`·키워드 3개·워터마크 `방울동자 · AI 사주`, 이름·생년월일·주문번호 없음 |
| 인쇄(print 미디어) 계산값 | 그래프 `rgb(255,255,255)`·`1px solid rgb(226,232,240)`·`break-inside: avoid`·`page-break-inside: avoid`·`print-color-adjust: exact`, 막대 `rgb(148,163,184)`/`rgb(16,185,129)`/`rgb(249,115,22)`, 점수 `rgb(15,23,42)`(흰 헤일로), 월 라벨 `rgb(71,85,105)`, 평균선 `rgb(180,83,9)`, 격자 `rgb(226,232,240)`. `공유 카드 만들기` 버튼·하단 CTA·모달·상하단 버튼(`.print-hide` 5개) 모두 `display: none` |
| A4 PDF (`single_print.pdf`·`single_ja_print.pdf`, 8쪽) | PyMuPDF 실측 **여백 침범 0건**(전 쪽 텍스트 좌 14.02mm 이상·우 13.78mm 이상·상 18.26mm 이상). 1쪽 헤더+사주 원국 카드, 2쪽 신년운 헤더 + 12개월 미니 그래프(흰 카드·컬러 막대 선명) + 1~4월 카드, 3쪽 5~12월 카드, 8쪽 개운 가이드+주문번호 박스까지 공유/CTA 없음 — 페이지 PNG(`pdf_pages/pdf_p1~p8.png`) 눈으로 확인 |
| 참고 | `navigator.share`·클립보드는 실제 기기(Android Chrome 등)가 아닌 headless Chromium 시뮬레이션·권한 부여로 확인했습니다. 실제 Supabase·PortOne·Gemini 키는 여전히 없어 결제 E2E 는 미확인 |

### v3.6 멀티페이지 분리 · 무료 사주 4개 카드 강화 후 재검증 (2026-12-27, 환경 변수 0개)

| 항목 | 결과 |
|---|---|
| `npx tsc --noEmit` | **오류 0** |
| `npm test` (vitest) | **101/101 통과** — 기존 78 + 신규 `src/lib/preview/__tests__/previewSchema.test.ts` 15케이스(스키마 통과·짧은 요약 거부·키워드 3개 강제·신형/구형 구분·문자 수·폴백이 10개 일간 × ko/en/ja 에서 스키마·목표 분량 통과·en 한글 0·결정론) + `src/lib/client/__tests__/sajuStorage.test.ts` 8케이스(직렬화 왕복·시각 모름·깨진 값 무시·저장소 예외 안전·폼 되돌리기) |
| `npm run build` | **성공** — `/` 8.78kB · `/preview` 27.9kB · `/products` 9.58kB · `/report/[token]` 13.9kB, 정적 20개 페이지 |
| 헤더(공용) | 5개 시나리오(1280·430·390·390 en·390 ja) 모두 페이지 오류 0, 네비 4개(`홈 / 무료 사주 / 상품 / 내 리포트`) + `KO·EN·JA` **한 줄**(transition 링크 top 1종, 헤더 높이 49~58px), 현재 페이지 `aria-current="page"`, 가로 오버플로 0(390/390·430/430·1280/1280), 인쇄 미디어에서 `display: none` |
| `/` 홈 | 히어로(H1 `2027 정미년, 방울 소리가 일러주는 나의 운명`) + 서브카피 + 버튼 2개(`무료 사주 먼저 보기`→`/preview` 골드, `유료 리포트 보기`→`/products` 아웃라인) + 신뢰 포인트 3개(`천문 만세력 엔진`·`한국 서머타임 자동 보정`·`한·영·일 지원`) + 이용 흐름 3단계. **폼 0·입력 0·상품 카드 0**(첫 화면 분리 확인), 사업자 정보 푸터 유지 |
| `/preview` 무료 사주 | 폼 제출 → 10초 로딩 영상 후 **규칙 기반 폴백(API 실제 응답)** 렌더: 카드 4개(`타고난 성격 & 기질` 3문단·`2027 정미년 핵심 분위기`+키워드 3개`# 승진과 인정` `# 규율` `# 공식적인 자리`·`강점 vs 조심할 함정`·`오늘의 한 줄 조언`), 응답 문자 수 **personality 257·yearOutlook 274·strength 160·caution 167·actionTip 97·합계 858자**(ko 목표 800~1,200), 사주 원국 카드 4기둥 유지, `localStorage` 저장값 확인(`bangul_last_saju_input_v1`). en(1,991자 리딩·영문 카드 4개)/ja(1,063자·일본어 카드 4개) 동일. 구형(v3.5) `summary` 응답은 `이전 형식의 짧은 요약이에요.` 안내와 함께 한 덩어리로 정상 표시(오류 0) |
| 유료 잠금 티저 | 블러 필터 `blur(3px)` + 자물쇠 배지 `🔒 잠금` + 막대 12개 모형, 열리는 4가지(① 12개월 월별 운세 그래프 ② 재물·직업·이직 황금 타이밍 ③ 초·중·말년 & 30년 대운 흐름 ④ 맞춤 개운 실천법 + 소장용 PDF), `전체 리포트 보러 가기 →` 링크 `/products`, ko/en/ja 번역 확인 |
| `/preview` 저장 사주 | 재방문 시 배너(`이전에 입력한 사주 정보가 이 기기에 저장되어 있어요`)+폼 미리 채움(`1976-02-18`·`16:00`), `저장된 사주로 바로 보기` 1회 클릭 → API 호출 **정확히 1회**(중복 요청 0)·로딩 오버레이 잔존 0 |
| `/products` 상품·결제 | 상품 카드 **6종**(단품 3 · 궁합 1 · 세트 2), `BUNDLE_ALL` `★ 가장 인기` 리본+골드 강조(`border-amber-400/60`), `NEW_YEAR_2027` BEST 강조. 저장 사주 배너 + `이 사주로 결제하기`(단품·세트), 궁합은 `이 풀이 선택하기`. 단품 선택 → 주문 패널 `무료로 확인한 사주 정보로 결제합니다 / 양력 1976.02.18 · 여성 · 16:00` + PayButton(폼 없음) → `다른 생년월일로 입력하기` → BirthInputForm(폼 1) → `무료로 확인한 사주 정보로 결제하기`로 복귀. 저장 사주 없음: 배너 없음 + 단품 선택 시 BirthInputForm 표시. 궁합 선택: 두 사람 안내+필드셋 2개 |
| 관리자 테스트 바이패스 | 주문 패널 → `관리자 테스트 (결제 건너뛰기)` → 코드 입력 → `바로 유료 풀이 보기` → `POST /api/orders/test-bypass` 전송 본문 `productCode: SAJU_LIFETIME`, `sajuInput`(= 저장된 무료 사주 1976-02-18 16:00), `locale: ko`, `payerBirthYear: 1990` → `/report/token-bypass-v36` 이동·리포트 렌더 확인(서버 키 없이 목 응답으로 클라이언트 플로우만 검증) |
| `/report/[token]` (v3.5 유지) | 12개월 그래프 막대 12개·사주 원국 카드·`공유 카드 만들기`(PNG 실측 **1080×1080**, 1,349,330 bytes)·`← 처음으로 돌아가기`→`/`, 하단 CTA `궁합 보러 가기`→**`/products`**, `가족·친구 사주 보기`→`/preview`. 인쇄: CTA·`.print-hide` 5개 `display:none`, 그래프 흰 배경. A4 PDF 8쪽, PyMuPDF 실측 **여백 침범 0건**(좌 ≥14.02mm·우 ≥13.78mm·상 ≥18.26mm) |
| 참고 | AI 4개 카드 경로는 `GEMINI_API_KEY` 가 없어 실제 생성은 미확인(규칙 기반 폴백만 실행 검증). 실패→0.7초 후 1회 재시도 로직은 코드 경로이며 키가 있는 배포에서 확인 필요 |

---

## 6. 알려진 차이 (Gemini 최신 수정본 대비 이번 조립에서 바꾼 것)

### A. 새로 작성한 파일 (Gemini 산출물에 없던 것)
- 앱 셸: `src/app/layout.tsx`, `page.tsx`, `globals.css`, `robots.ts`, `sitemap.ts`
- 랜딩 UI: `components/HomeClient.tsx`, `SiteHeader.tsx`, `SiteFooter.tsx`, `LookupForm.tsx`, `app/lookup/page.tsx`
- 법률 페이지: `app/terms/page.tsx`, `app/privacy/page.tsx`(GEMINI 6④ 내용 반영), `app/refund/page.tsx`
- 상품 표시 카탈로그: `lib/config/products.ts`(프로토타입의 6종 가격·목차 → DB 시드와 동일)
- 서버 공통: `lib/supabase/admin.ts`, `lib/ai/gemini.ts`, `lib/portone/client.ts`, `lib/http/rateLimit.ts`
- 설정: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vercel.json`, `vitest.config.ts`, `.env.example`, `.gitignore`

### B. 그대로 가져온 파일 (Gemini 최종 수정본)
- `lib/saju/validation.ts`(1be59 v4 문법), `lib/saju/policy.ts`(d5a9), `lib/saju/manseryeok.d.ts`·`manseryeok.js`(work 원본, 아래 1곳만 보강), `lib/orders/paymentId.ts`(8ff5), `lib/ai/prompts.ts`·`schemas.ts`(1be59), `lib/ai/generateReport.ts`(6b51, 클라이언트 초기화만 lazy로 변경), `lib/portone/verifyPayment.ts`(1be59, lazy 변경 + TS 1건 수정), `app/api/orders/route.ts`(8ff5), `app/api/reports/lookup/route.ts`(8ff5, Rate Limit 헬퍼 교체), `app/api/payments/verify/route.ts`(6b51), `app/api/payments/webhook/route.ts`(1be59, 아래 C-4), `app/api/reports/[token]/route.ts`(6b51 + READY 403 가드·paymentId), `app/api/cron/recover/route.ts`(6b51), `components/BirthInputForm.tsx`(1be59, submitLabel prop 추가), `components/PayButton.tsx`(1be59, storeId 가드 추가), `components/ReviewsSection.tsx`(1be59), `components/VideoLoadingOverlay.tsx`(Long message, 영상 없을 때 폴백 추가), `app/payment/complete/page.tsx`(Long message, 주문번호 표시 추가), `app/report/[token]/page.tsx`·`ReportPageClient.tsx`(6b51 + 아래 C-5), `supabase/migrations/001`(Long message 그대로)·`002`(0b3e 최종본 그대로), `lib/saju/__tests__/manseryeok.test.ts`(1be59, 케이스 2 기대값 수정)

### C. 판단해서 바꾼 것
1. **만세력 엔진 — 없는 윤달 검증 추가** (`src/lib/saju/manseryeok.js`)
   `korean-lunar-calendar@0.3.6`은 그 해에 없는 윤달(예: 2024년 윤2월)을 요청하면 오류 없이 **평달로 조용히 바꿔** 계산합니다. 윤달 체크 실수로 다른 날짜가 계산되는 것을 막으려고, 변환 결과의 `getLunarCalendar().intercalation`이 요청한 `isLeapMonth`와 다르면 `SajuInputError("입력하신 음력 달에는 윤달이 없어요…")`를 던지게 했습니다(테스트 8 통과). 계산 로직은 건드리지 않았습니다.
2. **단위 테스트 케이스 2의 시주 기대값: `癸巳` → `壬辰`**
   서비스 정책은 진태양시 **−32분 보정**이고(`policy.ts`의 12지시 표: 진시 07:32~09:31 KST), 1994-02-04 09:15 KST는 보정 후 08:43 → **진시(辰)** → 일간 辛 기준 오호둔으로 **壬辰**입니다. `癸巳`(사시)는 KST 09:32 이후라 보정 전 시각을 기준으로 적힌 초안 기대값으로 보입니다. 연·월주(`癸酉 乙丑`)와 입춘 후(`甲戌 丙寅`)는 그대로 통과했습니다.
3. **의존성 고정**
   - `korean-lunar-calendar` **0.3.6 고정**: 0.4.0(2026-06)은 KARI 기준으로 바뀐 새 버전이라 엔진 v2 검증 시점(0.3.x)과 동작이 다를 수 있어 고정했습니다.
   - `vitest` **^3.2.7**: ^4.1.12는 npm 10.9.9에서 설치 크래시.
   - `@google/genai` **^1.52.0**, `@portone/server-sdk` **^0.21.0**, `@portone/browser-sdk` **^0.2.3**, `next` **^15.5.31**, `react`/`react-dom` **^19.1.0**(설치 시 19.3.1), `zod` **^4.6.7**, `@supabase/supabase-js` **^2.121.0**, `@upstash/ratelimit` **^2.2.4**, `@upstash/redis` **^1.41.1**, `typescript` **^5.9.3**.
4. **포트원 웹훅 `Transaction.PartialCancelled` — 취소 금액 필드 확인 결과 반영**
   GEMINI_FIX_ADDENDUM_2 ⑦의 미확인 항목: 설치되는 `@portone/server-sdk@0.21.0` 타입 정의에서 `Transaction.PartialCancelled`(및 `Cancelled`) 웹훅 `data`는 `{ paymentId, storeId, transactionId, cancellationId }`뿐이고 **`cancelledAmount` 필드는 없습니다**(초기 코드는 이 필드를 참조). 그래서 웹훅 처리 시 `payment.getPayment(paymentId)`로 결제를 조회해 `amount.cancelled`(누적 취소 금액)를 읽어 `orders.partial_cancelled_amount`에 기록하도록 바꿨습니다. 조회 실패 시 상태는 `PARTIAL_CANCELLED`로 두고 금액은 0으로 남습니다.
5. **리포트 화면 보강** (`ReportPageClient.tsx`)
   6b51 최신본에서 빠져 있던 **개운 가이드(luckyGuide)·마무리 인사(closingMessage)** 섹션을 1be59 초기본에서 되살렸고, `compatibilityMeta`(궁합 점수)·`newYearMeta`(2027 월별 12개월)·`wealthMeta`(3개년 재물운) 표시를 추가했습니다. 또한 애드덤 A의 “주문번호를 크게 표시” 요구에 맞춰 `GET /api/reports/[token]` 응답에 `paymentId`를 추가하고 결과 화면 하단에 **주문번호 복사 버튼**을 넣었습니다.
6. **`GET /api/reports/[token]`에 READY 403 가드 추가**(8ff5 보강 주석 반영), `POST`는 try/catch로 500 응답 보강.
7. **환경 변수 미설정 방어(모든 라우트)**: `isSupabaseConfigured()`/`isPortOneConfigured()` 검사를 먼저 해서 친절한 503 JSON을 돌려줍니다.
8. **무료 맛보기 폴백·캐시 정책**: `GEMINI_API_KEY`가 없거나 Gemini 호출/JSON 파싱/Zod 검증이 2회 모두 실패하면 **규칙 기반 기본 요약**(일간·오행 분포·2027 세운 기반)을 만들어 `previewSource: "RULE"`로 표시합니다. Redis 24시간 캐시는 `previewSource: "AI"` 결과만 저장합니다(나중에 AI 키를 넣어도 옛 규칙 요약이 24시간 남지 않게).
9. **Rate Limit**: Upstash Redis가 설정돼 있으면 슬라이딩 윈도우(분당 10회), 없으면 인메모리 폴백(개발·첫 배포용), Redis 오류 시에는 메모리 폴백으로 계속 처리.
10. **기타 UI 보강**: `VideoLoadingOverlay`는 영상 URL이 없으면 네이비·골드 배경에 흔들리는 “命” 방울 애니메이션을 보여줍니다. `PayButton`은 `NEXT_PUBLIC_PORTONE_STORE_ID`가 없으면 결제창 호출 전에 안내합니다. `BirthInputForm`에 선택 `submitLabel` prop(무료 맛보기 버튼 문구용)을 추가했습니다. `payment/complete` 오류 화면에 주문번호와 “주문번호로 내 풀이 조회하기” 버튼을 추가했습니다.
11. **`bizInfo.ts`**: `resolveSiteUrl()`, `actualOrUndefined()` 헬퍼 추가, `privacyVersion` 추가(방침 시행일). 푸터·약관 등에는 `TODO_` 문자열이 그대로 노출되지 않고 “신고 완료 후 게시/준비 중”으로 표시됩니다.
12. **`robots.ts`**: `resolveSiteUrl()` 기반 sitemap, `/lookup` 추가 차단.
13. **`.env.example` 추가**: 환경 변수 이름·설명·미설정 시 동작.

### D. 2026-12-27 추가 — 한·영·일 다국어 + 방울동자 캐릭터·로딩 영상
1. **i18n (`src/lib/i18n/*`)**: `Locale = "ko" | "en" | "ja"`(기본 ko), `localStorage` 키 `bangul_locale`, `<html lang>` 동기화, `I18nProvider`/`useI18n()` Context. 헤더 우측 `KO · EN · JA` 전환 버튼. 문구는 `locales/ko.ts`를 기준 타입으로 `en.ts`·`ja.ts`를 같은 구조로 두어 타입 검사로 누락을 막았습니다.
2. **번역 범위**: 헤더·푸터·홈(히어로·무료 맛보기 결과 포함)·사주 입력 폼·결제 버튼·주문번호 조회·로딩 오버레이·후기·결제 완료·리포트 화면·상품 6종(이름·부제·배지·혜택 목록). 오행·십성 용어는 원문 한자를 병기(예: `Water (水)`, `Seven Killings (偏官)`).
3. **무료 맛보기 API**: 요청 본문 최상위 `locale`(기본 ko)을 받아 (a) Gemini 프롬프트와 응답 스키마 설명을 언어별로 바꾸고, (b) `GEMINI_API_KEY`가 없거나 실패할 때의 규칙 기반 폴백 요약도 en/ja로 생성, (c) Redis 캐시 키를 `bangul:preview:cache:v3:{locale}:{해시}`로 분리했습니다. 무료 맛보기 Zod 범위도 언어별로 완화(en: 80~1500자, ja: 50~800자).
4. **주문·결제·유료 리포트**: `/api/orders`와 `validation.ts`에 `locale` 허용(누락 시 ko). **하위 호환**을 위해 locale은 `orders.saju_input` JSONB 안에 항상 함께 저장하고(예: `{...sajuInput, locale}` / `{me, partner, locale}`), `003_add_locale.sql`의 `orders.locale` 컬럼은 있으면 best-effort로 함께 기록합니다(컬럼이 없어도 주문은 정상 생성). `generateReport.ts`는 `orders.saju_input.locale`을 읽어 시스템·유저 프롬프트, Gemini responseSchema, Zod 검증 스키마를 언어별로 선택합니다.
5. **언어별 글자 수 기준 (`schemas.ts`)**: 섹션 본문 ko 300~650자(기존), en 500~4,000자(약 180~320단어), ja 250~1,200자로 완화해 영어·일본어 생성 시 길이 때문에 Zod 검증이 실패해 불필요한 자동 환불로 가는 일을 줄였습니다.
6. **약관·방침·환불**: 한국어 원문은 그대로 유지. EN/JA 선택 시 상단에 “편의를 위한 요약이며 법적 효력은 한국어 원문 기준” 안내와 핵심 요약(영어·일본어)을 `LegalLanguageNotice` 컴포넌트로 표시합니다.
7. **미디어**: `HomeClient.tsx` 히어로에 `/images/bangul-hero.png`를 둥근 테두리·골드 글로우(`shadow`·`ring`·blur)와 3:4 비율(`aspect-[3/4]`, 모바일 210px·데스크톱 250px)로 배치. `VideoLoadingOverlay.tsx` 기본값을 `/videos/bangul-loading.mp4`·`/images/bangul-loading-poster.png`로 연결(환경변수 `NEXT_PUBLIC_LOADING_VIDEO_URL` / `NEXT_PUBLIC_LOADING_POSTER_URL`이 있으면 우선). 영상 로드 실패(`onError`) 시 포스터+방울 애니메이션 폴백. `layout.tsx` OpenGraph·Twitter 이미지에 `/images/bangul-hero.png` 연결(`VERCEL_URL`이 있으면 metadataBase 자동 보완).
8. **DB 마이그레이션 `003_add_locale.sql`**: `orders.locale text not null default 'ko'` + check(`ko`,`en`,`ja`) + 기존 주문 백필(`saju_input->>'locale'`) + 인덱스. 001·002는 수정하지 않았습니다.

---

### E. 2026-12-27 ② 프리미엄 퀄리티·병렬 생성·PDF 저장 업그레이드
1. **모델·타임아웃**: `src/lib/ai/gemini.ts`에 `getReportModel()`(=`GEMINI_MODEL` 또는 `gemini-3.6-flash`), `getPreviewModel()`(=`GEMINI_PREVIEW_MODEL` 또는 `gemini-3.5-flash-lite`) 추가. `ATTEMPT_TIMEOUT_MS = 90_000`, 파트당 최대 2회 시도(재시도 시 이전 오류를 프롬프트에 붙여 재작성). `maxDuration`은 **300**: `payments/verify`, `payments/webhook`, `orders/test-bypass`, `reports/[token]`, `cron/recover`. 무료 맛보기는 60. (Vercel 요금제가 Hobby면 플랫폼이 60초로 제한하지만, Pro/Fluid면 300초까지 사용)
2. **병렬 분할 생성 (`generateReport.ts` + `prompts.ts` `REPORT_PART_SPECS`)**:
   - `BUNDLE_ALL` → ① 평생사주 4목차(+headline·keywords·luckyGuide·closingMessage) ② 2027 신년 2목차+`newYearMeta` ③ 재물 2목차+`wealthMeta` — 3개 동시 `Promise.allSettled`
   - `BUNDLE_NY_WEALTH` → ① 신년 3목차+`newYearMeta` ② 재물 4목차+`wealthMeta` — 2개 동시
   - 단품 4종 → 앞 절반·뒤 절반 2파트 동시(궁합은 B파트에 `compatibilityMeta`, 신년운은 B파트에 `newYearMeta`, 재물운은 B파트에 `wealthMeta`)
   - 각 파트는 자기 목차·필드만 담은 전용 Gemini responseSchema(`getGeminiPartSchema`)와 Zod(`getReportPartZod`)로 검증 → 합친 결과를 기존 전체 스키마(`getProductReportZod`)로 최종 검증(`sections`는 `EXPECTED_SECTION_IDS` 순서로 정렬). 모든 파트 프롬프트에 `buildCurrentAgeAndDaewoonNote` 포함.
3. **프리미엄 프롬프트·스키마**: 시스템 프롬프트(ko/en/ja)에 3~4단락·한국어 1,000~1,600자(영어 300~450단어, 일본어 900~1,400자)와 4요소(① 명리 근거 ② 현실 장면 ③ 강점 vs 함정 ④ 실행 전략)를 지시. `schemas.ts` `SECTION_LENGTH`: ko 500~3,000 / en 800~8,000 / ja 450~3,200. `monthlyFortunes[].summary`는 2~3문장 지시(스키마 하한 유지). 기존 sectionId·필드·메타 구조는 그대로.
4. **관리자 테스트 바이패스 주문**: `orders.pg_tid === "ADMIN_TEST_BYPASS"`이면 실패 시 PortOne 자동 환불을 시도하지 않고 report만 `FAILED` + 정확한 오류 메시지 기록(운영 알림·`REFUND_PENDING` 전환 없음).
5. **PDF 저장/인쇄**: `ReportPageClient.tsx` 상단·하단 `📄 PDF로 저장 / 인쇄` 버튼(`window.print()`, ko/en/ja 번역), 헤더에 `총 약 N자 · 읽는 시간 약 M분`, 각 PART 옆 `약 N자` 표시. `globals.css`의 `@media print`에서 `.print-hide`(버튼·복사 버튼) 숨김, `.print-sheet`를 흰 배경·진한 글씨·A4 여백으로 출력.
6. **히어로 문구 교정**: `ko.ts` `titleAccent: "방울 소리가"`, `titleAfter: "일러주는"` → “방울 소리가 일러주는”.
7. **테스트**: `src/lib/ai/__tests__/reportParts.test.ts` 8케이스 추가(총 17/17).

### F. 2026-12-27 ③ v3.5 — 12개월 미니 그래프 · 공유 카드 · 추가 보기 CTA
1. **`src/lib/report/monthlyChart.ts` (순수 유틸)**: `newYearMeta.monthlyFortunes` 12개를 1~12월로 정렬·0~100 보정, 평균(정수), 최고/주의 달 목록을 계산. 12개월이 빠짐없이 없거나 숫자가 아니면 `null`(그래프만 조용히 생략). `MONTHLY_TAG_COLORS`(BEST `#10b981`, NORMAL 화면 `#64748b`/인쇄 `#94a3b8`, CAUTION `#f97316`).
2. **`src/components/MonthlyScoreChart.tsx`**: 순수 SVG(viewBox 360×200) 막대 12개 + 평균 점선 + 0/50/100 기준선, 막대 위 점수·아래 `formatMonth` 월 라벨(ko/en/ja), 상단 범례 `최고 / 무난 / 주의` + `평균 N`. 점수 글자는 `paint-order: stroke` 헤일로로 평균선이 지나가도 또렷. `ReportPageClient.tsx` 의 2027 신년운 섹션에서 월별 `<ul>` 바로 위에 배치.
3. **인쇄 CSS (`globals.css`)**: 기본(다크) `.print-mchart-*` 색 + `@media print` 에서 `.print-monthly-chart` 흰 배경·`1px solid #e2e8f0`·`break-inside/page-break-inside: avoid`·`print-color-adjust: exact`, 막대/점수/월 라벨/평균선/격자/범례를 라이트 팔레트로 덮어씀.
4. **`src/lib/report/shareCard.ts` (순수 유틸)**: `buildShareCardModel` 이 리포트에서 허용 필드만 골라 담음 — 일주 한자(`庚子`)·한글 라벨(`경자 일주`), 대표 점수(2027 총점 → 궁합 점수 → 재물 점수), 최고/주의 달(월 라벨 조인), 키워드 최대 3개, 브랜드/워터마크. 이름·생년월일시·주문번호·비공개 토큰은 모델에 들어갈 길이 없음. `drawShareCard` 는 Canvas 2D 로 1080×1080 네이비·골드 카드(이중 골드 프레임·로고·일주·점수 링·최고/주의 달 박스·키워드 칩·워터마크)를 그림. 일주/점수/월 데이터가 없는 상품은 해당 영역을 빼고 안전하게 그림.
5. **`src/components/ShareSummaryCard.tsx`**: 상단 `PDF로 저장` 옆 **`공유 카드 만들기`** 버튼(모달, `print-hide`·`print:hidden`). 모달에서 `document.fonts.ready` 후 Canvas → `toBlob("image/png")` → 미리보기. `이미지 저장`(a[download]), `링크 복사`(`navigator.clipboard.writeText(origin + "/")`, 성공 시 `복사됐어요!` 토스트 — **비공개 리포트 링크·주문번호가 담긴 `/report/토큰` 은 복사하지 않음**), `navigator.share` 지원 기기에서만 `공유하기`(PNG File 공유, `canShare` 미지원 시 텍스트만, 실패 시 안내 토스트). Esc·배경 클릭·닫기 버튼으로 닫힘, blob URL 정리.
6. **하단 CTA (`ReportPageClient.tsx`)**: `← 처음으로 돌아가기` 위에 `print-hide` 섹션 — 제목 `다른 사람 사주도 궁금하신가요?`, 본문 `배우자·가족·친구 사주나 궁합도 이어서 확인해 보세요.`, 버튼 `궁합 보러 가기`(`/#products`)·`가족·친구 사주 보기`(`/`). en/ja 번역, 할인율·쿠폰 문구 없음.
7. **i18n (`locales/ko·en·ja.ts`)**: `report.monthlyChart`·`report.shareCard`·`report.nextStep` 키를 세 언어에 동일 구조로 추가(타입 검사로 누락 방지).
8. **테스트**: `src/lib/report/__tests__/monthlyChart.test.ts` 6케이스 + `shareCard.test.ts` 8케이스(총 78/78).

### G. 2026-12-27 ④ v3.6 — 멀티페이지 분리 · 무료 사주 풀이 강화
1. **페이지 분리**: `app/page.tsx`(HomeLanding) · `app/preview/page.tsx`(PreviewClient) · `app/products/page.tsx`(ProductsClient). `HomeClient.tsx` 삭제. 각 페이지는 `SiteHeader`+본문+`SiteFooter`, 메타데이터·canonical 추가, `sitemap.ts`에 `/preview`·`/products` 추가.
2. **공용 헤더 (`SiteHeader.tsx`)**: `usePathname()`으로 현재 페이지 강조(`aria-current`), 모바일(390px)에서도 1줄 유지 위해 폰트·간격 축소(`text-[10px] sm:text-xs`, 브랜드명은 `md` 이상만 표시), `print:hidden`. 푸터에 `무료 사주`·`상품` 링크 추가.
3. **`src/lib/preview/schema.ts`**: `PreviewContent`(dayMasterTitle·personality·yearOutlook·keywords[3]·strength·caution·actionTip·teaserHook), `PREVIEW_CONTENT_SCHEMAS`(언어별 Zod 길이), `PREVIEW_TARGET_CHARS`, `isPreviewContent`·`isLegacyPreview`·`countPreviewChars`.
4. **`src/lib/preview/fallback.ts`**: 만세력 사실만으로 4개 카드를 조립하는 결정론적 폴백(일간 10종 성격·일지 본기 십성 10종·오행 최다/최소 조언·2027 세운 천간/지지 십성 문구·키워드 3개·강점/함정·실천 팁, ko/en/ja). ko 805~860자 내외, en ≈1,700자, ja ≈950~980자.
5. **`api/saju/preview/route.ts`**: 8개 필드 응답 스키마, 프롬프트에 4개 카드 지시·항목별 분량·4기둥 십성 데이터 추가, `maxOutputTokens` 2200/3000/2400, 실패 시 0.7초(`PREVIEW_RETRY_DELAY_MS`) 쉬고 1회 재시도 후 폴백, 캐시 키 **`bangul:preview:cache:v5:{locale}:{sha256}`**(구형 summary 캐시는 무시하고 재생성).
6. **`PreviewClient.tsx`**: 제출 시 `saveSajuInput`, 마운트 시 `loadSajuInput` → 배너·폼 미리 채움(`BirthInputForm`에 `initialMe`/`initialPartner` prop 추가). `lastPreviewLocaleRef` 를 요청 시작 시점에 기록하고 언어 재조회 effect 를 `previewLoading || showPreviewVideo` 동안 보류해 **en/ja 에서 저장 사주 불러오기 시 API 중복 호출·로딩 중 결과 조기 노출을 방지**. 결과 배너는 결과가 뜨면 숨김.
7. **`ProductsClient.tsx`**: 단품(SAJU_LIFETIME·NEW_YEAR_2027·WEALTH)/궁합(COMPATIBILITY)/세트(BUNDLE_NY_WEALTH·BUNDLE_ALL ★ 강조) 분류, `#order` 주문 패널(기존 HomeClient 로직 이식), `localStorage` 사주 자동 사용·`다른 생년월일로 입력하기` 전환·복귀, 주문 폼에서 새로 입력한 단품 사주도 저장.
8. **`ReportPageClient.tsx`**: 하단 CTA `궁합 보러 가기` `/#products`→`/products`, `가족·친구 사주 보기` `/`→`/preview`.
9. **i18n**: `nav.home`, `home.landing.*`, `home.preview.pageHeading/readingHeading/card*/keywordsLabel/teaser*/saved*/legacyNote`, `home.products.pageHeading/single*/compat*/bundleHighlightBadge/stored*/orderHeading/orderDesc` 를 ko/en/ja 동일 구조로 추가.
10. **테스트**: `previewSchema.test.ts` 15 + `sajuStorage.test.ts` 8 (총 101/101).

---

## 7. 남은 위험 · 배포 후 확인할 것

1. **실제 결제 E2E 미확인**: Supabase·포트원·Gemini 키가 없어 · 주문 생성 → 결제창 → `/payment/complete` → verify(RPC `confirm_order_atomic`) → `after()` AI 생성 → 결과 표시 → 웹훅 → 내 풀이 조회 · 자동 환불까지의 실제 흐름은 실행해 보지 못했습니다. **소액 테스트 결제 1건 → 취소/환불**로 반드시 확인하세요.
2. **Gemini 응답이 Zod 조건을 못 채울 가능성**: 프리미엄 업그레이드로 섹션 본문 목표가 1,000~1,600자(하한 500자·상한 3,000자), 영어 800~8,000자, 일본어 450~3,200자로 늘었습니다. 12개월 태그 배분(BEST 2·CAUTION 2), 3개년 순서 조건은 그대로입니다. 파트별 최대 2회 시도(회당 90초) 후 실패하면 자동 전액 환불(주문 `CANCELLED`) 또는 `REFUND_PENDING`으로 갑니다. 배포 후 6종 상품을 각각 한 번씩 생성해 (a) 파트 병렬 생성이 300초 안에 끝나는지, (b) 환불로 빠지는 빈도, (c) 리포트 하단 분량·읽는 시간 표시를 확인하세요. 모델을 바꿀 때는 Vercel 환경변수 `GEMINI_MODEL`만 수정하면 됩니다.
3. **자동 환불 실패 시**: 포트원 `cancelPayment` 응답의 `cancellation.status`가 `SUCCEEDED`일 때만 `CANCELLED`로 바꾸고, 아니면 `REFUND_PENDING` + 운영 알림(`OPS_ALERT_WEBHOOK_URL`, 미설정 시 로그)로 남깁니다. 운영 알림 웹훅을 설정해 두세요.
4. **1분 크론은 Vercel Pro 전제**: Hobby 플랜에서는 `* * * * *` 크론이 동작하지 않아 멈춘 생성 복구가 지연됩니다. (웹훅/after가 정상이면 복구는 거의 필요 없습니다.)
5. **`Transaction.PartialCancelled` 금액**: 웹훅 시점에 포트원 단건 조회가 실패하면 부분취소 금액이 0으로 남습니다(상태는 `PARTIAL_CANCELLED`). 포트원 콘솔에서 확인 가능.
6. **Vercel 빌드 환경의 npm 버전**: 이 작업실에서는 npm 10.9.9로 설치·빌드 성공을 확인했습니다. Vercel이 더 새 npm을 쓰더라도 `package-lock.json`이 있어 재현 설치됩니다(lock은 이 환경에서 생성됨). 문제가 생기면 Vercel 프로젝트 설정의 Node.js Version을 **22.x**로 맞추세요.
7. **`products` 테이블 가격과 `src/lib/config/products.ts`**: 화면 표시 가격은 카탈로그 상수, 실제 청구는 DB `products.sale_price`입니다. 가격을 바꿀 때는 **둘 다** 고쳐야 합니다.
8. **사업자 정보 TODO**: `bizInfo.ts`의 6개 TODO 값(통신판매업 신고번호·고객센터 번호/이메일·도메인·PG사명·특가 종료일)을 채워야 PG 심사·법정 표시 의무가 충족됩니다.
9. **ESLint 미설치**: `next build`는 타입 검사만 수행합니다(ESLint 설정 없음). 필요하면 `eslint`·`eslint-config-next`를 추가하세요.
10. **약관·방침·환불 문안**은 법률 자문이 아닌 초안입니다. PG 심사·출시 전 검토를 권합니다.
11. **다국어 유료 리포트 실제 생성 미확인**: 영어·일본어 프롬프트·글자 수 기준(en 500~4,000자, ja 250~1,200자)은 실제 Gemini 호출로 검증하지 못했습니다. 배포 후 각 언어로 6종 상품을 한 번씩 생성해 보며 (a) 응답이 정말 영어·일본어인지, (b) Zod 검증(길이·태그 배분)을 통과하는지 확인하세요. 실패가 잦으면 `src/lib/ai/schemas.ts`의 `SECTION_LENGTH`와 `prompts.ts`의 분량 지시를 조정합니다.
12. **`003_add_locale.sql`은 선택**: 실행하지 않아도 주문·리포트는 `orders.saju_input.locale`로 정상 동작합니다. 실행 후에는 `orders.locale` 컬럼에도 기록됩니다. (실행 전에는 앱의 컬럼 업데이트 오류를 무시하도록 처리됨.)
13. **미디어 용량**: `public/videos/bangul-loading.mp4` 약 6.6MB, 이미지 2개 각 약 1.1MB를 저장소에 함께 올립니다. GitHub 파일당 100MB·저장소 권장 1GB 제한에는 문제없고, Vercel 배포 산출물에도 포함됩니다. 로딩 영상을 CDN(R2)으로 옮길 때는 환경변수만 지정하면 됩니다.
14. **OG 이미지 절대 URL**: `bizInfo.ts`의 `domain`이 아직 TODO면 빌드 시 metadataBase를 `VERCEL_URL`로 자동 보완합니다(Vercel 배포에서 정상). 로컬 빌드에서만 `http://localhost:3000` 기준 경고가 나올 수 있습니다. 도메인을 채우면 경고도 사라집니다.

---

## 8. 문의·참고 문서
- `work/banguldongja/STATUS.md` — 전체 남은 일 체크리스트
- `work/banguldongja/GEMINI_FIX_PROMPT.md`, `GEMINI_FIX_ADDENDUM.md`, `GEMINI_FIX_ADDENDUM_2.md` — 코드 리뷰·수정 이력
- `work/banguldongja/naver_ads_v2.md` — 네이버 파워링크 문안(규격 준수 수정본)
