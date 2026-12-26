/**
 * 랜딩 페이지 상품 안내용 카탈로그(화면 표시 전용).
 * 실제 결제 금액은 서버가 Supabase `products` 테이블에서 읽는다(DB 시드: 001·002 마이그레이션).
 * 가격을 바꿀 때는 DB의 products 행과 이 파일을 함께 맞춰 주세요.
 */
export type CatalogProductCode =
  | "SAJU_LIFETIME"
  | "COMPATIBILITY"
  | "NEW_YEAR_2027"
  | "WEALTH"
  | "BUNDLE_NY_WEALTH"
  | "BUNDLE_ALL";

export interface CatalogProduct {
  code: CatalogProductCode;
  title: string;
  shortTitle: string;
  subtitle: string;
  regularPrice: number;
  salePrice: number;
  badge: string;
  kind: "single" | "bundle";
  needsPartner: boolean;
  toc: string[];
}

export const CATALOG_PRODUCTS: readonly CatalogProduct[] = [
  {
    code: "NEW_YEAR_2027",
    title: "방울동자 2027 정미년 신년 종합 대운",
    shortTitle: "2027 신년운",
    subtitle: "월별 흐름·최고의 달·분야별 총운",
    regularPrice: 19900,
    salePrice: 12900,
    badge: "BEST",
    kind: "single",
    needsPartner: false,
    toc: [
      "2027 정미년 핵심 키워드와 총운",
      "상반기 vs 하반기 흐름과 분기점",
      "양력 1월~12월 월별 운세 (최고의 달·주의할 달)",
      "재물·직장/학업·애정·컨디션 4대 분야 정리",
      "2027년을 내 편으로 만드는 개운 전략",
    ],
  },
  {
    code: "SAJU_LIFETIME",
    title: "방울동자 정통 평생 사주팔자",
    shortTitle: "정통 사주팔자",
    subtitle: "타고난 기질·10년 대운·적성·개운법",
    regularPrice: 29000,
    salePrice: 19800,
    badge: "정통",
    kind: "single",
    needsPartner: false,
    toc: [
      "타고난 기질과 오행 밸런스",
      "초년·중년·말년 인생 3단계 흐름",
      "10년 대운의 흐름과 인생 전환점",
      "직업·적성과 나에게 맞는 일하는 방식",
      "귀인 유형과 피해야 할 인간관계 패턴",
      "부족한 오행을 보완하는 현실 개운법",
    ],
  },
  {
    code: "COMPATIBILITY",
    title: "방울동자 두 사람 정밀 궁합",
    shortTitle: "두 사람 궁합",
    subtitle: "겉·속궁합·속마음·화해 공식",
    regularPrice: 29000,
    salePrice: 19800,
    badge: "인기",
    kind: "single",
    needsPartner: true,
    toc: [
      "두 사람의 인연 성격과 종합 케미",
      "겉궁합(소통) vs 속궁합(감정 온도)",
      "상대방이 끌리는 포인트와 숨은 속마음",
      "자주 부딪히는 지뢰밭과 현실 화해 공식",
      "2027 정미년 두 사람의 관계 흐름",
    ],
  },
  {
    code: "WEALTH",
    title: "방울동자 재물운·부자 그릇 정밀 분석",
    shortTitle: "재물운 분석",
    subtitle: "부자 그릇·돈 버는 루트·3년 흐름",
    regularPrice: 22000,
    salePrice: 14900,
    badge: "실속",
    kind: "single",
    needsPartner: false,
    toc: [
      "내 사주의 재물 그릇 크기와 잠재력",
      "나에게 맞는 돈 버는 루트",
      "돈이 새는 구멍과 지출·계약 주의 패턴",
      "2027~2029 3개년 재물운 흐름",
      "재물운을 키워주는 귀인과 생활 습관",
    ],
  },
  {
    code: "BUNDLE_NY_WEALTH",
    title: "방울동자 2027 신년운 + 재물운 세트",
    shortTitle: "신년운 + 재물운 세트",
    subtitle: "2027년 한 해 흐름과 재물 타이밍을 한 번에",
    regularPrice: 41900,
    salePrice: 22900,
    badge: "45% 할인",
    kind: "bundle",
    needsPartner: false,
    toc: [
      "2027 정미년 핵심 키워드·상하반기·월별 흐름",
      "2027 분야별 요약과 맞춤 개운 전략",
      "내 사주의 재물 그릇과 돈 버는 루트",
      "돈이 새는 구멍과 2027~2029 재물운 흐름",
    ],
  },
  {
    code: "BUNDLE_ALL",
    title: "방울동자 올인원 3종 (사주+신년+재물)",
    shortTitle: "올인원 3종",
    subtitle: "평생 사주 + 2027 신년운 + 재물운 통합본",
    regularPrice: 70900,
    salePrice: 34900,
    badge: "50% 특가",
    kind: "bundle",
    needsPartner: false,
    toc: [
      "타고난 기질·인생 3단계·10년 대운",
      "직업·적성과 인간관계·귀인 가이드",
      "2027 정미년 키워드·주의점·개운 전략",
      "재물 그릇·수익 루트·3개년 재물운 흐름",
    ],
  },
] as const;

export const SINGLE_PRODUCTS = CATALOG_PRODUCTS.filter((p) => p.kind === "single");
export const BUNDLE_PRODUCTS = CATALOG_PRODUCTS.filter((p) => p.kind === "bundle");

export function getCatalogProduct(code: string): CatalogProduct | undefined {
  return CATALOG_PRODUCTS.find((p) => p.code === code);
}
