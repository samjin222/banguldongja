import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import LookupForm from "@/components/LookupForm";

export const metadata: Metadata = {
  title: "내 풀이 다시보기",
  description: "결제한 방울동자 풀이를 주문번호로 다시 열어보세요. 결제일로부터 90일 동안 열람할 수 있습니다.",
  robots: { index: false, follow: true },
};

export default function LookupPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-md px-4 pb-10 pt-8">
        <h1 className="font-serif-ko text-xl font-bold text-white">내 풀이 다시보기</h1>
        <p className="mt-1 text-xs text-slate-400">
          결제하신 주문번호로 전용 조회 링크를 다시 열어드려요.
        </p>
        <div className="mt-5">
          <LookupForm />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
