import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import LegalLanguageNotice from "@/components/LegalLanguageNotice";
import { BIZ_INFO, actualOrUndefined } from "@/lib/config/bizInfo";

export const metadata: Metadata = {
  title: "개인정보처리방침",
  description: "방울동자 개인정보처리방침입니다. 수집 항목, 보유 기간, 처리 위탁 및 국외 이전, 정보주체의 권리를 안내합니다.",
};

export default function PrivacyPage() {
  const supportEmail = actualOrUndefined(BIZ_INFO.supportEmail);
  const landlinePhone = actualOrUndefined(BIZ_INFO.landlinePhone);
  const pgCompanyName = actualOrUndefined(BIZ_INFO.pgCompanyName);
  const officerName = actualOrUndefined(BIZ_INFO.privacyOfficerName) ?? BIZ_INFO.ceoName;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl px-5 pb-10 pt-8">
        <h1 className="font-serif-ko text-2xl font-bold text-white">개인정보처리방침</h1>
        <p className="mt-1 text-xs text-slate-400">
          시행일: {BIZ_INFO.privacyVersion} · {BIZ_INFO.serviceName}(운영: {BIZ_INFO.companyName})
        </p>

        <LegalLanguageNotice doc="privacy" />

        <div className="legal-prose mt-4">
          <p>
            {BIZ_INFO.companyName}(이하 “회사”)은 「개인정보 보호법」 등 관련 법령에 따라 이용자의
            개인정보를 안전하게 보호하고, 아래와 같이 개인정보의 처리 목적·항목·보유 기간·위탁 및
            국외 이전·정보주체의 권리를 안내합니다.
          </p>

          <h2>제1조 (수집 항목 및 이용 목적)</h2>
          <table>
            <thead>
              <tr>
                <th>구분</th>
                <th>수집 항목</th>
                <th>이용 목적</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>운세 입력 정보 (필수)</td>
                <td>
                  생년월일(양력/음력·윤달), 성별, 태어난 시각(선택, 미상 가능)
                  <br />※ 궁합 상품 선택 시 상대방의 동일 항목 포함
                </td>
                <td>만세력 계산 및 맞춤 리포트 생성</td>
              </tr>
              <tr>
                <td>결제·동의 기록 (필수)</td>
                <td>
                  주문번호(payment_id), 결제 승인 정보(PG 거래번호·금액·수단·일시),
                  이용약관·환불 규정 동의 시각, 만 14세 이상 확인 시각·결제자 출생연도(연령
                  검증 후 주문 테이블에는 확인 시각만 기록)
                </td>
                <td>
                  대금 결제, 망취소·자동 환불, 90일 내 주문번호 기반 다시보기 및 법정 의무 보관
                </td>
              </tr>
              <tr>
                <td>자동 수집</td>
                <td>접속 IP, 접속 일시, 브라우저 정보</td>
                <td>부정 이용 방지(Rate Limit) 및 장애 대응</td>
              </tr>
            </tbody>
          </table>
          <p>
            <strong className="text-slate-200">
              회사는 휴대폰 번호·성명·카드번호를 자체 데이터베이스에 저장하지 않습니다.
            </strong>{" "}
            다시보기 조회는 주문번호(payment_id)로만 이루어집니다.
          </p>

          <h2>제2조 (보유 기간 및 파기 절차·방법)</h2>
          <ul>
            <li>
              <strong className="text-slate-200">생년월일 JSON 및 리포트 본문:</strong> 결제일로부터
              90일 경과 시 매일 새벽 03:00(KST) 자동 파기 — 리포트 행 영구 삭제 + 주문의 생년월일
              데이터를 <code>{'{"purged":true}'}</code>로 덮어쓰기 및 파기 시각 기록
            </li>
            <li>
              <strong className="text-slate-200">미결제(READY/FAILED) 임시 주문:</strong> 24시간 경과
              후 자동 삭제
            </li>
            <li>
              <strong className="text-slate-200">웹훅 이벤트 로그(payment_events):</strong> 90일 경과 후
              자동 삭제
            </li>
            <li>
              <strong className="text-slate-200">전자상거래법상 보존 기록:</strong> 계약·청약철회 및
              대금결제·공급 기록 5년, 소비자 불만·분쟁 기록 3년
            </li>
            <li>
              <strong className="text-slate-200">통신비밀보호법상 접속 로그:</strong> 3개월
            </li>
          </ul>
          <p>
            전자적 파일 형태로 저장된 개인정보는 복구할 수 없는 방법으로 삭제하며, 파기 절차는
            자동화된 배치(pg_cron)로 매일 1회 실행됩니다.
          </p>

          <h2>제3조 (개인정보의 처리 위탁 및 국외 이전)</h2>
          <p>
            회사는 서비스 제공을 위해 아래와 같이 개인정보 처리업무를 위탁하고 있으며, 국외로
            이전되는 사항을 고지합니다. 이전받는 자는 위탁 목적 범위 내에서만 개인정보를 처리합니다.
          </p>
          <table>
            <thead>
              <tr>
                <th>수탁사</th>
                <th>국가</th>
                <th>위탁·이전 항목 및 목적</th>
                <th>보유 기간</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>(주)포트원{pgCompanyName ? ` / ${pgCompanyName}` : ""}</td>
                <td>대한민국</td>
                <td>주문번호, 결제 금액 / 카드·간편결제 승인·검증·환불</td>
                <td>위탁 종료 또는 법정 기간(5년)</td>
              </tr>
              <tr>
                <td>Supabase Inc.</td>
                <td>대한민국 (ap-northeast-2)</td>
                <td>주문·리포트·만세력·동의 기록 DB 저장 및 자동 파기</td>
                <td>90일(법정 회계 기록 5년)</td>
              </tr>
              <tr>
                <td>Google LLC (Gemini API)</td>
                <td>미국</td>
                <td>비식별 만세력 JSON / 자동 풀이 문장 생성</td>
                <td>API 응답 처리 직후 즉시 파기</td>
              </tr>
              <tr>
                <td>Vercel Inc.</td>
                <td>미국</td>
                <td>웹/API 요청 처리 및 서버리스 실행</td>
                <td>요청 처리 완료 즉시 파기</td>
              </tr>
              <tr>
                <td>Cloudflare Inc. (로딩 영상 운영 시)</td>
                <td>미국</td>
                <td>10초 동영상 CDN 전송·보안·캐싱(R2)</td>
                <td>캐시 전송 목적 처리 후 파기</td>
              </tr>
              <tr>
                <td>Upstash Inc.</td>
                <td>설정 리전 기준</td>
                <td>접속 IP 해시·무료 요약 캐시(Rate Limit)</td>
                <td>1분~24시간 자동 만료</td>
              </tr>
            </tbody>
          </table>
          <p>
            ※ 국외 이전 거부 방법: 고객센터 이메일로 이전을 거부할 수 있으나, 거부 시 자동 리포트
            생성 및 서비스 이용이 제한됩니다.
          </p>

          <h2>제4조 (정보주체의 권리·행사 방법)</h2>
          <ul>
            <li>
              이용자는 언제든지 자신의 개인정보에 대한 열람·정정·삭제·처리정지 요구 권리를 행사할 수
              있습니다.
            </li>
            <li>
              90일 이전이라도 {supportEmail ?? "고객센터 이메일"}로 주문번호와 함께 요청하시면 확인 후
              지체 없이 파기해 드립니다.
            </li>
            <li>만 14세 미만 아동의 개인정보는 유료 결제를 통해 수집하지 않습니다.</li>
          </ul>

          <h2>제5조 (쿠키·로그 등 자동 수집 장치)</h2>
          <p>
            회사는 로그인·마케팅 추적 쿠키를 기본적으로 사용하지 않으며, 운영상 필수 로그와 API
            호출 제한용 임시 키(IP 기준 Rate Limit)만 처리합니다.
          </p>

          <h2>제6조 (안전성 확보 조치)</h2>
          <ul>
            <li>데이터베이스 접근 권한 최소화(서버 전용 Service Role 키 사용, 브라우저 직접 접근 차단)</li>
            <li>전송 구간 암호화(HTTPS), 결제 검증·웹훅 서명 검증</li>
            <li>90일 자동 파기 및 결제 후 미결제 주문 24시간 자동 삭제</li>
          </ul>

          <h2>제7조 (개인정보 보호책임자 및 문의처)</h2>
          <p>
            개인정보 보호책임자: {BIZ_INFO.companyName} 대표 {officerName}
            <br />
            전화: {landlinePhone ?? "고객센터 번호 준비 중"} · 이메일: {supportEmail ?? "고객센터 이메일 준비 중"}
          </p>

          <h2>제8조 (방침의 변경 및 시행일)</h2>
          <p>
            본 방침은 법령·서비스 변경에 따라 개정될 수 있으며, 개정 시 시행일과 변경 내용을 서비스
            화면에 게시합니다. 본 방침은 {BIZ_INFO.privacyVersion}부터 시행합니다.
          </p>
          <p className="mt-3 text-xs text-slate-500">
            상호: {BIZ_INFO.serviceName} (운영: {BIZ_INFO.companyName}) · 대표: {BIZ_INFO.ceoName} ·
            사업자등록번호: {BIZ_INFO.businessRegNo} · 주소: {BIZ_INFO.address}
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
