import type { MetadataRoute } from "next";
import { diaChiWeb, duongBanTiengAnh, TRANG_CONG_KHAI } from "@/lib/seo";
import { laySanPhamChoSitemap } from "@/lib/seo/san-pham-sitemap";

/** Đọc sản phẩm từ Supabase mỗi lần Google lấy sitemap, không đóng băng lúc build. */
export const dynamic = "force-dynamic";

/** sitemap.xml (SEO 16/12): trang khách công khai + từng sản phẩm đang bán, xem lib/seo. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const goc = diaChiWeb();
  const nay = new Date();
  // Mỗi URL kèm bản tiếng Anh (?lang=en) để Google biết trang có 2 ngôn ngữ (BOD 19/12, khách nước ngoài)
  const haiBan = (duong: string) => ({
    languages: { vi: `${goc}${duong}`, en: `${goc}${duongBanTiengAnh(duong)}` },
  });
  const trang: MetadataRoute.Sitemap = TRANG_CONG_KHAI.map((t) => ({
    url: `${goc}${t.duong}`,
    lastModified: nay,
    changeFrequency: t.tanSuat,
    priority: t.uuTien,
    alternates: haiBan(t.duong),
  }));
  const sanPham: MetadataRoute.Sitemap = (await laySanPhamChoSitemap()).map((s) => ({
    url: `${goc}${s.duong}`,
    lastModified: s.capNhat ?? nay,
    changeFrequency: "weekly",
    priority: 0.8,
    alternates: haiBan(s.duong),
  }));
  return [...trang, ...sanPham];
}
