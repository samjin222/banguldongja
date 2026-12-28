import type { Metadata } from "next";
import GiftRedeemClient from "./GiftRedeemClient";

export const metadata: Metadata = {
  title: "사주 선물 받기",
  description: "방울동자 사주 선물 링크에서 받으실 분의 생년월일시를 입력해 유료 풀이를 받아보세요.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default async function GiftPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <GiftRedeemClient initialCode={code} />;
}
