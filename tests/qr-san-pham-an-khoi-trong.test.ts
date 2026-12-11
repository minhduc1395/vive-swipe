import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TrangSanPhamQr } from "@/components/qr-san-pham/TrangSanPhamQr";
import giaCt from "@/data/qr-gia-chuong-trinh.json";
import type { NgonNgu } from "@/i18n/ngon-ngu";
import {
  coGiaHienThi,
  layGiaChuongTrinh,
  type SanPhamGoiYQr,
  type SanPhamQr,
} from "@/lib/goi-y/san-pham-qr";

const CHI_CO_TEN: SanPhamQr = {
  id: "TEST-TEN",
  ma_qr: "sp0002",
  thuong_hieu: "",
  ten_hien_thi: "Sản phẩm thử chỉ có tên",
  ten_en: null,
  quy_cach: null,
  gia_goc: null,
  gia_ban: 0,
  giam_tren_tag: null,
  danh_muc: "tinh-chat",
  thanh_phan: [],
  con_hang: "true",
  hien_thi: true,
  anh: null,
  anh_phu: [],
  video: null,
  diem_noi_bat: [],
  diem_noi_bat_en: [],
  cach_dung: null,
  cach_dung_en: null,
  nguon_noi_dung: null,
};

function ve(sp: SanPhamQr, ngonNgu: NgonNgu = "vi", goiY: SanPhamGoiYQr[] = []) {
  return renderToStaticMarkup(createElement(TrangSanPhamQr, { sanPham: sp, goiY, ngonNgu }));
}

function goiYGia(gia: number): SanPhamGoiYQr {
  return {
    id: "GY-1",
    ma_qr: "sp0003",
    thuong_hieu: "ABC",
    ten_hien_thi: "Gợi ý một",
    quy_cach: null,
    gia_ban: gia,
    gia_goc: null,
    giam_tren_tag: null,
    anh: null,
    danh_muc: "tinh-chat",
  };
}

describe("QD-BOD-106 · /q/ ẩn khối trống", () => {
  it("sản phẩm chỉ có tên: chỉ còn tên, không giá, ảnh, điểm nổi bật, cách dùng, thành phần, nguồn", () => {
    for (const ngon of ["vi", "en"] as const) {
      const html = ve(CHI_CO_TEN, ngon);
      expect(html).toContain("Sản phẩm thử chỉ có tên");
      expect(html).not.toContain("<img");
      expect(html).not.toContain("<video");
      expect(html).not.toMatch(/đ<|VND|\d\.\d{3}/);
      for (const chu of [
        "Điểm nổi bật",
        "Key highlights",
        "Cách dùng",
        "How to use",
        "Thành phần",
        "Nguồn thông tin",
        "Information source",
        "Chưa có ảnh",
        "cập nhật",
        "updating",
        "Updating",
      ]) {
        expect(html).not.toContain(chu);
      }
      expect(html.match(/<section/g)).toHaveLength(1); // chỉ khối tên
    }
  });

  it("gia_ban = 0 hoặc null ẩn khối giá; có giá thì hiện", () => {
    expect(coGiaHienThi({ gia_ban: 0 })).toBe(false);
    expect(coGiaHienThi({ gia_ban: null })).toBe(false);
    expect(coGiaHienThi({ gia_ban: 199000 })).toBe(true);
    const coAnhVaTen = { ...CHI_CO_TEN, diem_noi_bat: ["Dịu da"] };
    const dem = (h: string) => (h.match(/<section/g) ?? []).length;
    const khongGia = dem(ve({ ...coAnhVaTen, gia_ban: null as unknown as number }));
    expect(dem(ve({ ...coAnhVaTen, gia_ban: 0 }))).toBe(khongGia);
    expect(dem(ve({ ...coAnhVaTen, gia_ban: 199000 }))).toBe(khongGia + 1);
    expect(ve({ ...coAnhVaTen, gia_ban: 199000 })).toContain("199.000đ");
  });

  it("gợi ý cùng nhóm không hiện giá 0đ", () => {
    const html = ve(CHI_CO_TEN, "vi", [goiYGia(0)]);
    expect(html).toContain("Gợi ý một");
    expect(html).not.toContain("0đ");
    expect(ve(CHI_CO_TEN, "vi", [goiYGia(150000)])).toContain("150.000đ");
  });
});

describe("QD-SALE-018 · LOPOE 1 dòng giá (bỏ −25% mua kèm)", () => {
  const lopoe = (id: string): SanPhamQr => ({ ...CHI_CO_TEN, id, thuong_hieu: "LOPOE", gia_ban: 249000 });

  it("tiếng Việt hiện đúng câu 'Mua 2 tính tiền 1' và số lớn theo chi_mua.gia, không còn giá 25%", () => {
    const ct = giaCt.san_pham["LOPOE-CF"];
    const html = ve(lopoe("LOPOE-CF"), "vi");
    expect(html).toContain(ct.chi_mua.vi);
    expect(ct.chi_mua.vi).toContain("Mua 2 tính tiền 1");
    expect(html).toContain("249.000đ");
    expect(html).not.toContain("186.000đ");
    expect(html).not.toContain("25%");
  });

  it("tiếng Anh hiện câu EN", () => {
    const ct = giaCt.san_pham["LOPOE-AMP"];
    const html = ve(lopoe("LOPOE-AMP"), "en");
    expect(html).toContain(ct.chi_mua.en);
    expect(html).not.toContain(ct.chi_mua.vi);
    expect(html).not.toContain("314,000");
  });

  it("LOPOE-CR hiện cả khi gia_ban trong DB là 0", () => {
    const html = ve({ ...lopoe("LOPOE-CR"), gia_ban: 0 }, "vi");
    expect(html).toContain(giaCt.san_pham["LOPOE-CR"].chi_mua.vi);
    expect(html).not.toContain("411.000đ");
  });

  it("sản phẩm thường 1 dòng giá như cũ; không có trong file thì layGiaChuongTrinh null", () => {
    const html = ve({ ...CHI_CO_TEN, id: "KHAC-1", gia_ban: 199000 }, "vi");
    expect(html).toContain("199.000đ");
    expect(html).not.toContain("Mua 2 tính tiền 1");
    expect(layGiaChuongTrinh("KHAC-1", "vi")).toBeNull();
    expect(layGiaChuongTrinh("constructor", "vi")).toBeNull();
    expect(layGiaChuongTrinh("LOPOE-CF", "vi")?.dong).toHaveLength(1);
  });
});
