import { afterEach, describe, expect, it } from "vitest";
import { khongChoIndex, TIEN_TO_KHONG_INDEX, TRANG_CONG_KHAI } from "@/lib/seo";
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

  it("sitemap dùng URL tuyệt đối, không localhost", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://viveshop.com.vn";
    const ds = sitemap();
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
