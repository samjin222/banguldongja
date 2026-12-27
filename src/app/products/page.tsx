import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ProductsClient from "@/components/ProductsClient";

export const metadata: Metadata = {
  title: "유료 사주 리포트 안내 — 2027 신년운·평생 사주·재물운·궁합",
  description:
    "방울동자 유료 풀이 6종 안내. 2027 정미년 신년 종합운, 정통 평생 사주팔자, 재물운 분석, 두 사람 정밀 궁합과 할인 세트를 건별로 결제하세요.",
  alternates: { canonical: "/products" },
};

export default function ProductsPage() {
  return (
    <>
      <SiteHeader />
      <ProductsClient />
      <SiteFooter />
    </>
  );
}
