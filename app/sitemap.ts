import type { MetadataRoute } from "next";
import { diaChiWeb, TRANG_CONG_KHAI } from "@/lib/seo";
import { laySanPhamChoSitemap } from "@/lib/seo/san-pham-sitemap";

/** Đọc sản phẩm từ Supabase mỗi lần Google lấy sitemap, không đóng băng lúc build. */
export const dynamic = "force-dynamic";

/** sitemap.xml (SEO 16/12): trang khách công khai + từng sản phẩm đang bán, xem lib/seo. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const goc = diaChiWeb();
  const nay = new Date();
  const trang: MetadataRoute.Sitemap = TRANG_CONG_KHAI.map((t) => ({
    url: t.duong === "/" ? `${goc}/` : `${goc}${t.duong}`,
    lastModified: nay,
    changeFrequency: t.tanSuat,
    priority: t.uuTien,
  }));
  const sanPham: MetadataRoute.Sitemap = (await laySanPhamChoSitemap()).map((s) => ({
    url: `${goc}${s.duong}`,
    lastModified: s.capNhat ?? nay,
    changeFrequency: "weekly",
    priority: 0.8,
  }));
  return [...trang, ...sanPham];
}
