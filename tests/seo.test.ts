import { afterEach, describe, expect, it } from "vitest";
import { alternatesNgonNgu, duongBanTiengAnh, khongChoIndex, TIEN_TO_KHONG_INDEX, TRANG_CONG_KHAI } from "@/lib/seo";
import { diaChiBuuChinh, jsonLdAnToan, taoDuLieuCuaHang } from "@/lib/seo/du-lieu-cau-truc";
import { DOANH_NGHIEP } from "@/lib/data/cong-khai";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import nextConfig from "../next.config";

const goc = process.env.NEXT_PUBLIC_SITE_URL;
afterEach(() => {
  if (goc === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = goc;
});

describe("SEO: khu riêng không lập chỉ mục", () => {
  it("khu nhân viên, quản trị và trang riêng của khách bị noindex", () => {
    for (const d of ["/nhan-vien", "/nhan-vien/ca", "/nhan-vien/khuyen-mai", "/quan-tri/san-pham/nhap", "/dev/email", "/thu-nghiem/lopoe-3d", "/gio", "/tai-khoan", "/giu-hang/ABC123", "/q/sp0001"]) {
      expect(khongChoIndex(d), d).toBe(true);
    }
  });

  it("trang công khai không bị noindex, không nhầm tiền tố (/quet khác /q)", () => {
    for (const d of ["/", "/deal", "/danh-muc", "/quet", "/chao", "/personal-color", "/chinh-sach"]) {
      expect(khongChoIndex(d), d).toBe(false);
    }
  });

  it("sitemap không chứa trang nào thuộc khu noindex", () => {
    for (const t of TRANG_CONG_KHAI) expect(khongChoIndex(t.duong), t.duong).toBe(false);
  });

  it("next.config gắn X-Robots-Tag noindex cho mọi tiền tố riêng", async () => {
    const ds = await nextConfig.headers!();
    for (const tienTo of TIEN_TO_KHONG_INDEX) {
      for (const source of [tienTo, `${tienTo}/:path*`]) {
        const muc = ds.find((h) => h.source === source);
        expect(muc, source).toBeDefined();
        expect(muc!.headers).toContainEqual({ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" });
      }
    }
    expect(ds.some((h) => h.source.startsWith("/deal") || h.source === "/")).toBe(false);
  });
});

describe("SEO: robots.txt và sitemap", () => {
  it("robots trỏ sitemap theo NEXT_PUBLIC_SITE_URL, không chặn khu khách", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://viveshop.com.vn/";
    const r = robots();
    expect(r.sitemap).toBe("https://viveshop.com.vn/sitemap.xml");
    const luat = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(luat.allow).toBe("/");
    expect(luat.disallow).toEqual(["/api/"]);
  });

  it("sitemap dùng URL tuyệt đối, không localhost", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://viveshop.com.vn";
    const ds = await sitemap();
    expect(ds.map((d) => d.url)).toContain("https://viveshop.com.vn/");
    expect(ds.map((d) => d.url)).toContain("https://viveshop.com.vn/deal");
    for (const d of ds) expect(d.url).not.toContain("localhost");
  });
});

describe("SEO: dữ liệu cửa hàng (JSON-LD)", () => {
  it("tách địa chỉ booth thành PostalAddress", () => {
    expect(diaChiBuuChinh("Tầng LL2 Union Square, 171 Đồng Khởi, Phường Sài Gòn, TP Hồ Chí Minh")).toEqual({
      "@type": "PostalAddress",
      addressCountry: "VN",
      streetAddress: "Tầng LL2 Union Square, 171 Đồng Khởi",
      addressLocality: "Phường Sài Gòn",
      addressRegion: "TP Hồ Chí Minh",
    });
  });

  it("lấy từ doanh-nghiep, không tự điền số điện thoại khi trống, giờ mở cửa đúng định dạng", () => {
    const [cuaHang, web] = taoDuLieuCuaHang({ ...DOANH_NGHIEP, so_dien_thoai: null }, "https://viveshop.com.vn", "10:00-21:00");
    expect(cuaHang["@type"]).toBe("Store");
    expect(cuaHang.url).toBe("https://viveshop.com.vn/");
    expect(cuaHang.telephone).toBeUndefined();
    expect(cuaHang.openingHoursSpecification).toMatchObject({ opens: "10:00", closes: "21:00" });
    expect(web["@type"]).toBe("WebSite");
  });

  it("giờ mở cửa sai định dạng thì bỏ, không đoán", () => {
    const [cuaHang] = taoDuLieuCuaHang(DOANH_NGHIEP, "https://viveshop.com.vn", "cả ngày");
    expect(cuaHang.openingHoursSpecification).toBeUndefined();
  });

  it("JSON-LD không đóng thẻ script sớm", () => {
    expect(jsonLdAnToan({ a: "</script><b>" })).not.toContain("</script>");
  });
});

import { chuyenThanhSlug, duongDanSanPham, layMaQrTuSlug, taoSlugSanPham } from "@/lib/seo/san-pham-url";
import { taoDuLieuSanPham } from "@/lib/seo/du-lieu-cau-truc";

describe("SEO: địa chỉ trang sản phẩm /san-pham/<ten>-<ma_qr>", () => {
  it("bỏ dấu, chữ thường, ký tự lạ thành gạch nối", () => {
    expect(chuyenThanhSlug("Rep!el Kem dưỡng Đậu đỏ 50ml")).toBe("rep-el-kem-duong-dau-do-50ml");
    expect(chuyenThanhSlug("  ")).toBe("");
  });

  it("ghép thương hiệu + tên + mã QR, không lặp thương hiệu", () => {
    expect(taoSlugSanPham({ ma_qr: "sp0073", thuong_hieu: "Medicube", ten_hien_thi: "Toner pad Zero Pore Pad Mild" })).toBe(
      "medicube-toner-pad-zero-pore-pad-mild-sp0073",
    );
    expect(taoSlugSanPham({ ma_qr: "sp0001", thuong_hieu: "LOPOE", ten_hien_thi: "LOPOE Better Balance Cleansing Foam" })).toBe(
      "lopoe-better-balance-cleansing-foam-sp0001",
    );
    expect(duongDanSanPham({ ma_qr: "sp0002", thuong_hieu: "", ten_hien_thi: "" })).toBe("/san-pham/sp0002");
  });

  it("tên dài bị cắt gọn ở ranh giới từ, vẫn giữ mã QR ở cuối", () => {
    const slug = taoSlugSanPham({ ma_qr: "sp0100", thuong_hieu: "SKINFOOD", ten_hien_thi: "Mặt nạ ".repeat(30) });
    expect(slug.endsWith("-sp0100")).toBe(true);
    expect(slug.length).toBeLessThanOrEqual(70 + "-sp0100".length);
  });

  it("đọc mã QR từ địa chỉ, sai mẫu thì null", () => {
    expect(layMaQrTuSlug("medicube-toner-pad-zero-pore-pad-mild-sp0073")).toBe("sp0073");
    expect(layMaQrTuSlug("sp0073")).toBe("sp0073");
    expect(layMaQrTuSlug("medicube-zero-pore")).toBeNull();
    expect(layMaQrTuSlug("abcsp0073")).toBeNull();
    expect(layMaQrTuSlug("x-sp12")).toBeNull();
  });

  it("/san-pham không nằm trong khu noindex", () => {
    expect(khongChoIndex("/san-pham/medicube-sp0073")).toBe(false);
  });

  it("JSON-LD Product: có giá thì có offers VND, không giá thì bỏ offers", () => {
    const co = taoDuLieuSanPham(
      { ten: "Medicube Zero Pore Pad", thuongHieu: "Medicube", moTa: "", url: "https://viveshop.com.vn/san-pham/x-sp0073", anh: null, sku: "MC-1", gia: 505000, conHang: true },
      "https://viveshop.com.vn",
    );
    expect(co.offers).toMatchObject({ price: 505000, priceCurrency: "VND", availability: "https://schema.org/InStock" });
    const khong = taoDuLieuSanPham(
      { ten: "A", thuongHieu: "", moTa: "", url: "u", anh: null, sku: "s", gia: 0, conHang: true },
      "https://viveshop.com.vn",
    );
    expect(khong.offers).toBeUndefined();
    expect(khong.brand).toBeUndefined();
  });
});

describe("SEO: khách nước ngoài, bản tiếng Anh (BOD 19/12)", () => {
  it("hreflang vi/en/x-default, canonical theo ngôn ngữ đang hiện", () => {
    expect(alternatesNgonNgu("/deal", "vi")).toEqual({
      canonical: "/deal",
      languages: { vi: "/deal", en: "/deal?lang=en", "x-default": "/deal" },
    });
    expect(alternatesNgonNgu("/", "en").canonical).toBe("/?lang=en");
    expect(duongBanTiengAnh("/a?b=1")).toBe("/a?b=1&lang=en");
  });

  it("sitemap kèm bản tiếng Anh cho từng URL", async () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://viveshop.com.vn";
    const ds = await sitemap();
    const deal = ds.find((d) => d.url === "https://viveshop.com.vn/deal");
    expect(deal?.alternates?.languages).toEqual({
      vi: "https://viveshop.com.vn/deal",
      en: "https://viveshop.com.vn/deal?lang=en",
    });
    const chu = ds.find((d) => d.url === "https://viveshop.com.vn/");
    expect(chu?.alternates?.languages).toMatchObject({ en: "https://viveshop.com.vn/?lang=en" });
  });

  it("JSON-LD tiếng Anh: mô tả và địa chỉ tiếng Anh, cùng @id cửa hàng", () => {
    const [vi] = taoDuLieuCuaHang(DOANH_NGHIEP, "https://viveshop.com.vn", "10:00-21:00");
    const [en, web] = taoDuLieuCuaHang(DOANH_NGHIEP, "https://viveshop.com.vn", "10:00-21:00", "en");
    expect(en["@id"]).toBe(vi["@id"]);
    expect(String(en.description)).toMatch(/Korean/);
    expect(en.address).toMatchObject({ addressRegion: "Ho Chi Minh City", addressLocality: "Sai Gon Ward" });
    expect(web.inLanguage).toBe("en");
  });
});
