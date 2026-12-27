// src/lib/saju/chartCompute.ts
// [서버 전용] reports.saju_json 에 원국 데이터가 없는 구버전 리포트를 위해
// orders.saju_input(생년월일 입력 원본)으로 만세력 엔진을 다시 돌려 사주 원국 카드용 데이터를 만든다.
// 응답에는 카드가 그리는 값(4기둥·오행 분포·세운·엔진 버전·서머타임 메타)만 담고
// 생년월일·시각 등 개인 식별 정보는 담지 않는다.
import { calculateManseryeok, type SajuInput } from "./manseryeok";
import { withSajuPolicy } from "./policy";
import { extractSajuChartData, type SajuChartData } from "./chart";

function computeChart(input: unknown): SajuChartData | null {
  if (!input || typeof input !== "object") return null;
  try {
    // withSajuPolicy 는 필요한 필드만 추려 단일 정책(진태양시 −32분·야자시 익일·2027 세운)을 채운다.
    const result = calculateManseryeok(withSajuPolicy(input as SajuInput));
    return extractSajuChartData(result);
  } catch {
    return null;
  }
}

export interface SajuPreviewPayload {
  me: SajuChartData;
  partner?: SajuChartData;
}

/**
 * orders.saju_input → 사주 원국 카드용 미리보기 데이터.
 * - 단품: { ...sajuInput, locale } 형태
 * - 궁합: { me: sajuInput, partner: sajuInput, locale } 형태
 * - 파기된 주문({"purged":true})이거나 입력이 깨져 있으면 null (카드만 조용히 생략)
 */
export function buildSajuPreviewFromInput(raw: unknown): SajuPreviewPayload | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  if (rec.purged === true) return null;

  const isPair = "me" in rec && rec.me !== null && typeof rec.me === "object";
  const me = computeChart(isPair ? rec.me : raw);
  if (!me) return null;

  const partner = isPair ? computeChart(rec.partner) : null;
  return partner ? { me, partner } : { me };
}
