// 확정되지 않은 값은 배포 전 아래 TODO_ACTUAL_BIZ_INFO만 교체하면 전체 페이지/약관에 일괄 반영됩니다.
export const TODO_ACTUAL_BIZ_INFO = {
  mailOrderRegNo: "TODO_통신판매업신고번호_입력", // 예: 제2026-대전대덕-0000호
  landlinePhone: "TODO_유선_또는_070번호_입력", // 휴대폰 번호는 PG 심사 불가
  supportEmail: "TODO_고객센터_이메일_입력",
  domain: "TODO_실제_도메인_입력", // 예: banguldongja.kr
  pgCompanyName: "TODO_계약완료_PG사명_입력",
  promoEndDate: "TODO_오픈특가_종료일_입력", // 예: 2027-02-28
  privacyOfficerName: "이성일",
} as const;

export const BIZ_INFO = {
  serviceName: "방울동자",
  companyName: "주식회사 엘제이티",
  ceoName: "이성일",
  businessRegNo: "893-86-00181",
  address: "대전광역시 대덕구 대덕대로1454번길 19-18 1층",
  termsVersion: "2026-12-24",
  privacyVersion: "2026-12-24",
  aiNotice: "본 풀이는 AI가 생성한 참고용 운세 콘텐츠입니다.",
  ...TODO_ACTUAL_BIZ_INFO,
} as const;

/** BIZ_INFO.domain이 실제 도메인으로 채워졌을 때만 정규화된 URL을 돌려준다. (TODO_/빈 값이면 null) */
export function resolveSiteUrl(): string | null {
  const raw = BIZ_INFO.domain.trim();
  if (!raw || raw.startsWith("TODO_")) return null;
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProtocol.replace(/\/+$/, "");
}

/** 화면에 보여줄 값이 아직 TODO 자리표시자면 undefined로 바꿔 준다. */
export function actualOrUndefined(value: string): string | undefined {
  const v = value.trim();
  if (!v || v.startsWith("TODO_")) return undefined;
  return v;
}
