import type { Metadata, Viewport } from "next";
import "./globals.css";
import { resolveSiteUrl } from "@/lib/config/bizInfo";
import { I18nProvider } from "@/lib/i18n/I18nProvider";
import InstallAppBanner from "@/components/InstallAppBanner";
import { Analytics } from "@vercel/analytics/next";

const siteUrl = resolveSiteUrl();
// BIZ_INFO.domain이 아직 TODO여도 Vercel 배포에서는 OG/Twitter 이미지 절대 URL이 잡히도록 보완
const metadataBaseUrl =
  siteUrl ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null);

const OG_IMAGE = {
  url: "/images/bangul-hero.png",
  width: 1280,
  height: 720,
  alt: "방울동자 캐릭터",
};

export const metadata: Metadata = {
  ...(metadataBaseUrl ? { metadataBase: new URL(metadataBaseUrl) } : {}),
  title: {
    default: "방울동자 | 2027 정미년 사주·궁합·재물운 정밀 풀이",
    template: "%s | 방울동자",
  },
  description:
    "생년월일시 한 번 입력으로 만세력 사주팔자·궁합·2027 정미년 신년운·재물운을 AI가 정갈하게 풀어드리는 방울동자 공식 사이트입니다. 무료 오행 요약을 먼저 확인하고, 필요한 풀이만 건별로 결제하세요.",
  keywords: [
    "방울동자",
    "2027 신년운세",
    "정미년운세",
    "사주팔자",
    "정밀궁합",
    "재물운사주",
    "만세력",
  ],
  applicationName: "방울동자",
  authors: [{ name: "주식회사 엘제이티" }],
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "방울동자",
  },
  openGraph: {
    title: "방울동자 | 2027 정미년 사주·궁합·재물운 정밀 풀이",
    description:
      "만세력 엔진으로 정확하게 세운 사주를 AI가 정갈하게 풀어드립니다. 무료 오행 요약 후 원할 때만 결제하세요.",
    type: "website",
    locale: "ko_KR",
    siteName: "방울동자",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "방울동자 | 2027 정미년 사주·궁합·재물운 정밀 풀이",
    description:
      "만세력 엔진으로 정확하게 세운 사주를 AI가 정갈하게 풀어드립니다. 무료 오행 요약 후 원할 때만 결제하세요.",
    images: [OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b1020",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="min-h-dvh bg-[#060913] font-sans text-slate-100 antialiased">
        <I18nProvider>
          {children}
          <InstallAppBanner />
        </I18nProvider>
        <Analytics />
      </body>
    </html>
  );
}
