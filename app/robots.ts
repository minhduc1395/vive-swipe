import type { MetadataRoute } from "next";
import { diaChiWeb } from "@/lib/seo";

/**
 * robots.txt (SEO 16/12). Cho bot đọc mọi trang; khu nhân viên, quản trị và trang riêng của khách
 * bị chặn lập chỉ mục bằng header noindex (next.config.ts), không chặn ở đây để bot còn đọc được lệnh đó.
 * Chỉ cấm bò /api/ (không có nội dung cho người đọc).
 */
export default function robots(): MetadataRoute.Robots {
  const goc = diaChiWeb();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }],
    sitemap: `${goc}/sitemap.xml`,
  };
}
