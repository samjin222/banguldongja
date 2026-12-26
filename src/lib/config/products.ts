/**
 * 랜딩 페이지 상품 안내용 카탈로그(화면 표시 전용).
 * 실제 결제 금액은 서버가 Supabase `products` 테이블에서 읽는다(DB 시드: 001·002 마이그레이션).
 * 가격을 바꿀 때는 DB의 products 행과 이 파일을 함께 맞춰 주세요.
 */
import type { Locale } from "@/lib/i18n/config";

export type CatalogProductCode =
  | "SAJU_LIFETIME"
  | "COMPATIBILITY"
  | "NEW_YEAR_2027"
  | "WEALTH"
  | "BUNDLE_NY_WEALTH"
  | "BUNDLE_ALL";

/** 상품 카드에 노출되는 번역 텍스트 묶음 */
export interface ProductLocaleText {
  title: string;
  shortTitle: string;
  subtitle: string;
  badge: string;
  toc: string[];
}

export interface CatalogProduct extends ProductLocaleText {
  code: CatalogProductCode;
  regularPrice: number;
  salePrice: number;
  kind: "single" | "bundle";
  needsPartner: boolean;
  /** 영어·일본어 번역(한국어는 상단 필드 사용) */
  en: ProductLocaleText;
  ja: ProductLocaleText;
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
    en: {
      title: "Bangul Dongja 2027 Fire Goat New-Year Forecast",
      shortTitle: "2027 New-Year Forecast",
      subtitle: "Monthly flow · best months · key areas",
      badge: "BEST",
      toc: [
        "2027 key theme and overall fortune",
        "First half vs second half flow and turning points",
        "Month-by-month fortune from January to December (best and caution months)",
        "Wealth, work/study, love, and wellbeing at a glance",
        "Personal luck strategy to make 2027 work for you",
      ],
    },
    ja: {
      title: "パンウルドンジャ 2027 丁未年 新年総合大運",
      shortTitle: "2027 新年運",
      subtitle: "月ごとの流れ・最高の月・分野別の総運",
      badge: "BEST",
      toc: [
        "2027 丁未年のキーワードと総運",
        "上半期と下半期の流れ・分岐点",
        "新暦1月〜12月の月別運勢（最高の月・注意の月）",
        "金運・仕事/学業・恋愛・体調の4分野まとめ",
        "2027年を味方につける開運戦略",
      ],
    },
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
    en: {
      title: "Bangul Dongja Classic Lifetime Saju Chart",
      shortTitle: "Lifetime Saju Chart",
      subtitle: "Innate temperament · 10-year luck cycles · calling · luck tips",
      badge: "Classic",
      toc: [
        "Innate temperament and Five Elements balance",
        "Life in three stages: early, middle, and later years",
        "10-year major luck cycles and turning points",
        "Career, aptitudes, and the way you work best",
        "Your benefactor types and relationship patterns to avoid",
        "Practical ways to balance the elements you lack",
      ],
    },
    ja: {
      title: "パンウルドンジャ 本格・一生四柱推命",
      shortTitle: "本格四柱推命",
      subtitle: "生まれ持った気質・10年大運・適性・開運法",
      badge: "本格",
      toc: [
        "生まれ持った気質と五行のバランス",
        "初年・中年・晩年の人生3ステージの流れ",
        "10年大運の流れと人生の転機",
        "職業・適性と自分に合う働き方",
        "貴人のタイプと避けたい人間関係のパターン",
        "不足しがちな五行を補う現実的な開運法",
      ],
    },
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
    en: {
      title: "Bangul Dongja Detailed Compatibility Reading",
      shortTitle: "Compatibility Reading",
      subtitle: "Surface & deep chemistry · hidden feelings · how to make up",
      badge: "Popular",
      toc: [
        "The nature of your bond and overall chemistry",
        "Surface match (communication) vs deep match (emotional warmth)",
        "What draws your partner in and what they keep unsaid",
        "The arguments you repeat and a practical way to reconcile",
        "How your relationship flows through 2027",
      ],
    },
    ja: {
      title: "パンウルドンジャ 二人の精密相性鑑定",
      shortTitle: "二人の相性",
      subtitle: "表と深層の相性・本音・仲直りの公式",
      badge: "人気",
      toc: [
        "二人の縁の性質と総合的な相性",
        "表の相性（コミュニケーション）と深層の相性（感情の温度）",
        "お相手が惹かれるポイントと隠された本音",
        "ぶつかりやすい地雷と現実的な仲直りの公式",
        "2027 丁未年の二人の関係の流れ",
      ],
    },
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
    en: {
      title: "Bangul Dongja Wealth & Prosperity Vessel Reading",
      shortTitle: "Wealth Reading",
      subtitle: "Wealth capacity · best money routes · 3-year flow",
      badge: "Best Value",
      toc: [
        "The size and potential of your wealth vessel",
        "The money-making route that suits you",
        "Where money leaks: spending and contract pitfalls",
        "Three-year wealth flow for 2027–2029",
        "Benefactors and daily habits that grow your wealth",
      ],
    },
    ja: {
      title: "パンウルドンジャ 金運・裕福の器 精密分析",
      shortTitle: "金運分析",
      subtitle: "裕福の器・稼ぐルート・3年間の流れ",
      badge: "お得",
      toc: [
        "あなたの四柱における金運の器の大きさと可能性",
        "自分に合うお金を稼ぐルート",
        "お金が漏れる隙間と支出・契約の注意パターン",
        "2027〜2029年の3年間の金運の流れ",
        "金運を育てる貴人と生活習慣",
      ],
    },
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
    en: {
      title: "Bangul Dongja 2027 New-Year + Wealth Set",
      shortTitle: "New-Year + Wealth Set",
      subtitle: "Your 2027 flow and money timing together",
      badge: "45% off",
      toc: [
        "2027 key theme, halves, and month-by-month flow",
        "2027 summary by area plus a personal luck strategy",
        "Your wealth vessel and best money-making route",
        "Money leaks and your 2027–2029 wealth flow",
      ],
    },
    ja: {
      title: "パンウルドンジャ 2027 新年運＋金運セット",
      shortTitle: "新年運＋金運セット",
      subtitle: "2027年の流れと金運のタイミングを一度に",
      badge: "45%オフ",
      toc: [
        "2027 丁未年のキーワード・上下期・月別の流れ",
        "2027年の分野別まとめと相性に合わせた開運戦略",
        "あなたの金運の器とお金を稼ぐルート",
        "お金が漏れる隙間と2027〜2029年の金運の流れ",
      ],
    },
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
    en: {
      title: "Bangul Dongja All-in-One 3-Pack (Saju + New Year + Wealth)",
      shortTitle: "All-in-One 3-Pack",
      subtitle: "Lifetime saju + 2027 new-year + wealth in one package",
      badge: "50% off",
      toc: [
        "Innate temperament, three life stages, and 10-year luck cycles",
        "Career, aptitudes, relationships, and benefactor guide",
        "2027 key theme, cautions, and luck strategy",
        "Wealth vessel, income routes, and 3-year wealth flow",
      ],
    },
    ja: {
      title: "パンウルドンジャ オールインワン3種（四柱＋新年＋金運）",
      shortTitle: "オールインワン3種",
      subtitle: "一生四柱＋2027新年運＋金運の統合版",
      badge: "50%オフ",
      toc: [
        "生まれ持った気質・人生3ステージ・10年大運",
        "職業・適性と人間関係・貴人ガイド",
        "2027 丁未年のキーワード・注意点・開運戦略",
        "金運の器・収入ルート・3年間の金運の流れ",
      ],
    },
  },
] as const;

export const SINGLE_PRODUCTS = CATALOG_PRODUCTS.filter((p) => p.kind === "single");
export const BUNDLE_PRODUCTS = CATALOG_PRODUCTS.filter((p) => p.kind === "bundle");

export function getCatalogProduct(code: string): CatalogProduct | undefined {
  return CATALOG_PRODUCTS.find((p) => p.code === code);
}

/** 선택 언어에 맞는 상품 번역 텍스트를 돌려준다(한국어는 기본 필드). */
export function getProductText(
  product: CatalogProduct,
  locale: Locale
): ProductLocaleText {
  if (locale === "en") return product.en;
  if (locale === "ja") return product.ja;
  return {
    title: product.title,
    shortTitle: product.shortTitle,
    subtitle: product.subtitle,
    badge: product.badge,
    toc: product.toc,
  };
}

/** 상품 코드로 번역된 상품명을 찾는다(카탈로그에 없으면 fallback = DB 제목). */
export function getLocalizedProductTitle(
  code: string,
  locale: Locale,
  fallback: string
): string {
  const product = getCatalogProduct(code);
  if (!product) return fallback;
  return getProductText(product, locale).title;
}
