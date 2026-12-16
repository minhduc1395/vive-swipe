import type { MetadataRoute } from "next";
import { diaChiWeb, TRANG_CONG_KHAI } from "@/lib/seo";

/** sitemap.xml (SEO 16/12): chỉ trang khách công khai, xem lib/seo. */
export default function sitemap(): MetadataRoute.Sitemap {
  const goc = diaChiWeb();
  const nay = new Date();
  return TRANG_CONG_KHAI.map((t) => ({
    url: t.duong === "/" ? `${goc}/` : `${goc}${t.duong}`,
    lastModified: nay,
    changeFrequency: t.tanSuat,
    priority: t.uuTien,
  }));
}
