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
        <LookupForm />
      </main>
      <SiteFooter />
    </>
  );
}
