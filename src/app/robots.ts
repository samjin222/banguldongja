import type { MetadataRoute } from "next";
import { resolveSiteUrl } from "@/lib/config/bizInfo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = resolveSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // 개인 리포트·결제·조회 화면과 API는 검색 색인에서 제외
      disallow: ["/report/", "/payment/", "/lookup", "/gift/", "/api/"],
    },
    ...(siteUrl ? { sitemap: `${siteUrl}/sitemap.xml` } : {}),
  };
}
