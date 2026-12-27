/* ------------------------------------------------------------------
 * 방울동자 만세력 엔진 v2 코어 (오프라인 순수 JS · 무료 천문 공식)
 *  - 태양 황경: J. Meeus, Astronomical Algorithms (2nd ed.) Ch.25
 *    VSOP87D 지구 황경 절단 급수(L0~L5) + FK5 + 장동(章動) + 광행차
 *  - 24절기 중 12절(節) 절입 시각을 KST(UTC+9)로 계산 (1900~2100)
 *  - ΔT: Espenak & Meeus polynomial
 *  - 년주: 입춘(315°) 절입 전후 전환
 *  - 월주: 12절 절입 기준 · 오호둔(五虎遁)
 *  - 일주: 율리우스일(儒略日) 60갑자, 자시(23:00) 경계
 *  - 시주: 일간 기준 오호둔, 진태양시 −32분(서울 127°E) 옵션
 * ------------------------------------------------------------------ */
const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const STEMS_KO = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
const STEMS_EL = ["wood", "wood", "fire", "fire", "earth", "earth", "metal", "metal", "water", "water"];
const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const BRANCHES_KO = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
const BRANCHES_EL = ["water", "earth", "wood", "wood", "earth", "fire", "fire", "earth", "metal", "metal", "earth", "water"];
const BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]; // 지지 본기(本氣) 천간: 子癸 丑己 寅甲 卯乙 辰戊 巳丙 午丁 未己 申庚 酉辛 戌戊 亥壬

/* 12절: 소한(285°)부터 대설(255°)까지, 1년 안에서 시간 순서 */
const TERM_LON = [285, 315, 345, 15, 45, 75, 105, 135, 165, 195, 225, 255];
const TERM_NAMES_KO = ["소한", "입춘", "경칩", "청명", "입하", "망종", "소서", "입추", "백로", "한로", "입동", "대설"];
const TERM_NAMES_EN = ["Minor Cold", "Start of Spring", "Awakening of Insects", "Pure Brightness", "Start of Summer", "Grain in Ear", "Minor Heat", "Start of Autumn", "White Dew", "Cold Dew", "Start of Winter", "Major Snow"];
const TERM_NAMES_JP = ["小寒", "立春", "啓蟄", "清明", "立夏", "芒種", "小暑", "立秋", "白露", "寒露", "立冬", "大雪"];
const TERM_SEED = [[1, 5], [2, 4], [3, 5], [4, 5], [5, 5], [6, 5], [7, 7], [8, 7], [9, 7], [10, 8], [11, 7], [12, 7]]; // 초기 추정일(월, 일)

/* VSOP87D Earth heliocentric longitude series: [A(1e-8 rad), B(rad), C(rad/1000yr)] */
const VSOP_L0 = [
  [175347046, 0, 0], [3341656, 4.6692568, 6283.07585], [34894, 4.6261, 12566.1517],
  [3497, 2.7441, 5753.3849], [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715],
  [2676, 4.4181, 7860.4194], [2343, 6.1352, 3930.2097], [1324, 0.7425, 11506.7698],
  [1273, 2.0371, 529.691], [1199, 1.1096, 1577.3435], [990, 5.233, 5884.927],
  [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694],
  [753, 2.533, 5507.553], [505, 4.583, 18849.228], [492, 4.205, 775.523],
  [357, 2.92, 0.067], [317, 5.849, 11790.629], [284, 1.899, 796.298],
  [271, 0.315, 10977.079], [243, 0.345, 5486.778], [206, 4.806, 2544.314],
  [205, 1.869, 5573.143], [202, 2.458, 6069.777], [156, 0.833, 213.299],
  [132, 3.411, 2942.463], [126, 1.083, 20.775], [115, 0.645, 0.98],
  [103, 0.636, 4694.003], [102, 0.976, 15720.839], [102, 4.267, 7.114],
  [99, 6.21, 2146.17], [98, 0.68, 155.42], [86, 5.98, 161000.69],
  [85, 1.3, 6275.96], [85, 3.67, 71430.7], [80, 1.81, 17260.15],
  [79, 3.04, 12036.46], [75, 1.76, 5088.63], [74, 3.5, 3154.69],
  [74, 4.68, 801.82], [70, 0.83, 9437.76], [62, 3.98, 8827.39],
  [61, 1.82, 7084.9], [57, 2.78, 6286.6], [56, 4.39, 14143.5],
  [56, 3.47, 6279.55], [52, 0.19, 12139.55], [52, 1.33, 1748.02],
  [51, 0.28, 5856.48], [49, 0.49, 1194.45], [41, 5.37, 8429.24],
  [41, 2.4, 19651.05], [39, 6.17, 10447.39], [37, 6.04, 10213.29],
  [37, 2.57, 1059.38], [36, 1.71, 2352.87], [36, 1.78, 6812.77],
  [33, 0.59, 17789.85], [30, 0.44, 83996.85], [30, 2.74, 1349.87], [25, 3.16, 4690.48]
];
const VSOP_L1 = [
  [628331966747, 0, 0], [206059, 2.678235, 6283.07585], [4303, 2.6351, 12566.1517],
  [425, 1.59, 3.523], [119, 5.796, 26.298], [109, 2.966, 1577.344],
  [93, 2.59, 18849.23], [72, 1.14, 529.69], [68, 1.87, 398.15],
  [67, 4.41, 5507.55], [59, 2.89, 5223.69], [56, 2.17, 155.42],
  [45, 0.4, 796.3], [36, 0.47, 775.52], [29, 2.65, 7.11],
  [21, 5.34, 0.98], [19, 1.85, 5486.78], [19, 4.97, 213.3],
  [17, 2.99, 6275.96], [16, 0.03, 2544.31], [16, 1.43, 2146.17],
  [15, 1.21, 10977.08], [12, 2.83, 1748.02], [12, 3.26, 5088.63],
  [12, 5.27, 1194.45], [12, 2.08, 4694], [11, 0.77, 553.57],
  [10, 1.3, 6286.6], [10, 4.24, 1349.87], [9, 2.7, 242.73],
  [9, 5.64, 951.72], [8, 5.3, 2352.87], [6, 2.65, 9437.76], [6, 4.67, 4690.48]
];
const VSOP_L2 = [
  [52919, 0, 0], [8720, 1.0721, 6283.0758], [309, 0.867, 12566.152],
  [27, 0.05, 3.52], [16, 5.19, 26.3], [16, 3.68, 155.42],
  [10, 0.76, 18849.23], [9, 2.06, 77713.77], [7, 0.83, 775.52],
  [5, 4.66, 1577.34], [4, 1.03, 7.11], [4, 3.44, 5573.14],
  [3, 5.14, 796.3], [3, 6.05, 5507.55], [3, 1.19, 242.73],
  [3, 6.12, 529.69], [3, 0.31, 398.15], [3, 2.28, 553.57],
  [2, 4.38, 5223.69], [2, 3.75, 0.98]
];
const VSOP_L3 = [
  [289, 5.844, 6283.076], [35, 0, 0], [17, 5.49, 12566.15],
  [3, 5.2, 155.42], [1, 4.72, 3.52], [1, 5.3, 18849.23], [1, 5.97, 242.73]
];
const VSOP_L4 = [[114, 3.142, 0], [8, 4.13, 6283.08], [1, 3.84, 12566.15]];
const VSOP_L5 = [[1, 3.14, 0]];
const VSOP_L_SERIES = [VSOP_L0, VSOP_L1, VSOP_L2, VSOP_L3, VSOP_L4, VSOP_L5];

const DEG = Math.PI / 180;
function norm360(x) { return ((x % 360) + 360) % 360; }
function wrap180(x) { return ((x + 180) % 360 + 360) % 360 - 180; }

/* ΔT = TT − UT (seconds), Espenak & Meeus (2006) */
function deltaTSeconds(y) {
  let t;
  if (y < 1900) { t = (y - 1820) / 100; return -20 + 32 * t * t; }
  if (y < 1920) { t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t * t * t - 0.000197 * Math.pow(t, 4); }
  if (y < 1941) { t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t * t * t; }
  if (y < 1961) { t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
  if (y < 1986) { t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
  if (y < 2005) { t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * Math.pow(t, 3) + 0.000651814 * Math.pow(t, 4) + 0.00002373599 * Math.pow(t, 5); }
  if (y < 2050) { t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
  if (y < 2150) { return -20 + 32 * Math.pow((y - 1820) / 100, 2) - 0.5628 * (2150 - y); }
  t = (y - 1820) / 100; return -20 + 32 * t * t;
}

/* KST 벽시계(y, m, d, hh, mm) → 율리우스일 UT */
function jdFromKst(y, mo, d, hh, mi) {
  const ms = Date.UTC(y, mo - 1, d, hh, mi, 0) - 9 * 3600000;
  return ms / 86400000 + 2440587.5;
}

/* 율리우스일 UT → KST 성분 (분 단위 반올림) */
function kstFromJd(jdUT) {
  const ms = (jdUT - 2440587.5) * 86400000 + 9 * 3600000;
  const dt = new Date(Math.round(ms / 60000) * 60000);
  return {
    y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(),
    hh: dt.getUTCHours(), mi: dt.getUTCMinutes(), ss: dt.getUTCSeconds()
  };
}
function pad2(n) { return (n < 10 ? "0" : "") + n; }
function fmtKst(p) {
  return p.y + "-" + pad2(p.m) + "-" + pad2(p.d) + " " + pad2(p.hh) + ":" + pad2(p.mi);
}

/* 태양의 겉보기 황경(視黃經, degrees 0~360) at JD(TT) */
function solarLongitude(jdTT) {
  const tau = (jdTT - 2451545.0) / 365250; // Julian millennia (TT)
  const T = tau * 10; // Julian centuries
  let L = 0;
  let p = 1;
  for (let i = 0; i < VSOP_L_SERIES.length; i++) {
    const terms = VSOP_L_SERIES[i];
    let s = 0;
    for (let k = 0; k < terms.length; k++) {
      const t = terms[k];
      s += t[0] * Math.cos(t[1] + t[2] * tau);
    }
    L += s * p;
    p *= tau;
  }
  L = L / 1e8; // radians
  let lon = norm360(L * 180 / Math.PI + 180); // 지구 황경 + 180 = 태양 지심 황경 (역기점 당시)

  // FK5 계(系) 보정 (Meeus 25.9)
  lon -= 0.09033 / 3600;

  // 장동(章動) 황경 성분 Δψ (Meeus 22.1, 0.5" 정밀도)
  const Om = (125.04452 - 1934.136261 * T + 0.0020708 * T * T + T * T * T / 450000) * DEG;
  const Ls = (280.4665 + 36000.7698 * T) * DEG;
  const Lm = (218.3165 + 481267.8813 * T) * DEG;
  const dpsi = -17.20 * Math.sin(Om) - 1.32 * Math.sin(2 * Ls) - 0.23 * Math.sin(2 * Lm) + 0.21 * Math.sin(2 * Om); // arcsec
  lon += dpsi / 3600;

  // 광행차(aberration): −20.4898" / R
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * DEG;
  const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M)
    + (0.019993 - 0.000101 * T) * Math.sin(2 * M)
    + 0.000289 * Math.sin(3 * M);
  const nu = M + C * DEG;
  const R = 1.000001018 * (1 - e * e) / (1 + e * Math.cos(nu));
  lon -= 20.4898 / (3600 * R);

  return norm360(lon);
}

/* 해당 년도의 12절 절입 시각 (KST 기준). idx 0=소한 … 11=대설 */
const _termCache = {};
function termsOfYear(y) {
  if (_termCache[y]) return _termCache[y];
  const dT = deltaTSeconds(y + 0.5);
  const list = [];
  for (let i = 0; i < 12; i++) {
    const seed = TERM_SEED[i];
    let jd = jdFromKst(y, seed[0], seed[1], 12, 0) + dT / 86400; // TT
    const target = TERM_LON[i];
    for (let it = 0; it < 12; it++) {
      const diff = wrap180(target - solarLongitude(jd));
      jd += diff / 0.98564736;
      if (Math.abs(diff) < 1e-8) break;
    }
    const jdTT = jd;
    const jdUT = jdTT - dT / 86400;
    const kst = kstFromJd(jdUT);
    list.push({ idx: i, lon: target, jdTT: jdTT, jdUT: jdUT, kst: kst, kstText: fmtKst(kst) });
  }
  _termCache[y] = list;
  return list;
}

/* JDN (율리우스일 번호) from Gregorian Y-M-D */
function jdnFromYMD(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

/* 십성(十星) index 0..9 = 비견 겁재 식신 상관 편재 정재 편관 정관 편인 정인. -1 = 일간 */
const EL_GEN = [1, 2, 3, 4, 0]; // 木→火→土→金→水→木
const EL_CTL = [2, 3, 4, 0, 1]; // 木克土, 火克金, 土克水, 金克木, 水克火
const STEMS_EL_IDX = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
function tenGodIndex(dayStem, targetStem) {
  if (dayStem === targetStem) return 0; // 비견
  const de = STEMS_EL_IDX[dayStem], te = STEMS_EL_IDX[targetStem];
  const same = (dayStem % 2) === (targetStem % 2);
  if (de === te) return same ? 0 : 1;
  if (EL_GEN[de] === te) return same ? 2 : 3;   // 我生: 식신/상관
  if (EL_CTL[de] === te) return same ? 4 : 5;   // 我克: 편재/정재
  if (EL_CTL[te] === de) return same ? 6 : 7;   // 克我: 편관/정관
  if (EL_GEN[te] === de) return same ? 8 : 9;   // 生我: 편인/정인
  return 0;
}

/* ==================================================================
 * 방울동자 만세력 엔진 v2 — Next.js 서버용 드롭인 모듈
 *  - 입력: 양력/음력(윤달) 생년월일시(당시 한국 벽시계), 성별
 *  - 역사적 한국 표준시 보정(1908~1912 +8:30, 1954~1961 +8:30)
 *  - 한국 과거 서머타임 자동 보정: koreaDst.ts의 공식 기간 테이블로 판별 → −60분 추가 적용
 *    (진태양시 −32분과 합산 시 서머타임 출생자는 총 −92분)
 *  - 진태양시 보정(기본 −32분, 서울 127°E 기준)은 일주·시주에만 적용
 *  - 년주=입춘, 월주=12절 절입 시각(시·분) 기준 · 절입 시각은 VSOP87D로 계산
 *  - 십성(천간 + 지지 본기 + 지장간), 대운, 세운(2027~2029), 월별 간지(양력 달력)
 *  - '태어난 시 모름'은 시주 null(6글자) + 절기 경계 불확실 플래그 (서머타임은 날짜 기준 안내만)
 * ================================================================== */
import KoreanLunarCalendar from "korean-lunar-calendar";
import { getKoreaDstInfo, formatKoreaDstPeriodLabel } from "./koreaDst";

export const ENGINE_VERSION = "banguldongja-manseryeok-2.1.0";

const TEN_GOD_KO = ["비견", "겁재", "식신", "상관", "편재", "정재", "편관", "정관", "편인", "정인"];

/* 지지 지장간(本氣·中氣·餘氣 순) 천간 index */
const BRANCH_HIDDEN = [
  [9],        // 子 癸
  [5, 9, 7],  // 丑 己癸辛
  [0, 2, 4],  // 寅 甲丙戊
  [1],        // 卯 乙
  [4, 1, 9],  // 辰 戊乙癸
  [2, 6, 4],  // 巳 丙庚戊
  [3, 5],     // 午 丁己
  [5, 3, 1],  // 未 己丁乙
  [6, 8, 4],  // 申 庚壬戊
  [7],        // 酉 辛
  [4, 7, 3],  // 戌 戊辛丁
  [8, 0]      // 亥 壬甲
];

/* 한국 표준시 변동 이력 — 서머타임 제외 (tzdata Asia/Seoul, 1900~2100) [y,m,d,h,mi, utcOffsetMinutes]
 *  - 서머타임(−60분)은 이 표에 넣지 않고 koreaDst.ts의 공식 기간 테이블(KOREA_DST_PERIODS)로
 *    판별해 별도로 적용한다. (참고: 1955~1960년 서머타임은 당시 표준시 +8:30 위에 +60분이 더해진 +9:30)
 *  - 주: 1954-03-21~1961-08-09 표준시 동경 127.5°(UTC+8:30) 보정은 서머타임 작업 범위 밖이지만
 *        기존 동작을 그대로 유지한다. */
const KOREA_STANDARD_UTC_OFFSETS = [
  [1900, 1, 1, 0, 0, 507],
  [1908, 4, 1, 0, 2, 510],
  [1912, 1, 1, 0, 30, 540],
  [1954, 3, 21, 0, 0, 510],
  [1961, 8, 10, 0, 30, 540]
];

export class SajuInputError extends Error {
  constructor(messages) {
    super(messages.join(" "));
    this.name = "SajuInputError";
    this.messages = messages;
  }
}

function mod10(n) { return ((n % 10) + 10) % 10; }
function mod12(n) { return ((n % 12) + 12) % 12; }
function daysInMonth(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
function partsFromMs(ms) {
  const d = new Date(ms);
  return {
    y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(),
    hh: d.getUTCHours(), mi: d.getUTCMinutes()
  };
}
function fmtDate(p) { return p.y + "-" + pad2(p.m) + "-" + pad2(p.d); }
function fmtDateTime(p) { return fmtDate(p) + "T" + pad2(p.hh) + ":" + pad2(p.mi) + ":00+09:00"; }

function koreaStandardUtcOffsetMinute(y, m, d, hh, mi) {
  const t = Date.UTC(y, m - 1, d, hh, mi);
  let off = 540;
  for (let i = 0; i < KOREA_STANDARD_UTC_OFFSETS.length; i++) {
    const r = KOREA_STANDARD_UTC_OFFSETS[i];
    if (Date.UTC(r[0], r[1] - 1, r[2], r[3], r[4]) <= t) off = r[5];
    else break;
  }
  return off;
}

/** 해당 벽시계 시각의 실제 UTC 오프셋(분) — 표준시 + 서머타임(+60분) 포함 */
export function koreaUtcOffsetMinute(y, m, d, hh, mi) {
  const std = koreaStandardUtcOffsetMinute(y, m, d, hh, mi);
  const dst = getKoreaDstInfo("SOLAR", y, m, d, hh, mi, false);
  return std + (dst.applied ? 60 : 0);
}

export function validateSajuInput(input) {
  const errs = [];
  if (!input || typeof input !== "object") throw new SajuInputError(["입력값이 없어요."]);
  if (input.gender !== "M" && input.gender !== "F") errs.push("성별(gender)은 M 또는 F여야 해요.");
  const cal = input.calendarType || "SOLAR";
  if (cal !== "SOLAR" && cal !== "LUNAR") errs.push("calendarType은 SOLAR 또는 LUNAR여야 해요.");
  const y = input.year, m = input.month, d = input.day;
  if (!Number.isInteger(y) || y < 1900 || y > 2100) errs.push("연도는 1900~2100 사이 정수여야 해요.");
  if (!Number.isInteger(m) || m < 1 || m > 12) errs.push("월은 1~12 사이여야 해요.");
  if (!Number.isInteger(d) || d < 1 || d > 31) errs.push("일이 올바르지 않아요.");
  if (!errs.length && cal === "SOLAR" && d > daysInMonth(y, m)) errs.push("존재하지 않는 양력 날짜예요.");
  const unknown = Boolean(input.isTimeUnknown || input.hour === null || input.hour === undefined);
  if (!unknown) {
    if (!Number.isInteger(input.hour) || input.hour < 0 || input.hour > 23) errs.push("시(hour)는 0~23 사이여야 해요.");
    if (input.minute !== undefined && input.minute !== null && (!Number.isInteger(input.minute) || input.minute < 0 || input.minute > 59)) errs.push("분(minute)은 0~59 사이여야 해요.");
  }
  if (cal === "LUNAR" && (y < 1000 || y > 2050)) errs.push("음력 변환은 1000~2050년만 지원해요.");
  if (errs.length) throw new SajuInputError(errs);
  return { calendarType: cal, isTimeUnknown: unknown };
}

function buildPillar(s, b, dayStem, isDay) {
  return {
    stem: STEMS_KO[s],
    stemHanja: STEMS[s],
    branch: BRANCHES_KO[b],
    branchHanja: BRANCHES[b],
    stemElement: STEMS_EL[s],
    branchElement: BRANCHES_EL[b],
    tenGod: isDay ? "일간(본원)" : TEN_GOD_KO[tenGodIndex(dayStem, s)],
    branchTenGod: TEN_GOD_KO[tenGodIndex(dayStem, BRANCH_HIDDEN[b][0])],
    hiddenStems: BRANCH_HIDDEN[b].map(function (hs) {
      return { stem: STEMS_KO[hs], stemHanja: STEMS[hs], tenGod: TEN_GOD_KO[tenGodIndex(dayStem, hs)] };
    })
  };
}

function ganjiOf(y) {
  const s = mod10(y - 4), b = mod12(y - 4);
  return { stem: s, branch: b, ganji: STEMS_KO[s] + BRANCHES_KO[b] + "(" + STEMS[s] + BRANCHES[b] + ")" };
}

function monthPillarOf(solarYear, monthBranch) {
  const ys = mod10(solarYear - 4);
  const yinOrder = (monthBranch - 2 + 12) % 12;
  const ms = ((ys % 5) * 2 + 2 + yinOrder) % 10;
  return { stem: ms, branch: monthBranch };
}

export function calculateManseryeok(input) {
  const v = validateSajuInput(input);
  const gender = input.gender;
  const calendarType = v.calendarType;
  const isTimeUnknown = v.isTimeUnknown;

  /* 1) 음력이면 양력으로 */
  let sy = input.year, sm = input.month, sd = input.day;
  let lunarDate = null;
  if (calendarType === "LUNAR") {
    const cal = new KoreanLunarCalendar();
    let ok = false;
    try {
      ok = cal.setLunarDate(input.year, input.month, input.day, Boolean(input.isLeapMonth));
    } catch (e) { ok = false; }
    if (!ok) throw new SajuInputError(["유효하지 않은 음력 날짜(또는 윤달)예요."]);
    // [2026-12-26 보강] korean-lunar-calendar는 그 해에 없는 윤달을 요청하면 오류 없이 평달로 바꿔 버린다.
    // 윤달 체크 실수로 다른 날짜가 조용히 계산되는 것을 막기 위해 변환 결과의 윤달 여부를 대조한다.
    const lunarMeta = cal.getLunarCalendar();
    if (Boolean(input.isLeapMonth) && !(lunarMeta && lunarMeta.intercalation)) {
      throw new SajuInputError(["입력하신 음력 달에는 윤달이 없어요. 윤달 여부를 확인해 주세요."]);
    }
    const s = cal.getSolarCalendar();
    sy = s.year; sm = s.month; sd = s.day;
    lunarDate = { year: input.year, month: input.month, day: input.day, isLeapMonth: Boolean(input.isLeapMonth) };
  }

  const hourIn = isTimeUnknown ? 12 : input.hour;
  const minuteIn = isTimeUnknown ? 0 : (input.minute || 0);
  const correctionMin = input.solarCorrectionMinutes === undefined ? -32 : input.solarCorrectionMinutes;
  const yajasiMode = input.yajasiMode === "KEEP_DAY" ? "KEEP_DAY" : "NEXT_DAY";
  const warnings = [];

  /* 2) 벽시계 → 절대 시각(UTC). 출생 당시 한국 표준시 + 과거 서머타임(−60분)을 적용 */
  const stdOffsetMin = koreaStandardUtcOffsetMinute(sy, sm, sd, hourIn, minuteIn);
  const dstInfo = getKoreaDstInfo(calendarType, input.year, input.month, input.day, hourIn, minuteIn, isTimeUnknown, Boolean(input.isLeapMonth));
  // 시각을 아는 출생자만 서머타임 −60분을 실제 계산에 반영한다(시각 미상은 날짜 기준 안내만).
  const dstApplied = !isTimeUnknown && dstInfo.applied;
  const dstOffsetMinutes = dstApplied ? dstInfo.offsetMinutes : 0; // 서머타임은 −60분
  const offsetMin = stdOffsetMin + (dstApplied ? 60 : 0); // 당시 시계가 앞당겨진 만큼 UTC 오프셋이 +60분
  const utcMs = Date.UTC(sy, sm - 1, sd, hourIn, minuteIn) - offsetMin * 60000;
  const kstStd = partsFromMs(utcMs + 540 * 60000); // 표준시(+9) 기준 벽시계
  if (dstApplied) {
    warnings.push("출생 당시 한국 서머타임(일광절약시간제) 시행 기간이어서 −60분 보정을 적용했어요.");
    if (dstInfo.inOverlapHour) {
      warnings.push("서머타임이 끝나는 날 두 번 지나간 시각대(전환 직전 1시간)예요. 먼저 지나간 서머타임 시각으로 보정했어요.");
    }
  } else if (!isTimeUnknown && dstInfo.inTransitionGap) {
    warnings.push("출생 시각이 서머타임 시작으로 사라진 시간대에 해당해요. 시계를 당기기 전 시각이라면 실제로는 1시간 뒤 시각이에요.");
  } else if (isTimeUnknown && dstInfo.inPeriod) {
    warnings.push("출생 날짜가 과거 서머타임 시행 기간에 해당해요. 태어난 시각을 입력하면 −60분 보정을 함께 적용해 드려요.");
  }
  if (stdOffsetMin !== 540) {
    warnings.push("출생 당시 한국 표준시가 지금과 달라 시각을 보정했어요(당시 UTC" + (stdOffsetMin >= 0 ? "+" : "-") + (Math.floor(Math.abs(stdOffsetMin) / 60)) + ":" + pad2(Math.abs(stdOffsetMin) % 60) + ").");
  }

  /* 3) 절기 판정: 절대 시각(jdTT) 기준 */
  const dT = deltaTSeconds(kstStd.y + (kstStd.m - 0.5) / 12);
  const jdTT = utcMs / 86400000 + 2440587.5 + dT / 86400;
  const termsThis = termsOfYear(kstStd.y);
  const inpchun = termsThis[1];
  const solarYear = jdTT < inpchun.jdTT ? kstStd.y - 1 : kstStd.y;

  let curTerm = null;
  for (let i = 0; i < termsThis.length; i++) if (termsThis[i].jdTT <= jdTT) curTerm = termsThis[i];
  if (!curTerm) {
    const prevTerms = termsOfYear(kstStd.y - 1);
    for (let i = 0; i < prevTerms.length; i++) if (prevTerms[i].jdTT <= jdTT) curTerm = prevTerms[i];
  }

  const yG = ganjiOf(solarYear);
  const monthBranch = (curTerm.idx + 1) % 12;
  const mP = monthPillarOf(solarYear, monthBranch);

  /* 4) 진태양시 보정(일주·시주에만). '시 모름'은 보정하지 않음 */
  const adjParts = partsFromMs(utcMs + 540 * 60000 + (isTimeUnknown ? 0 : correctionMin * 60000));
  const adj = adjParts;

  /* 5) 일주: 율리우스일 60갑자. 자시 23:00(보정 시각) 기준 */
  const jdn = jdnFromYMD(adj.y, adj.m, adj.d);
  let day60 = (((jdn + 49) % 60) + 60) % 60;
  const isLateJasi = !isTimeUnknown && adj.hh === 23;
  if (isLateJasi && yajasiMode === "NEXT_DAY") day60 = (day60 + 1) % 60;
  const dayStem = day60 % 10, dayBranch = day60 % 12;

  /* 6) 시주 */
  const hourBranch = Math.floor(((adj.hh + 1) % 24) / 2);
  const hourStem = ((dayStem % 5) * 2 + hourBranch) % 10;

  const yearPillar = buildPillar(yG.stem, yG.branch, dayStem);
  const monthPillar = buildPillar(mP.stem, mP.branch, dayStem);
  const dayPillar = buildPillar(dayStem, dayBranch, dayStem, true);
  const hourPillar = isTimeUnknown ? null : buildPillar(hourStem, hourBranch, dayStem);

  /* 7) 오행 개수(천간·지지 각 1개씩) */
  const fiveElements = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  const plist = [yearPillar, monthPillar, dayPillar, hourPillar];
  for (let i = 0; i < plist.length; i++) {
    const p = plist[i];
    if (!p) continue;
    fiveElements[p.stemElement] += 1;
    fiveElements[p.branchElement] += 1;
  }

  /* 8) 대운: 양남음녀 순행 / 음남양녀 역행, 3일=1년 */
  const isYangYear = yG.stem % 2 === 0;
  const forward = (isYangYear && gender === "M") || (!isYangYear && gender === "F");
  const direction = forward ? "순행" : "역행";
  let nextTerm = null;
  for (let i = 0; i < termsThis.length; i++) if (termsThis[i].jdTT > jdTT) { nextTerm = termsThis[i]; break; }
  if (!nextTerm) nextTerm = termsOfYear(kstStd.y + 1)[0];
  const diffDays = forward ? (nextTerm.jdTT - jdTT) : (jdTT - curTerm.jdTT);
  const totalMonths = Math.round(diffDays * 4);
  const startAge = Math.max(1, Math.round(diffDays / 3));
  const startAgeDetail = { years: Math.floor(totalMonths / 12), months: totalMonths % 12 };
  const startAgeYears = startAgeDetail.years;
  const step = forward ? 1 : -1;
  const cycles = [];
  for (let i = 0; i < 8; i++) {
    const s = mod10(mP.stem + step * (i + 1));
    const b = mod12(mP.branch + step * (i + 1));
    cycles.push({
      age: startAge + i * 10,
      ganji: STEMS_KO[s] + BRANCHES_KO[b] + "(" + STEMS[s] + BRANCHES[b] + ")",
      stem: STEMS_KO[s],
      branch: BRANCHES_KO[b],
      tenGod: TEN_GOD_KO[tenGodIndex(dayStem, s)],
      branchTenGod: TEN_GOD_KO[tenGodIndex(dayStem, BRANCH_HIDDEN[b][0])]
    });
  }
  /* 현재 대운(만나이 기준, 순서는 대운수 반영 시작 나이) */
  let ref;
  if (input.referenceDate && /^\d{4}-\d{2}-\d{2}$/.test(input.referenceDate)) {
    const rp = input.referenceDate.split("-").map(Number);
    ref = { y: rp[0], m: rp[1], d: rp[2] };
  } else {
    const nowK = partsFromMs(Date.now() + 540 * 60000);
    ref = { y: nowK.y, m: nowK.m, d: nowK.d };
  }
  let ageNow = ref.y - sy;
  if ((ref.m * 100 + ref.d) < (sm * 100 + sd)) ageNow -= 1;
  let currentIndex = -1;
  if (ageNow >= startAgeYears && ageNow < startAgeYears + 80) currentIndex = Math.floor((ageNow - startAgeYears) / 10);

  /* 9) 세운 */
  const targetYears = Array.isArray(input.targetYears) && input.targetYears.length ? input.targetYears : [2027, 2028, 2029];
  const saeun = targetYears.map(function (yr) {
    const g = ganjiOf(yr);
    return {
      year: yr,
      ganji: g.ganji,
      stem: STEMS_KO[g.stem],
      branch: BRANCHES_KO[g.branch],
      stemTenGod: TEN_GOD_KO[tenGodIndex(dayStem, g.stem)],
      branchTenGod: TEN_GOD_KO[tenGodIndex(dayStem, BRANCH_HIDDEN[g.branch][0])]
    };
  });
  const targetYear = input.targetYear || 2027;
  const tyG = ganjiOf(targetYear);

  /* 10) 목표 연도 양력 달력의 월별 간지(절입 기준) */
  const mYear = targetYear;
  const tY = termsOfYear(mYear), tNext = termsOfYear(mYear + 1);
  const months = [];
  for (let mm = 1; mm <= 12; mm++) {
    const startT = mm === 1 ? tY[0] : tY[mm - 1];
    const endT = mm === 12 ? tNext[0] : tY[mm];
    const mb = mm % 12; // 1월=丑(1) … 2월=寅(2) … 12월=子(0)
    const segYear = mm === 1 ? mYear - 1 : mYear;
    const ms = monthPillarOf(segYear, mb);
    months.push({
      month: mm,
      fromKST: startT.kstText,
      toKST: endT.kstText,
      monthBranch: BRANCHES_KO[mb],
      monthBranchHanja: BRANCHES[mb],
      ganji: STEMS_KO[ms.stem] + BRANCHES_KO[ms.branch] + "(" + STEMS[ms.stem] + BRANCHES[ms.branch] + ")",
      stemTenGod: TEN_GOD_KO[tenGodIndex(dayStem, ms.stem)],
      branchTenGod: TEN_GOD_KO[tenGodIndex(dayStem, BRANCH_HIDDEN[mb][0])]
    });
  }

  /* 11) '시 모름' 경계 불확실 플래그 */
  let yearBoundaryUncertain = false, monthBoundaryUncertain = false;
  if (isTimeUnknown) {
    const halfDay = 0.5;
    if (Math.abs(jdTT - inpchun.jdTT) < halfDay) yearBoundaryUncertain = true;
    if (Math.abs(jdTT - curTerm.jdTT) < halfDay) monthBoundaryUncertain = true;
    if (Math.abs(jdTT - nextTerm.jdTT) < halfDay) monthBoundaryUncertain = true;
    if (yearBoundaryUncertain || monthBoundaryUncertain) {
      warnings.push("절기 경계일에 태어나고 시각을 몰라, 하루 안에 월주(또는 연주)가 바뀔 수 있어요.");
    }
    warnings.push("태어난 시각을 몰라 시주 없이 6글자(년·월·일주)로 계산했어요.");
  }

  const adjTiming = isTimeUnknown ? kstStd : adj;

  return {
    engineVersion: ENGINE_VERSION,
    dstApplied: dstApplied,
    dstOffsetMinutes: dstOffsetMinutes,
    dstPeriodLabel: dstApplied && dstInfo.period ? formatKoreaDstPeriodLabel(dstInfo.period) : null,
    dstPeriod: dstInfo.period
      ? { year: dstInfo.period.year, startDate: dstInfo.period.startDate, endDate: dstInfo.period.endDate }
      : null,
    dstInPeriod: Boolean(dstInfo.inPeriod),
    dstBoundary: Boolean(dstInfo.boundary),
    inputNormalized: {
      gender: gender,
      calendarType: calendarType,
      lunarDate: lunarDate,
      solarDate: fmtDate({ y: sy, m: sm, d: sd }),
      birthTimeClock: isTimeUnknown ? null : (pad2(hourIn) + ":" + pad2(minuteIn)),
      isTimeUnknown: isTimeUnknown,
      utcOffsetMinutes: offsetMin,
      solarCorrectionMinutes: correctionMin,
      birthRegion: input.birthRegion || null,
      yajasiMode: yajasiMode,
      solarDateKST: fmtDateTime(kstStd),
      solarTimeAdjustedKST: fmtDateTime(adjTiming),
      sunLongitudeDeg: Math.round(solarLongitude(jdTT) * 100) / 100
    },
    pillars: { year: yearPillar, month: monthPillar, day: dayPillar, hour: hourPillar },
    fiveElements: fiveElements,
    daewoon: {
      direction: direction,
      startAge: startAge,
      startAgeDetail: startAgeDetail,
      currentIndex: currentIndex,
      cycles: cycles
    },
    targetYearFortune: {
      year: targetYear,
      ganji: tyG.ganji,
      stemTenGod: TEN_GOD_KO[tenGodIndex(dayStem, tyG.stem)],
      branchTenGod: TEN_GOD_KO[tenGodIndex(dayStem, BRANCH_HIDDEN[tyG.branch][0])]
    },
    saeun: saeun,
    monthly: { year: mYear, months: months },
    boundary: { yearBoundaryUncertain: yearBoundaryUncertain, monthBoundaryUncertain: monthBoundaryUncertain },
    warnings: warnings
  };
}

/* ---- 보조: 절입 시각 표(검증·디버그용) ---- */
export function getTermsOfYear(y) {
  return termsOfYear(y).map(function (t) {
    return { idx: t.idx, name: TERM_NAMES_KO[t.idx], lon: t.lon, kstText: t.kstText };
  });
}
