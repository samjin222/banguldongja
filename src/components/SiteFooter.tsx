import Link from "next/link";
import { actualOrUndefined, BIZ_INFO } from "@/lib/config/bizInfo";

export default function SiteFooter() {
  const mailOrderRegNo = actualOrUndefined(BIZ_INFO.mailOrderRegNo);
  const landlinePhone = actualOrUndefined(BIZ_INFO.landlinePhone);
  const supportEmail = actualOrUndefined(BIZ_INFO.supportEmail);

  return (
    <footer className="mt-12 border-t border-slate-800/80 bg-[#060913] px-4 pb-12 pt-8">
      <div className="mx-auto w-full max-w-2xl space-y-3 text-[11px] leading-5 text-slate-400">
        <p className="font-semibold text-slate-300">
          {BIZ_INFO.serviceName} <span className="font-normal text-slate-400">(운영: {BIZ_INFO.companyName})</span>
          {" | "}대표: {BIZ_INFO.ceoName}
        </p>
        <p>
          사업자등록번호: {BIZ_INFO.businessRegNo}
          {" | "}통신판매업신고: {mailOrderRegNo ?? "신고 완료 후 게시"}
          <br />
          사업장 주소: {BIZ_INFO.address}
          <br />
          고객센터: {landlinePhone ?? "준비 중"}
          {" | "}이메일: {supportEmail ?? "준비 중"}
        </p>

        <nav className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs">
          <Link href="/terms" className="text-slate-300 underline-offset-2 hover:underline">
            이용약관
          </Link>
          <Link
            href="/privacy"
            className="font-bold text-amber-200 underline-offset-2 hover:underline"
          >
            개인정보처리방침
          </Link>
          <Link href="/refund" className="text-slate-300 underline-offset-2 hover:underline">
            환불 규정
          </Link>
          <Link href="/lookup" className="text-slate-300 underline-offset-2 hover:underline">
            내 풀이 다시보기
          </Link>
        </nav>

        <p className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5 text-slate-300">
          {BIZ_INFO.aiNotice} 전통 명리학 기반의 오락 및 일상 참고용 콘텐츠이며, 의료·법률·투자
          등 전문적 판단을 대체하지 않습니다. 만 14세 미만은 유료 결제가 제한되며, 만 19세 미만
          미성년자 결제 시 법정대리인의 동의가 필요합니다.
        </p>
        <p className="text-slate-500">
          © {new Date().getFullYear()} {BIZ_INFO.companyName}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
