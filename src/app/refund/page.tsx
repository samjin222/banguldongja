import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import LegalLanguageNotice from "@/components/LegalLanguageNotice";
import { BIZ_INFO, actualOrUndefined } from "@/lib/config/bizInfo";

export const metadata: Metadata = {
  title: "환불 규정",
  description: "방울동자 디지털 콘텐츠의 청약철회 제한, 자동 환불, 환불 절차를 안내합니다.",
};

export default function RefundPage() {
  const supportEmail = actualOrUndefined(BIZ_INFO.supportEmail);
  const landlinePhone = actualOrUndefined(BIZ_INFO.landlinePhone);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-5 pb-10 pt-8">
        <h1 className="font-serif-ko text-2xl font-bold text-white">환불 규정</h1>
        <p className="mt-1 text-xs text-slate-400">시행일: {BIZ_INFO.termsVersion}</p>

        <LegalLanguageNotice doc="refund" />

        <div className="legal-prose mt-4">
          <h2>제1조 (목적)</h2>
          <p>
            본 규정은 {BIZ_INFO.companyName}이 운영하는 {BIZ_INFO.serviceName}의 유료 디지털
            콘텐츠(사주·궁합·신년운·재물운 리포트)에 대한 청약철회, 환불 기준 및 절차를 안내합니다.
          </p>

          <h2>제2조 (디지털 콘텐츠 청약철회 제한 안내)</h2>
          <ol>
            <li>
              「전자상거래 등에서의 소비자보호에 관한 법률」 제17조 제2항에 따라, 디지털 콘텐츠는
              콘텐츠 제공이 개시된 경우(리포트 생성 개시 또는 열람 개시) 단순 변심에 의한 청약철회가
              제한됩니다.
            </li>
            <li>
              회사는 결제 화면에서 이 제한 내용을 고지하고, 이용자가 동의한 시각을 기록합니다.
              동의하지 않으면 결제는 진행되지 않습니다.
            </li>
          </ol>

          <h2>제3조 (환불 기준)</h2>
          <ol>
            <li>
              <strong className="text-slate-200">콘텐츠 제공 개시 전:</strong> 결제 완료 후 리포트
              생성이 시작되기 전(생성 대기·결제 확인 중)이라면 전액 환불합니다.
            </li>
            <li>
              <strong className="text-slate-200">풀이 생성 최종 실패:</strong> 회사는 AI 풀이 생성을
              최대 6회까지 자동 재시도하며, 최종적으로 실패한 경우 결제 금액 전액을 별도의 신청 없이
              자동 환불합니다.
            </li>
            <li>
              <strong className="text-slate-200">결제 오류·이중 결제·금액 불일치:</strong> 결제 금액이
              주문 금액과 일치하지 않거나 중복 결제가 확인된 경우 회사가 결제를 자동 취소(전액 환불)
              합니다.
            </li>
            <li>
              <strong className="text-slate-200">표시·광고 내용과의 불일치:</strong> 제공된 콘텐츠가
              상품 안내와 현저히 다르거나 이용할 수 없는 상태라면 전액 또는 이용하지 못한 부분에 대한
              금액을 환불합니다.
            </li>
            <li>
              <strong className="text-slate-200">부분 취소(부분 환불):</strong> 세트 상품의 일부 품목만
              미제공된 경우 해당 금액을 부분 환불하며, 이 경우 주문 상태는 “부분 취소”로 표시됩니다.
            </li>
            <li>
              <strong className="text-slate-200">단순 변심:</strong> 콘텐츠 제공이 개시된 후에는
              청약철회가 제한됩니다.
            </li>
          </ol>

          <h2>제4조 (환불 절차 및 기간)</h2>
          <ol>
            <li>
              환불은 결제에 사용한 수단(신용·체크카드, 간편결제 등)의 취소로 처리되며, 카드사 또는
              결제대행사 사정에 따라 카드 대금 반영에 영업일 기준 3~7일 정도 걸릴 수 있습니다.
            </li>
            <li>
              카드 전액 취소 시 결제 금액 전액이 취소되며, 부분 취소 시 취소된 금액만 청구 취소됩니다.
            </li>
            <li>
              환불 요청은 주문번호와 함께 고객센터 이메일({supportEmail ?? "고객센터 이메일 준비 중"}
              )로 문의해 주세요.
            </li>
          </ol>

          <h2>제5조 (자동 환불이 원활하지 않은 경우)</h2>
          <ol>
            <li>
              회사는 자동 환불(포트원 결제 취소)이 실패하거나 결과가 확정되지 않은 경우 주문을 즉시
              “환불 처리 확인 중” 상태로 두고, 운영자가 확인 후 수동으로 환불합니다.
            </li>
            <li>
              이 경우 화면에 고객센터 연락처가 표시되며, 주문번호와 함께 문의해 주시면 확인 후 지체
              없이 처리해 드립니다.
            </li>
          </ol>

          <h2>제6조 (문의처)</h2>
          <p>
            {BIZ_INFO.companyName} · 대표 {BIZ_INFO.ceoName}
            <br />
            고객센터: {landlinePhone ?? "번호 준비 중"} · 이메일: {supportEmail ?? "준비 중"}
            <br />
            주소: {BIZ_INFO.address}
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
