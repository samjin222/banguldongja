import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import GlossaryContent from "@/components/GlossaryContent";

export const metadata: Metadata = {
  title: "사주 용어 정리 — 한 페이지로 끝내는 명리 용어",
  description:
    "사주 팔자, 천간·지지, 오행, 십신, 대운·세운, 진태양시·야자시·서머타임까지. 방울동자 리포트에 나오는 사주 용어를 한 페이지에 짧게 정리했습니다.",
};

export default function GlossaryPage() {
  return (
    <>
      <SiteHeader />
      <GlossaryContent />
      <SiteFooter />
    </>
  );
}
