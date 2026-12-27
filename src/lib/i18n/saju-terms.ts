// src/lib/i18n/saju-terms.ts
// 만세력 엔진이 돌려주는 한국어 명리 용어(오행·십성)를 화면 언어에 맞게 풀어 쓴다.
import type { FiveElement } from "@/lib/saju/manseryeok";
import type { Locale } from "./config";

/** 오행 이름 — 한국어/영어/일본어 모두 원문 한자(木·火·土·金·水)를 함께 병기 */
export const ELEMENT_LABELS: Record<Locale, Record<FiveElement, string>> = {
  ko: {
    wood: "목(木)",
    fire: "화(火)",
    earth: "토(土)",
    metal: "금(金)",
    water: "수(水)",
  },
  en: {
    wood: "Wood (木)",
    fire: "Fire (火)",
    earth: "Earth (土)",
    metal: "Metal (金)",
    water: "Water (水)",
  },
  ja: {
    wood: "木(もく)",
    fire: "火(か)",
    earth: "土(ど)",
    metal: "金(きん)",
    water: "水(すい)",
  },
};

/** 십성(十星) 이름 — 엔진이 내려주는 한국어 키를 그대로 사용 */
const TEN_GOD_LABELS: Record<Locale, Record<string, string>> = {
  ko: {
    비견: "비견",
    겁재: "겁재",
    식신: "식신",
    상관: "상관",
    편재: "편재",
    정재: "정재",
    편관: "편관",
    정관: "정관",
    편인: "편인",
    정인: "정인",
    "일간(본원)": "일간(본원)",
  },
  en: {
    비견: "Friend (比肩)",
    겁재: "Rob Wealth (劫財)",
    식신: "Eating God (食神)",
    상관: "Hurting Officer (傷官)",
    편재: "Indirect Wealth (偏財)",
    정재: "Direct Wealth (正財)",
    편관: "Seven Killings (偏官)",
    정관: "Direct Officer (正官)",
    편인: "Indirect Resource (偏印)",
    정인: "Direct Resource (正印)",
    "일간(본원)": "Day Master (日干)",
  },
  ja: {
    비견: "比肩(ひけん)",
    겁재: "劫財(ごうざい)",
    식신: "食神(しょくじん)",
    상관: "傷官(しょうかん)",
    편재: "偏財(へんざい)",
    정재: "正財(せいざい)",
    편관: "偏官(へんかん)",
    정관: "正官(せいかん)",
    편인: "偏印(へんいん)",
    정인: "正印(せいん)",
    "일간(본원)": "日干(本元)",
  },
};

export function translateTenGod(tenGod: string, locale: Locale, short = false): string {
  if (locale === "ko") return tenGod;
  if (short) {
    const compact = TEN_GOD_SHORT[locale][tenGod];
    if (compact) return compact;
  }
  return TEN_GOD_LABELS[locale][tenGod] ?? tenGod;
}

/** 사주 원국 4칸 카드처럼 좌우가 좁은 곳에 쓰는 짧은 십성 표기 */
const TEN_GOD_SHORT: Record<Locale, Record<string, string>> = {
  ko: {},
  en: {
    비견: "Friend",
    겁재: "Rob Wealth",
    식신: "Eating God",
    상관: "Hurting Off.",
    편재: "Indirect W.",
    정재: "Direct W.",
    편관: "7 Killings",
    정관: "Direct Off.",
    편인: "Indirect R.",
    정인: "Direct R.",
    "일간(본원)": "Day Master",
  },
  ja: {
    비견: "比肩",
    겁재: "劫財",
    식신: "食神",
    상관: "傷官",
    편재: "偏財",
    정재: "正財",
    편관: "偏官",
    정관: "正官",
    편인: "偏印",
    정인: "正印",
    "일간(본원)": "日干",
  },
};

/** 금액 표기 — 한국어는 "12,900원", 영어는 "₩12,900", 일본어는 "12,900ウォン" */
export function formatPrice(amount: number, locale: Locale): string {
  const num = amount.toLocaleString("en-US");
  if (locale === "en") return `₩${num}`;
  if (locale === "ja") return `${num}ウォン`;
  return `${num}원`;
}

/** 월 표시 — 한국어 "3월", 영어 "Mar", 일본어 "3月" */
const MONTH_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatMonth(month: number, locale: Locale): string {
  if (locale === "en") return MONTH_EN[month - 1] ?? String(month);
  if (locale === "ja") return `${month}月`;
  return `${month}월`;
}

/** "YYYY-MM-DD" → 화면 언어 짧은 날짜 (ko "1987.5.10", en "May 10, 1987", ja "1987年5月10日") */
export function formatDateShort(isoDate: string, locale: Locale): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  if (locale === "en") return `${MONTH_EN[m - 1] ?? m} ${d}, ${y}`;
  if (locale === "ja") return `${y}年${m}月${d}日`;
  return `${y}.${m}.${d}`;
}

export interface DstPeriodDisplay {
  year: number;
  startDate: string;
  endDate: string;
}

/** 서머타임 기간 표기 (ko "1987년 서머타임 (1987.5.10 ~ 10.11)", en "1987 daylight saving (May 10 – Oct 11, 1987)", ja "1987年サマータイム（5月10日〜10月11日）") */
export function formatDstPeriodShort(period: DstPeriodDisplay, locale: Locale): string {
  if (locale === "en") {
    const [sy, sm, sd] = period.startDate.split("-").map(Number);
    const [ey, em, ed] = period.endDate.split("-").map(Number);
    const start = `${MONTH_EN[sm - 1] ?? sm} ${sd}`;
    const end = `${MONTH_EN[em - 1] ?? em} ${ed}, ${ey}`;
    return `${period.year} daylight saving (${start} – ${end})`;
  }
  if (locale === "ja") {
    const [, sm, sd] = period.startDate.split("-").map(Number);
    const [, em, ed] = period.endDate.split("-").map(Number);
    return `${period.year}年サマータイム（${sm}月${sd}日〜${em}月${ed}日）`;
  }
  const [, sm, sd] = period.startDate.split("-").map(Number);
  const [, em, ed] = period.endDate.split("-").map(Number);
  return `${period.year}년 서머타임 (${period.year}.${sm}.${sd} ~ ${em}.${ed})`;
}
