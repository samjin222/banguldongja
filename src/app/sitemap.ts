import type { MetadataRoute } from "next";
import { resolveSiteUrl } from "@/lib/config/bizInfo";

export default function sitemap(): MetadataRoute.Sitemap {
  // 배포 전 BIZ_INFO.domain에 실제 도메인을 입력하면 그 주소로 생성된다.
  const baseUrl = resolveSiteUrl() ?? "https://example.com";
  const lastModified = new Date();

  return [
    { url: `${baseUrl}/`, lastModified, changeFrequency: "weekly", priority: 1.0 },
    { url: `${baseUrl}/preview`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/products`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/glossary`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/terms`, lastModified, changeFrequency: "monthly", priority: 0.3 },
    { url: `${baseUrl}/privacy`, lastModified, changeFrequency: "monthly", priority: 0.3 },
    { url: `${baseUrl}/refund`, lastModified, changeFrequency: "monthly", priority: 0.3 },
  ];
}
