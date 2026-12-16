import type { DoanhNghiep } from "@/lib/data/types";

/**
 * Dữ liệu có cấu trúc (schema.org JSON-LD) cho trang chủ, để Google hiểu VIVE là cửa hàng mỹ phẩm
 * có địa chỉ thật (SEO 16/12). Chỉ dùng thông tin đã có trên web (data/doanh-nghiep.yaml, giờ mở cửa
 * ở chân trang); trường nào trống thì bỏ, không tự điền.
 */
export function taoDuLieuCuaHang(dn: DoanhNghiep, goc: string, gioMoCua: string): Record<string, unknown>[] {
  const url = `${goc}/`;
  const gio = /^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(gioMoCua.trim());
  const cuaHang: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Store",
    "@id": `${url}#cua-hang`,
    name: dn.ten_cua_hang,
    alternateName: "VIVE",
    description: "Cửa hàng mỹ phẩm Hàn Quốc tại Tầng LL2 Union Square, TP Hồ Chí Minh.",
    url,
    image: `${goc}/brand/og-image.png`,
    logo: `${goc}/icon.png`,
    address: diaChiBuuChinh(dn.dia_chi_booth ?? dn.dia_diem_booth),
    parentOrganization: { "@type": "Organization", name: dn.ten_cong_ty, taxID: dn.ma_so_thue },
  };
  if (dn.email) cuaHang.email = dn.email;
  if (dn.so_dien_thoai) cuaHang.telephone = dn.so_dien_thoai;
  if (dn.ban_do) cuaHang.hasMap = dn.ban_do;
  const sameAs = (dn.mang_xa_hoi ?? []).map((m) => m.url).filter(Boolean);
  if (sameAs.length) cuaHang.sameAs = sameAs;
  if (gio) {
    cuaHang.openingHoursSpecification = {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: gio[1],
      closes: gio[2],
    };
  }
  const web = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${url}#web`,
    name: "VIVE",
    alternateName: dn.ten_cua_hang,
    url,
    inLanguage: ["vi", "en"],
    publisher: { "@id": `${url}#cua-hang` },
  };
  return [cuaHang, web];
}

/** "Tầng LL2 Union Square, 171 Đồng Khởi, Phường Sài Gòn, TP Hồ Chí Minh" → PostalAddress (2 phần cuối là phường, tỉnh). */
export function diaChiBuuChinh(diaChi: string): Record<string, string> {
  const phan = diaChi.split(",").map((p) => p.trim()).filter(Boolean);
  const kq: Record<string, string> = { "@type": "PostalAddress", addressCountry: "VN" };
  if (phan.length >= 3) {
    kq.addressRegion = phan[phan.length - 1];
    kq.addressLocality = phan[phan.length - 2];
    kq.streetAddress = phan.slice(0, -2).join(", ");
  } else {
    kq.streetAddress = phan.join(", ");
  }
  return kq;
}

/** Chuỗi JSON an toàn để nhét vào <script type="application/ld+json"> (chặn đóng thẻ sớm). */
export function jsonLdAnToan(du: unknown): string {
  return JSON.stringify(du).replace(/</g, "\\u003c");
}
