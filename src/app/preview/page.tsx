import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PreviewClient from "@/components/PreviewClient";

export const metadata: Metadata = {
  title: "무료 사주 보기 — 사주 원국과 2027 정미년 운세 맛보기",
  description:
    "생년월일시를 입력하면 만세력으로 사주 원국·오행 분포를 계산하고, 타고난 성격과 기질·2027 정미년 흐름·강점과 함정·오늘의 조언까지 무료로 풀어 드립니다.",
  alternates: { canonical: "/preview" },
};

export default function PreviewPage() {
  return (
    <>
      <SiteHeader />
      <PreviewClient />
      <SiteFooter />
    </>
  );
}
